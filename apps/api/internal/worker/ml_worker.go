package worker

import (
	"bufio"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"os"
	"os/exec"
	"path/filepath"
	"sync"
	"sync/atomic"
	"time"
)

type MLWorker struct {
	mu          sync.Mutex
	cmd         *exec.Cmd
	stdin       io.WriteCloser
	stdout      *bufio.Scanner
	aiEngineDir string
	pythonBin   string
	modelsDir   string
	idleTTL     time.Duration
	lastUsed    time.Time
	nextID      atomic.Uint64
	stopCh      chan struct{}
}

type MediaExtractResult struct {
	PDFText        string   `json:"pdf_text"`
	PDFURLs        []string `json:"pdf_urls"`
	QRURLs         []string `json:"qr_urls"`
	OCRText        string   `json:"ocr_text"`
	TranscriptText string   `json:"transcript_text"`
	ImgAIProb      float64  `json:"img_ai_prob"`
	PHash          string   `json:"phash"`
}

type TextDetectResult struct {
	TextAIProb   float64 `json:"text_ai_prob"`
	PhishingProb float64 `json:"phishing_prob"`
}

type NLIPair struct {
	Premise    string `json:"premise"`
	Hypothesis string `json:"hypothesis"`
}

type NLIResult struct {
	Stance string  `json:"stance"`
	Score  float64 `json:"score"`
}

func NewMLWorker(aiEngineDir, pythonBin, modelsDir string, idleTTLSeconds int) *MLWorker {
	w := &MLWorker{
		aiEngineDir: aiEngineDir,
		pythonBin:   pythonBin,
		modelsDir:   modelsDir,
		idleTTL:     time.Duration(idleTTLSeconds) * time.Second,
		stopCh:      make(chan struct{}),
	}
	go w.hibernationLoop()
	return w
}

func (w *MLWorker) WarmupAsync() {
	go func() {
		start := time.Now()
		if err := w.call(map[string]any{"cmd": "warmup"}, nil); err != nil {
			log.Printf("[MLWorker] background warmup skipped: %v", err)
			return
		}
		log.Printf("[MLWorker] ONNX models pre-warmed in %.2fs", time.Since(start).Seconds())
	}()
}

func (w *MLWorker) Close() {
	close(w.stopCh)
	w.mu.Lock()
	defer w.mu.Unlock()
	w.killLocked()
}

func (w *MLWorker) hibernationLoop() {
	ticker := time.NewTicker(30 * time.Second)
	defer ticker.Stop()
	for {
		select {
		case <-w.stopCh:
			return
		case <-ticker.C:
			w.mu.Lock()
			if w.cmd != nil && time.Since(w.lastUsed) > w.idleTTL {
				w.killLocked()
			}
			w.mu.Unlock()
		}
	}
}

func (w *MLWorker) killLocked() {
	if w.stdin != nil {
		_ = w.stdin.Close()
		w.stdin = nil
	}
	if w.cmd != nil && w.cmd.Process != nil {
		_ = w.cmd.Process.Kill()
		_ = w.cmd.Wait()
	}
	w.cmd = nil
	w.stdout = nil
}

func (w *MLWorker) ensureStartedLocked() error {
	if w.cmd != nil && w.cmd.Process != nil {
		return nil
	}
	workerScript := filepath.Join(w.aiEngineDir, "worker.py")
	if _, err := os.Stat(workerScript); err != nil {
		return fmt.Errorf("worker.py not found at %s: %w", workerScript, err)
	}

	cmd := exec.Command(w.pythonBin, "-u", "worker.py")
	cmd.Dir = w.aiEngineDir
	cmd.Env = append(
		os.Environ(),
		"PYTHONUNBUFFERED=1",
		"TOKENIZERS_PARALLELISM=false",
		"OMP_NUM_THREADS=2",
		"MODELS_DIR="+w.modelsDir,
		"HF_HOME="+filepath.Join(w.aiEngineDir, ".cache", "huggingface"),
	)
	cmd.Stderr = os.Stderr

	stdin, err := cmd.StdinPipe()
	if err != nil {
		return err
	}
	stdoutPipe, err := cmd.StdoutPipe()
	if err != nil {
		return err
	}
	if err := cmd.Start(); err != nil {
		return err
	}

	scanner := bufio.NewScanner(stdoutPipe)
	scanner.Buffer(make([]byte, 64*1024), 16*1024*1024)

	w.cmd = cmd
	w.stdin = stdin
	w.stdout = scanner
	w.lastUsed = time.Now()
	return nil
}

func (w *MLWorker) call(payload map[string]any, out any) error {
	w.mu.Lock()
	defer w.mu.Unlock()

	if err := w.ensureStartedLocked(); err != nil {
		return err
	}

	reqID := w.nextID.Add(1)
	payload["id"] = reqID

	rawReq, err := json.Marshal(payload)
	if err != nil {
		return err
	}
	rawReq = append(rawReq, '\n')

	if _, err := w.stdin.Write(rawReq); err != nil {
		w.killLocked()
		return err
	}

	if !w.stdout.Scan() {
		scanErr := w.stdout.Err()
		w.killLocked()
		if scanErr != nil {
			return scanErr
		}
		return errors.New("ml worker closed stdout unexpectedly")
	}

	w.lastUsed = time.Now()
	line := w.stdout.Bytes()

	var envelope struct {
		OK    bool   `json:"ok"`
		Error string `json:"error"`
	}
	if err := json.Unmarshal(line, &envelope); err != nil {
		return err
	}
	if !envelope.OK {
		return errors.New(envelope.Error)
	}
	if out != nil {
		return json.Unmarshal(line, out)
	}
	return nil
}

func (w *MLWorker) ExtractMedia(pdfBytes, imageBytes []byte, imageExt string, videoBytes []byte, videoExt string) (MediaExtractResult, error) {
	req := map[string]any{
		"cmd":       "extract_media",
		"image_ext": imageExt,
		"video_ext": videoExt,
	}
	if len(pdfBytes) > 0 {
		req["pdf_b64"] = base64.StdEncoding.EncodeToString(pdfBytes)
	}
	if len(imageBytes) > 0 {
		req["image_b64"] = base64.StdEncoding.EncodeToString(imageBytes)
	}
	if len(videoBytes) > 0 {
		req["video_b64"] = base64.StdEncoding.EncodeToString(videoBytes)
	}
	var res MediaExtractResult
	err := w.call(req, &res)
	return res, err
}

func (w *MLWorker) DetectText(text string, urls []string) (TextDetectResult, error) {
	req := map[string]any{
		"cmd":  "detect_text",
		"text": text,
		"urls": urls,
	}
	var res TextDetectResult
	err := w.call(req, &res)
	return res, err
}

func (w *MLWorker) EmbedTexts(texts []string, isQuery bool) ([][]float64, error) {
	if len(texts) == 0 {
		return nil, nil
	}
	req := map[string]any{
		"cmd":      "embed",
		"texts":    texts,
		"is_query": isQuery,
	}
	var wrapper struct {
		Vectors [][]float64 `json:"vectors"`
	}
	err := w.call(req, &wrapper)
	return wrapper.Vectors, err
}

func (w *MLWorker) ScoreNLI(pairs []NLIPair) ([]NLIResult, error) {
	if len(pairs) == 0 {
		return nil, nil
	}
	req := map[string]any{
		"cmd":   "nli",
		"pairs": pairs,
	}
	var wrapper struct {
		Results []NLIResult `json:"results"`
	}
	err := w.call(req, &wrapper)
	return wrapper.Results, err
}
