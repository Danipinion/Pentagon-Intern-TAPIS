import type { AnalysisResult, StagingPayload } from "../types/tapis";

export interface ScenarioPreset {
  id: string;
  label: string;
  description: string;
  payload: StagingPayload;
}

export const DEFAULT_STAGING_PAYLOAD: StagingPayload = {
  text: "BANTUAN DANA TUNAI PEMERINTAH RP 2.500.000 CAIR HARI INI! Daftar cepat di https://klaim-bansos-2026.xyz/daftar sebelum kuota habis...",
  url: "https://klaim-bansos-2026.xyz/daftar",
  urlBadge: "Domain Baru",
  pdf: {
    name: "Surat_Edaran_Resmi_2026.pdf",
    sizeBytes: Math.round(1.4 * 1024 * 1024),
    sizeLabel: "1.4 MB · 3 Hal.",
    mimeType: "application/pdf",
    pages: 3,
  },
  image: {
    name: "poster_promo_wa.jpg",
    sizeBytes: 840 * 1024,
    sizeLabel: "840 KB",
    mimeType: "image/jpeg",
    previewUrl: "/samples/poster_promo_wa.jpg",
  },
  video: null,
  selected: {
    text: true,
    url: true,
    pdf: true,
    image: true,
    video: false,
  },
};

export const SCENARIO_PRESETS: ScenarioPreset[] = [
  {
    id: "bansos-phishing",
    label: "Bansos Phishing (4 Slot)",
    description: "Pesan berantai + URL baru + PDF + poster gambar",
    payload: DEFAULT_STAGING_PAYLOAD,
  },
  {
    id: "qr-short-circuit",
    label: "Short-Circuit QR Phishing",
    description: "Memicu pemutusan cepat Jalur B (< 0.5 dtk)",
    payload: {
      text: "PERHATIAN NASABAH: Rekening Anda dibekukan sementara. Pindai QR pada lampiran atau buka https://login-hadiah-bank.top untuk aktivasi ulang dalam 2 jam.",
      url: "https://login-hadiah-bank.top",
      urlBadge: "Phishing Kritis",
      pdf: null,
      image: {
        name: "qr_aktivasi_rekening.png",
        sizeBytes: 312 * 1024,
        sizeLabel: "312 KB · QR Terdeteksi",
        mimeType: "image/png",
        previewUrl: "/samples/poster_promo_wa.jpg",
      },
      video: null,
      selected: {
        text: true,
        url: true,
        pdf: false,
        image: true,
        video: false,
      },
    },
  },
  {
    id: "video-deepfake",
    label: "Video Deepfake AI (78%)",
    description: "Analisis video pidato + kloning suara sintetik",
    payload: {
      text: "Beredar rekaman video pidato pejabat mengumumkan pembagian subsidi langsung Rp 5 juta per KK mulai minggu ini.",
      url: "",
      pdf: null,
      image: null,
      video: {
        name: "klip_pidato_viral.mp4",
        sizeBytes: Math.round(6.8 * 1024 * 1024),
        sizeLabel: "6.8 MB · 28 dtk",
        mimeType: "video/mp4",
        durationSec: 28,
      },
      selected: {
        text: true,
        url: false,
        pdf: false,
        image: false,
        video: true,
      },
    },
  },
  {
    id: "gray-zone",
    label: "Zona Abu-Abu (48% / 52%)",
    description: "Skor imbang yang memerlukan cek mandiri",
    payload: {
      text: "Potongan video antrean panjang di kantor pos disebut akibat pencairan program baru bulan ini tanpa pengumuman daring.",
      url: "",
      pdf: null,
      image: null,
      video: {
        name: "rekaman_antrean_loket.mp4",
        sizeBytes: Math.round(4.1 * 1024 * 1024),
        sizeLabel: "4.1 MB · 19 dtk",
        mimeType: "video/mp4",
        durationSec: 19,
      },
      selected: {
        text: true,
        url: false,
        pdf: false,
        image: false,
        video: true,
      },
    },
  },
  {
    id: "valid-official",
    label: "Informasi Resmi Valid (95%)",
    description: "Tautan resmi pemerintah terkonfirmasi NLI",
    payload: {
      text: "Jadwal resmi penyaluran KIP Kuliah semester genap 2026 diumumkan melalui portal Kemendikbud.",
      url: "https://kip-kuliah.kemdikbud.go.id",
      urlBadge: "Domain Resmi .go.id",
      pdf: null,
      image: null,
      video: null,
      selected: {
        text: true,
        url: true,
        pdf: false,
        image: false,
        video: false,
      },
    },
  },
];

