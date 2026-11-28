package server

import (
	"bufio"
	"context"
	"encoding/hex"
	"encoding/json"
	"io"
	"log"
	"net"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"

	"github.com/geopulse/gateway/internal/coban"
	"github.com/redis/go-redis/v9"
)

const (
	StreamTelemetry      = "gps:telemetry"
	StreamStatus         = "gps:status"
	StreamCommandResults = "gps:command_results"
	ChannelCommands      = "gps:commands"
)

type DownlinkCommand struct {
	CommandID   int            `json:"commandId"`
	IMEI        string         `json:"imei"`
	CommandType string         `json:"commandType"`
	Params      map[string]any `json:"params,omitempty"`
	RawCommand  string         `json:"rawCommand,omitempty"`
}

type deviceSession struct {
	conn    net.Conn
	writeMu sync.Mutex
}

func (ds *deviceSession) WriteFrame(data []byte) error {
	ds.writeMu.Lock()
	defer ds.writeMu.Unlock()
	_ = ds.conn.SetWriteDeadline(time.Now().Add(10 * time.Second))
	_, err := ds.conn.Write(data)
	return err
}

type TCPServer struct {
	addr            string
	rdb             *redis.Client
	listener        net.Listener
	rawLogPath      string
	defaultInterval string

	mu       sync.RWMutex
	sessions map[string]*deviceSession
	rawLogMu sync.Mutex
}

func (s *TCPServer) SetDefaultInterval(interval string) {
	s.defaultInterval = strings.TrimSpace(interval)
}

func NewTCPServer(addr string, rdb *redis.Client, rawLogPath ...string) *TCPServer {
	logPath := ""
	if len(rawLogPath) > 0 {
		logPath = strings.TrimSpace(rawLogPath[0])
	}
	return &TCPServer{
		addr:       addr,
		rdb:        rdb,
		rawLogPath: logPath,
		sessions:   make(map[string]*deviceSession),
	}
}

func (s *TCPServer) Start(ctx context.Context) error {
	ln, err := net.Listen("tcp", s.addr)
	if err != nil {
		return err
	}
	s.listener = ln
	log.Printf("Coban TCP gateway listening on %s", s.addr)

	go s.listenCommands(ctx)

	go func() {
		<-ctx.Done()
		_ = ln.Close()
	}()

	for {
		conn, err := ln.Accept()
		if err != nil {
			if ctx.Err() != nil {
				return nil
			}
			log.Printf("accept error: %v", err)
			continue
		}
		go s.handleConn(ctx, conn)
	}
}

func (s *TCPServer) handleConn(ctx context.Context, conn net.Conn) {
	defer conn.Close()
	sess := &deviceSession{conn: conn}
	var currentIMEI string

	defer func() {
		if currentIMEI != "" && s.unregister(currentIMEI, sess) {
			s.publishStatus(ctx, currentIMEI, "offline")
		}
	}()

	reader := bufio.NewReader(conn)
	for {
		_ = conn.SetReadDeadline(time.Now().Add(10 * time.Minute))
		chunk, err := readCobanFrame(reader)
		if err != nil {
			if chunk != "" {
				s.logRawPacket(conn.RemoteAddr().String(), chunk, nil, err)
			}
			if err != io.EOF && ctx.Err() == nil {
				log.Printf("read error (%s): %v", currentIMEI, err)
			}
			return
		}

		frame, err := coban.ParseFrame(chunk)
		s.logRawPacket(conn.RemoteAddr().String(), chunk, frame, err)
		if err != nil {
			log.Printf("invalid frame %q: %v", chunk, err)
			continue
		}

		if currentIMEI == "" || currentIMEI != frame.IMEI {
			currentIMEI = frame.IMEI
			s.register(currentIMEI, sess)
			s.publishStatus(ctx, currentIMEI, "online")
			log.Printf("device online (%s) from %s", currentIMEI, conn.RemoteAddr().String())
		}

		if frame.Reply != "" {
			if werr := sess.WriteFrame([]byte(frame.Reply)); werr != nil {
				log.Printf("write reply error (%s): %v", currentIMEI, werr)
				return
			}
		}

		if frame.Type == coban.FrameTypeLogin && s.defaultInterval != "" {
			if cmd, cerr := coban.BuildCommand(frame.IMEI, "set_interval", map[string]any{"interval": s.defaultInterval}); cerr == nil {
				if werr := sess.WriteFrame([]byte(cmd)); werr != nil {
					log.Printf("write auto-interval error (%s): %v", currentIMEI, werr)
					return
				}
				log.Printf("sent auto-interval (%s): %s", currentIMEI, cmd)
			}
		}

		if frame.Type == coban.FrameTypeTelemetry || frame.Type == coban.FrameTypeStatus {
			payload, _ := json.Marshal(frame)
			if xerr := s.rdb.XAdd(ctx, &redis.XAddArgs{
				Stream: StreamTelemetry,
				MaxLen: 100000,
				Approx: true,
				Values: map[string]any{"payload": string(payload)},
			}).Err(); xerr != nil {
				log.Printf("redis xadd telemetry error: %v", xerr)
			}
		}
	}
}

