package bus

import (
	"context"
	"encoding/json"
	"fmt"
	"log/slog"
	"time"

	"github.com/geopulse/gateway/internal/coban"
	"github.com/redis/go-redis/v9"
)

const (
	StreamTelemetry      = "gps:telemetry"
	StreamStatus         = "gps:status"
	StreamCommandResults = "gps:command_results"
	ChannelCommands      = "gps:commands"

	telemetryMaxLen     = 100000
	statusMaxLen        = 50000
	commandResultMaxLen = 50000
)

// DownlinkCommand represents a command published by the backend for a connected tracker.
type DownlinkCommand struct {
	CommandID   int            `json:"commandId"`
	IMEI        string         `json:"imei"`
	CommandType string         `json:"commandType"`
	Params      map[string]any `json:"params,omitempty"`
	RawCommand  string         `json:"rawCommand,omitempty"`
}

// CommandResult reports delivery outcome for a DownlinkCommand.
type CommandResult struct {
	CommandID int
	IMEI      string
	Status    string // "sent", "pending", "failed"
	ErrorMsg  string
}

// RedisBus publishes gateway events to Redis Streams and receives downlink commands via Pub/Sub.
type RedisBus struct {
	client *redis.Client
	log    *slog.Logger
}

// NewRedisBus parses redisURL and returns a configured RedisBus.
func NewRedisBus(redisURL string, logger *slog.Logger) (*RedisBus, error) {
	opts, err := redis.ParseURL(redisURL)
	if err != nil {
		return nil, fmt.Errorf("invalid redis url: %w", err)
	}
	if logger == nil {
		logger = slog.Default()
	}
	return &RedisBus{
		client: redis.NewClient(opts),
		log:    logger,
	}, nil
}

// Ping checks connectivity to Redis.
func (b *RedisBus) Ping(ctx context.Context) error {
	return b.client.Ping(ctx).Err()
}

// Close closes the underlying Redis client.
func (b *RedisBus) Close() error {
	return b.client.Close()
}

// PublishTelemetry appends a parsed telemetry or status frame to StreamTelemetry.
func (b *RedisBus) PublishTelemetry(ctx context.Context, frame *coban.ParsedFrame) error {
	payload, err := json.Marshal(frame)
	if err != nil {
		return fmt.Errorf("marshal telemetry: %w", err)
	}
	return b.client.XAdd(ctx, &redis.XAddArgs{
		Stream: StreamTelemetry,
		MaxLen: telemetryMaxLen,
		Approx: true,
		Values: map[string]any{"payload": string(payload)},
	}).Err()
}

// PublishStatus appends an online/offline device transition to StreamStatus.
func (b *RedisBus) PublishStatus(ctx context.Context, imei, status string) error {
	return b.client.XAdd(ctx, &redis.XAddArgs{
		Stream: StreamStatus,
		MaxLen: statusMaxLen,
		Approx: true,
		Values: map[string]any{
			"imei":      imei,
			"status":    status,
			"timestamp": time.Now().UTC().Format(time.RFC3339),
		},
	}).Err()
}

// PublishCommandResult appends a downlink delivery status to StreamCommandResults.
func (b *RedisBus) PublishCommandResult(ctx context.Context, res CommandResult) error {
	return b.client.XAdd(ctx, &redis.XAddArgs{
		Stream: StreamCommandResults,
		MaxLen: commandResultMaxLen,
		Approx: true,
		Values: map[string]any{
			"commandId": res.CommandID,
			"imei":      res.IMEI,
			"status":    res.Status,
			"errorMsg":  res.ErrorMsg,
			"timestamp": time.Now().UTC().Format(time.RFC3339),
		},
	}).Err()
}

// SubscribeCommands listens on ChannelCommands and emits decoded DownlinkCommands
// until ctx is canceled or the subscription closes.
func (b *RedisBus) SubscribeCommands(ctx context.Context) <-chan DownlinkCommand {
	out := make(chan DownlinkCommand)
	sub := b.client.Subscribe(ctx, ChannelCommands)

	go func() {
		defer close(out)
		defer func() { _ = sub.Close() }()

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
					b.log.Warn("invalid downlink command payload", "err", err)
					continue
				}
				select {
				case out <- cmd:
				case <-ctx.Done():
					return
				}
			}
		}
	}()

	return out
}
