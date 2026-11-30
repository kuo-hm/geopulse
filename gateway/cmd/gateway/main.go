package main

import (
	"context"
	"log/slog"
	"os"
	"os/signal"
	"syscall"

	"github.com/geopulse/gateway/internal/bus"
	"github.com/geopulse/gateway/internal/config"
	"github.com/geopulse/gateway/internal/packetlog"
	"github.com/geopulse/gateway/internal/server"
)

func main() {
	logger := slog.New(slog.NewTextHandler(os.Stdout, nil))
	cfg := config.Load(".env", "../.env")

	eventBus, err := bus.NewRedisBus(cfg.RedisURL, logger)
	if err != nil {
		logger.Error("redis setup failed", "err", err)
		os.Exit(1)
	}
	defer func() { _ = eventBus.Close() }()

	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	if err := eventBus.Ping(ctx); err != nil {
		logger.Warn("initial redis ping failed (will retry on stream ops)", "err", err)
	}

	pktLog := packetlog.New(cfg.RawGPSLogFile, logger)
	if pktLog.Enabled() {
		logger.Info("raw gps packet logging enabled", "path", cfg.RawGPSLogFile)
	}
	if cfg.DefaultInterval != "" {
		logger.Info("coban auto-interval on login enabled", "interval", cfg.DefaultInterval)
	}

	srv := server.NewTCPServer(server.Options{
		Addr:            ":" + cfg.TCPPort,
		DefaultInterval: cfg.DefaultInterval,
		Bus:             eventBus,
		PacketLog:       pktLog,
		Logger:          logger,
	})

	if err := srv.Start(ctx); err != nil {
		logger.Error("gateway error", "err", err)
		os.Exit(1)
	}
	logger.Info("coban tcp gateway shut down cleanly")
}
