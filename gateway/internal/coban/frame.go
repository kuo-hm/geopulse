package coban

import (
	"errors"
	"time"
)

// FrameType classifies an inbound Coban GPS103 frame.
type FrameType string

const (
	FrameTypeLogin     FrameType = "login"
	FrameTypeHeartbeat FrameType = "heartbeat"
	FrameTypeStatus    FrameType = "status"
	FrameTypeTelemetry FrameType = "telemetry"
)

// ErrInvalidFrame is returned when a raw TCP frame cannot be parsed as Coban GPS103.
var ErrInvalidFrame = errors.New("invalid coban frame")

// ParsedFrame holds the normalized fields extracted from a Coban GPS103 frame.
type ParsedFrame struct {
	Type             FrameType `json:"type"`
	IMEI             string    `json:"imei"`
	Reply            string    `json:"-"`
	Keyword          string    `json:"keyword,omitempty"`
	Alarm            string    `json:"alarm,omitempty"`
	CommandAck       string    `json:"commandAck,omitempty"`
	GPSValid         bool      `json:"gpsValid"`
	Lat              float64   `json:"lat"`
	Lon              float64   `json:"lon"`
	SpeedKmh         float64   `json:"speedKmh"`
	Course           float64   `json:"course"`
	Altitude         float64   `json:"altitude"`
	AccOn            *bool     `json:"accOn,omitempty"`
	BatteryPct       *int      `json:"batteryPct,omitempty"`
	ExternalVoltageV *float64  `json:"externalVoltageV,omitempty"`
	ExternalPower    *bool     `json:"externalPower,omitempty"`
	FuelPct          *float64  `json:"fuelPct,omitempty"`
	RecordedAt       time.Time `json:"recordedAt"`
	RawPayload       string    `json:"rawPayload"`
}

// Standard Coban GPS103 CSV field positions for "imei:<IMEI>,<keyword>,..." frames.
const (
	fieldIMEI       = 0
	fieldKeyword    = 1
	fieldTimestamp  = 2
	fieldPhoneOrBat = 3
	fieldFixFlag    = 4
	fieldAVFlag     = 6
	fieldLat        = 7
	fieldLatHemi    = 8
	fieldLon        = 9
	fieldLonHemi    = 10
	fieldSpeed      = 11
	fieldCourse     = 12
	fieldAltitude   = 13
	fieldACC        = 14
)

func isValidIMEI(s string) bool {
	if len(s) < 10 || len(s) > 20 {
		return false
	}
	for _, r := range s {
		if r < '0' || r > '9' {
			return false
		}
	}
	return true
}

func ptr[T any](v T) *T {
	return &v
}
