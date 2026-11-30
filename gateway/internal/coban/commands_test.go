package coban

import "testing"

func TestBuildCommands(t *testing.T) {
	cases := []struct {
		name   string
		params map[string]any
		want   string
	}{
		{"reset_factory", nil, "**,imei:123456789012345,A;"},
		{"locate", nil, "**,imei:123456789012345,B;"},
		{"set_interval", map[string]any{"seconds": float64(30)}, "**,imei:123456789012345,C,030s;"},
		{"set_multi_tracking", map[string]any{"interval": "030s", "count": float64(5)}, "**,imei:123456789012345,D,030s,005;"},
		{"clear_alarm", nil, "**,imei:123456789012345,E;"},
		{"set_move", map[string]any{"radiusM": float64(200)}, "**,imei:123456789012345,F,0200;"},
		{"set_geofence", map[string]any{"lat1": "3401.2345N", "lon1": "00650.1234W", "lat2": "3402.2345N", "lon2": "00649.1234W"}, "**,imei:123456789012345,G,3401.2345N,00650.1234W,3402.2345N,00649.1234W;"},
		{"set_overspeed", map[string]any{"speedKmh": float64(110)}, "**,imei:123456789012345,H,110;"},
		{"set_timezone", map[string]any{"offset": "+1"}, "**,imei:123456789012345,I,+1;"},
		{"cut_oil", nil, "**,imei:123456789012345,J;"},
		{"resume_oil", nil, "**,imei:123456789012345,K;"},
		{"arm", nil, "**,imei:123456789012345,L;"},
		{"disarm", nil, "**,imei:123456789012345,M;"},
		{"switch_sms_mode", nil, "**,imei:123456789012345,N;"},
		{"set_angle_upload", map[string]any{"degrees": float64(30)}, "**,imei:123456789012345,P,030;"},
		{"query_status", nil, "**,imei:123456789012345,Q;"},
		{"reboot", nil, "**,imei:123456789012345,R;"},
		{"set_sleep", map[string]any{"mode": "1"}, "**,imei:123456789012345,S,1;"},
		{"set_distance_tracking", map[string]any{"distanceM": float64(500)}, "**,imei:123456789012345,T,0500;"},
		{"voice_monitor", nil, "**,imei:123456789012345,U;"},
		{"low_battery_alarm", nil, "**,imei:123456789012345,V;"},
		{"set_shock_sensitivity", map[string]any{"level": "2"}, "**,imei:123456789012345,W,2;"},
		{"cancel_tracking", nil, "**,imei:123456789012345,X;"},
		{"set_low_voltage_alarm", map[string]any{"voltage": "11.5"}, "**,imei:123456789012345,Z,11.5;"},
	}
	for _, tc := range cases {
		got, err := BuildCommand("123456789012345", tc.name, tc.params)
		if err != nil || got != tc.want {
			t.Fatalf("%s: expected %q, got %q err=%v", tc.name, tc.want, got, err)
		}
	}
}

func TestBuildCommandErrors(t *testing.T) {
	if _, err := BuildCommand("invalid", "locate", nil); err == nil {
		t.Fatal("expected error for invalid IMEI")
	}
	if _, err := BuildCommand("123456789012345", "unknown_cmd", nil); err == nil {
		t.Fatal("expected error for unsupported command")
	}
	if _, err := BuildCommand("123456789012345", "set_geofence", map[string]any{"lat1": "1"}); err == nil {
		t.Fatal("expected error for incomplete geofence params")
	}
}
