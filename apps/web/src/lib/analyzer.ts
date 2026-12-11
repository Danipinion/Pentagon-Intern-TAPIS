import type {
  AnalysisResult,
  MediaAttachment,
  SseProgressState,
  StagingPayload,
  VerdictCategory,
} from "../types/tapis";

const API_BASE_URL =
  ((import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_API_URL ?? "")
    .replace(/\/+$/, "") || "/api/v1";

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
  file: File,
): Promise<FileValidationOutcome> {
  const lowerName = file.name.toLowerCase();
  const isPdf = file.type === "application/pdf" || lowerName.endsWith(".pdf");
  const isImage =
    file.type.startsWith("image/") || /\.(jpg|jpeg|png|webp)$/i.test(lowerName);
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
        sizeLabel: `${formatBytes(file.size)}`,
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

interface ApiAnalysisResponse {
  summary_card?: {
    headline?: string;
    key_finding?: string;
    sources?: Array<{ title: string; domain: string; url: string }>;
  };
  request_id: string;
  cached: boolean;
  verdict: string;
  verdict_category: string;
  positive_score: number;
  negative_score: number;
  latency_sec: number;
  content_hash: string;
  short_circuit: boolean;
  is_gray_zone: boolean;
  pathways: {
    pathway_a: {
      badge_label: string;
      detail: string;
      summary_mini_label: string;
      summary_mini_value: string;
      skipped?: boolean;
    };
    pathway_b: {
      badge_label: string;
      detail: string;
      summary_mini_label: string;
      summary_mini_value: string;
    };
    pathway_c: {
      badge_label: string;
      detail?: string;
      verbatim_quote: string;
      sources: Array<{ domain: string; title: string; url: string }>;
      summary_mini_label: string;
      summary_mini_value: string;
      skipped?: boolean;
    };
  };
  claim_snippet?: string;
  verified_fact_snippet?: string;
  safe_action_hint?: string;
  gray_zone_steps?: string[];
}

function normalizeVerdictCategory(cat: string): VerdictCategory {
  if (cat === "valid" || cat === "hoaks" || cat === "ai" || cat === "phishing" || cat === "ambigu") {
    return cat;
  }
  return "ambigu";
}

function mapApiResponseToAnalysisResult(
  api: ApiAnalysisResponse,
  payload: StagingPayload,
  nextSeqNumber: number,
): AnalysisResult {
  const now = new Date();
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

  const verdict = normalizeVerdictCategory(api.verdict_category);
  const titleSource =
    (isSelectedText && payload.text.trim()) ||
    api.claim_snippet ||
    primaryMetaLabel;
  const title =
    titleSource.length > 72 ? `${titleSource.slice(0, 69)}...` : titleSource;

  return {
    id: api.request_id || `tap-${Date.now()}`,
    code: `#TAP-${String(nextSeqNumber).padStart(3, "0")}`,
    title,
    verdict,
    verdictPillLabel: api.verdict || "Perlu Verifikasi Lanjut",
    summaryCardVerdictLabel: (api.verdict || "PERLU VERIFIKASI").toUpperCase(),
    validPercent: Math.round(api.positive_score ?? 50),
    riskPercent: Math.round(api.negative_score ?? 50),
    latencySec: Number((api.latency_sec ?? 0).toFixed(2)),
    sha256Short: api.content_hash || shortPseudoHash(titleSource),
    timestampLabel: formatWibNow(now),
    createdAt: now.getTime(),
    shortCircuit: Boolean(api.short_circuit),
    isGrayZone: Boolean(api.is_gray_zone),
    inputMeta: {
      hasText: isSelectedText,
      hasUrl: isSelectedUrl,
      hasPdf: isSelectedPdf,
      hasImage: isSelectedImage,
      hasVideo: isSelectedVideo,
      primaryMetaLabel,
    },
    pathwayA: {
      badgeLabel: api.pathways?.pathway_a?.badge_label ?? "Indikasi AI",
      detail: api.pathways?.pathway_a?.detail ?? "",
      summaryMiniLabel: api.pathways?.pathway_a?.summary_mini_label ?? "Sintetik AI",
      summaryMiniValue: api.pathways?.pathway_a?.summary_mini_value ?? "-",
      skipped: api.pathways?.pathway_a?.skipped,
    },
    pathwayB: {
      badgeLabel: api.pathways?.pathway_b?.badge_label ?? "Phishing",
      detail: api.pathways?.pathway_b?.detail ?? "",
      summaryMiniLabel: api.pathways?.pathway_b?.summary_mini_label ?? "Phishing",
      summaryMiniValue: api.pathways?.pathway_b?.summary_mini_value ?? "-",
    },
    pathwayC: {
      badgeLabel: api.pathways?.pathway_c?.badge_label ?? "Uji Fakta",
      detail: api.pathways?.pathway_c?.detail,
      verbatimQuote:
        api.pathways?.pathway_c?.verbatim_quote ||
        api.summary_card?.key_finding ||
        api.pathways?.pathway_c?.detail ||
        "",
      sources:
        api.pathways?.pathway_c?.sources?.length
          ? api.pathways.pathway_c.sources
          : (api.summary_card?.sources ?? []),
      summaryMiniLabel: api.pathways?.pathway_c?.summary_mini_label ?? "Uji Fakta",
      summaryMiniValue: api.pathways?.pathway_c?.summary_mini_value ?? "-",
      skipped: api.pathways?.pathway_c?.skipped,
    },
    claimSnippet: api.claim_snippet || titleSource.slice(0, 140),
    verifiedFactSnippet:
      api.verified_fact_snippet ||
      api.pathways?.pathway_c?.detail ||
      "Pemeriksaan selesai.",
    safeActionHint: api.safe_action_hint,
    grayZoneSteps: api.gray_zone_steps,
  };
}

export async function analyzePayloadWithApi(
  payload: StagingPayload,
  nextSeqNumber: number,
  onProgress: (updater: (prev: SseProgressState) => SseProgressState) => void,
  signal?: AbortSignal,
): Promise<AnalysisResult> {
  const formData = new FormData();
  if (payload.text.trim() && payload.selected.text) {
    formData.append("text", payload.text.trim());
  }
  if (payload.url.trim() && payload.selected.url) {
    formData.append("urls", payload.url.trim());
  }
  if (payload.pdf?.file && payload.selected.pdf) {
    formData.append("pdf", payload.pdf.file, payload.pdf.name);
  }
  if (payload.image?.file && payload.selected.image) {
    formData.append("image", payload.image.file, payload.image.name);
  }
  if (payload.video?.file && payload.selected.video) {
    formData.append("video", payload.video.file, payload.video.name);
  }

  const response = await fetch(`${API_BASE_URL}/analyze/stream`, {
    method: "POST",
    body: formData,
    signal,
  });

  if (!response.ok || !response.body) {
    const errText = await response.text().catch(() => "");
    throw new Error(errText || `HTTP ${response.status} dari backend TAPIS`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let finalApiResult: ApiAnalysisResponse | null = null;

  const handleEvent = (eventName: string, rawData: string) => {
    let parsed: { stage?: string; message?: string; data?: ApiAnalysisResponse } = {};
    try {
      parsed = JSON.parse(rawData);
    } catch {
      return;
    }
    const stage = parsed.stage || eventName;
    const msg = parsed.message || "";

    if (stage === "error") {
      throw new Error(msg || "Terjadi kesalahan pada AI Engine.");
    }

    if ((stage === "complete" || stage === "result") && parsed.data) {
      finalApiResult = parsed.data;
      return;
    }

    if (stage === "ingestion" || stage === "media_bridge" || stage === "stage1") {
      onProgress((prev) => ({
        ...prev,
        stage1: { status: "running", detail: msg || prev.stage1.detail },
      }));
    } else if (
      stage === "parallel_detection" ||
      stage === "detection" ||
      stage === "stage2"
    ) {
      onProgress((prev) => ({
        ...prev,
        stage1: { ...prev.stage1, status: "done" },
        stage2: {
          status: "running",
          pathwayADetail: msg || prev.stage2.pathwayADetail,
          pathwayBDetail: msg || prev.stage2.pathwayBDetail,
          pathwayCDetail: prev.stage2.pathwayCDetail,
        },
      }));
    } else if (
      stage === "fact_check" ||
      stage === "factcheck" ||
      stage === "stage3"
    ) {
      onProgress((prev) => ({
        ...prev,
        stage1: { ...prev.stage1, status: "done" },
        stage2: { ...prev.stage2, status: "done" },
        stage3: { status: "running", detail: msg || prev.stage3.detail },
      }));
    }
  };

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const chunks = buffer.split("\n\n");
    buffer = chunks.pop() ?? "";
    for (const chunk of chunks) {
      let eventName = "message";
      const dataLines: string[] = [];
      for (const line of chunk.split("\n")) {
        if (line.startsWith("event:")) {
          eventName = line.slice(6).trim();
        } else if (line.startsWith("data:")) {
          dataLines.push(line.slice(5).trim());
        }
      }
      if (dataLines.length > 0) {
        handleEvent(eventName, dataLines.join("\n"));
      }
    }
  }

  if (!finalApiResult) {
    throw new Error("Stream selesai tanpa mengembalikan hasil analisis.");
  }

  return mapApiResponseToAnalysisResult(finalApiResult, payload, nextSeqNumber);
}

function extractDomain(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./, "");
  } catch {
    return rawUrl;
  }
}
