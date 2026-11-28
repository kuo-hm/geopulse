package coban

import (
	"errors"
	"math"
	"strconv"
	"strings"
	"time"
)

type FrameType string

const (
	FrameTypeLogin     FrameType = "login"
	FrameTypeHeartbeat FrameType = "heartbeat"
	FrameTypeStatus    FrameType = "status"
	FrameTypeTelemetry FrameType = "telemetry"
)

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

var ErrInvalidFrame = errors.New("invalid coban frame")

// ParseFrame parses a single Coban GPS103 frame (without trailing semicolon).
func ParseFrame(raw string) (*ParsedFrame, error) {
	cleaned := strings.TrimSpace(raw)
	cleaned = strings.TrimSuffix(cleaned, ";")
	cleaned = strings.TrimSpace(cleaned)
	if cleaned == "" {
		return nil, ErrInvalidFrame
	}

	// 1. Login: ##,imei:123456789012345,A
	if strings.HasPrefix(cleaned, "##,imei:") {
		parts := strings.Split(cleaned, ",")
		if len(parts) < 2 {
			return nil, ErrInvalidFrame
		}
		imei := strings.TrimPrefix(parts[1], "imei:")
		if !isValidIMEI(imei) {
			return nil, ErrInvalidFrame
		}
		return &ParsedFrame{
			Type:       FrameTypeLogin,
			IMEI:       imei,
			Reply:      "LOAD",
			RecordedAt: time.Now().UTC(),
			RawPayload: cleaned,
		}, nil
	}

	// 2. Heartbeat: 123456789012345
	if isValidIMEI(cleaned) {
		return &ParsedFrame{
			Type:       FrameTypeHeartbeat,
			IMEI:       cleaned,
			Reply:      "ON",
			RecordedAt: time.Now().UTC(),
			RawPayload: cleaned,
		}, nil
	}

	// 3. Telemetry / Alarm: imei:<IMEI>,<keyword>,...
	if strings.HasPrefix(cleaned, "imei:") {
		parts := strings.Split(cleaned, ",")
		if len(parts) < 2 {
			return nil, ErrInvalidFrame
		}
		imei := strings.TrimPrefix(parts[0], "imei:")
		if !isValidIMEI(imei) {
			return nil, ErrInvalidFrame
		}

		keyword := strings.ToLower(strings.TrimSpace(parts[1]))
		if keyword == "status" {
			return &ParsedFrame{
				Type:       FrameTypeStatus,
				IMEI:       imei,
				Reply:      "ON",
				Keyword:    keyword,
				RecordedAt: time.Now().UTC(),
				RawPayload: cleaned,
			}, nil
		}
		alarm, cmdAck := mapKeyword(keyword)

		frame := &ParsedFrame{
			Type:       FrameTypeTelemetry,
			IMEI:       imei,
			Reply:      "ON",
			Keyword:    keyword,
			Alarm:      alarm,
			CommandAck: cmdAck,
			RecordedAt: time.Now().UTC(),
			RawPayload: cleaned,
		}

		if len(parts) > 2 && len(parts[2]) == 12 {
			if t, err := time.Parse("060102150405", parts[2]); err == nil {
				frame.RecordedAt = t.UTC()
			}
		}

		// Some Coban variants (e.g. GPS103/311) send battery percentage like "100%" in parts[3] instead of phone.
		if len(parts) > 3 {
			p3 := strings.TrimSpace(parts[3])
			if strings.HasSuffix(p3, "%") {
				if pct, err := strconv.ParseFloat(strings.TrimSuffix(p3, "%"), 64); err == nil && pct >= 0 && pct <= 100 {
					v := int(math.Round(pct))
					frame.BatteryPct = &v
				}
			}
		}

		// Standard Coban GPS103 fields:
		// [0]=imei:<IMEI>, [1]=keyword, [2]=YYMMDDHHMMSS, [3]=phone,
		// [4]=F/L, [5]=HHMMSS.sss, [6]=A/V, [7]=lat, [8]=N/S, [9]=lon, [10]=E/W,
		// [11]=speed(knots), [12]=course, [13]=altitude(opt), [14]=acc(opt), ...
		if len(parts) >= 11 {
			fixFlag := strings.ToUpper(strings.TrimSpace(parts[4]))
			avFlag := strings.ToUpper(strings.TrimSpace(parts[6]))
			frame.GPSValid = (fixFlag == "F" || fixFlag == "") && avFlag == "A"

			if lat, err := parseNMEACoord(parts[7], parts[8]); err == nil {
				frame.Lat = lat
			}
			if lon, err := parseNMEACoord(parts[9], parts[10]); err == nil {
				frame.Lon = lon
			}
		}

		if len(parts) >= 12 && parts[11] != "" {
			if knots, err := strconv.ParseFloat(strings.TrimSpace(parts[11]), 64); err == nil {
				frame.SpeedKmh = math.Round(knots*1.852*100) / 100
			}
		}
		if len(parts) >= 13 && parts[12] != "" {
			if course, err := strconv.ParseFloat(strings.TrimSpace(parts[12]), 64); err == nil {
				frame.Course = course
			}
		}
		if len(parts) >= 14 && parts[13] != "" {
			if alt, err := strconv.ParseFloat(strings.TrimSpace(parts[13]), 64); err == nil {
				frame.Altitude = alt
			}
		}
		if len(parts) >= 15 && parts[14] != "" {
			accStr := strings.TrimSpace(parts[14])
			if accStr == "1" || strings.EqualFold(accStr, "on") {
				v := true
				frame.AccOn = &v
			} else if accStr == "0" || strings.EqualFold(accStr, "off") {
				v := false
				frame.AccOn = &v
			}
		}
		// Optional hardware fuel % and external vehicle voltage (e.g. "fuel:72.5", "v:12.6", "ext:12.6", "12.6V")
		for _, p := range parts[13:] {
			lp := strings.ToLower(strings.TrimSpace(p))
			if strings.HasPrefix(lp, "fuel:") {
				valStr := strings.TrimSuffix(strings.TrimPrefix(lp, "fuel:"), "%")
				if fuel, err := strconv.ParseFloat(valStr, 64); err == nil && fuel >= 0 && fuel <= 100 {
					frame.FuelPct = &fuel
				}
				continue
			}
			if v, ok := parseExternalVoltageToken(lp); ok {
				frame.ExternalVoltageV = &v
			}
		}

		if alarm == "acc_on" {
			v := true
			frame.AccOn = &v
		} else if alarm == "acc_off" {
			v := false
			frame.AccOn = &v
		}

		if alarm == "power_cut" {
			v := false
			frame.ExternalPower = &v
		} else if (frame.AccOn != nil && *frame.AccOn) || (frame.ExternalVoltageV != nil && *frame.ExternalVoltageV >= 6.0) {
			v := true
			frame.ExternalPower = &v
		}

		return frame, nil
	}

	return nil, ErrInvalidFrame
}

