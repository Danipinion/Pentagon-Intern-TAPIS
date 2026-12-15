package config

import (
	"bufio"
	"os"
	"path/filepath"
	"runtime"
	"strconv"
	"strings"
)

type Config struct {
	AppName              string
	Host                 string
	Port                 string
	AIEngineDir          string
	PythonBin            string
	ModelsDir            string
	RedisURL             string
	CacheTTLSeconds      int
	SearXNGURL           string
	ModelIdleTTLSeconds  int
	MaxPDFBytes          int64
	MaxImageBytes        int64
	MaxVideoBytes        int64
	ScrapeTimeoutSeconds float64
	MaxSearchURLs        int
	CORSOrigins          []string
}

func Load() Config {
	loadDotEnv(".env")
	loadDotEnv(filepath.Join("..", ".env"))
	loadDotEnv(filepath.Join("..", "..", ".env"))
	loadDotEnv(filepath.Join("..", "ai-engine", ".env"))
	loadDotEnv(filepath.Join("..", "..", "ai-engine", ".env"))

	aiDir := envOrDefault("AI_ENGINE_DIR", detectAIEngineDir())
	pyBin := envOrDefault("PYTHON_BIN", detectPythonBin(aiDir))
	modelsDir := envOrDefault("MODELS_DIR", detectModelsDir(aiDir))

	rawOrigins := envOrDefault("CORS_ORIGINS", "https://tapis.danipinion.my.id,http://tapis.danipinion.my.id,http://localhost:3000,http://localhost:5173")
	var origins []string
	for _, item := range strings.Split(rawOrigins, ",") {
		trimmed := strings.TrimSpace(item)
		if trimmed != "" {
			origins = append(origins, trimmed)
		}
	}
	if len(origins) == 0 {
		origins = []string{"*"}
	}

	return Config{
		AppName:              envOrDefault("APP_NAME", "TAPIS Go Backend & AI Engine"),
		Host:                 envOrDefault("HOST", "0.0.0.0"),
		Port:                 envOrDefault("PORT", "8001"),
		AIEngineDir:          aiDir,
		PythonBin:            pyBin,
		ModelsDir:            modelsDir,
		RedisURL:             envOrDefault("REDIS_URL", "redis://localhost:6379/0"),
		CacheTTLSeconds:      envInt("CACHE_TTL_SECONDS", 86400),
		SearXNGURL:           strings.TrimRight(envOrDefault("SEARXNG_URL", "http://localhost:8080"), "/"),
		ModelIdleTTLSeconds:  envInt("MODEL_IDLE_TTL_SECONDS", 300),
		MaxPDFBytes:          10 * 1024 * 1024,
		MaxImageBytes:        15 * 1024 * 1024,
		MaxVideoBytes:        50 * 1024 * 1024,
		ScrapeTimeoutSeconds: envFloat("SCRAPE_TIMEOUT_SECONDS", 3.0),
		MaxSearchURLs:        envInt("MAX_SEARCH_URLS", 3),
		CORSOrigins:          origins,
	}
}

func detectAIEngineDir() string {
	candidates := []string{
		filepath.Join("..", "ai-engine"),
		filepath.Join("apps", "ai-engine"),
		"ai-engine",
		"/app/ai-engine",
	}
	for _, c := range candidates {
		if info, err := os.Stat(c); err == nil && info.IsDir() {
			if abs, err := filepath.Abs(c); err == nil {
				return abs
			}
			return c
		}
	}
	return filepath.Join("..", "ai-engine")
}

func detectModelsDir(aiDir string) string {
	candidates := []string{
		filepath.Join(aiDir, "models"),
		filepath.Join(aiDir, "..", "..", "ai-engine", "models"),
	}
	for _, c := range candidates {
		if info, err := os.Stat(filepath.Join(c, "phishing-embedder")); err == nil && info.IsDir() {
			if abs, err := filepath.Abs(c); err == nil {
				return abs
			}
			return c
		}
	}
	return filepath.Join(aiDir, "models")
}

func detectPythonBin(aiDir string) string {
	legacyAIDir := filepath.Join(aiDir, "..", "..", "ai-engine")
	var candidates []string
	if runtime.GOOS == "windows" {
		candidates = []string{
			filepath.Join(aiDir, ".venv", "Scripts", "python.exe"),
			filepath.Join(legacyAIDir, ".venv", "Scripts", "python.exe"),
			"python.exe",
			"python",
		}
	} else {
		candidates = []string{
			filepath.Join(aiDir, ".venv", "bin", "python"),
			filepath.Join(legacyAIDir, ".venv", "bin", "python"),
			"/opt/venv/bin/python",
			"python3",
			"python",
		}
	}
	for _, c := range candidates {
		if _, err := os.Stat(c); err == nil {
			if abs, err := filepath.Abs(c); err == nil {
				return abs
			}
			return c
		}
	}
	if runtime.GOOS == "windows" {
		return "python"
	}
	return "python3"
}

func loadDotEnv(path string) {
	f, err := os.Open(path)
	if err != nil {
		return
	}
	defer f.Close()

	scanner := bufio.NewScanner(f)
	for scanner.Scan() {
		line := strings.TrimSpace(scanner.Text())
		if line == "" || strings.HasPrefix(line, "#") {
			continue
		}
		idx := strings.IndexByte(line, '=')
		if idx <= 0 {
			continue
		}
		k := strings.TrimSpace(line[:idx])
		v := strings.Trim(strings.TrimSpace(line[idx+1:]), `"'`)
		if k == "MODELS_DIR" || k == "AI_ENGINE_DIR" || k == "PYTHON_BIN" {
			if !filepath.IsAbs(v) {
				v = filepath.Join(filepath.Dir(path), v)
			}
			if abs, err := filepath.Abs(v); err == nil {
				v = abs
			}
		}
		if os.Getenv(k) == "" {
			_ = os.Setenv(k, v)
		}
	}
}

func envOrDefault(key, fallback string) string {
	if v := strings.TrimSpace(os.Getenv(key)); v != "" {
		return v
	}
	return fallback
}

func envInt(key string, fallback int) int {
	if v := strings.TrimSpace(os.Getenv(key)); v != "" {
		if parsed, err := strconv.Atoi(v); err == nil {
			return parsed
		}
	}
	return fallback
}

func envFloat(key string, fallback float64) float64 {
	if v := strings.TrimSpace(os.Getenv(key)); v != "" {
		if parsed, err := strconv.ParseFloat(v, 64); err == nil {
			return parsed
		}
	}
	return fallback
}
