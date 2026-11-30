package coban

import (
	"fmt"
	"strings"
)

// BuildCommand constructs a Coban GPS103 GPRS downlink command frame.
func BuildCommand(imei, commandType string, params map[string]any) (string, error) {
	if !isValidIMEI(imei) {
		return "", fmt.Errorf("invalid imei: %s", imei)
	}

	switch strings.ToLower(commandType) {
	case "reset_factory":
		return formatCommand(imei, "A"), nil
	case "locate":
		return formatCommand(imei, "B"), nil
	case "set_interval":
		return formatCommand(imei, "C", resolveInterval(params, "30s")), nil
	case "set_multi_tracking":
		interval := resolveInterval(params, "030s")
		count := resolveZeroPaddedInt(params, 5, 3, "count")
		return formatCommand(imei, "D", interval, count), nil
	case "clear_alarm":
		return formatCommand(imei, "E"), nil
	case "set_move":
		return formatCommand(imei, "F", resolveZeroPaddedInt(params, 200, 4, "radiusM", "radius_m")), nil
	case "set_geofence":
		lat1 := resolveString(params, "", "lat1")
		lon1 := resolveString(params, "", "lon1")
		lat2 := resolveString(params, "", "lat2")
		lon2 := resolveString(params, "", "lon2")
		if lat1 == "" || lon1 == "" || lat2 == "" || lon2 == "" {
			return "", fmt.Errorf("set_geofence requires lat1, lon1, lat2, lon2")
		}
		return formatCommand(imei, "G", lat1, lon1, lat2, lon2), nil
	case "set_overspeed":
		return formatCommand(imei, "H", resolveZeroPaddedInt(params, 120, 3, "speedKmh", "speed_kmh")), nil
	case "set_timezone":
		return formatCommand(imei, "I", resolveString(params, "+0", "offset")), nil
	case "cut_oil":
		return formatCommand(imei, "J"), nil
	case "resume_oil":
		return formatCommand(imei, "K"), nil
	case "arm":
		return formatCommand(imei, "L"), nil
	case "disarm":
		return formatCommand(imei, "M"), nil
	case "switch_sms_mode":
		return formatCommand(imei, "N"), nil
	case "set_angle_upload":
		return formatCommand(imei, "P", resolveZeroPaddedInt(params, 30, 3, "degrees")), nil
	case "query_status":
		return formatCommand(imei, "Q"), nil
	case "reboot":
		return formatCommand(imei, "R"), nil
	case "set_sleep":
		return formatCommand(imei, "S", resolveString(params, "time", "mode")), nil
	case "set_distance_tracking":
		return formatCommand(imei, "T", resolveZeroPaddedInt(params, 500, 4, "distanceM", "distance_m")), nil
	case "voice_monitor":
		return formatCommand(imei, "U"), nil
	case "low_battery_alarm":
		return formatCommand(imei, "V"), nil
	case "set_shock_sensitivity":
		return formatCommand(imei, "W", resolveString(params, "2", "level")), nil
	case "cancel_tracking":
		return formatCommand(imei, "X"), nil
	case "set_low_voltage_alarm":
		return formatCommand(imei, "Z", resolveString(params, "11.5", "voltage")), nil
	default:
		return "", fmt.Errorf("unsupported command type: %s", commandType)
	}
}

func formatCommand(imei, code string, args ...string) string {
	if len(args) == 0 {
		return fmt.Sprintf("**,imei:%s,%s;", imei, code)
	}
	return fmt.Sprintf("**,imei:%s,%s,%s;", imei, code, strings.Join(args, ","))
}

func resolveInterval(params map[string]any, fallback string) string {
	if params == nil {
		return fallback
	}
	if v, ok := params["interval"].(string); ok && v != "" {
		return v
	}
	if secs, ok := params["seconds"].(float64); ok && secs > 0 {
		return fmt.Sprintf("%03ds", int(secs))
	}
	return fallback
}

func resolveString(params map[string]any, fallback string, keys ...string) string {
	if params == nil {
		return fallback
	}
	for _, k := range keys {
		switch v := params[k].(type) {
		case string:
			if trimmed := strings.TrimSpace(v); trimmed != "" {
				return trimmed
			}
		case float64:
			return fmt.Sprintf("%g", v)
		case int:
			return fmt.Sprintf("%d", v)
		}
	}
	return fallback
}

func resolveZeroPaddedInt(params map[string]any, fallback, width int, keys ...string) string {
	if params != nil {
		for _, k := range keys {
			switch v := params[k].(type) {
			case string:
				if trimmed := strings.TrimSpace(v); trimmed != "" {
					return trimmed
				}
			case float64:
				if v >= 0 {
					return fmt.Sprintf("%0*d", width, int(v))
				}
			case int:
				if v >= 0 {
					return fmt.Sprintf("%0*d", width, v)
				}
			}
		}
	}
	return fmt.Sprintf("%0*d", width, fallback)
}
