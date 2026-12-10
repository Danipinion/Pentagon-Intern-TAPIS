package cache

import (
	"bufio"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"net"
	"net/url"
	"strconv"
	"strings"
	"sync"
	"time"
)

type memoryEntry struct {
	data      []byte
	expiresAt time.Time
}

type HybridCache struct {
	mu          sync.RWMutex
	mem         map[string]memoryEntry
	ttl         time.Duration
	redisAddr   string
	redisActive bool
}

func NewHybridCache(redisURL string, ttlSeconds int) *HybridCache {
	c := &HybridCache{
		mem: make(map[string]memoryEntry),
		ttl: time.Duration(ttlSeconds) * time.Second,
	}
	if parsed, err := url.Parse(redisURL); err == nil && parsed.Host != "" {
		c.redisAddr = parsed.Host
		if !strings.Contains(c.redisAddr, ":") {
			c.redisAddr += ":6379"
		}
		if c.pingRedis() {
			c.redisActive = true
		}
	}
	return c
}

func ComputeTextHash(text string) string {
	normalized := strings.Join(strings.Fields(strings.ToLower(strings.TrimSpace(text))), " ")
	sum := sha256.Sum256([]byte(normalized))
	return hex.EncodeToString(sum[:])
}

func ShortHashLabel(rawHash string) string {
	clean := strings.TrimPrefix(rawHash, "sha256:")
	clean = strings.TrimPrefix(clean, "phash:")
	if len(clean) >= 8 {
		return fmt.Sprintf("sha256:%s...%s", clean[:4], clean[len(clean)-4:])
	}
	return "sha256:" + clean
}

func (c *HybridCache) Get(key string, out any) bool {
	fullKey := "tapis:v1:" + key
	if c.redisActive {
		if raw, ok := c.redisGet(fullKey); ok {
			if json.Unmarshal(raw, out) == nil {
				return true
			}
		}
	}

	c.mu.RLock()
	entry, ok := c.mem[fullKey]
	c.mu.RUnlock()
	if !ok {
		return false
	}
	if time.Now().After(entry.expiresAt) {
		c.mu.Lock()
		delete(c.mem, fullKey)
		c.mu.Unlock()
		return false
	}
	return json.Unmarshal(entry.data, out) == nil
}

func (c *HybridCache) Set(key string, val any) {
	raw, err := json.Marshal(val)
	if err != nil {
		return
	}
	fullKey := "tapis:v1:" + key
	if c.redisActive {
		c.redisSetEx(fullKey, int(c.ttl.Seconds()), raw)
	}

	c.mu.Lock()
	if len(c.mem) > 512 {
		now := time.Now()
		for k, v := range c.mem {
			if now.After(v.expiresAt) {
				delete(c.mem, k)
			}
		}
	}
	c.mem[fullKey] = memoryEntry{
		data:      raw,
		expiresAt: time.Now().Add(c.ttl),
	}
	c.mu.Unlock()
}

func (c *HybridCache) pingRedis() bool {
	conn, err := net.DialTimeout("tcp", c.redisAddr, 300*time.Millisecond)
	if err != nil {
		return false
	}
	defer conn.Close()
	_ = conn.SetDeadline(time.Now().Add(300 * time.Millisecond))
	_, _ = conn.Write([]byte("*1\r\n$4\r\nPING\r\n"))
	buf := make([]byte, 32)
	n, err := conn.Read(buf)
	return err == nil && strings.Contains(string(buf[:n]), "PONG")
}

func (c *HybridCache) redisGet(key string) ([]byte, bool) {
	conn, err := net.DialTimeout("tcp", c.redisAddr, 300*time.Millisecond)
	if err != nil {
		c.redisActive = false
		return nil, false
	}
	defer conn.Close()
	_ = conn.SetDeadline(time.Now().Add(500 * time.Millisecond))

	cmd := fmt.Sprintf("*2\r\n$3\r\nGET\r\n$%d\r\n%s\r\n", len(key), key)
	if _, err := conn.Write([]byte(cmd)); err != nil {
		return nil, false
	}
	reader := bufio.NewReader(conn)
	header, err := reader.ReadString('\n')
	if err != nil || !strings.HasPrefix(header, "$") {
		return nil, false
	}
	size, err := strconv.Atoi(strings.TrimSpace(header[1:]))
	if err != nil || size <= 0 {
		return nil, false
	}
	payload := make([]byte, size+2)
	if _, err := reader.Read(payload); err != nil {
		return nil, false
	}
	return payload[:size], true
}

func (c *HybridCache) redisSetEx(key string, ttlSec int, val []byte) {
	conn, err := net.DialTimeout("tcp", c.redisAddr, 300*time.Millisecond)
	if err != nil {
		c.redisActive = false
		return
	}
	defer conn.Close()
	_ = conn.SetDeadline(time.Now().Add(500 * time.Millisecond))

	ttlStr := strconv.Itoa(ttlSec)
	cmd := fmt.Sprintf(
		"*4\r\n$5\r\nSETEX\r\n$%d\r\n%s\r\n$%d\r\n%s\r\n$%d\r\n%s\r\n",
		len(key), key,
		len(ttlStr), ttlStr,
		len(val), string(val),
	)
	_, _ = conn.Write([]byte(cmd))
}
