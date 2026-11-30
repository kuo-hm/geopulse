package config

import (
	"bufio"
	"os"
	"strings"
)

const (
	defaultTCPPort    = "5001"
	defaultRedisURL   = "redis://localhost:6379"
	defaultRawLogFile = "logs/raw-gps.jsonl"
)

// Config holds runtime configuration for the Coban TCP gateway.
type Config struct {
	TCPPort         string
	RedisURL        string
	RawGPSLogFile   string // empty when disabled ("off" / "none")
	DefaultInterval string // empty when disabled ("off" / "none")
}

// Load reads optional .env files (without overriding existing OS env vars)
// and returns the resolved gateway configuration.
func Load(envFiles ...string) Config {
	loadEnvFiles(envFiles...)

	tcpPort := strings.TrimSpace(os.Getenv("TCP_PORT"))
	if tcpPort == "" {
		tcpPort = defaultTCPPort
	}

	redisURL := strings.TrimSpace(os.Getenv("REDIS_URL"))
	if redisURL == "" {
		redisURL = defaultRedisURL
	}

	rawLogPath := strings.TrimSpace(os.Getenv("RAW_GPS_LOG_FILE"))
	if rawLogPath == "" {
		rawLogPath = defaultRawLogFile
	} else if isDisabled(rawLogPath) {
		rawLogPath = ""
	}

	defaultInterval := strings.TrimSpace(os.Getenv("COBAN_DEFAULT_INTERVAL"))
	if isDisabled(defaultInterval) {
		defaultInterval = ""
	}

	return Config{
		TCPPort:         tcpPort,
		RedisURL:        redisURL,
		RawGPSLogFile:   rawLogPath,
		DefaultInterval: defaultInterval,
	}
}

func isDisabled(v string) bool {
	return strings.EqualFold(v, "off") || strings.EqualFold(v, "none")
}

func loadEnvFiles(paths ...string) {
	for _, p := range paths {
		f, err := os.Open(p)
		if err != nil {
			continue
		}
		scanner := bufio.NewScanner(f)
		for scanner.Scan() {
			line := strings.TrimSpace(scanner.Text())
			if line == "" || strings.HasPrefix(line, "#") {
				continue
			}
			k, v, ok := strings.Cut(line, "=")
			if !ok {
				continue
			}
			k = strings.TrimSpace(k)
			v = strings.Trim(strings.TrimSpace(v), `"'`)
			if k != "" && os.Getenv(k) == "" {
				_ = os.Setenv(k, v)
			}
		}
		_ = f.Close()
	}
}
