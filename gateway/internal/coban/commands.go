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
		return fmt.Sprintf("**,imei:%s,A;", imei), nil
	case "locate":
		return fmt.Sprintf("**,imei:%s,B;", imei), nil
	case "set_interval":
		return fmt.Sprintf("**,imei:%s,C,%s;", imei, resolveInterval(params, "30s")), nil
	case "set_multi_tracking":
		interval := resolveInterval(params, "030s")
		count := resolveZeroPaddedInt(params, 5, 3, "count")
		return fmt.Sprintf("**,imei:%s,D,%s,%s;", imei, interval, count), nil
	case "clear_alarm":
		return fmt.Sprintf("**,imei:%s,E;", imei), nil
	case "set_move":
		radius := resolveZeroPaddedInt(params, 200, 4, "radiusM", "radius_m")
		return fmt.Sprintf("**,imei:%s,F,%s;", imei, radius), nil
	case "set_geofence":
		lat1 := resolveString(params, "", "lat1")
		lon1 := resolveString(params, "", "lon1")
		lat2 := resolveString(params, "", "lat2")
		lon2 := resolveString(params, "", "lon2")
		if lat1 == "" || lon1 == "" || lat2 == "" || lon2 == "" {
			return "", fmt.Errorf("set_geofence requires lat1, lon1, lat2, lon2")
		}
		return fmt.Sprintf("**,imei:%s,G,%s,%s,%s,%s;", imei, lat1, lon1, lat2, lon2), nil
	case "set_overspeed":
		speed := resolveZeroPaddedInt(params, 120, 3, "speedKmh", "speed_kmh")
		return fmt.Sprintf("**,imei:%s,H,%s;", imei, speed), nil
	case "set_timezone":
		offset := resolveString(params, "+0", "offset")
		return fmt.Sprintf("**,imei:%s,I,%s;", imei, offset), nil
	case "cut_oil":
		return fmt.Sprintf("**,imei:%s,J;", imei), nil
	case "resume_oil":
		return fmt.Sprintf("**,imei:%s,K;", imei), nil
	case "arm":
		return fmt.Sprintf("**,imei:%s,L;", imei), nil
	case "disarm":
		return fmt.Sprintf("**,imei:%s,M;", imei), nil
	case "switch_sms_mode":
		return fmt.Sprintf("**,imei:%s,N;", imei), nil
	case "set_angle_upload":
		degrees := resolveZeroPaddedInt(params, 30, 3, "degrees")
		return fmt.Sprintf("**,imei:%s,P,%s;", imei, degrees), nil
	case "query_status":
		return fmt.Sprintf("**,imei:%s,Q;", imei), nil
	case "reboot":
		return fmt.Sprintf("**,imei:%s,R;", imei), nil
	case "set_sleep":
		mode := resolveString(params, "time", "mode")
		return fmt.Sprintf("**,imei:%s,S,%s;", imei, mode), nil
	case "set_distance_tracking":
		dist := resolveZeroPaddedInt(params, 500, 4, "distanceM", "distance_m")
		return fmt.Sprintf("**,imei:%s,T,%s;", imei, dist), nil
	case "voice_monitor":
		return fmt.Sprintf("**,imei:%s,U;", imei), nil
	case "low_battery_alarm":
		return fmt.Sprintf("**,imei:%s,V;", imei), nil
	case "set_shock_sensitivity":
		level := resolveString(params, "2", "level")
		return fmt.Sprintf("**,imei:%s,W,%s;", imei, level), nil
	case "cancel_tracking":
		return fmt.Sprintf("**,imei:%s,X;", imei), nil
	case "set_low_voltage_alarm":
		voltage := resolveString(params, "11.5", "voltage")
		return fmt.Sprintf("**,imei:%s,Z,%s;", imei, voltage), nil
	default:
		return "", fmt.Errorf("unsupported command type: %s", commandType)
	}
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
			if strings.TrimSpace(v) != "" {
				return strings.TrimSpace(v)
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
				if strings.TrimSpace(v) != "" {
					return strings.TrimSpace(v)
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