export const SEED_HISTORY_RECORDS: AnalysisResult[] = [
  {
    id: "tap-024",
    code: "#TAP-024",
    title: "Bantuan Dana Tunai Pemerintah Rp 2,5 Juta Cair Hari Ini...",
    verdict: "phishing",
    verdictPillLabel: "PHISHING & DISINFORMASI TERDETEKSI",
    summaryCardVerdictLabel: "PHISHING & HOAKS (88%)",
    validPercent: 12,
    riskPercent: 88,
    latencySec: 2.3,
    sha256Short: "sha256:9f84...c21a",
    timestampLabel: "1 Des 2026, 13:45 WIB",
    createdAt: Date.UTC(2026, 11, 1, 6, 45),
    shortCircuit: true,
    isGrayZone: false,
    scenarioTag: "Data Skenario Uji",
    inputMeta: {
      hasText: true,
      hasUrl: true,
      hasPdf: true,
      hasImage: true,
      hasVideo: false,
      primaryMetaLabel: "klaim-bansos-2026.xyz",
    },
    pathwayA: {
      badgeLabel: "Indikasi AI: 74% (Tinggi)",
      detail:
        "Teks menyerupai struktur generatif LLM; metadata kamera C2PA tidak ditemukan pada gambar.",
      summaryMiniLabel: "Sintetik AI",
      summaryMiniValue: "74% Tinggi",
    },
    pathwayB: {
      badgeLabel: "Bahaya Kritis (96%)",
      detail:
        "Ditemukan URL redirect mencurigakan (klaim-bansos-2026.xyz) di balik tombol PDF & pola urgensi palsu.",
      summaryMiniLabel: "Phishing",
      summaryMiniValue: "Kritis (96%)",
    },
    pathwayC: {
      badgeLabel: "Membantah Klaim (Contradiction)",
      verbatimQuote:
        '"Kementerian Sosial menegaskan tidak pernah menyalurkan bantuan tunai melalui tautan pendaftaran tidak resmi di pesan berantai WhatsApp."',
      sources: [
        {
          domain: "kominfo.go.id",
          title: "Klarifikasi Resmi Hoaks Bantuan Tunai 2026",
          url: "https://www.kominfo.go.id",
        },
        {
          domain: "turnbackhoax.id",
          title: "[SALAH] Tautan Pencairan Dana Tunai Rp 2,5 Juta",
          url: "https://turnbackhoax.id",
        },
      ],
      summaryMiniLabel: "Uji Fakta",
      summaryMiniValue: "Terbantah",
    },
    claimSnippet: "Bantuan tunai Rp 2,5 juta cair via tautan WA.",
    verifiedFactSnippet:
      "Kemensos memastikan tautan tersebut palsu dan berindikasi pencurian data pribadi.",
  },
  {
    id: "tap-023",
    code: "#TAP-023",
    title: "Surat Edaran Kenaikan Tarif Transfer Antarbank Mulai Besok",
    verdict: "hoaks",
    verdictPillLabel: "HOAKS BUATAN MANUSIA",
    summaryCardVerdictLabel: "HOAKS TERBANTAH (84%)",
    validPercent: 16,
    riskPercent: 84,
    latencySec: 2.1,
    sha256Short: "sha256:4a12...88d0",
    timestampLabel: "30 Nov 2026, 19:12 WIB",
    createdAt: Date.UTC(2026, 10, 30, 12, 12),
    shortCircuit: false,
    isGrayZone: false,
    scenarioTag: "Data Skenario Uji",
    inputMeta: {
      hasText: true,
      hasUrl: false,
      hasPdf: true,
      hasImage: false,
      hasVideo: false,
      primaryMetaLabel: "Edaran_Resmi_Bank.pdf",
    },
    pathwayA: {
      badgeLabel: "Indikasi AI: 18% (Rendah)",
      detail:
        "Dokumen disunting manual; metadata pembuat PDF menunjukkan editor pihak ketiga tidak resmi.",
      summaryMiniLabel: "Sintetik AI",
      summaryMiniValue: "18% Rendah",
    },
    pathwayB: {
      badgeLabel: "Waspada Sedang (58%)",
      detail:
        "Terdapat tautan URI tersembunyi di balik tanda tangan digital PDF dan kalimat desakan konfirmasi tarif.",
      summaryMiniLabel: "Phishing",
      summaryMiniValue: "Sedang (58%)",
    },
    pathwayC: {
      badgeLabel: "Membantah Klaim (Contradiction)",
      verbatimQuote:
        '"Surat edaran perubahan tarif transaksi bulanan tersebut tidak benar; struktur biaya resmi hanya diumumkan lewat kanal resmi perbankan."',
      sources: [
        {
          domain: "turnbackhoax.id",
          title: "[SALAH] Surat Edaran Kenaikan Tarif Transfer Antarbank",
          url: "https://turnbackhoax.id",
        },
        {
          domain: "ojk.go.id",
          title: "Imbauan Waspada Modus Surat Edaran Tarif Palsu",
          url: "https://ojk.go.id",
        },
      ],
      summaryMiniLabel: "Uji Fakta",
      summaryMiniValue: "Terbantah",
    },
    claimSnippet:
      "Tarif transfer antarbank naik menjadi Rp 150.000 per bulan mulai besok.",
    verifiedFactSnippet:
      "Surat edaran tersebut dipastikan palsu dan tidak pernah diterbitkan otoritas perbankan.",
  },
  {
    id: "tap-022",
    code: "#TAP-022",
    title: "Video Pidato Pejabat Mengumumkan Pembagian Subsidi Langsung",
    verdict: "ai",
    verdictPillLabel: "DISINFORMASI BUATAN AI",
    summaryCardVerdictLabel: "KONTEN SINTETIK AI (78%)",
    validPercent: 22,
    riskPercent: 78,
    latencySec: 3.4,
    sha256Short: "sha256:7c91...31ef",
    timestampLabel: "29 Nov 2026, 09:30 WIB",
    createdAt: Date.UTC(2026, 10, 29, 2, 30),
    shortCircuit: false,
    isGrayZone: false,
    scenarioTag: "Data Skenario Uji",
    inputMeta: {
      hasText: true,
      hasUrl: false,
      hasPdf: false,
      hasImage: false,
      hasVideo: true,
      primaryMetaLabel: "klip_pidato_viral.mp4",
    },
    pathwayA: {
      badgeLabel: "Indikasi AI: 78% (Tinggi)",
      detail:
        "Artefak sinkronisasi bibir terdeteksi pada 6 keyframe (EfficientNet-B0) dan pola kloning suara TTS (AASIST).",
      summaryMiniLabel: "Sintetik AI",
      summaryMiniValue: "78% Tinggi",
    },
    pathwayB: {
      badgeLabel: "Risiko Rendah (22%)",
      detail:
        "Tidak ditemukan tautan phishing eksternal pada teks pendamping.",
      summaryMiniLabel: "Phishing",
      summaryMiniValue: "Rendah (22%)",
    },
    pathwayC: {
      badgeLabel: "Membantah Klaim (Contradiction)",
      verbatimQuote:
        '"Rekaman video tersebut merupakan hasil manipulasi audio-visual dari wawancara lama tahun 2023 yang tidak berkaitan dengan pembagian subsidi."',
      sources: [
        {
          domain: "kominfo.go.id",
          title: "Klarifikasi Video Deepfake Pembagian Subsidi Langsung",
          url: "https://www.kominfo.go.id",
        },
      ],
      summaryMiniLabel: "Uji Fakta",
      summaryMiniValue: "Terbantah",
    },
    claimSnippet:
      "Video pejabat menjanjikan transfer subsidi langsung Rp 5 juta per KK.",
    verifiedFactSnippet:
      "Audio video adalah hasil kloning suara AI yang ditempel pada cuplikan wawancara lama.",
  },
  {
    id: "tap-021",
    code: "#TAP-021",
    title: "Jadwal Resmi Penyaluran KIP Kuliah Semester Genap 2026",
    verdict: "valid",
    verdictPillLabel: "KONTEN VALID & TERKONFIRMASI",
    summaryCardVerdictLabel: "KONTEN VALID (95%)",
    validPercent: 95,
    riskPercent: 5,
    latencySec: 1.6,
    sha256Short: "sha256:2d81...aa04",
    timestampLabel: "28 Nov 2026, 16:08 WIB",
    createdAt: Date.UTC(2026, 10, 28, 9, 8),
    shortCircuit: false,
    isGrayZone: false,
    scenarioTag: "Data Skenario Uji",
    inputMeta: {
      hasText: true,
      hasUrl: true,
      hasPdf: false,
      hasImage: false,
      hasVideo: false,
      primaryMetaLabel: "kemdikbud.go.id",
    },
    pathwayA: {
      badgeLabel: "Indikasi AI: 6% (Alami)",
      detail:
        "Struktur penulisan konsisten dengan siaran pers institusi pendidikan dan bebas pola sintetik.",
      summaryMiniLabel: "Sintetik AI",
      summaryMiniValue: "6% Alami",
    },
    pathwayB: {
      badgeLabel: "Aman (2%)",
      detail:
        "Tautan mengarah langsung ke domain resmi .go.id terverifikasi tanpa pengalihan mencurigakan.",
      summaryMiniLabel: "Phishing",
      summaryMiniValue: "Aman (2%)",
    },
    pathwayC: {
      badgeLabel: "Mendukung Klaim (Entailment)",
      verbatimQuote:
        '"Pencairan bantuan biaya hidup dan biaya pendidikan KIP Kuliah semester genap dilakukan bertahap sesuai kalender akademik resmi."',
      sources: [
        {
          domain: "kemdikbud.go.id",
          title: "Informasi Penyaluran KIP Kuliah Semester Genap 2026",
          url: "https://kip-kuliah.kemdikbud.go.id",
        },
      ],
      summaryMiniLabel: "Uji Fakta",
      summaryMiniValue: "Terkonfirmasi",
    },
    claimSnippet:
      "Penyaluran KIP Kuliah semester genap 2026 dibuka sesuai portal resmi.",
    verifiedFactSnippet:
      "Informasi sesuai dengan pengumuman resmi pada domain kemdikbud.go.id.",
  },
  {
    id: "tap-020",
    code: "#TAP-020",
    title: "Peringatan Blokir Rekening & QR Aktivasi Mobile Banking",
    verdict: "phishing",
    verdictPillLabel: "BAHAYA PHISHING KRITIS",
    summaryCardVerdictLabel: "PHISHING KRITIS (98%)",
    validPercent: 2,
    riskPercent: 98,
    latencySec: 0.42,
    sha256Short: "sha256:b319...7e02",
    timestampLabel: "27 Nov 2026, 11:20 WIB",
    createdAt: Date.UTC(2026, 10, 27, 4, 20),
    shortCircuit: true,
    isGrayZone: false,
    scenarioTag: "Data Skenario Uji",
    inputMeta: {
      hasText: true,
      hasUrl: true,
      hasPdf: false,
      hasImage: true,
      hasVideo: false,
      primaryMetaLabel: "login-hadiah-bank.top",
    },
    pathwayA: {
      badgeLabel: "Dilewati (Short-Circuit)",
      detail:
        "Jalur A (AI Sintetik) dilewati karena risiko phishing kritis sudah terdeteksi di bawah 0.5 detik.",
      summaryMiniLabel: "Sintetik AI",
      summaryMiniValue: "Dilewati",
      skipped: true,
    },
    pathwayB: {
      badgeLabel: "Bahaya Kritis (98%)",
      detail:
        "Domain redirect berbahaya (login-hadiah-bank.top) terdeteksi di balik QR Code & pola urgensi pemblokiran rekening.",
      summaryMiniLabel: "Phishing",
      summaryMiniValue: "Kritis (98%)",
    },
    pathwayC: {
      badgeLabel: "Dilewati (Short-Circuit < 0.5s)",
      detail:
        "Scraping web dihentikan lebih awal demi mencegah akses tautan phishing dan menghemat sumber daya perangkat.",
      verbatimQuote:
        '"Tindakan aman: Jangan klik tautan, jangan unduh APK, dan jangan pernah membagikan kode OTP."',
      sources: [],
      summaryMiniLabel: "Uji Fakta",
      summaryMiniValue: "Short-Circuit",
      skipped: true,
    },
    claimSnippet:
      "Rekening dibekukan sementara, pindai QR untuk aktivasi dalam 2 jam.",
    verifiedFactSnippet:
      "Terdeteksi domain phishing (login-hadiah-bank.top) di balik QR Code dan teks urgensi palsu.",
    safeActionHint:
      "Tindakan Aman: Jangan klik tautan, jangan unduh APK, dan jangan pernah membagikan kode OTP.",
  },
  {
    id: "tap-019",
    code: "#TAP-019",
    title: "Kabar Antrean Panjang Kantor Pos Akibat Program Baru",
    verdict: "ambigu",
    verdictPillLabel: "PERLU VERIFIKASI LANJUT (45%–55%)",
    summaryCardVerdictLabel: "PERLU HATI-HATI (52%)",
    validPercent: 48,
    riskPercent: 52,
    latencySec: 2.8,
    sha256Short: "sha256:6e44...19bc",
    timestampLabel: "26 Nov 2026, 14:15 WIB",
    createdAt: Date.UTC(2026, 10, 26, 7, 15),
    shortCircuit: false,
    isGrayZone: true,
    scenarioTag: "Data Skenario Uji",
    inputMeta: {
      hasText: true,
      hasUrl: false,
      hasPdf: false,
      hasImage: false,
      hasVideo: true,
      primaryMetaLabel: "rekaman_antrean_loket.mp4",
    },
    pathwayA: {
      badgeLabel: "Indikasi AI: 15% (Rendah)",
      detail:
        "Video tidak menunjukkan artefak generasi AI, namun metadata tanggal pengambilan tidak utuh.",
      summaryMiniLabel: "Sintetik AI",
      summaryMiniValue: "15% Rendah",
    },
    pathwayB: {
      badgeLabel: "Aman (8%)",
      detail: "Tidak ada tautan berbahaya atau permintaan data sensitif.",
      summaryMiniLabel: "Phishing",
      summaryMiniValue: "Aman (8%)",
    },
    pathwayC: {
      badgeLabel: "Bukti Netral / Belum Cukup",
      verbatimQuote:
        '"Skor validitas dan indikasi manipulasi berada di zona abu-abu. Bukti web belum cukup kuat untuk membantah maupun mengonfirmasi klaim sepenuhnya."',
      sources: [],
      summaryMiniLabel: "Uji Fakta",
      summaryMiniValue: "Ambigu (52%)",
    },
    claimSnippet:
      "Antrean panjang di kantor pos disebut akibat pencairan program baru.",
    verifiedFactSnippet:
      "Belum ditemukan berita resmi yang mengonfirmasi maupun membantah konteks lokasi dan tanggal video.",
    grayZoneSteps: [
      "1. Kunjungi situs web resmi (.go.id / portal media terverifikasi Dewan Pers) dan cari pengumuman langsung.",
      "2. Periksa tanggal rilis asli: sering kali informasi lama yang benar dipelintir menjadi kabar terbaru.",
      "3. Tahan diri untuk tidak meneruskan pesan ke grup keluarga sebelum kepastian resmi terkonfirmasi.",
    ],
  },
  {
    id: "tap-018",
    code: "#TAP-018",
    title: "Undangan Wawancara Kerja BUMN via File APK WhatsApp",
    verdict: "phishing",
    verdictPillLabel: "PHISHING & DISINFORMASI TERDETEKSI",
    summaryCardVerdictLabel: "PHISHING KRITIS (94%)",
    validPercent: 6,
    riskPercent: 94,
    latencySec: 0.39,
    sha256Short: "sha256:1c73...90fa",
    timestampLabel: "25 Nov 2026, 08:50 WIB",
    createdAt: Date.UTC(2026, 10, 25, 1, 50),
    shortCircuit: true,
    isGrayZone: false,
    scenarioTag: "Data Skenario Uji",
    inputMeta: {
      hasText: true,
      hasUrl: true,
      hasPdf: false,
      hasImage: false,
      hasVideo: false,
      primaryMetaLabel: "rekrutmen-resmi-bumn.site",
    },
    pathwayA: {
      badgeLabel: "Dilewati (Short-Circuit)",
      detail: "Jalur A dilewati karena indikasi social engineering kritis.",
      summaryMiniLabel: "Sintetik AI",
      summaryMiniValue: "Dilewati",
      skipped: true,
    },
    pathwayB: {
      badgeLabel: "Bahaya Kritis (94%)",
      detail:
        "Domain tiruan non-resmi (rekrutmen-resmi-bumn.site) disertai arahan instalasi file berbahaya.",
      summaryMiniLabel: "Phishing",
      summaryMiniValue: "Kritis (94%)",
    },
    pathwayC: {
      badgeLabel: "Dilewati (Short-Circuit < 0.5s)",
      detail:
        "Ekstraksi web dihentikan demi melindungi perangkat dari tautan berbahaya.",
      verbatimQuote:
        '"Rekrutmen resmi BUMN tidak pernah memungut biaya atau mengirim undangan melalui file APK."',
      sources: [],
      summaryMiniLabel: "Uji Fakta",
      summaryMiniValue: "Short-Circuit",
      skipped: true,
    },
    claimSnippet:
      "Undangan panggilan tes BUMN meminta unduh berkas dari tautan eksternal.",
    verifiedFactSnippet:
      "Domain bukan portal resmi dan berpotensi menyebarkan malware APK.",
    safeActionHint:
      "Tindakan Aman: Jangan klik tautan, jangan unduh APK, dan jangan pernah membagikan kode OTP.",
  },
  {
    id: "tap-017",
    code: "#TAP-017",
    title: "Pengumuman Pemeliharaan Jaringan Listrik Wilayah Jawa Timur",
    verdict: "valid",
    verdictPillLabel: "KONTEN VALID & TERKONFIRMASI",
    summaryCardVerdictLabel: "KONTEN VALID (91%)",
    validPercent: 91,
    riskPercent: 9,
    latencySec: 1.9,
    sha256Short: "sha256:88f0...41cd",
    timestampLabel: "24 Nov 2026, 17:05 WIB",
    createdAt: Date.UTC(2026, 10, 24, 10, 5),
    shortCircuit: false,
    isGrayZone: false,
    scenarioTag: "Data Skenario Uji",
    inputMeta: {
      hasText: true,
      hasUrl: true,
      hasPdf: false,
      hasImage: true,
      hasVideo: false,
      primaryMetaLabel: "pln.co.id",
    },
    pathwayA: {
      badgeLabel: "Indikasi AI: 9% (Alami)",
      detail: "Poster berisi jadwal pemeliharaan konsisten dengan rilis resmi.",
      summaryMiniLabel: "Sintetik AI",
      summaryMiniValue: "9% Alami",
    },
    pathwayB: {
      badgeLabel: "Aman (4%)",
      detail: "Tautan mengarah ke portal resmi tanpa pola manipulasi.",
      summaryMiniLabel: "Phishing",
      summaryMiniValue: "Aman (4%)",
    },
    pathwayC: {
      badgeLabel: "Mendukung Klaim (Entailment)",
      verbatimQuote:
        '"Jadwal pemeliharaan gardu distribusi tercantum dalam pengumuman resmi layanan pelanggan."',
      sources: [
        {
          domain: "pln.co.id",
          title: "Informasi Pemeliharaan Jaringan Distribusi",
          url: "https://web.pln.co.id",
        },
      ],
      summaryMiniLabel: "Uji Fakta",
      summaryMiniValue: "Terkonfirmasi",
    },
    claimSnippet:
      "Pemeliharaan jaringan listrik terjadwal di sebagian wilayah Jawa Timur.",
    verifiedFactSnippet:
      "Sesuai dengan pengumuman jadwal pemeliharaan resmi pada pln.co.id.",
  },
];
