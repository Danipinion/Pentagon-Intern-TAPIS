# TAPIS AI Engine

Layanan backend AI untuk ekstraksi multimodal (**Teks, Link, PDF, Gambar, Video**), deteksi konten sintetik/deepfake, deteksi *phishing/social engineering*, dan verifikasi fakta berbasis pencarian web + NLI Cross-Encoder. Dirancang agar ringan berjalan di **CPU 4 GB RAM tanpa GPU**.

---

## Struktur Direktori

```text
ai-engine/
├── app/
│   ├── api/routes.py               # Endpoint REST & SSE (/api/v1/analyze, /api/v1/analyze/stream)
│   ├── core/
│   │   ├── cache.py                # Redis cache dengan fallback otomatis in-memory TTL
│   │   └── model_manager.py        # Lazy loader & TTL hibernation untuk sesi ONNX
│   ├── services/
│   │   ├── ingestion.py            # Ekstraksi mentah PDF (PyMuPDF), video (FFmpeg), pHash
│   │   ├── ai_detector.py          # Deteksi teks AI & gambar sintetik (ONNX INT8)
│   │   ├── phishing_detector.py    # Analisis URL, QR Code (pyzbar) & social engineering
│   │   ├── media_to_text.py        # RapidOCR & faster-whisper INT8
│   │   ├── claim_extractor.py      # Filter anomali bahasa & ekstraksi klaim inti (TextRank)
│   │   ├── fact_verifier.py        # Pencarian SearXNG / Google News RSS, trafilatura & NLI
│   │   └── fusion.py               # Kalkulasi skor akhir & penyusunan Summary Card
│   ├── config.py                   # Konfigurasi environment (Pydantic Settings)
│   ├── schemas.py                  # Skema payload JSON response
│   └── main.py                     # Entry point FastAPI, CORS & background hibernation watchdog
├── deploy/
│   └── tapis-ai.service            # Template unit systemd untuk server Linux
├── models/                         # Bobot model ONNX INT8 (diisi otomatis oleh setup_models)
├── scripts/
│   ├── export_models.py            # Unduh langsung model ONNX pre-quantized tanpa PyTorch
│   ├── setup_models.ps1            # Skrip setup model untuk Windows
│   └── setup_models.sh             # Skrip setup model untuk server Linux
├── searxng/settings.yml            # Konfigurasi SearXNG (opsional jika memakai Docker)
├── test_samples/                   # File sampel pengujian PDF & gambar poster
├── worker.py                       # Worker stdio JSON-RPC untuk backend Go
├── Dockerfile
├── docker-compose.yml
├── run_local.bat                   # Launcher native Windows (development)
└── run_server.sh                   # Launcher produksi server Linux (tanpa Docker)
```

---

## 1. Menyiapkan Model AI (ONNX INT8)

**Di Windows (`cmd`):**
```cmd
cd ai-engine
powershell -ExecutionPolicy Bypass -File scripts\setup_models.ps1
```

**Di Server Linux (Ubuntu/Debian):**
```bash
cd ai-engine
chmod +x scripts/setup_models.sh run_server.sh
./scripts/setup_models.sh
```

---

## 2. Menjalankan Layanan

### Opsi A: Server Linux Tanpa Docker (VPS 4 GB RAM — Direkomendasikan)

Instal paket sistem yang dibutuhkan (`ffmpeg` dan `libzbar0` untuk video & QR code):

```bash
sudo apt update && sudo apt install -y python3-venv python3-pip ffmpeg libzbar0 libgl1 libglib2.0-0
cd ai-engine
./run_server.sh
```

Untuk menjalankan otomatis di latar belakang sebagai service (`systemd`):

```bash
sudo cp deploy/tapis-ai.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now tapis-ai
```

### Opsi B: Menggunakan Docker Compose

```bash
cd ai-engine
docker compose up --build -d
```

### Opsi C: Pengembangan Lokal di Windows

```cmd
cd ai-engine
run_local.bat
```

---

## 3. Spesifikasi Endpoint API

* **Health Check:** `GET http://localhost:8001/health`
* **Swagger UI:** `http://localhost:8001/docs`
* **Analisis Standar (JSON):** `POST http://localhost:8001/api/v1/analyze`
* **Analisis Real-Time (SSE Stream):** `POST http://localhost:8001/api/v1/analyze/stream`

**Parameter `multipart/form-data`:**
* `text` (`string`, opsional): Teks pesan berantai atau klaim.
* `urls` (`string`, opsional): Daftar tautan yang dipisahkan spasi/baris baru.
* `pdf_file` (`file`, opsional): Dokumen PDF (maks. 15 halaman pertama diproses).
* `image_file` (`file`, opsional): File gambar JPG/PNG/WebP.
* `video_file` (`file`, opsional): File video MP4/WebM (membutuhkan `ffmpeg` di `PATH`).