func parseExternalVoltageToken(lp string) (float64, bool) {
	var raw string
	switch {
	case strings.HasPrefix(lp, "v:"):
		raw = strings.TrimSuffix(strings.TrimPrefix(lp, "v:"), "v")
	case strings.HasPrefix(lp, "vol:"):
		raw = strings.TrimSuffix(strings.TrimPrefix(lp, "vol:"), "v")
	case strings.HasPrefix(lp, "ext:"):
		raw = strings.TrimSuffix(strings.TrimPrefix(lp, "ext:"), "v")
	case strings.HasPrefix(lp, "bat:"):
		raw = strings.TrimSuffix(strings.TrimPrefix(lp, "bat:"), "v")
	case strings.HasSuffix(lp, "v") && len(lp) > 1:
		raw = strings.TrimSuffix(lp, "v")
	default:
		return 0, false
	}
	v, err := strconv.ParseFloat(strings.TrimSpace(raw), 64)
	if err != nil || v < 4.0 || v > 80.0 {
		return 0, false
	}
	return math.Round(v*100) / 100, true
}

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

func parseNMEACoord(raw, hemi string) (float64, error) {
	raw = strings.TrimSpace(raw)
	hemi = strings.ToUpper(strings.TrimSpace(hemi))
	if raw == "" || (hemi != "N" && hemi != "S" && hemi != "E" && hemi != "W") {
		return 0, ErrInvalidFrame
	}
	val, err := strconv.ParseFloat(raw, 64)
	if err != nil {
		return 0, err
	}
	deg := math.Floor(val / 100)
	mins := val - deg*100
	decimal := deg + mins/60.0
	if hemi == "S" || hemi == "W" {
		decimal = -decimal
	}
	return math.Round(decimal*1e6) / 1e6, nil
}

func mapKeyword(keyword string) (alarm string, cmdAck string) {
	switch keyword {
	case "tracker", "dt":
		return "", ""
	case "help me", "sos":
		return "sos", ""
	case "ac alarm", "power off", "power_off":
		return "power_cut", ""
	case "sensor alarm", "vibration", "shock":
		return "vibration", ""
	case "move":
		return "move", ""
	case "door alarm", "door":
		return "door", ""
	case "low battery", "low_battery":
		return "low_battery", ""
	case "stockade":
		return "device_geofence", ""
	case "speed":
		return "overspeed", ""
	case "acc on":
		return "acc_on", ""
	case "acc off":
		return "acc_off", ""
	case "stop", "cut oil", "j", "jt":
		return "", "cut_oil"
	case "resume", "k", "kt":
		return "", "resume_oil"
	case "arm", "l", "lt":
		return "", "arm"
	case "disarm", "m", "mt":
		return "", "disarm"
	case "ct":
		return "", "set_interval"
	case "et":
		return "", "clear_alarm"
	case "ft":
		return "", "set_move"
	case "gt":
		return "", "set_geofence"
	case "ht":
		return "", "set_overspeed"
	case "it":
		return "", "set_timezone"
	case "pt":
		return "", "set_angle_upload"
	case "rt":
		return "", "reboot"
	case "st":
		return "", "set_sleep"
	case "tt":
		return "", "set_distance_tracking"
	case "ut":
		return "", "voice_monitor"
	case "vt":
		return "", "low_battery_alarm"
	case "wt":
		return "", "set_shock_sensitivity"
	case "xt":
		return "", "cancel_tracking"
	case "zt":
		return "", "set_low_voltage_alarm"
	default:
		return keyword, ""
	}
}
