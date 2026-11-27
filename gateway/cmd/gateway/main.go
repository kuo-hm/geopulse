package main

import (
	"bufio"
	"context"
	"log"
	"os"
	"os/signal"
	"strings"
	"syscall"

	"github.com/geopulse/gateway/internal/server"
	"github.com/redis/go-redis/v9"
)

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
			v = strings.TrimSpace(v)
			v = strings.Trim(v, `"'`)
			if k != "" && os.Getenv(k) == "" {
				_ = os.Setenv(k, v)
			}
		}
		_ = f.Close()
	}
}

func main() {
	loadEnvFiles(".env", "../.env")

	tcpPort := os.Getenv("TCP_PORT")
	if tcpPort == "" {
		tcpPort = "5001"
	}
	redisURL := os.Getenv("REDIS_URL")
	if redisURL == "" {
		redisURL = "redis://localhost:6379"
	}

	opts, err := redis.ParseURL(redisURL)
	if err != nil {
		log.Fatalf("invalid REDIS_URL: %v", err)
	}
	rdb := redis.NewClient(opts)

	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	if err := rdb.Ping(ctx).Err(); err != nil {
		log.Printf("warning: initial redis ping failed (will retry on stream ops): %v", err)
	}

	rawLogPath := os.Getenv("RAW_GPS_LOG_FILE")
	if rawLogPath == "" {
		rawLogPath = "logs/raw-gps.jsonl"
	} else if strings.EqualFold(rawLogPath, "off") || strings.EqualFold(rawLogPath, "none") {
		rawLogPath = ""
	}

	defaultInterval := strings.TrimSpace(os.Getenv("COBAN_DEFAULT_INTERVAL"))
	if defaultInterval == "" {
		defaultInterval = "30s"
	} else if strings.EqualFold(defaultInterval, "off") || strings.EqualFold(defaultInterval, "none") {
		defaultInterval = ""
	}

	srv := server.NewTCPServer(":"+tcpPort, rdb, rawLogPath)
	srv.SetDefaultInterval(defaultInterval)
	if rawLogPath != "" {
		log.Printf("Raw GPS packet logging enabled -> %s", rawLogPath)
	}
	if defaultInterval != "" {
		log.Printf("Coban auto-interval on login enabled -> %s", defaultInterval)
	}
	if err := srv.Start(ctx); err != nil {
		log.Fatalf("gateway error: %v", err)
	}
	log.Println("Coban TCP gateway shut down cleanly")
}
