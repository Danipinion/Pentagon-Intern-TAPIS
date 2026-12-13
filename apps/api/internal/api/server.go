package api

import (
	"bytes"
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"image"
	_ "image/jpeg"
	_ "image/png"
	"io"
	"net/http"
	"path/filepath"
	"strings"
	"time"

	"tapis-backend/internal/analyzer"
	"tapis-backend/internal/cache"
	"tapis-backend/internal/config"
	"tapis-backend/internal/models"
	"tapis-backend/internal/worker"
)

type Server struct {
	cfg    config.Config
	cache  *cache.HybridCache
	worker *worker.MLWorker
	mux    *http.ServeMux
}

type sseProgressFunc func(stage, message string)

func NewServer(cfg config.Config, hybridCache *cache.HybridCache, mlWorker *worker.MLWorker) *Server {
	s := &Server{
		cfg:    cfg,
		cache:  hybridCache,
		worker: mlWorker,
		mux:    http.NewServeMux(),
	}
	s.mux.HandleFunc("GET /health", s.handleHealth)
	s.mux.HandleFunc("POST /api/v1/analyze", s.handleAnalyze)
	s.mux.HandleFunc("POST /api/v1/analyze/stream", s.handleAnalyzeStream)
	return s
}

func (s *Server) Handler() http.Handler {
	return s.corsMiddleware(s.mux)
}

func (s *Server) corsMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		origin := r.Header.Get("Origin")
		allowOrigin := "*"
		if len(s.cfg.CORSOrigins) > 0 && s.cfg.CORSOrigins[0] != "*" {
			allowOrigin = s.cfg.CORSOrigins[0]
			for _, allowed := range s.cfg.CORSOrigins {
				if allowed == origin {
					allowOrigin = origin
					break
				}
			}
		} else if origin != "" {
			allowOrigin = origin
		}

		w.Header().Set("Access-Control-Allow-Origin", allowOrigin)
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Requested-With")
		w.Header().Set("Access-Control-Allow-Credentials", "true")

		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func (s *Server) handleHealth(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, map[string]any{
		"status":  "ok",
		"service": s.cfg.AppName,
		"runtime": "go",
	})
}

func (s *Server) handleAnalyze(w http.ResponseWriter, r *http.Request) {
	text, urlsRaw, pdfBytes, imgBytes, imgExt, vidBytes, vidExt, err := s.parseMultipartInput(r)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"detail": err.Error()})
		return
	}

	resp, err := s.runPipeline(r.Context(), text, urlsRaw, pdfBytes, imgBytes, imgExt, vidBytes, vidExt, nil)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"detail": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, resp)
}

func (s *Server) handleAnalyzeStream(w http.ResponseWriter, r *http.Request) {
	text, urlsRaw, pdfBytes, imgBytes, imgExt, vidBytes, vidExt, err := s.parseMultipartInput(r)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"detail": err.Error()})
		return
	}

	flusher, ok := w.(http.Flusher)
	if !ok {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"detail": "Streaming unsupported"})
		return
	}

	w.Header().Set("Content-Type", "text/event-stream")
	w.Header().Set("Cache-Control", "no-cache")
	w.Header().Set("Connection", "keep-alive")
	w.Header().Set("X-Accel-Buffering", "no")

	sendEvent := func(stage, message string, data any) {
		payload := map[string]any{
			"stage":   stage,
			"message": message,
		}
		if data != nil {
			payload["data"] = data
		}
		raw, _ := json.Marshal(payload)
		_, _ = fmt.Fprintf(w, "event: %s\ndata: %s\n\n", stage, string(raw))
		flusher.Flush()
	}

	resp, runErr := s.runPipeline(r.Context(), text, urlsRaw, pdfBytes, imgBytes, imgExt, vidBytes, vidExt, func(stage, msg string) {
		sendEvent(stage, msg, nil)
	})
	if runErr != nil {
		sendEvent("error", runErr.Error(), nil)
		return
	}
	sendEvent("complete", "Analisis selesai", resp)
}

func (s *Server) parseMultipartInput(r *http.Request) (string, string, []byte, []byte, string, []byte, string, error) {
	maxTotal := s.cfg.MaxPDFBytes + s.cfg.MaxImageBytes + s.cfg.MaxVideoBytes + (2 * 1024 * 1024)
	r.Body = http.MaxBytesReader(nil, r.Body, maxTotal)

	if err := r.ParseMultipartForm(16 << 20); err != nil {
		return "", "", nil, nil, "", nil, "", fmt.Errorf("gagal membaca form upload: %w", err)
	}

	text := r.FormValue("text")
	urlsRaw := r.FormValue("urls")

	pdfBytes, _, err := readFormFile(r, "pdf_file", s.cfg.MaxPDFBytes, "PDF maksimal 10 MB")
	if err != nil {
		return "", "", nil, nil, "", nil, "", err
	}
	imgBytes, imgName, err := readFormFile(r, "image_file", s.cfg.MaxImageBytes, "Gambar maksimal 15 MB")
	if err != nil {
		return "", "", nil, nil, "", nil, "", err
	}
	vidBytes, vidName, err := readFormFile(r, "video_file", s.cfg.MaxVideoBytes, "Video maksimal 50 MB")
	if err != nil {
		return "", "", nil, nil, "", nil, "", err
	}

	imgExt := filepath.Ext(imgName)
	if imgExt == "" {
		imgExt = ".jpg"
	}
	vidExt := filepath.Ext(vidName)
	if vidExt == "" {
		vidExt = ".mp4"
	}

	return text, urlsRaw, pdfBytes, imgBytes, imgExt, vidBytes, vidExt, nil
}

