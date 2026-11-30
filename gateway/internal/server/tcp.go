package server

import (
	"bufio"
	"context"
	"io"
	"log/slog"
	"net"
	"strings"
	"sync"
	"time"

	"github.com/geopulse/gateway/internal/bus"
	"github.com/geopulse/gateway/internal/coban"
)

const readTimeout = 10 * time.Minute

// EventBus decouples the TCP server from Redis Streams and Pub/Sub.
type EventBus interface {
	PublishTelemetry(ctx context.Context, frame *coban.ParsedFrame) error
	PublishStatus(ctx context.Context, imei, status string) error
	PublishCommandResult(ctx context.Context, res bus.CommandResult) error
	SubscribeCommands(ctx context.Context) <-chan bus.DownlinkCommand
}

// PacketLogger records raw inbound packets for diagnostics.
type PacketLogger interface {
	Log(remote, raw string, frame *coban.ParsedFrame, parseErr error)
}

// Options configures a TCPServer.
type Options struct {
	Addr            string
	DefaultInterval string
	Bus             EventBus
	PacketLog       PacketLogger
	Logger          *slog.Logger
}

// TCPServer accepts Coban GPS103 tracker connections, relays telemetry to the
// event bus, and delivers downlink commands to online devices.
type TCPServer struct {
	addr            string
	defaultInterval string
	bus             EventBus
	pktLog          PacketLogger
	log             *slog.Logger
	sessions        *SessionRegistry
}

// NewTCPServer constructs a TCPServer from opts.
func NewTCPServer(opts Options) *TCPServer {
	logger := opts.Logger
	if logger == nil {
		logger = slog.Default()
	}
	return &TCPServer{
		addr:            opts.Addr,
		defaultInterval: strings.TrimSpace(opts.DefaultInterval),
		bus:             opts.Bus,
		pktLog:          opts.PacketLog,
		log:             logger,
		sessions:        NewSessionRegistry(),
	}
}

// Start listens on the configured TCP address and blocks until ctx is canceled
// and all active connection handlers have exited.
func (s *TCPServer) Start(ctx context.Context) error {
	ln, err := net.Listen("tcp", s.addr)
	if err != nil {
		return err
	}
	s.log.Info("coban tcp gateway listening", "addr", s.addr)

	var wg sync.WaitGroup

	if s.bus != nil {
		wg.Add(1)
		go func() {
			defer wg.Done()
			s.listenCommands(ctx)
		}()
	}

	go func() {
		<-ctx.Done()
		_ = ln.Close()
		s.sessions.CloseAll()
	}()

	for {
		conn, err := ln.Accept()
		if err != nil {
			if ctx.Err() != nil {
				wg.Wait()
				return nil
			}
			s.log.Warn("accept error", "err", err)
			continue
		}
		wg.Add(1)
		go func() {
			defer wg.Done()
			s.handleConn(ctx, conn)
		}()
	}
}

func (s *TCPServer) handleConn(ctx context.Context, conn net.Conn) {
	defer conn.Close()
	sess := NewDeviceSession(conn)
	remote := conn.RemoteAddr().String()
	var currentIMEI string

	defer func() {
		if currentIMEI != "" && s.sessions.Unregister(currentIMEI, sess) {
			s.publishStatus(ctx, currentIMEI, "offline")
			s.log.Info("device offline", "imei", currentIMEI, "remote", remote)
		}
	}()

	reader := bufio.NewReader(conn)
	for {
		_ = conn.SetReadDeadline(time.Now().Add(readTimeout))
		chunk, err := readCobanFrame(reader)
		if err != nil {
			if chunk != "" {
				s.logRawPacket(remote, chunk, nil, err)
			}
			if err != io.EOF && ctx.Err() == nil {
				s.log.Warn("read error", "imei", currentIMEI, "remote", remote, "err", err)
			}
			return
		}

		frame, err := coban.ParseFrame(chunk)
		s.logRawPacket(remote, chunk, frame, err)
		if err != nil {
			s.log.Warn("invalid frame", "remote", remote, "raw", chunk, "err", err)
			continue
		}

		if currentIMEI == "" || currentIMEI != frame.IMEI {
			currentIMEI = frame.IMEI
			s.sessions.Register(currentIMEI, sess)
			s.publishStatus(ctx, currentIMEI, "online")
			s.log.Info("device online", "imei", currentIMEI, "remote", remote)
		}

		if !s.handleFrame(ctx, sess, frame) {
			return
		}
	}
}

