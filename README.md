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

Project ini disusun sebagai monorepo dengan dua bagian utama:

- `apps/web`: Tampilan web dan PWA (React, TypeScript, Vite, Tailwind CSS, Service Worker untuk menangkap kiriman dari menu Share OS, penyimpanan lokal IndexedDB, serta konversi kartu hasil ke PNG).
- `apps/api`: Layanan backend (Python, FastAPI, Uvicorn, Redis, ONNX Runtime, serta pustaka pembaca PDF, QR code, video, OCR, transkrip suara, dan pengambil artikel berita).

Catatan status saat ini: tampilan frontend di `apps/web` sudah berjalan lengkap dengan skenario uji dan simulasi lokal, sedangkan modul pemrosesan di `apps/api` baru disiapkan kerangka dan dependensinya.

## Cara menjalankan di komputer lokal

Pastikan di komputer sudah terpasang Node.js, `pnpm`, dan `uv` (untuk Python).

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

4. Jika ingin menjalankan kerangka server API (opsional):

```bash
uv sync --project apps/api
pnpm dev:api
```

5. Perintah bantu lain di root:

```bash
pnpm typecheck:web
pnpm build:web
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