func readFormFile(r *http.Request, field string, maxBytes int64, limitMsg string) ([]byte, string, error) {
	file, header, err := r.FormFile(field)
	if err != nil {
		return nil, "", nil
	}
	defer file.Close()

	if header.Size > maxBytes {
		return nil, "", fmt.Errorf("%s (%s melebihi batas)", limitMsg, header.Filename)
	}
	data, err := io.ReadAll(io.LimitReader(file, maxBytes+1))
	if err != nil {
		return nil, "", err
	}
	if int64(len(data)) > maxBytes {
		return nil, "", fmt.Errorf("%s (%s melebihi batas)", limitMsg, header.Filename)
	}
	return data, header.Filename, nil
}

func (s *Server) runPipeline(
	ctx context.Context,
	text string,
	urlsRaw string,
	pdfBytes []byte,
	imgBytes []byte,
	imgExt string,
	vidBytes []byte,
	vidExt string,
	notify sseProgressFunc,
) (models.AnalysisResponse, error) {
	startTime := time.Now()
	emit := func(stage, msg string) {
		if notify != nil {
			notify(stage, msg)
		}
	}

	requestID := newUUID()

	emit("ingestion", "Mengekstrak teks mentah, URL, dan komponen media...")
	var combinedTexts []string
	var segments []analyzer.TextSegment
	var collectedURLs []string
	var cacheKeys []string

	if strings.TrimSpace(text) != "" {
		trimmed := strings.TrimSpace(text)
		combinedTexts = append(combinedTexts, trimmed)
		segments = append(segments, analyzer.TextSegment{Source: "user_text", Text: trimmed})
		collectedURLs = append(collectedURLs, analyzer.ExtractURLs(text)...)
		cacheKeys = append(cacheKeys, cache.ComputeTextHash(text))
	}
	if strings.TrimSpace(urlsRaw) != "" {
		collectedURLs = append(collectedURLs, analyzer.ExtractURLs(urlsRaw)...)
		cacheKeys = append(cacheKeys, cache.ComputeTextHash(urlsRaw))
	}
	if len(pdfBytes) > 0 {
		sum := sha256.Sum256(pdfBytes)
		cacheKeys = append(cacheKeys, "pdf:"+hex.EncodeToString(sum[:]))
	}
	if len(imgBytes) > 0 {
		cacheKeys = append(cacheKeys, "phash:"+computeGoImageHash(imgBytes))
	}
	if len(vidBytes) > 0 {
		sum := sha256.Sum256(vidBytes)
		cacheKeys = append(cacheKeys, "vid:"+hex.EncodeToString(sum[:]))
	}

	compositeKey := strings.Join(cacheKeys, ":")
	shortHash := cache.ShortHashLabel(cache.ComputeTextHash(compositeKey))

	if compositeKey != "" {
		var cachedResp models.AnalysisResponse
		if s.cache.Get(compositeKey, &cachedResp) {
			cachedResp.Cached = true
			cachedResp.RequestID = requestID
			cachedResp.LatencySec = analyzerRound2(time.Since(startTime).Seconds())
			return cachedResp, nil
		}
	}

	emit("media_bridge", "Membaca teks gambar (OCR), QR Code, dan transkrip suara...")
	var qrURLs []string
	imgAIProb := 0.0

	hasMedia := len(pdfBytes) > 0 || len(imgBytes) > 0 || len(vidBytes) > 0
	if hasMedia && s.worker != nil {
		if mediaRes, err := s.worker.ExtractMedia(pdfBytes, imgBytes, imgExt, vidBytes, vidExt); err == nil {
			if strings.TrimSpace(mediaRes.PDFText) != "" {
				trimmed := strings.TrimSpace(mediaRes.PDFText)
				combinedTexts = append(combinedTexts, trimmed)
				segments = append(segments, analyzer.TextSegment{Source: "pdf_text", Text: trimmed})
			}
			if strings.TrimSpace(mediaRes.OCRText) != "" {
				trimmed := strings.TrimSpace(mediaRes.OCRText)
				combinedTexts = append(combinedTexts, trimmed)
				segments = append(segments, analyzer.TextSegment{Source: "ocr_text", Text: trimmed})
			}
			if strings.TrimSpace(mediaRes.TranscriptText) != "" {
				trimmed := strings.TrimSpace(mediaRes.TranscriptText)
				combinedTexts = append(combinedTexts, trimmed)
				segments = append(segments, analyzer.TextSegment{Source: "transcript_text", Text: trimmed})
			}
			collectedURLs = append(collectedURLs, mediaRes.PDFURLs...)
			qrURLs = analyzer.UniqueStrings(mediaRes.QRURLs)
			collectedURLs = append(collectedURLs, qrURLs...)
			imgAIProb = mediaRes.ImgAIProb
		}
	}
	if qrURLs == nil {
		qrURLs = []string{}
	}
	collectedURLs = analyzer.UniqueStrings(collectedURLs)
	if collectedURLs == nil {
		collectedURLs = []string{}
	}

	fullRawText := strings.TrimSpace(strings.Join(combinedTexts, "\n"))

	emit("parallel_detection", "Menjalankan deteksi AI, phishing, dan pengelompokan konteks...")
	textAIProb := 0.0
	phishingProb := analyzer.ScoreLexicalPhishing(fullRawText, collectedURLs)

	if s.worker != nil {
		if detRes, err := s.worker.DetectText(fullRawText, collectedURLs); err == nil {
			textAIProb = detRes.TextAIProb
			if detRes.PhishingProb > phishingProb {
				phishingProb = detRes.PhishingProb
			}
		}
	}

	aiProb := textAIProb
	if imgAIProb > aiProb {
		aiProb = imgAIProb
	}

	claims, linguisticAnomaly, contextProfile := analyzer.ExtractCheckworthyClaimsFromSegments(segments, text, 3, s.worker)
	phishingProb = analyzer.ApplyContextToPhishing(phishingProb, contextProfile, collectedURLs)

	var factStatus, keyFinding string
	var sources []models.SourceEvidence

	if phishingProb >= 0.85 {
		factStatus = "Skipped"
		keyFinding = "Terdeteksi indikator kuat phishing atau tautan berbahaya sehingga pencarian fakta dilewati."
		sources = []models.SourceEvidence{}
	} else {
		emit("fact_check", "Mencari sumber berita kredibel dan menguji bukti klaim...")
		factStatus, keyFinding, sources = analyzer.VerifyClaimsOnline(
			ctx,
			claims,
			contextProfile,
			collectedURLs,
			s.cfg.SearXNGURL,
			s.cfg.MaxSearchURLs,
			s.cfg.ScrapeTimeoutSeconds,
			s.worker,
		)
	}

	verdict,
		verdictCategory,
		posScore,
		negScore,
		shortCircuit,
		isGrayZone,
		signals,
		pathways,
		summaryCard,
		grayZoneSteps,
		safeActionHint := analyzer.FuseVerdict(
		aiProb,
		phishingProb,
		linguisticAnomaly,
		factStatus,
		keyFinding,
		claims,
		sources,
		collectedURLs,
		qrURLs,
		contextProfile,
	)

	latencySec := analyzerRound2(time.Since(startTime).Seconds())

	response := models.AnalysisResponse{
		RequestID:        requestID,
		Cached:           false,
		Verdict:          verdict,
		VerdictCategory:  verdictCategory,
		ContextArchetype: contextProfile.Archetype,
		PositiveScore:    posScore,
		NegativeScore:    negScore,
		LatencySec:       latencySec,
		ContentHash:      shortHash,
		ShortCircuit:     shortCircuit,
		IsGrayZone:       isGrayZone,
		Signals:          signals,
		Pathways:         pathways,
		SummaryCard:      summaryCard,
		GrayZoneSteps:    grayZoneSteps,
		SafeActionHint:   safeActionHint,
		ExtractedURLs:    collectedURLs,
		QRURLs:           qrURLs,
	}

	if compositeKey != "" {
		s.cache.Set(compositeKey, response)
	}

	return response, nil
}

