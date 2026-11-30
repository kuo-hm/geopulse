package coban

import (
	"errors"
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

func TestParseInvalidFrames(t *testing.T) {
	cases := []string{
		"",
		"   ;  ",
		"12345", // too short for IMEI
		"##,imei:bad,A;",
		"imei:123456789012345",
		"imei:bad,tracker;",
		"unknown_prefix,foo,bar;",
	}
	for _, raw := range cases {
		if _, err := ParseFrame(raw); !errors.Is(err, ErrInvalidFrame) {
			t.Fatalf("ParseFrame(%q): expected ErrInvalidFrame, got %v", raw, err)
		}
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
