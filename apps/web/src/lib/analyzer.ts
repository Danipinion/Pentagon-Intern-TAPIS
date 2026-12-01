import type {
  AnalysisResult,
  MediaAttachment,
  StagingPayload,
} from "../types/tapis";
import { SEED_HISTORY_RECORDS } from "../data/scenarios";

const URL_REGEX = /https?:\/\/[^\s<>"')]+/i;

export const MAX_PDF_BYTES = 10 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024;
export const MAX_VIDEO_DURATION_SEC = 60;
export const MAX_IMAGE_BYTES = 15 * 1024 * 1024;

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

export function extractFirstUrl(text: string): string {
  const match = text.match(URL_REGEX);
  return match ? match[0] : "";
}

export function inferUrlBadge(url: string): string | undefined {
  if (!url) return undefined;
  const lower = url.toLowerCase();
  if (
    lower.includes(".xyz") ||
    lower.includes(".top") ||
    lower.includes("hadiah") ||
    lower.includes("klaim-bansos")
  ) {
    return "Domain Baru";
  }
  if (lower.includes(".go.id") || lower.includes(".ac.id")) {
    return "Domain Resmi .go.id";
  }
  return "Tautan Eksternal";
}

export function countActiveSlots(payload: StagingPayload): number {
  let count = 0;
  if (payload.text.trim()) count += 1;
  if (payload.url.trim()) count += 1;
  if (payload.pdf) count += 1;
  if (payload.image) count += 1;
  if (payload.video) count += 1;
  return count;
}

export function countSelectedSlots(payload: StagingPayload): number {
  let count = 0;
  if (payload.text.trim() && payload.selected.text) count += 1;
  if (payload.url.trim() && payload.selected.url) count += 1;
  if (payload.pdf && payload.selected.pdf) count += 1;
  if (payload.image && payload.selected.image) count += 1;
  if (payload.video && payload.selected.video) count += 1;
  return count;
}

export function readVideoDuration(file: File): Promise<number | null> {
  return new Promise((resolve) => {
    const video = document.createElement("video");
    video.preload = "metadata";
    const objectUrl = URL.createObjectURL(file);
    video.onloadedmetadata = () => {
      const duration = Number.isFinite(video.duration) ? video.duration : null;
      URL.revokeObjectURL(objectUrl);
      resolve(duration);
    };
    video.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(null);
    };
    video.src = objectUrl;
  });
}

export interface FileValidationOutcome {
  ok: boolean;
  slot?: "pdf" | "image" | "video";
  attachment?: MediaAttachment;
  errorTitle?: string;
  errorDetail?: string;
}

export async function validateAndBuildAttachment(
  file: File
): Promise<FileValidationOutcome> {
  const lowerName = file.name.toLowerCase();
  const isPdf =
    file.type === "application/pdf" || lowerName.endsWith(".pdf");
  const isImage =
    file.type.startsWith("image/") ||
    /\.(jpg|jpeg|png|webp)$/i.test(lowerName);
  const isVideo =
    file.type.startsWith("video/") || /\.(mp4|webm|mov)$/i.test(lowerName);

  if (!isPdf && !isImage && !isVideo) {
    return {
      ok: false,
      errorTitle: "Format file belum didukung",
      errorDetail: `${file.name} tidak dikenali. Gunakan JPG/PNG/WEBP, video MP4 (maks. 60 dtk), atau PDF (maks. 10 MB).`,
    };
  }

  if (isPdf) {
    if (file.size > MAX_PDF_BYTES) {
      return {
        ok: false,
        errorTitle: "Ukuran atau durasi file melebihi batas aman",
        errorDetail: `${file.name} (${formatBytes(file.size)}) ditolak karena melebihi batas PDF maks. 10 MB / 15 hal.`,
      };
    }
    return {
      ok: true,
      slot: "pdf",
      attachment: {
        name: file.name,
        sizeBytes: file.size,
        sizeLabel: `${formatBytes(file.size)} · Siap dipindai`,
        mimeType: "application/pdf",
      },
    };
  }

  if (isImage) {
    if (file.size > MAX_IMAGE_BYTES) {
      return {
        ok: false,
        errorTitle: "Ukuran gambar melebihi batas aman",
        errorDetail: `${file.name} (${formatBytes(file.size)}) melebihi batas 15 MB. Kompres gambar lalu unggah ulang.`,
      };
    }
    const previewUrl = URL.createObjectURL(file);
    return {
      ok: true,
      slot: "image",
      attachment: {
        name: file.name,
        sizeBytes: file.size,
        sizeLabel: formatBytes(file.size),
        mimeType: file.type || "image/jpeg",
        previewUrl,
      },
    };
  }

  const durationSec = await readVideoDuration(file);
  if (durationSec !== null && durationSec > MAX_VIDEO_DURATION_SEC) {
    return {
      ok: false,
      errorTitle: "Ukuran atau durasi file melebihi batas aman",
      errorDetail: `${file.name} berdurasi ${Math.round(durationSec)} dtk, melebihi batas Video maks. 60 dtk. Potong durasi lalu coba lagi.`,
    };
  }
  if (file.size > MAX_VIDEO_BYTES) {
    return {
      ok: false,
      errorTitle: "Ukuran atau durasi file melebihi batas aman",
      errorDetail: `${file.name} (${formatBytes(file.size)}) melebihi batas Video maks. 50 MB / 60 dtk.`,
    };
  }

  const durationText =
    durationSec !== null ? ` · ${Math.round(durationSec)} dtk` : "";
  return {
    ok: true,
    slot: "video",
    attachment: {
      name: file.name,
      sizeBytes: file.size,
      sizeLabel: `${formatBytes(file.size)}${durationText}`,
      mimeType: file.type || "video/mp4",
      durationSec: durationSec !== null ? Math.round(durationSec) : undefined,
    },
  };
}

