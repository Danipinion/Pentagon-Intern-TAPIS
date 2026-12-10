# Ringkasan Project TAPIS

**TAPIS** adalah aplikasi web/PWA untuk memeriksa kebenaran pesan berantai, tautan, PDF, gambar, dan video (yang sering beredar di WhatsApp/Telegram) dalam satu alur cepat, lalu menghasilkan kartu klarifikasi (PNG) yang siap dibagikan kembali ke grup.

---

## Arsitektur Singkat

```text
[ Pengguna / PWA (apps/web) ]
            │  HTTP / SSE (multipart)
            ▼
[ Backend Go (backend, :8001) ] ──► [ Redis ] (Cache hasil)
      │               │
      │               └──► [ SearXNG ] (Pencarian berita paralel)
      ▼
[ AI Engine (ai-engine) ] (Worker Python + ONNX INT8, auto-hibernate 5 menit)
```

---

## Penjelasan Tiap Bagian

### 1. `apps/` (Frontend & API Stub)
- **`apps/web`** — **Frontend & PWA** (React 19, TypeScript, Vite, Tailwind CSS v4):
  - **PWA & Share Target** (`sw.ts`, `ShareTargetSplash.tsx`, `InstallPwaModal.tsx`): Bisa di-install di HP/browser sehingga muncul di menu *Share* OS (WhatsApp/Telegram).
  - **Staging & Input** (`features/staging/`): Mendukung input teks, URL, PDF (maks 10 MB / 15 halaman), gambar, dan video MP4 (maks 60 detik).
  - **Analisis & Live Progress** (`features/analysis/`, `lib/analyzer.ts`): Menampilkan progres pemeriksaan secara *real-time* (SSE) dan hasil dalam 3 aspek: indikasi AI, indikasi phishing/manipulasi, serta pencocokan klaim dengan berita resmi.
  - **Kartu Klarifikasi & Riwayat Offline** (`features/card/SummaryCard.tsx`, `lib/cardExport.ts`, `lib/db.ts`): Ekspor hasil ke gambar PNG (`html-to-image`) dan simpan riwayat secara lokal di browser menggunakan IndexedDB (`idb`).
- **`apps/api`** — **Scaffold FastAPI**: Berisi kerangka awal Python FastAPI (`/health`) yang saat ini hanya berupa stub/placeholder; seluruh logika server utama sudah ditangani oleh `backend` (Go).

### 2. `backend/` (Server Utama — Go)
Server HTTP & SSE utama di port `8001` (`main.go`, `internal/`):
- **`internal/api/server.go`**: Menangani routing request multipart, streaming progres via SSE, dan CORS.
- **`internal/analyzer/`**:
  - `phishing.go`: Deteksi tautan berbahaya, pola penipuan, dan kalimat pemicu kepanikan.
  - `claims.go` & `factcheck.go`: Ekstraksi klaim serta pencarian & *scraping* berita resmi secara paralel (via SearXNG).
  - `fusion.go`: Menggabungkan skor dari deteksi AI, phishing, dan fact-check menjadi kesimpulan akhir (*verdict*).
- **`internal/cache/cache.go`**: Caching hybrid menggunakan Redis dengan fallback *in-memory*.
- **`internal/worker/ml_worker.go`**: Mengelola proses worker `ai-engine` (termasuk *warmup* dan *auto-hibernation* setelah 5 menit *idle* agar hemat RAM).

### 3. `ai-engine/` (Worker Inferensi AI — Python)
Layanan pemrosesan multimodal yang dijalankan oleh backend Go (atau via FastAPI/worker):
- **Ekstraksi & Media-to-Text** (`app/services/ingestion.py`, `media_to_text.py`): Membaca PDF (PyMuPDF), OCR gambar (RapidOCR), pembacaan QR code (`pyzbar`), dan transkripsi audio/video (`faster-whisper`).
- **Deteksi & Verifikasi** (`app/services/ai_detector.py`, `phishing_detector.py`, `claim_extractor.py`, `fact_verifier.py`, `fusion.py`): Menjalankan model ONNX Runtime INT8 CPU (termasuk NLI Cross-Encoder) dengan manajemen memori di `app/core/model_manager.py`.
- **Pendukung**: Script unduh/ekspor model (`scripts/setup_models.sh`, `setup_models.ps1`, `export_models.py`) serta konfigurasi `searxng/`.

### 4. Orkestrasi (`docker-compose.yml`)
Menjalankan 4 layanan sekaligus:
1. `web` (Nginx + build `apps/web` di port `3000`)
2. `ai-engine` (sebenarnya mem-build `backend/Dockerfile` yang membungkus Go backend + Python `ai-engine` di port `8001`)
3. `searxng` (mesin pencari meta untuk fact-checking)
4. `redis` (cache, dibatasi `128mb` LRU)

---

## Cara Menjalankan Singkat

- **Frontend saja (dev):** `pnpm install && pnpm dev:web`
- **Full Stack (Docker):**
  1. Unduh model: `cd ai-engine && ./scripts/setup_models.sh && cd ..`
  2. Jalankan: `docker compose up --build -d`
