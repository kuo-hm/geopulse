package packetlog

import (
	"encoding/hex"
	"encoding/json"
	"log/slog"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"

	"github.com/geopulse/gateway/internal/coban"
)

type record struct {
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

// Logger appends raw inbound Coban frames to a JSONL file for diagnostics.
// A Logger created with an empty path is a safe no-op.
type Logger struct {
	path string
	log  *slog.Logger
	mu   sync.Mutex
}

// New creates a raw packet logger writing to path. If path is empty, logging is disabled.
func New(path string, logger *slog.Logger) *Logger {
	if logger == nil {
		logger = slog.Default()
	}
	return &Logger{
		path: strings.TrimSpace(path),
		log:  logger,
	}
}

// Enabled reports whether file logging is active.
func (l *Logger) Enabled() bool {
	return l != nil && l.path != ""
}

// Log writes a single raw packet entry. It is safe for concurrent use and no-ops if disabled.
func (l *Logger) Log(remote, raw string, frame *coban.ParsedFrame, parseErr error) {
	if !l.Enabled() {
		return
	}

	rec := record{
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

	l.mu.Lock()
	defer l.mu.Unlock()

	if dir := filepath.Dir(l.path); dir != "" && dir != "." {
		_ = os.MkdirAll(dir, 0o755)
	}
	f, err := os.OpenFile(l.path, os.O_CREATE|os.O_WRONLY|os.O_APPEND, 0o644)
	if err != nil {
		l.log.Warn("raw gps log open failed", "path", l.path, "err", err)
		return
	}
	defer f.Close()
	_, _ = f.Write(append(line, '\n'))
}
