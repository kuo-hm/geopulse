package coban

import (
	"math"
	"testing"
)

func TestParseLoginFrame(t *testing.T) {
	f, err := ParseFrame("##,imei:123456789012345,A;")
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if f.Type != FrameTypeLogin || f.IMEI != "123456789012345" || f.Reply != "LOAD" {
		t.Fatalf("unexpected frame: %+v", f)
	}
}

func TestParseHeartbeatFrame(t *testing.T) {
	f, err := ParseFrame("123456789012345;")
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if f.Type != FrameTypeHeartbeat || f.IMEI != "123456789012345" || f.Reply != "ON" {
		t.Fatalf("unexpected frame: %+v", f)
	}
}

func TestParseTelemetryAndAlarms(t *testing.T) {
	raw := "imei:123456789012345,tracker,261127120000,,F,120000.000,A,3334.3860,N,00735.3880,W,20.0,180.5,45.0,1,fuel:68.5;"
	f, err := ParseFrame(raw)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if f.Type != FrameTypeTelemetry || !f.GPSValid || f.Reply != "ON" {
		t.Fatalf("unexpected telemetry meta: %+v", f)
	}
	if math.Abs(f.Lat-33.5731) > 0.0001 || math.Abs(f.Lon-(-7.5898)) > 0.0001 {
		t.Fatalf("unexpected coords: lat=%v lon=%v", f.Lat, f.Lon)
	}
	if math.Abs(f.SpeedKmh-37.04) > 0.01 {
		t.Fatalf("unexpected speed: %v", f.SpeedKmh)
	}
	if f.AccOn == nil || !*f.AccOn {
		t.Fatalf("expected accOn=true")
	}
	if f.FuelPct == nil || *f.FuelPct != 68.5 {
		t.Fatalf("expected fuelPct=68.5, got %v", f.FuelPct)
	}

	sosRaw := "imei:123456789012345,help me,261127120005,,F,120005.000,A,3334.3860,N,00735.3880,W,0,0;"
	sos, err := ParseFrame(sosRaw)
	if err != nil || sos.Alarm != "sos" {
		t.Fatalf("expected sos alarm, got %+v err=%v", sos, err)
	}

	kt, err := ParseFrame("imei:869220042217707,kt,261127171947,100%,F,171947.000,A,3357.59522,N,00651.82311,W,,,,0,0,,,;")
	if err != nil || kt.CommandAck != "resume_oil" || kt.Alarm != "" {
		t.Fatalf("expected resume_oil ack, got %+v err=%v", kt, err)
	}
	mt, err := ParseFrame("imei:869220042217707,mt,261127171951,100%,F,171951.000,A,3357.59522,N,00651.82311,W,,,,0,0,,,;")
	if err != nil || mt.CommandAck != "disarm" || mt.Alarm != "" {
		t.Fatalf("expected disarm ack, got %+v err=%v", mt, err)
	}
}

func TestParseStatusFrame(t *testing.T) {
	raw := "imei:869220042217707,status,1,120,7200,1,90,0.00,1,0,1,0,1,1,1,0,123456,120,15,0,2,0;"
	f, err := ParseFrame(raw)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if f.Type != FrameTypeStatus || f.IMEI != "869220042217707" || f.Reply != "ON" || f.Alarm != "" {
		t.Fatalf("unexpected status frame: %+v", f)
	}
}

func TestParseBatteryPctFrame(t *testing.T) {
	raw := "imei:869220042217707,tracker,261127162538,100%,F,162538.000,A,3357.59522,N,00651.82311,W,,,,0,0,,,;"
	f, err := ParseFrame(raw)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if f.BatteryPct == nil || *f.BatteryPct != 100 {
		t.Fatalf("expected batteryPct=100, got %v", f.BatteryPct)
	}
	if !f.GPSValid || f.AccOn == nil || *f.AccOn {
		t.Fatalf("unexpected telemetry fields: %+v", f)
	}
	if f.ExternalVoltageV != nil || f.ExternalPower != nil {
		t.Fatalf("expected nil external voltage/power when absent, got %v / %v", f.ExternalVoltageV, f.ExternalPower)
	}
}

func TestParseExternalVoltageAndPowerCut(t *testing.T) {
	rawV := "imei:869220042217707,tracker,261127162538,100%,F,162538.000,A,3357.59522,N,00651.82311,W,0,0,0,0,12.6V;"
	fv, err := ParseFrame(rawV)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if fv.BatteryPct == nil || *fv.BatteryPct != 100 {
		t.Fatalf("expected internal batteryPct=100, got %v", fv.BatteryPct)
	}
	if fv.ExternalVoltageV == nil || *fv.ExternalVoltageV != 12.6 {
		t.Fatalf("expected externalVoltageV=12.6, got %v", fv.ExternalVoltageV)
	}
	if fv.ExternalPower == nil || !*fv.ExternalPower {
		t.Fatalf("expected externalPower=true, got %v", fv.ExternalPower)
	}

	rawExt := "imei:869220042217707,tracker,261127162538,95%,F,162538.000,A,3357.59522,N,00651.82311,W,0,0,0,0,ext:13.8;"
	fe, err := ParseFrame(rawExt)
	if err != nil || fe.ExternalVoltageV == nil || *fe.ExternalVoltageV != 13.8 {
		t.Fatalf("expected externalVoltageV=13.8, got %+v err=%v", fe, err)
	}

	rawCut := "imei:869220042217707,ac alarm,261127162538,100%,F,162538.000,A,3357.59522,N,00651.82311,W,0,0,0,0;"
	fc, err := ParseFrame(rawCut)
	if err != nil || fc.Alarm != "power_cut" || fc.ExternalPower == nil || *fc.ExternalPower {
		t.Fatalf("expected power_cut with externalPower=false, got %+v err=%v", fc, err)
	}
}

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