// handleFrame sends protocol replies, optional auto-interval configuration,
// and forwards telemetry/status frames to the event bus.
// Returns false if writing to the device socket failed and the connection should close.
func (s *TCPServer) handleFrame(ctx context.Context, sess *DeviceSession, frame *coban.ParsedFrame) bool {
	if frame.Reply != "" {
		if err := sess.WriteFrame([]byte(frame.Reply)); err != nil {
			s.log.Warn("write reply error", "imei", frame.IMEI, "err", err)
			return false
		}
	}

	if frame.Type == coban.FrameTypeLogin && s.defaultInterval != "" {
		cmd, err := coban.BuildCommand(frame.IMEI, "set_interval", map[string]any{"interval": s.defaultInterval})
		if err == nil {
			if werr := sess.WriteFrame([]byte(cmd)); werr != nil {
				s.log.Warn("write auto-interval error", "imei", frame.IMEI, "err", werr)
				return false
			}
			s.log.Info("sent auto-interval", "imei", frame.IMEI, "cmd", cmd)
		}
	}

	if s.bus != nil && (frame.Type == coban.FrameTypeTelemetry || frame.Type == coban.FrameTypeStatus) {
		if err := s.bus.PublishTelemetry(ctx, frame); err != nil {
			s.log.Warn("publish telemetry error", "imei", frame.IMEI, "err", err)
		}
	}

	return true
}

func (s *TCPServer) listenCommands(ctx context.Context) {
	ch := s.bus.SubscribeCommands(ctx)
	for {
		select {
		case <-ctx.Done():
			return
		case cmd, ok := <-ch:
			if !ok {
				return
			}
			s.deliverCommand(ctx, cmd)
		}
	}
}

func (s *TCPServer) deliverCommand(ctx context.Context, cmd bus.DownlinkCommand) {
	raw := cmd.RawCommand
	if raw == "" {
		var err error
		raw, err = coban.BuildCommand(cmd.IMEI, cmd.CommandType, cmd.Params)
		if err != nil {
			s.publishCommandResult(ctx, cmd.CommandID, cmd.IMEI, "failed", err.Error())
			return
		}
	}

	sess, online := s.sessions.Get(cmd.IMEI)
	if !online {
		s.publishCommandResult(ctx, cmd.CommandID, cmd.IMEI, "pending", "device offline")
		return
	}

	if err := sess.WriteFrame([]byte(raw)); err != nil {
		s.publishCommandResult(ctx, cmd.CommandID, cmd.IMEI, "failed", err.Error())
		return
	}
	s.publishCommandResult(ctx, cmd.CommandID, cmd.IMEI, "sent", "")
}

func (s *TCPServer) publishStatus(ctx context.Context, imei, status string) {
	if s.bus == nil {
		return
	}
	if err := s.bus.PublishStatus(ctx, imei, status); err != nil {
		s.log.Warn("publish status error", "imei", imei, "status", status, "err", err)
	}
}

func (s *TCPServer) publishCommandResult(ctx context.Context, commandID int, imei, status, errMsg string) {
	if s.bus == nil {
		return
	}
	if err := s.bus.PublishCommandResult(ctx, bus.CommandResult{
		CommandID: commandID,
		IMEI:      imei,
		Status:    status,
		ErrorMsg:  errMsg,
	}); err != nil {
		s.log.Warn("publish command result error", "commandId", commandID, "imei", imei, "err", err)
	}
}

func (s *TCPServer) logRawPacket(remote, raw string, frame *coban.ParsedFrame, parseErr error) {
	if s.pktLog != nil {
		s.pktLog.Log(remote, raw, frame, parseErr)
	}
}
