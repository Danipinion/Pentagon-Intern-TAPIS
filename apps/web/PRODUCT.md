# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Remaja hingga dewasa dan paruh baya (sekitar usia belasan hingga 50-an) yang menemukan berita atau klaim di media sosial dan ingin memverifikasi apakah informasi tersebut valid sebelum mempercayai atau menyebarkannya kembali.

## Product Purpose

Membantu pengguna mengecek kebenaran berita/klaim dari media sosial dengan cepat dan menghasilkan **card** ringkasan hasil analisis yang siap dibagikan kembali.

## Positioning

Alur verifikasi langsung lewat fitur **Share** (Web Share Target) dari media sosial—pengguna tidak perlu menyalin teks satu per satu untuk langsung menganalisis berita dan mendapatkan _card_ yang siap dibagikan kembali.

## Operating Context

- Digunakan secara mobile-first maupun desktop saat pengguna sedang berselancar di media sosial.
- Pengguna memasukkan klaim/berita melalui _copy-paste_ atau langsung melalui menu _Share_ perangkat ke PWA Tapis.
- Hasil analisis ditampilkan dan dapat diunduh/dibagikan kembali sebagai _card_ serta tersimpan di riwayat lokal.

## Capabilities and Constraints

- **PWA & Offline:** Aplikasi berjalan sebagai PWA; halaman `History` dan `About` tetap dapat diakses saat offline, sedangkan halaman utama menampilkan status offline ketika tidak ada koneksi.
- **Privasi Data Lokal:** Riwayat dan data pengguna disimpan di IndexedDB (`idb`) di perangkat pengguna dan tidak masuk ke server sama sekali.
- **Bahasa:** Bahasa Indonesia.

## Brand Commitments

- Nama produk: **Tapis**.
- Karakter produk: _Playful_ dan ramah untuk semua kalangan usia (remaja hingga 50-an) tanpa mengorbankan kejelasan informasi.

## Product Principles

1. **Verifikasi tanpa hambatan:** Memangkas langkah _copy-paste_ manual melalui integrasi _Share_ langsung ke analisis.
2. **Privasi lokal secara bawaan:** Data riwayat pengguna tetap berada di IndexedDB perangkat, bukan di server.
3. **Keterbacaan untuk semua usia:** Informasi hasil analisis dan _card_ harus mudah dibaca oleh pengguna muda maupun dewasa/paruh baya.
4. **Siap dibagikan kembali:** Output utama berupa _card_ yang jelas dan ringkas untuk melawan penyebaran disinformasi di media sosial.

## Accessibility & Inclusion

- Keterbacaan tinggi untuk berbagai rentang usia (remaja hingga 50-an) dan pengguna dengan kebutuhan keterbacaan khusus (kontras jelas, ukuran teks nyaman, hierarki informasi tegas).
