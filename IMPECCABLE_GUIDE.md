# Panduan Singkat Penggunaan Impeccable

**Impeccable** adalah kumpulan *skill* untuk AI agent yang membantu memperbaiki UI, menghapus *design slop* (tampilan generik AI), dan mengecek kualitas antarmuka.

---

## 1. Setup Awal (Sekali per Project)

1. **Reload** editor/agent Anda agar *skill* yang baru terpasang terbaca.
2. Jalankan perintah ini di chat agent:
   ```text
   /impeccable init
   ```
   Agent akan membaca kode Anda, menanyakan detail produk yang belum jelas, lalu membuat file `PRODUCT.md`.
3. *(Opsional)* Jika sudah punya gaya visual/desain sendiri, jalankan:
   ```text
   /impeccable document
   ```
   Perintah ini akan membuat `DESIGN.md` agar perubahan UI tetap konsisten dengan *brand* Anda.

---

## 2. Cara Menggunakan Perintah

Format dasar:
```text
/impeccable <perintah> <target>
```
> **Tips:** Target yang spesifik (misal satu komponen atau satu halaman) memberi hasil jauh lebih baik daripada seluruh aplikasi sekaligus.

Contoh penggunaan:
- `/impeccable critique the pricing cards` — Review UX dengan skor dan prioritas perbaikan.
- `/impeccable audit header` — Cek kualitas teknis (aksesibilitas, performa, tema, responsivitas) dari P0 sampai P3.
- `/impeccable bolder the hero section` — Membuat tampilan yang terlalu aman menjadi lebih berani.
- `/impeccable quieter the dashboard` — Merapikan tampilan yang terlalu ramai.
- `/impeccable polish settings` — Sentuhan akhir sebelum rilis.
- `/impeccable harden checkout` — Menangani *error state*, *overflow*, dan *edge case*.

*(Ketik `/impeccable` saja di chat untuk melihat daftar lengkapnya, atau gunakan `/impeccable pin <perintah>` untuk membuat shortcut seperti `/audit`.)*

---

## 3. Daftar Perintah Utama (24 Commands)

| Kategori | Perintah | Fungsi Singkat |
| :--- | :--- | :--- |
| **Arahkan Desain (Steer)** | `bolder`, `quieter`, `distill`, `colorize`, `typeset`, `layout`, `animate`, `delight`, `overdrive` | Mengatur karakter visual, tipografi, spasi, animasi, dan efek. |
| **Review** | `critique`, `audit` | Skor UX & audit teknis (aksesibilitas, performa, responsif). |
| **Finishing (Finish)** | `polish`, `harden`, `clarify`, `adapt`, `optimize`, `onboard` | Rapikan UI, *edge case*, teks UX, responsivitas, performa, *empty state*. |
| **Iterasi Live** | `live`, `generate` | Ubah & pilih variasi elemen langsung di browser (`dev server`). |
| **Rencana & Setup** | `shape`, `init`, `document`, `extract` | Rancang UX, buat `PRODUCT.md` / `DESIGN.md`, ekstrak pola desain. |

---

## 4. Cek Slop Otomatis via Terminal (CLI)

Anda juga bisa menjalankan detektor *slop* (62 aturan deterministik) langsung dari terminal tanpa agent:

```bash
# Scan folder kode
npx impeccable detect src/

# Scan halaman yang sedang berjalan di dev server
npx impeccable detect http://localhost:5173
```
