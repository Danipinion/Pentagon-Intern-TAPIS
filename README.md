# TAPIS

Alat bantu periksa pesan berantai, tautan, file PDF, gambar, dan video yang sering beredar di grup WhatsApp atau Telegram.

## Masalah yang ingin diselesaikan

Pesan berantai berisi iming-iming bantuan, surat edaran palsu, tautan penipuan, sampai rekaman suara atau video hasil editan AI sering langsung diteruskan ke grup keluarga sebelum sempat dicek kebenarannya. Biasanya orang malas mengecek karena harus menyalin teks, membuka mesin pencari satu per satu, lalu mengetik penjelasan balik ke grup.

TAPIS dibuat untuk memotong langkah itu. Cukup bagikan pesan mencurigakan ke TAPIS, tunggu hasil pemeriksaannya, lalu bagikan kartu gambar klarifikasinya ke grup.

## Cara kerjanya untuk pengguna

1. **Pasang sebagai aplikasi (PWA)** di HP atau browser agar TAPIS muncul di menu Bagikan (Share).
2. **Kirim bahan yang mau dicek** lewat menu Bagikan dari WhatsApp/Telegram, atau tempel langsung teks, tautan, PDF, gambar, atau video di halaman utama.
3. **Pilih bagian yang ingin diperiksa** pada area staging (bisa teksnya saja, tautannya saja, atau semuanya sekaligus).
4. **Lihat hasil pemeriksaan** yang dibagi ke tiga sudut:
   - Indikasi konten buatan AI pada teks, gambar, atau suara/video.
   - Indikasi tautan berbahaya, QR code penipuan, atau kalimat yang memancing kepanikan.
   - Pencocokan klaim dengan berita dari sumber resmi, lengkap dengan kutipan asli dan tautan rujukannya.
5. **Bagikan kartu klarifikasi** berbentuk gambar PNG yang bisa langsung disalin atau dikirim ulang ke grup percakapan.

Riwayat pemeriksaan disimpan langsung di browser perangkat masing-masing (IndexedDB), jadi bisa dibuka lagi meskipun sedang tidak ada sinyal.

## Isi folder project

Project ini disusun sebagai monorepo dengan bagian utama berikut:

- `apps/web`: Tampilan web dan PWA (React, TypeScript, Vite, Tailwind CSS, Service Worker untuk menangkap kiriman dari menu Share OS, penyimpanan lokal IndexedDB, serta konversi kartu hasil ke PNG).
- `ai-engine`: Layanan backend utama & mesin inferensi AI multimodal (FastAPI, ONNX Runtime INT8 CPU, PyMuPDF, RapidOCR, `faster-whisper`, `pyzbar`, serta verifikasi fakta berbasis SearXNG / Google News RSS dan NLI Cross-Encoder) yang berjalan di port `8001` dengan manajemen memori *lazy hibernation* untuk mesin 4 GB RAM.
- `apps/api`: Kerangka gateway opsional (placeholder awal).
- `docker-compose.yml`: Orkestrasi penuh seluruh layanan (`web` via Nginx reverse proxy, `ai-engine`, `searxng`, dan `redis`).

## Cara menjalankan di komputer lokal

Pastikan di komputer sudah terpasang Node.js, `pnpm`, dan Python 3.11+.

1. Pasang dependensi frontend:

```bash
pnpm install
```

2. Salin contoh pengaturan environment jika diperlukan:

```bash
cp .env.example .env
```

3. Jalankan tampilan web (frontend):

```bash
pnpm dev:web
```

4. Menyiapkan dan menjalankan AI Engine (`http://localhost:8001`):

```cmd
cd ai-engine
powershell -ExecutionPolicy Bypass -File scripts\setup_models.ps1
run_local.bat
```

*(Detail struktur folder, endpoint `/api/v1/analyze` & `/api/v1/analyze/stream`, serta setup Linux systemd tersedia di `ai-engine/README.md`.)*

5. Perintah bantu lain di root:

```bash
pnpm typecheck:web
pnpm build:web
```

## Menjalankan di server dengan Docker Compose

1. Unduh bobot model ONNX INT8 ke `ai-engine/models/` terlebih dahulu:

```bash
cd ai-engine
chmod +x scripts/setup_models.sh
./scripts/setup_models.sh
cd ..
```

2. Jalankan seluruh layanan (`web` di port `3000`, `ai-engine` di port `8001`, `searxng`, dan `redis`):

```bash
docker compose up --build -d
```

## Batas unggah aman

- Dokumen PDF: maksimal 10 MB atau 15 halaman.
- Video MP4: maksimal 60 detik.

TAPIS adalah alat bantu pengecekan awal, bukan pengganti klarifikasi resmi dari instansi berwenang.

## Tim pengembang

Dikembangkan untuk Techcomfest 2027 oleh tim **Pentagon Intern**, Politeknik Negeri Madiun:

1. Mohammad Dani Taufiqurrohman
2. Vicky Rizkyanto
3. Dzakwan Daris Fakhruddin
