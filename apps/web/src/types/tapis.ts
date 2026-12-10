export type NavTab = "analisis" | "riwayat" | "tentang";

export type AnalysisPhase = "staging" | "progress" | "result" | "error";

export type VerdictCategory =
  | "valid"
  | "hoaks"
  | "ai"
  | "phishing"
  | "ambigu";

export type SlotKey = "text" | "url" | "pdf" | "image" | "video";

export interface MediaAttachment {
  name: string;
  sizeBytes: number;
  sizeLabel: string;
  mimeType: string;
  file?: File;
  previewUrl?: string;
  pages?: number;
  durationSec?: number;
}

export interface StagingPayload {
  text: string;
  url: string;
  urlBadge?: string;
  pdf: MediaAttachment | null;
  image: MediaAttachment | null;
  video: MediaAttachment | null;
  selected: Record<SlotKey, boolean>;
}

export interface DetectionSource {
  domain: string;
  title: string;
  url: string;
}

export interface AnalysisResult {
  id: string;
  code: string;
  title: string;
  verdict: VerdictCategory;
  verdictPillLabel: string;
  summaryCardVerdictLabel: string;
  validPercent: number;
  riskPercent: number;
  latencySec: number;
  sha256Short: string;
  timestampLabel: string;
  createdAt: number;
  shortCircuit: boolean;
  isGrayZone: boolean;
  scenarioTag?: string;
  inputMeta: {
    hasText: boolean;
    hasUrl: boolean;
    hasPdf: boolean;
    hasImage: boolean;
    hasVideo: boolean;
    primaryMetaLabel: string;
  };
  pathwayA: {
    badgeLabel: string;
    detail: string;
    summaryMiniLabel: string;
    summaryMiniValue: string;
    skipped?: boolean;
  };
  pathwayB: {
    badgeLabel: string;
    detail: string;
    summaryMiniLabel: string;
    summaryMiniValue: string;
  };
  pathwayC: {
    badgeLabel: string;
    detail?: string;
    verbatimQuote: string;
    sources: DetectionSource[];
    summaryMiniLabel: string;
    summaryMiniValue: string;
    skipped?: boolean;
  };
  claimSnippet: string;
  verifiedFactSnippet: string;
  safeActionHint?: string;
  grayZoneSteps?: string[];
}

export type SseStageStatus = "waiting" | "running" | "done" | "skipped";

export interface SseProgressState {
  elapsedSec: number;
  selectedCount: number;
  stage1: {
    status: SseStageStatus;
    durationLabel?: string;
    detail: string;
  };
  stage2: {
    status: SseStageStatus;
    pathwayADetail: string;
    pathwayBDetail: string;
    pathwayCDetail: string;
  };
  stage3: {
    status: SseStageStatus;
    detail: string;
  };
}

export interface ShareTargetPreview {
  textCount: number;
  urlCount: number;
  imageCount: number;
  pdfCount: number;
  videoCount: number;
}
