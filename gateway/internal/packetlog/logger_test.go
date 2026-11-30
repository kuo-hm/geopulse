package packetlog

import (
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/geopulse/gateway/internal/coban"
)

func TestLoggerDisabledNoOp(t *testing.T) {
	l := New("", nil)
	if l.Enabled() {
		t.Fatal("expected disabled logger")
	}
	// Must not panic or create files
	l.Log("127.0.0.1:1234", "raw", nil, errors.New("boom"))
}

func TestLoggerWritesJSONL(t *testing.T) {
	path := filepath.Join(t.TempDir(), "nested", "raw-gps.jsonl")
	l := New(path, nil)
	if !l.Enabled() {
		t.Fatal("expected enabled logger")
	}

	frame := &coban.ParsedFrame{
		Type:     coban.FrameTypeTelemetry,
		IMEI:     "123456789012345",
		GPSValid: true,
	}
	l.Log("10.0.0.1:5001", "imei:123456789012345,tracker", frame, nil)
	l.Log("10.0.0.1:5001", "bad", nil, coban.ErrInvalidFrame)

	data, err := os.ReadFile(path)
	if err != nil {
		t.Fatalf("read log file: %v", err)
	}
	lines := strings.Split(strings.TrimSpace(string(data)), "\n")
	if len(lines) != 2 {
		t.Fatalf("expected 2 lines, got %d", len(lines))
	}

	var r1, r2 record
	if err := json.Unmarshal([]byte(lines[0]), &r1); err != nil {
		t.Fatalf("unmarshal line 1: %v", err)
	}
	if !r1.Parsed || r1.IMEI != "123456789012345" || !r1.GPSValid || r1.Type != "telemetry" {
		t.Fatalf("unexpected record 1: %+v", r1)
	}

	if err := json.Unmarshal([]byte(lines[1]), &r2); err != nil {
		t.Fatalf("unmarshal line 2: %v", err)
	}
	if r2.Parsed || r2.Error == "" || r2.Raw != "bad" {
		t.Fatalf("unexpected record 2: %+v", r2)
	}
}
