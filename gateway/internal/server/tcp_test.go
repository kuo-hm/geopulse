package server

import (
	"context"
	"io"
	"log/slog"
	"net"
	"sync"
	"testing"
	"time"

	"github.com/geopulse/gateway/internal/bus"
	"github.com/geopulse/gateway/internal/coban"
)

type fakeBus struct {
	mu         sync.Mutex
	telemetry  []*coban.ParsedFrame
	statuses   []string
	cmdResults []bus.CommandResult
	cmdCh      chan bus.DownlinkCommand
}

func newFakeBus() *fakeBus {
	return &fakeBus{
		cmdCh: make(chan bus.DownlinkCommand, 8),
	}
}

func (f *fakeBus) PublishTelemetry(_ context.Context, frame *coban.ParsedFrame) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.telemetry = append(f.telemetry, frame)
	return nil
}

func (f *fakeBus) PublishStatus(_ context.Context, imei, status string) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.statuses = append(f.statuses, imei+":"+status)
	return nil
}

func (f *fakeBus) PublishCommandResult(_ context.Context, res bus.CommandResult) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.cmdResults = append(f.cmdResults, res)
	return nil
}

func (f *fakeBus) SubscribeCommands(_ context.Context) <-chan bus.DownlinkCommand {
	return f.cmdCh
}

func discardLogger() *slog.Logger {
	return slog.New(slog.NewTextHandler(io.Discard, nil))
}

func TestHandleConnLoginAutoIntervalAndTelemetry(t *testing.T) {
	fb := newFakeBus()
	srv := NewTCPServer(Options{
		Addr:            ":0",
		DefaultInterval: "30s",
		Bus:             fb,
		Logger:          discardLogger(),
	})

	serverConn, clientConn := net.Pipe()
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()

	done := make(chan struct{})
	go func() {
		srv.handleConn(ctx, serverConn)
		close(done)
	}()

	// 1. Send login frame -> expect LOAD + auto-interval command.
	if _, err := clientConn.Write([]byte("##,imei:123456789012345,A;")); err != nil {
		t.Fatalf("write login: %v", err)
	}
	buf := make([]byte, 256)
	_ = clientConn.SetReadDeadline(time.Now().Add(2 * time.Second))
	n, err := clientConn.Read(buf)
	if err != nil {
		t.Fatalf("read LOAD: %v", err)
	}
	if string(buf[:n]) != "LOAD" {
		t.Fatalf("expected LOAD, got %q", string(buf[:n]))
	}

	n, err = clientConn.Read(buf)
	if err != nil {
		t.Fatalf("read auto-interval: %v", err)
	}
	if string(buf[:n]) != "**,imei:123456789012345,C,30s;" {
		t.Fatalf("expected auto-interval command, got %q", string(buf[:n]))
	}

	// 2. Send telemetry frame -> expect ON + telemetry published.
	telemetryRaw := "imei:123456789012345,tracker,261127120000,,F,120000.000,A,3334.3860,N,00735.3880,W,20.0,180.5;"
	if _, err := clientConn.Write([]byte(telemetryRaw)); err != nil {
		t.Fatalf("write telemetry: %v", err)
	}
	n, err = clientConn.Read(buf)
	if err != nil {
		t.Fatalf("read ON: %v", err)
	}
	if string(buf[:n]) != "ON" {
		t.Fatalf("expected ON, got %q", string(buf[:n]))
	}

	// 3. Close client and wait for handleConn to publish offline.
	_ = clientConn.Close()
	<-done

	fb.mu.Lock()
	defer fb.mu.Unlock()
	if len(fb.telemetry) != 1 || fb.telemetry[0].IMEI != "123456789012345" {
		t.Fatalf("expected 1 telemetry frame, got %+v", fb.telemetry)
	}
	if len(fb.statuses) != 2 || fb.statuses[0] != "123456789012345:online" || fb.statuses[1] != "123456789012345:offline" {
		t.Fatalf("unexpected statuses: %v", fb.statuses)
	}
}

func TestDeliverCommandStates(t *testing.T) {
	fb := newFakeBus()
	srv := NewTCPServer(Options{
		Addr:   ":0",
		Bus:    fb,
		Logger: discardLogger(),
	})
	ctx := context.Background()

	// Offline device -> pending
	srv.deliverCommand(ctx, bus.DownlinkCommand{
		CommandID:   1,
		IMEI:        "123456789012345",
		CommandType: "locate",
	})

	// Invalid command -> failed
	srv.deliverCommand(ctx, bus.DownlinkCommand{
		CommandID:   2,
		IMEI:        "123456789012345",
		CommandType: "does_not_exist",
	})

	// Online device -> sent + written to socket
	serverConn, clientConn := net.Pipe()
	defer serverConn.Close()
	defer clientConn.Close()

	srv.sessions.Register("123456789012345", NewDeviceSession(serverConn))

	readDone := make(chan string, 1)
	go func() {
		buf := make([]byte, 128)
		n, _ := clientConn.Read(buf)
		readDone <- string(buf[:n])
	}()

	srv.deliverCommand(ctx, bus.DownlinkCommand{
		CommandID:   3,
		IMEI:        "123456789012345",
		CommandType: "locate",
	})

	if got := <-readDone; got != "**,imei:123456789012345,B;" {
		t.Fatalf("expected locate frame on socket, got %q", got)
	}

	fb.mu.Lock()
	defer fb.mu.Unlock()
	if len(fb.cmdResults) != 3 {
		t.Fatalf("expected 3 command results, got %d", len(fb.cmdResults))
	}
	if fb.cmdResults[0].Status != "pending" || fb.cmdResults[1].Status != "failed" || fb.cmdResults[2].Status != "sent" {
		t.Fatalf("unexpected command result statuses: %+v", fb.cmdResults)
	}
}
