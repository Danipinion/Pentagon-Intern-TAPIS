# SARING AI Engine

Layanan backend AI untuk ekstraksi multimodal (**Teks, Link, PDF, Gambar, Video**), deteksi konten sintetik/deepfake, deteksi *phishing/social engineering*, dan verifikasi fakta berbasis pencarian web + NLI Cross-Encoder. Dirancang agar ringan berjalan secara native di **CPU 4 GB RAM tanpa Docker maupun GPU**.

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
│   └── main.py                     # Entry point FastAPI & background hibernation watchdog
├── models/                         # Bobot model ONNX INT8 (diisi otomatis oleh setup_models.ps1)
│   ├── text-ai-detector/           # Xenova/roberta-base-openai-detector (ONNX INT8)
│   ├── phishing-embedder/          # Xenova/multilingual-e5-small (ONNX INT8)
│   ├── nli-verifier/               # Xenova/nli-deberta-v3-small (ONNX INT8)
│   └── image-ai-detector/          # Xenova/vit-base-patch16-224 (ONNX INT8)
├── scripts/
│   ├── export_models.py            # Unduh langsung model ONNX pre-quantized tanpa PyTorch
│   └── setup_models.ps1            # Skrip PowerShell setup model sekali jalan
├── searxng/settings.yml            # Konfigurasi SearXNG (opsional jika memakai Docker)
├── test_samples/                   # File sampel pengujian PDF & gambar poster
├── Dockerfile
├── docker-compose.yml
└── run_local.bat                   # Launcher native Windows (tanpa Docker)
```

---

## 1. Menyiapkan Model AI (ONNX INT8)

Jalankan perintah berikut di `cmd` dari dalam folder `ai-engine` untuk mengunduh langsung file `model_quantized.onnx` dan `tokenizer.json` dari Hugging Face (hemat RAM, tanpa menginstal PyTorch):

```cmd
cd ai-engine
powershell -ExecutionPolicy Bypass -File scripts\setup_models.ps1
```

---

## 2. Menjalankan Layanan

### Opsi A: Tanpa Docker (Windows Native — Direkomendasikan untuk Lokal)

```cmd
cd ai-engine
run_local.bat
```

Skrip ini otomatis membuat `.venv`, mengarahkan cache Hugging Face/pip ke folder lokal `.cache/` (agar tidak memenuhi drive `C:`), menyalin `.env.example` ke `.env`, dan menyalakan server pada **`http://localhost:8001`**.

* Apabila **Redis** belum berjalan di lokal, cache otomatis beralih ke **in-memory TTL cache**.
* Apabila **SearXNG** belum berjalan di lokal, pencarian fakta otomatis menggunakan **Google News RSS Indonesia** + scraper `trafilatura`.

### Opsi B: Menggunakan Docker Compose (Opsional untuk Deployment Server)

```bash
cd ai-engine
docker compose up --build -d
```

---

## 3. Spesifikasi Endpoint API (Untuk Integrasi Backend & Frontend)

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

---

## 4. Menguji Pipeline dengan Sampel Lokal

Folder `test_samples/` sudah berisi file uji untuk memverifikasi alur *phishing*, tautan tersembunyi PDF, dan OCR gambar:

```cmd
curl -X POST "http://localhost:8001/api/v1/analyze" -F "pdf_file=@test_samples\test_phishing_hoax.pdf"
curl -X POST "http://localhost:8001/api/v1/analyze" -F "image_file=@test_samples\Image-test-hoax-aktivasi-ktp-digital.jpg"
```
