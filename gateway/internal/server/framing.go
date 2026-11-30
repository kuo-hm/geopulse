package server

import (
	"bufio"
	"errors"
	"io"
	"strings"
)

const maxFrameBytes = 4096

// ErrFrameTooLong is returned when an inbound frame exceeds maxFrameBytes without a delimiter.
var ErrFrameTooLong = errors.New("coban frame exceeds maximum length")

// readCobanFrame reads a single Coban frame delimited by ';' or '\n',
// stripping '\r' and skipping empty frames.
func readCobanFrame(r *bufio.Reader) (string, error) {
	var sb strings.Builder
	for {
		b, err := r.ReadByte()
		if err != nil {
			if sb.Len() > 0 && err == io.EOF {
				return sb.String(), nil
			}
			return sb.String(), err
		}
		if b == ';' || b == '\n' {
			s := strings.TrimSpace(sb.String())
			if s == "" {
				sb.Reset()
				continue
			}
			return s, nil
		}
		if b != '\r' {
			if sb.Len() >= maxFrameBytes {
				return sb.String(), ErrFrameTooLong
			}
			sb.WriteByte(b)
		}
	}
}