func computeGoImageHash(imgBytes []byte) string {
	img, _, err := image.Decode(bytes.NewReader(imgBytes))
	if err != nil {
		sum := sha256.Sum256(imgBytes)
		return hex.EncodeToString(sum[:8])
	}
	bounds := img.Bounds()
	w := bounds.Dx()
	h := bounds.Dy()
	if w <= 0 || h <= 0 {
		sum := sha256.Sum256(imgBytes)
		return hex.EncodeToString(sum[:8])
	}

	var grays [64]uint32
	var total uint32
	for gy := 0; gy < 8; gy++ {
		for gx := 0; gx < 8; gx++ {
			sx := bounds.Min.X + (gx*w)/8
			sy := bounds.Min.Y + (gy*h)/8
			r, g, b, _ := img.At(sx, sy).RGBA()
			lum := (299*r + 587*g + 114*b) / 1000
			grays[gy*8+gx] = lum
			total += lum
		}
	}
	avg := total / 64
	var bits uint64
	for i, lum := range grays {
		if lum >= avg {
			bits |= 1 << uint(i)
		}
	}
	return fmt.Sprintf("%016x", bits)
}

func analyzerRound2(v float64) float64 {
	return float64(int(v*100+0.5)) / 100.0
}

func newUUID() string {
	var b [16]byte
	_, _ = rand.Read(b[:])
	b[6] = (b[6] & 0x0f) | 0x40
	b[8] = (b[8] & 0x3f) | 0x80
	return fmt.Sprintf("%08x-%04x-%04x-%04x-%012x", b[0:4], b[4:6], b[6:8], b[8:10], b[10:16])
}

func writeJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}
