---
name: Tapis
description: Smooth, playful, and flat fact-checking PWA with crisp readability for all ages.
colors:
  vermilion-signal: "#D91E24"
  vermilion-deep: "#B5171C"
  vermilion-tint: "#FEF2F2"
  canvas-mist: "#F7F8FA"
  surface-pure: "#FFFFFF"
  surface-subtle: "#F1F3F6"
  border-hairline: "#E2E6ED"
  border-strong: "#717784"
  ink-primary: "#0F1115"
  ink-secondary: "#525866"
typography:
  display:
    fontFamily: "Plus Jakarta Sans, ui-sans-serif, system-ui, sans-serif"
    fontWeight: 800
  headline:
    fontFamily: "Plus Jakarta Sans, ui-sans-serif, system-ui, sans-serif"
    fontWeight: 700
  body:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontWeight: 400
  label:
    fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif"
    fontWeight: 600
  mono:
    fontFamily: "JetBrains Mono, ui-monospace, SFMono-Regular, monospace"
    fontWeight: 500
rounded:
  xs: "4px"
  sm: "6px"
  md: "8px"
components:
  button-primary:
    backgroundColor: "{colors.vermilion-signal}"
    textColor: "{colors.surface-pure}"
    rounded: "{rounded.sm}"
  button-primary-hover:
    backgroundColor: "{colors.vermilion-deep}"
---

# Design System: Tapis

## Overview
**Creative North Star: "The Playful Truth Filter"**

Tapis dirancang agar terasa *smooth*, *playful*, dan ramah untuk semua kalangan usia—mulai dari remaja hingga orang tua usia 50-an—tanpa terlihat kaku atau berlebihan. Fokus utamanya adalah kejelasan informasi dan keterbacaan tinggi di atas permukaan yang bersih.

Antarmuka menghindari pemisahan konten ke dalam banyak *card* yang terisolasi atau penuh bayangan. Sebagai gantinya, hierarki dibangun secara *flat* melalui ruang kosong, garis tipis (*hairline border*), dan kontras warna yang tegas.

**Key Characteristics:**
- *Smooth & playful* tanpa mengorbankan keterbacaan lintas usia.
- *Flat architecture*: tanpa bayangan berat dan tanpa membungkus setiap bagian dalam *card* terpisah.
- Sudut (*border radius*) minimal dan terkendali—tidak terlalu banyak *rounded*.
- Kontras tinggi dengan fokus aksesibilitas yang jelas (`2px solid #D91E24`).

## Colors
Palet menggabungkan aksen merah yang energik namun terkendali di atas kanvas terang yang bersih untuk menjaga keterbacaan.

### Primary
- **Vermilion Signal** (`#D91E24`): Warna aksi utama, indikator fokus (`:focus-visible`), dan *theme-color* PWA.
- **Vermilion Deep** (`#B5171C`): State *hover* untuk tombol dan elemen interaktif utama.
- **Vermilion Tint** (`#FEF2F2`): Latar lembut untuk penekanan status atau sorotan ringan.

### Neutral
- **Canvas Mist** (`#F7F8FA`): Latar belakang utama halaman (`--color-bg-canvas`).
- **Surface Pure** (`#FFFFFF`): Permukaan konten datar (`--color-bg-surface`).
- **Surface Subtle** (`#F1F3F6`): Permukaan sekunder untuk membedakan area tanpa *card* bertumpuk.
- **Border Hairline** (`#E2E6ED`): Garis pemisah halus antar bagian.
- **Border Strong** (`#717784`): Garis batas dengan penekanan lebih kuat untuk kontrol atau input.
- **Ink Primary** (`#0F1115`): Teks utama dengan kontras tinggi.
- **Ink Secondary** (`#525866`): Teks pendukung, label, dan metadata.

## Typography
- **Display & Headline (`Plus Jakarta Sans`, 700–800):** Digunakan untuk judul utama dan penekanan informasi agar terasa modern dan ramah.
- **Body & Label (`Inter`, 400–700):** Digunakan untuk teks bacaan, kontrol UI, dan hasil analisis agar mudah dipindai oleh semua rentang usia.
- **Mono (`JetBrains Mono`, 500–700):** Digunakan untuk data teknis, tautan, atau kode verifikasi.

## Layout
- Pendekatan *flat* dan mengalir: bagian-bagian halaman dipisahkan oleh spasi yang lega dan garis tipis (`#E2E6ED`), bukan oleh kotak *card* yang berdiri sendiri-sendiri.
- *Mobile-first* dengan `overflow-x: clip` dan `min-height: 100dvh` agar nyaman saat menerima alur *Share* dari media sosial di ponsel maupun desktop.

## Elevation & Depth
- **Benar-benar flat:** Tidak menggunakan *drop shadow* untuk memisahkan konten.
- Kedalaman hanya dibentuk oleh perbedaan warna permukaan (`#F7F8FA` vs `#FFFFFF` vs `#F1F3F6`) dan garis batas tipis `#E2E6ED`.

## Shapes
- Sudut (*border radius*) dijaga tetap ringan (`4px`–`8px`) agar terasa rapi dan *smooth*, menghindari sudut *pill* atau *rounded* berlebihan pada kontainer besar.

## Components
- **Primary Button:** Latar `#D91E24` (`hover: #B5171C`), teks `#FFFFFF`, radius ringan (`6px`), tanpa bayangan.
- **Interactive Controls:** Menggunakan `cursor: pointer` pada elemen aktif, `cursor: not-allowed` saat nonaktif, dan *focus ring* `2px solid #D91E24` (`outline-offset: 2px`).
- **Shareable Result Card:** Satu-satunya elemen yang berbentuk *card* adalah *card* hasil verifikasi yang memang ditujukan untuk diunduh/dibagikan kembali ke media sosial.

## Do's and Don'ts
- **Do:** Gunakan pemisahan *flat* (spasi, *hairline border*, perbedaan warna permukaan ringan) dan jaga ukuran teks serta kontras tetap nyaman dibaca usia 50-an.
- **Don't:** Jangan membungkus setiap blok informasi ke dalam *card* terpisah dengan bayangan, dan jangan menggunakan sudut *rounded* yang berlebihan.
