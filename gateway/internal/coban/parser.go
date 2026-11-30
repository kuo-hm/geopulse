package coban

import (
	"math"
	"strconv"
	"strings"
	"time"
)

const (
	knotsToKmh              = 1.852
	minExternalVoltageV     = 4.0
	maxExternalVoltageV     = 80.0
	externalPowerThresholdV = 6.0
)

// ParseFrame parses a single Coban GPS103 frame (with or without trailing semicolon).
func ParseFrame(raw string) (*ParsedFrame, error) {
	cleaned := strings.TrimSpace(strings.TrimSuffix(strings.TrimSpace(raw), ";"))
	if cleaned == "" {
		return nil, ErrInvalidFrame
	}

	switch {
	case strings.HasPrefix(cleaned, "##,imei:"):
		return parseLoginFrame(cleaned)
	case isValidIMEI(cleaned):
		return &ParsedFrame{
			Type:       FrameTypeHeartbeat,
			IMEI:       cleaned,
			Reply:      "ON",
			RecordedAt: time.Now().UTC(),
			RawPayload: cleaned,
		}, nil
	case strings.HasPrefix(cleaned, "imei:"):
		return parseTelemetryFrame(cleaned)
	default:
		return nil, ErrInvalidFrame
	}
}

func parseLoginFrame(cleaned string) (*ParsedFrame, error) {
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

func parseTelemetryFrame(cleaned string) (*ParsedFrame, error) {
	parts := strings.Split(cleaned, ",")
	if len(parts) < 2 {
		return nil, ErrInvalidFrame
	}
	imei := strings.TrimPrefix(parts[fieldIMEI], "imei:")
	if !isValidIMEI(imei) {
		return nil, ErrInvalidFrame
	}

	keyword := strings.ToLower(strings.TrimSpace(parts[fieldKeyword]))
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

	parseTimestamp(parts, frame)
	parseBatteryPct(parts, frame)
	parseGPSFields(parts, frame)
	parseMotionAndACC(parts, frame)
	parseOptionalSensors(parts, frame)
	applyDerivedPowerState(frame)

	return frame, nil
}

func parseTimestamp(parts []string, frame *ParsedFrame) {
	if len(parts) <= fieldTimestamp || len(parts[fieldTimestamp]) != 12 {
		return
	}
	if t, err := time.Parse("060102150405", parts[fieldTimestamp]); err == nil {
		frame.RecordedAt = t.UTC()
	}
}

// Some Coban variants (e.g. GPS103/311) send battery percentage like "100%" in parts[3] instead of phone.
func parseBatteryPct(parts []string, frame *ParsedFrame) {
	if len(parts) <= fieldPhoneOrBat {
		return
	}
	p := strings.TrimSpace(parts[fieldPhoneOrBat])
	if !strings.HasSuffix(p, "%") {
		return
	}
	if pct, err := strconv.ParseFloat(strings.TrimSuffix(p, "%"), 64); err == nil && pct >= 0 && pct <= 100 {
		frame.BatteryPct = ptr(int(math.Round(pct)))
	}
}

func parseGPSFields(parts []string, frame *ParsedFrame) {
	if len(parts) <= fieldLonHemi {
		return
	}
	fixFlag := strings.ToUpper(strings.TrimSpace(parts[fieldFixFlag]))
	avFlag := strings.ToUpper(strings.TrimSpace(parts[fieldAVFlag]))
	frame.GPSValid = (fixFlag == "F" || fixFlag == "") && avFlag == "A"

	if lat, err := parseNMEACoord(parts[fieldLat], parts[fieldLatHemi]); err == nil {
		frame.Lat = lat
	}
	if lon, err := parseNMEACoord(parts[fieldLon], parts[fieldLonHemi]); err == nil {
		frame.Lon = lon
	}
}

func parseMotionAndACC(parts []string, frame *ParsedFrame) {
	if len(parts) > fieldSpeed && parts[fieldSpeed] != "" {
		if knots, err := strconv.ParseFloat(strings.TrimSpace(parts[fieldSpeed]), 64); err == nil {
			frame.SpeedKmh = math.Round(knots*knotsToKmh*100) / 100
		}
	}
	if len(parts) > fieldCourse && parts[fieldCourse] != "" {
		if course, err := strconv.ParseFloat(strings.TrimSpace(parts[fieldCourse]), 64); err == nil {
			frame.Course = course
		}
	}
	if len(parts) > fieldAltitude && parts[fieldAltitude] != "" {
		if alt, err := strconv.ParseFloat(strings.TrimSpace(parts[fieldAltitude]), 64); err == nil {
			frame.Altitude = alt
		}
	}
	if len(parts) > fieldACC && parts[fieldACC] != "" {
		accStr := strings.TrimSpace(parts[fieldACC])
		switch {
		case accStr == "1" || strings.EqualFold(accStr, "on"):
			frame.AccOn = ptr(true)
		case accStr == "0" || strings.EqualFold(accStr, "off"):
			frame.AccOn = ptr(false)
		}
	}
}

// parseOptionalSensors scans trailing tokens (starting at fieldAltitude) for fuel % and external voltage.
func parseOptionalSensors(parts []string, frame *ParsedFrame) {
	if len(parts) <= fieldAltitude {
		return
	}
	for _, p := range parts[fieldAltitude:] {
		lp := strings.ToLower(strings.TrimSpace(p))
		if strings.HasPrefix(lp, "fuel:") {
			valStr := strings.TrimSuffix(strings.TrimPrefix(lp, "fuel:"), "%")
			if fuel, err := strconv.ParseFloat(valStr, 64); err == nil && fuel >= 0 && fuel <= 100 {
				frame.FuelPct = ptr(fuel)
			}
			continue
		}
		if v, ok := parseExternalVoltageToken(lp); ok {
			frame.ExternalVoltageV = ptr(v)
		}
	}
}

func applyDerivedPowerState(frame *ParsedFrame) {
	switch frame.Alarm {
	case "acc_on":
		frame.AccOn = ptr(true)
	case "acc_off":
		frame.AccOn = ptr(false)
	}

	if frame.Alarm == "power_cut" {
		frame.ExternalPower = ptr(false)
	} else if (frame.AccOn != nil && *frame.AccOn) || (frame.ExternalVoltageV != nil && *frame.ExternalVoltageV >= externalPowerThresholdV) {
		frame.ExternalPower = ptr(true)
	}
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
	if err != nil || v < minExternalVoltageV || v > maxExternalVoltageV {
		return 0, false
	}
	return math.Round(v*100) / 100, true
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
