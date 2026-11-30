package server

import (
	"net"
	"sync"
	"time"
)

const writeTimeout = 10 * time.Second

// DeviceSession wraps a tracker TCP connection with serialized writes.
type DeviceSession struct {
	conn    net.Conn
	writeMu sync.Mutex
}

// NewDeviceSession creates a DeviceSession for conn.
func NewDeviceSession(conn net.Conn) *DeviceSession {
	return &DeviceSession{conn: conn}
}

// WriteFrame writes data to the device socket with a bounded write deadline.
func (ds *DeviceSession) WriteFrame(data []byte) error {
	ds.writeMu.Lock()
	defer ds.writeMu.Unlock()
	_ = ds.conn.SetWriteDeadline(time.Now().Add(writeTimeout))
	_, err := ds.conn.Write(data)
	return err
}

// Close closes the underlying connection.
func (ds *DeviceSession) Close() error {
	return ds.conn.Close()
}

// SessionRegistry tracks the active DeviceSession for each online IMEI.
type SessionRegistry struct {
	mu       sync.RWMutex
	sessions map[string]*DeviceSession
}

// NewSessionRegistry creates an empty SessionRegistry.
func NewSessionRegistry() *SessionRegistry {
	return &SessionRegistry{
		sessions: make(map[string]*DeviceSession),
	}
}

// Register binds imei to sess, replacing any previous session for that IMEI.
func (r *SessionRegistry) Register(imei string, sess *DeviceSession) {
	r.mu.Lock()
	defer r.mu.Unlock()
	r.sessions[imei] = sess
}

// Unregister removes imei only if sess is still the active session.
// Returns true if the session was removed.
func (r *SessionRegistry) Unregister(imei string, sess *DeviceSession) bool {
	r.mu.Lock()
	defer r.mu.Unlock()
	if existing, ok := r.sessions[imei]; ok && existing == sess {
		delete(r.sessions, imei)
		return true
	}
	return false
}

// Get returns the active session for imei, if online.
func (r *SessionRegistry) Get(imei string) (*DeviceSession, bool) {
	r.mu.RLock()
	defer r.mu.RUnlock()
	sess, ok := r.sessions[imei]
	return sess, ok
}

// CloseAll closes every active session and clears the registry.
func (r *SessionRegistry) CloseAll() {
	r.mu.Lock()
	active := make([]*DeviceSession, 0, len(r.sessions))
	for imei, sess := range r.sessions {
		active = append(active, sess)
		delete(r.sessions, imei)
	}
	r.mu.Unlock()

	for _, sess := range active {
		_ = sess.Close()
	}
}
