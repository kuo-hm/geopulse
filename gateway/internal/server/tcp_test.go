package server

import (
	"net"
	"testing"
)

func TestUnregisterOnlyRemovesActiveSession(t *testing.T) {
	srv := NewTCPServer(":0", nil)
	c1a, c1b := net.Pipe()
	defer c1a.Close()
	defer c1b.Close()
	c2a, c2b := net.Pipe()
	defer c2a.Close()
	defer c2b.Close()

	s1 := &deviceSession{conn: c1a}
	s2 := &deviceSession{conn: c2a}

	srv.register("869220042217707", s1)
	// Simulate tracker reconnecting from a new cellular IP before old socket closes
	srv.register("869220042217707", s2)

	if srv.unregister("869220042217707", s1) {
		t.Fatalf("expected stale session unregister to return false")
	}
	if !srv.unregister("869220042217707", s2) {
		t.Fatalf("expected active session unregister to return true")
	}
	if srv.unregister("869220042217707", s2) {
		t.Fatalf("expected second unregister to return false")
	}
}