function formatWibNow(now: Date): string {
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "Mei",
    "Jun",
    "Jul",
    "Agu",
    "Sep",
    "Okt",
    "Nov",
    "Des",
  ];
  const day = now.getDate();
  const mon = months[now.getMonth()];
  const year = now.getFullYear();
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  return `${day} ${mon} ${year}, ${hh}:${mm} WIB`;
}

function shortPseudoHash(input: string): string {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const hex = (h >>> 0).toString(16).padStart(8, "0");
  return `sha256:${hex.slice(0, 4)}...${hex.slice(4)}`;
}

export function buildSimulatedAnalysisResult(
  payload: StagingPayload,
  nextSeqNumber: number
): AnalysisResult {
  const now = new Date();
  const id = `tap-${Date.now()}`;
  const code = `#TAP-${String(nextSeqNumber).padStart(3, "0")}`;
  const textLower = payload.text.toLowerCase();
  const urlLower = payload.url.toLowerCase();
  const combined = `${textLower} ${urlLower} ${payload.pdf?.name ?? ""} ${payload.image?.name ?? ""} ${payload.video?.name ?? ""}`.toLowerCase();

  const isSelectedText = Boolean(payload.text.trim() && payload.selected.text);
  const isSelectedUrl = Boolean(payload.url.trim() && payload.selected.url);
  const isSelectedPdf = Boolean(payload.pdf && payload.selected.pdf);
  const isSelectedImage = Boolean(payload.image && payload.selected.image);
  const isSelectedVideo = Boolean(payload.video && payload.selected.video);

  const primaryMetaLabel =
    (isSelectedUrl && extractDomain(payload.url)) ||
    (isSelectedPdf && payload.pdf?.name) ||
    (isSelectedVideo && payload.video?.name) ||
    (isSelectedImage && payload.image?.name) ||
    "Teks Pesan";

  // Match known scenarios first for crisp parity with tapis_hifi.figcraft
  if (
    combined.includes("login-hadiah-bank.top") ||
    combined.includes("rekening anda dibekukan") ||
    (combined.includes("qr") && combined.includes("aktivasi"))
  ) {
    const base = SEED_HISTORY_RECORDS[4];
    return {
      ...base,
      id,
      code,
      timestampLabel: formatWibNow(now),
      createdAt: now.getTime(),
      inputMeta: {
        hasText: isSelectedText,
        hasUrl: isSelectedUrl,
        hasPdf: isSelectedPdf,
        hasImage: isSelectedImage,
        hasVideo: isSelectedVideo,
        primaryMetaLabel: primaryMetaLabel || base.inputMeta.primaryMetaLabel,
      },
    };
  }

  if (
    combined.includes("klaim-bansos-2026.xyz") ||
    (combined.includes("2.500.000") && combined.includes("cair hari ini"))
  ) {
    const base = SEED_HISTORY_RECORDS[0];
    return {
      ...base,
      id,
      code,
      timestampLabel: formatWibNow(now),
      createdAt: now.getTime(),
      inputMeta: {
        hasText: isSelectedText,
        hasUrl: isSelectedUrl,
        hasPdf: isSelectedPdf,
        hasImage: isSelectedImage,
        hasVideo: isSelectedVideo,
        primaryMetaLabel: primaryMetaLabel || base.inputMeta.primaryMetaLabel,
      },
    };
  }

  if (combined.includes("klip_pidato_viral") || combined.includes("subsidi langsung")) {
    const base = SEED_HISTORY_RECORDS[2];
    return {
      ...base,
      id,
      code,
      timestampLabel: formatWibNow(now),
      createdAt: now.getTime(),
      inputMeta: {
        hasText: isSelectedText,
        hasUrl: isSelectedUrl,
        hasPdf: isSelectedPdf,
        hasImage: isSelectedImage,
        hasVideo: isSelectedVideo,
        primaryMetaLabel: primaryMetaLabel || base.inputMeta.primaryMetaLabel,
      },
    };
  }

  if (
    combined.includes("antrean") ||
    combined.includes("rekaman_antrean_loket")
  ) {
    const base = SEED_HISTORY_RECORDS[5];
    return {
      ...base,
      id,
      code,
      timestampLabel: formatWibNow(now),
      createdAt: now.getTime(),
      inputMeta: {
        hasText: isSelectedText,
        hasUrl: isSelectedUrl,
        hasPdf: isSelectedPdf,
        hasImage: isSelectedImage,
        hasVideo: isSelectedVideo,
        primaryMetaLabel: primaryMetaLabel || base.inputMeta.primaryMetaLabel,
      },
    };
  }

  if (
    combined.includes("kemdikbud.go.id") ||
    combined.includes("kip kuliah") ||
    urlLower.includes(".go.id")
  ) {
    const base = SEED_HISTORY_RECORDS[3];
    const domain = extractDomain(payload.url) || "portal.go.id";
    return {
      ...base,
      id,
      code,
      title:
        payload.text.trim().slice(0, 68) ||
        `Verifikasi Tautan Resmi ${domain}`,
      timestampLabel: formatWibNow(now),
      createdAt: now.getTime(),
      claimSnippet:
        payload.text.trim().slice(0, 110) ||
        `Tautan ke ${domain} terverifikasi.`,
      verifiedFactSnippet: `Konten selaras dengan kanal resmi ${domain} dan tidak menunjukkan manipulasi phishing maupun AI.`,
      inputMeta: {
        hasText: isSelectedText,
        hasUrl: isSelectedUrl,
        hasPdf: isSelectedPdf,
        hasImage: isSelectedImage,
        hasVideo: isSelectedVideo,
        primaryMetaLabel: primaryMetaLabel || domain,
      },
    };
  }

  // Dynamic fallback simulation for any arbitrary user input
  const hasUrgencySignals =
    /cair|hadiah|gratis|kuota habis|segera|otp|pin|blokir|transfer|menang|daftar cepat/i.test(
      combined
    );
  const hasSuspiciousDomain =
    isSelectedUrl && /\.(xyz|top|buzz|click|site|online|vip)/i.test(urlLower);

  const snippet =
    payload.text.trim().slice(0, 72) ||
    payload.url.trim() ||
    payload.pdf?.name ||
    payload.image?.name ||
    payload.video?.name ||
    "Payload Uji Lokal";

  if (hasSuspiciousDomain || (hasUrgencySignals && isSelectedUrl)) {
    return {
      id,
      code,
      title: snippet,
      verdict: "phishing",
      verdictPillLabel: "PHISHING & DISINFORMASI TERDETEKSI",
      summaryCardVerdictLabel: "PHISHING & HOAKS (86%)",
      validPercent: 14,
      riskPercent: 86,
      latencySec: 0.45,
      sha256Short: shortPseudoHash(snippet),
      timestampLabel: formatWibNow(now),
      createdAt: now.getTime(),
      shortCircuit: true,
      isGrayZone: false,
      scenarioTag: "Simulasi Lokal",
      inputMeta: {
        hasText: isSelectedText,
        hasUrl: isSelectedUrl,
        hasPdf: isSelectedPdf,
        hasImage: isSelectedImage,
        hasVideo: isSelectedVideo,
        primaryMetaLabel,
      },
      pathwayA: {
        badgeLabel: "Dilewati (Short-Circuit)",
        detail:
          "Analisis sintetik dilewati karena tautan berisiko tinggi memicu penghentian cepat Jalur B.",
        summaryMiniLabel: "Sintetik AI",
        summaryMiniValue: "Dilewati",
        skipped: true,
      },
      pathwayB: {
        badgeLabel: "Bahaya Kritis (92%)",
        detail: `Terdeteksi domain berisiko (${primaryMetaLabel}) disertai pola urgensi social engineering.`,
        summaryMiniLabel: "Phishing",
        summaryMiniValue: "Kritis (92%)",
      },
      pathwayC: {
        badgeLabel: "Dilewati (Short-Circuit < 0.5s)",
        detail:
          "Scraping web dilewati agar tautan mencurigakan tidak diakses lebih lanjut.",
        verbatimQuote:
          '"Tindakan aman: Hindari membuka tautan tidak dikenal dan jangan masukkan data pribadi maupun OTP."',
        sources: [],
        summaryMiniLabel: "Uji Fakta",
        summaryMiniValue: "Short-Circuit",
        skipped: true,
      },
      claimSnippet: snippet,
      verifiedFactSnippet:
        "Simulasi lokal mendeteksi indikator phishing dan kalimat urgensi pada payload Anda.",
      safeActionHint:
        "Tindakan Aman: Jangan klik tautan, jangan unduh APK, dan jangan pernah membagikan kode OTP.",
    };
  }

  if (hasUrgencySignals) {
    return {
      id,
      code,
      title: snippet,
      verdict: "hoaks",
      verdictPillLabel: "INDIKASI HOAKS TERDETEKSI",
      summaryCardVerdictLabel: "INDIKASI HOAKS (76%)",
      validPercent: 24,
      riskPercent: 76,
      latencySec: 2.2,
      sha256Short: shortPseudoHash(snippet),
      timestampLabel: formatWibNow(now),
      createdAt: now.getTime(),
      shortCircuit: false,
      isGrayZone: false,
      scenarioTag: "Simulasi Lokal",
      inputMeta: {
        hasText: isSelectedText,
        hasUrl: isSelectedUrl,
        hasPdf: isSelectedPdf,
        hasImage: isSelectedImage,
        hasVideo: isSelectedVideo,
        primaryMetaLabel,
      },
      pathwayA: {
        badgeLabel: "Indikasi AI: 42% (Sedang)",
        detail:
          "Analisis lokal memeriksa pola kalimat dan metadata media lampiran tanpa jejak C2PA.",
        summaryMiniLabel: "Sintetik AI",
        summaryMiniValue: "42% Sedang",
      },
      pathwayB: {
        badgeLabel: "Waspada (68%)",
        detail:
          "Ditemukan pola kalimat desakan atau klaim hadiah yang umum muncul pada pesan berantai hoaks.",
        summaryMiniLabel: "Phishing",
        summaryMiniValue: "Waspada (68%)",
      },
      pathwayC: {
        badgeLabel: "Perlu Konfirmasi Resmi (Simulasi)",
        verbatimQuote:
          '"Mode simulasi lokal: Sambungkan backend FastAPI + SearXNG untuk mencocokkan klaim ini dengan artikel berita verbatim."',
        sources: [
          {
            domain: "turnbackhoax.id",
            title: "Basis Data Cek Fakta Masyarakat (MAFINDO)",
            url: "https://turnbackhoax.id",
          },
        ],
        summaryMiniLabel: "Uji Fakta",
        summaryMiniValue: "Terindikasi",
      },
      claimSnippet: snippet,
      verifiedFactSnippet:
        "Pola pesan menyerupai hoaks berantai; verifikasi lanjutan diperlukan melalui backend SearXNG.",
    };
  }

  return {
    id,
    code,
    title: snippet,
    verdict: "valid",
    verdictPillLabel: "INDIKASI AMAN (SIMULASI LOKAL)",
    summaryCardVerdictLabel: "KONTEN AMAN (88%)",
    validPercent: 88,
    riskPercent: 12,
    latencySec: 1.7,
    sha256Short: shortPseudoHash(snippet),
    timestampLabel: formatWibNow(now),
    createdAt: now.getTime(),
    shortCircuit: false,
    isGrayZone: false,
    scenarioTag: "Simulasi Lokal",
    inputMeta: {
      hasText: isSelectedText,
      hasUrl: isSelectedUrl,
      hasPdf: isSelectedPdf,
      hasImage: isSelectedImage,
      hasVideo: isSelectedVideo,
      primaryMetaLabel,
    },
    pathwayA: {
      badgeLabel: "Indikasi AI: 12% (Rendah)",
      detail:
        "Tidak ditemukan pola manipulatif menonjol pada pemeriksaan struktur input lokal.",
      summaryMiniLabel: "Sintetik AI",
      summaryMiniValue: "12% Rendah",
    },
    pathwayB: {
      badgeLabel: "Aman (5%)",
      detail:
        "Tidak ada domain berisiko tinggi atau kalimat manipulasi urgensi.",
      summaryMiniLabel: "Phishing",
      summaryMiniValue: "Aman (5%)",
    },
    pathwayC: {
      badgeLabel: "Mode Simulasi Lokal",
      verbatimQuote:
        '"Mode simulasi lokal aktif (belum terhubung ke backend FastAPI + SearXNG). Hasil ini berdasarkan inspeksi input sisi klien."',
      sources: [
        {
          domain: "kominfo.go.id",
          title: "Portal Informasi & Literasi Digital Resmi",
          url: "https://www.kominfo.go.id",
        },
      ],
      summaryMiniLabel: "Uji Fakta",
      summaryMiniValue: "Simulasi Aman",
    },
    claimSnippet: snippet,
    verifiedFactSnippet:
      "Tidak ditemukan indikator phishing atau hoaks pada inspeksi simulasi lokal.",
  };
}

function extractDomain(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./, "");
  } catch {
    return rawUrl;
  }
}
