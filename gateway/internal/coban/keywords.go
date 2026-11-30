package coban

// alarmKeywords maps Coban telemetry alarm keywords to normalized alarm names.
var alarmKeywords = map[string]string{
	"help me":      "sos",
	"sos":          "sos",
	"ac alarm":     "power_cut",
	"power off":    "power_cut",
	"power_off":    "power_cut",
	"sensor alarm": "vibration",
	"vibration":    "vibration",
	"shock":        "vibration",
	"move":         "move",
	"door alarm":   "door",
	"door":         "door",
	"low battery":  "low_battery",
	"low_battery":  "low_battery",
	"stockade":     "device_geofence",
	"speed":        "overspeed",
	"acc on":       "acc_on",
	"acc off":      "acc_off",
}

// commandAckKeywords maps Coban downlink acknowledgment keywords to command types.
var commandAckKeywords = map[string]string{
	"stop":    "cut_oil",
	"cut oil": "cut_oil",
	"j":       "cut_oil",
	"jt":      "cut_oil",
	"resume":  "resume_oil",
	"k":       "resume_oil",
	"kt":      "resume_oil",
	"arm":     "arm",
	"l":       "arm",
	"lt":      "arm",
	"disarm":  "disarm",
	"m":       "disarm",
	"mt":      "disarm",
	"ct":      "set_interval",
	"et":      "clear_alarm",
	"ft":      "set_move",
	"gt":      "set_geofence",
	"ht":      "set_overspeed",
	"it":      "set_timezone",
	"pt":      "set_angle_upload",
	"rt":      "reboot",
	"st":      "set_sleep",
	"tt":      "set_distance_tracking",
	"ut":      "voice_monitor",
	"vt":      "low_battery_alarm",
	"wt":      "set_shock_sensitivity",
	"xt":      "cancel_tracking",
	"zt":      "set_low_voltage_alarm",
}

func mapKeyword(keyword string) (alarm string, cmdAck string) {
	switch keyword {
	case "tracker", "dt":
		return "", ""
	}
	if a, ok := alarmKeywords[keyword]; ok {
		return a, ""
	}
	if ack, ok := commandAckKeywords[keyword]; ok {
		return "", ack
	}
	return keyword, ""
}
