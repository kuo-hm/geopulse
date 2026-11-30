package server

import (
	"bufio"
	"errors"
	"io"
	"strings"
	"testing"
)

func TestReadCobanFrame(t *testing.T) {
	input := "\r\n ; ##,imei:123456789012345,A;\r\n123456789012345\nimei:123456789012345,tracker"
	r := bufio.NewReader(strings.NewReader(input))

	want := []string{
		"##,imei:123456789012345,A",
		"123456789012345",
		"imei:123456789012345,tracker",
	}
	for i, w := range want {
		got, err := readCobanFrame(r)
		if err != nil {
			t.Fatalf("frame %d: unexpected err: %v", i, err)
		}
		if got != w {
			t.Fatalf("frame %d: want %q, got %q", i, w, got)
		}
	}

	if _, err := readCobanFrame(r); !errors.Is(err, io.EOF) {
		t.Fatalf("expected EOF after last frame, got %v", err)
	}
}

func TestReadCobanFrameTooLong(t *testing.T) {
	oversized := strings.Repeat("a", maxFrameBytes+10) + ";"
	r := bufio.NewReader(strings.NewReader(oversized))

	if _, err := readCobanFrame(r); !errors.Is(err, ErrFrameTooLong) {
		t.Fatalf("expected ErrFrameTooLong, got %v", err)
	}
}
