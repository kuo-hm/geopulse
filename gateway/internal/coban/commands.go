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
	case "cut_oil":
		return fmt.Sprintf("**,imei:%s,J;", imei), nil
	case "resume_oil":
		return fmt.Sprintf("**,imei:%s,K;", imei), nil
	case "arm":
		return fmt.Sprintf("**,imei:%s,L;", imei), nil
	case "disarm":
		return fmt.Sprintf("**,imei:%s,M;", imei), nil
	case "locate":
		return fmt.Sprintf("**,imei:%s,B;", imei), nil
	case "clear_alarm":
		return fmt.Sprintf("**,imei:%s,E;", imei), nil
	case "set_interval":
		interval := "30s"
		if params != nil {
			if v, ok := params["interval"].(string); ok && v != "" {
				interval = v
			} else if secs, ok := params["seconds"].(float64); ok && secs > 0 {
				interval = fmt.Sprintf("%03ds", int(secs))
			}
		}
		return fmt.Sprintf("**,imei:%s,C,%s;", imei, interval), nil
	case "set_overspeed":
		speed := 120
		if params != nil {
			if v, ok := params["speedKmh"].(float64); ok && v > 0 {
				speed = int(v)
			}
		}
		return fmt.Sprintf("**,imei:%s,H,%03d;", imei, speed), nil
	case "set_move":
		radius := 200
		if params != nil {
			if v, ok := params["radiusM"].(float64); ok && v > 0 {
				radius = int(v)
			}
		}
		return fmt.Sprintf("**,imei:%s,F,%04d;", imei, radius), nil
	case "set_sleep":
		mode := "time"
		if params != nil {
			if v, ok := params["mode"].(string); ok && v != "" {
				mode = v
			}
		}
		return fmt.Sprintf("**,imei:%s,S,%s;", imei, mode), nil
	default:
		return "", fmt.Errorf("unsupported command type: %s", commandType)
	}
}