func readCobanFrame(r *bufio.Reader) (string, error) {
	var sb strings.Builder
	for {
		b, err := r.ReadByte()
		if err != nil {
			if sb.Len() > 0 && err == io.EOF {
				return sb.String(), nil
			}
			return sb.String(), err
		}
		if b == ';' || b == '\n' {
			s := strings.TrimSpace(sb.String())
			if s == "" {
				sb.Reset()
				continue
			}
			return s, nil
		}
		if b != '\r' {
			sb.WriteByte(b)
		}
	}
}

func (s *TCPServer) register(imei string, sess *deviceSession) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.sessions[imei] = sess
}

func (s *TCPServer) unregister(imei string, sess *deviceSession) bool {
	s.mu.Lock()
	defer s.mu.Unlock()
	if existing, ok := s.sessions[imei]; ok && existing == sess {
		delete(s.sessions, imei)
		return true
	}
	return false
}

func (s *TCPServer) publishStatus(ctx context.Context, imei, status string) {
	if err := s.rdb.XAdd(ctx, &redis.XAddArgs{
		Stream: StreamStatus,
		MaxLen: 50000,
		Approx: true,
		Values: map[string]any{
			"imei":      imei,
			"status":    status,
			"timestamp": time.Now().UTC().Format(time.RFC3339),
		},
	}).Err(); err != nil {
		log.Printf("redis xadd status error: %v", err)
	}
}

func (s *TCPServer) listenCommands(ctx context.Context) {
	sub := s.rdb.Subscribe(ctx, ChannelCommands)
	defer sub.Close()

	ch := sub.Channel()
	for {
		select {
		case <-ctx.Done():
			return
		case msg, ok := <-ch:
			if !ok {
				return
			}
			var cmd DownlinkCommand
			if err := json.Unmarshal([]byte(msg.Payload), &cmd); err != nil {
				log.Printf("invalid downlink command payload: %v", err)
				continue
			}
			s.deliverCommand(ctx, cmd)
		}
	}
}

func (s *TCPServer) deliverCommand(ctx context.Context, cmd DownlinkCommand) {
	raw := cmd.RawCommand
	if raw == "" {
		var err error
		raw, err = coban.BuildCommand(cmd.IMEI, cmd.CommandType, cmd.Params)
		if err != nil {
			s.publishCommandResult(ctx, cmd.CommandID, cmd.IMEI, "failed", err.Error())
			return
		}
	}

	s.mu.RLock()
	sess, online := s.sessions[cmd.IMEI]
	s.mu.RUnlock()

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

func (s *TCPServer) publishCommandResult(ctx context.Context, commandID int, imei, status, errMsg string) {
	_ = s.rdb.XAdd(ctx, &redis.XAddArgs{
		Stream: StreamCommandResults,
		MaxLen: 50000,
		Approx: true,
		Values: map[string]any{
			"commandId": commandID,
			"imei":      imei,
			"status":    status,
			"errorMsg":  errMsg,
			"timestamp": time.Now().UTC().Format(time.RFC3339),
		},
	}).Err()
}

type rawPacketRecord struct {
	Timestamp string `json:"ts"`
	Remote    string `json:"remote"`
	Raw       string `json:"raw"`
	Hex       string `json:"hex"`
	Parsed    bool   `json:"parsed"`
	Type      string `json:"type,omitempty"`
	IMEI      string `json:"imei,omitempty"`
	GPSValid  bool   `json:"gpsValid,omitempty"`
	Error     string `json:"error,omitempty"`
}

func (s *TCPServer) logRawPacket(remote, raw string, frame *coban.ParsedFrame, parseErr error) {
	if s.rawLogPath == "" {
		return
	}
	rec := rawPacketRecord{
		Timestamp: time.Now().UTC().Format(time.RFC3339Nano),
		Remote:    remote,
		Raw:       raw,
		Hex:       hex.EncodeToString([]byte(raw)),
		Parsed:    parseErr == nil && frame != nil,
	}
	if frame != nil {
		rec.Type = string(frame.Type)
		rec.IMEI = frame.IMEI
		rec.GPSValid = frame.GPSValid
	}
	if parseErr != nil {
		rec.Error = parseErr.Error()
	}

	line, err := json.Marshal(rec)
	if err != nil {
		return
	}

	s.rawLogMu.Lock()
	defer s.rawLogMu.Unlock()

	if dir := filepath.Dir(s.rawLogPath); dir != "" && dir != "." {
		_ = os.MkdirAll(dir, 0o755)
	}
	f, err := os.OpenFile(s.rawLogPath, os.O_CREATE|os.O_WRONLY|os.O_APPEND, 0o644)
	if err != nil {
		log.Printf("raw gps log open error: %v", err)
		return
	}
	defer f.Close()
	_, _ = f.Write(append(line, '\n'))
}
