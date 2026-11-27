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

func TestBuildCommands(t *testing.T) {
	cmd, err := BuildCommand("123456789012345", "cut_oil", nil)
	if err != nil || cmd != "**,imei:123456789012345,J;" {
		t.Fatalf("unexpected cut_oil cmd: %s err=%v", cmd, err)
	}
	cmd2, err := BuildCommand("123456789012345", "set_overspeed", map[string]any{"speedKmh": float64(110)})
	if err != nil || cmd2 != "**,imei:123456789012345,H,110;" {
		t.Fatalf("unexpected overspeed cmd: %s err=%v", cmd2, err)
	}
}
