package config

import (
	"os"
	"path/filepath"
	"testing"
)

func clearGatewayEnv(t *testing.T) {
	t.Helper()
	for _, k := range []string{"TCP_PORT", "REDIS_URL", "RAW_GPS_LOG_FILE", "COBAN_DEFAULT_INTERVAL"} {
		t.Setenv(k, "")
		_ = os.Unsetenv(k)
	}
}

func TestLoadDefaults(t *testing.T) {
	clearGatewayEnv(t)

	cfg := Load()
	if cfg.TCPPort != "5001" {
		t.Fatalf("expected TCPPort=5001, got %q", cfg.TCPPort)
	}
	if cfg.RedisURL != "redis://localhost:6379" {
		t.Fatalf("expected default RedisURL, got %q", cfg.RedisURL)
	}
	if cfg.RawGPSLogFile != "logs/raw-gps.jsonl" {
		t.Fatalf("expected default RawGPSLogFile, got %q", cfg.RawGPSLogFile)
	}
	if cfg.DefaultInterval != "" {
		t.Fatalf("expected empty DefaultInterval, got %q", cfg.DefaultInterval)
	}
}

func TestLoadEnvFileAndOSPrecedence(t *testing.T) {
	clearGatewayEnv(t)

	dir := t.TempDir()
	envPath := filepath.Join(dir, ".env")
	content := "# comment\nTCP_PORT=6001\nREDIS_URL=\"redis://redis:6379/1\"\nCOBAN_DEFAULT_INTERVAL=30s\n"
	if err := os.WriteFile(envPath, []byte(content), 0o600); err != nil {
		t.Fatalf("write env file: %v", err)
	}

	// OS env must take precedence over .env file
	t.Setenv("TCP_PORT", "7001")

	cfg := Load(envPath)
	if cfg.TCPPort != "7001" {
		t.Fatalf("expected OS TCP_PORT=7001, got %q", cfg.TCPPort)
	}
	if cfg.RedisURL != "redis://redis:6379/1" {
		t.Fatalf("expected RedisURL from .env, got %q", cfg.RedisURL)
	}
	if cfg.DefaultInterval != "30s" {
		t.Fatalf("expected DefaultInterval=30s, got %q", cfg.DefaultInterval)
	}
}

func TestLoadDisabledToggles(t *testing.T) {
	clearGatewayEnv(t)
	t.Setenv("RAW_GPS_LOG_FILE", "OFF")
	t.Setenv("COBAN_DEFAULT_INTERVAL", "none")

	cfg := Load()
	if cfg.RawGPSLogFile != "" {
		t.Fatalf("expected RawGPSLogFile disabled, got %q", cfg.RawGPSLogFile)
	}
	if cfg.DefaultInterval != "" {
		t.Fatalf("expected DefaultInterval disabled, got %q", cfg.DefaultInterval)
	}
}
