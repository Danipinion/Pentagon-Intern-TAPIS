import { motion } from "framer-motion";
import {
  CheckCircle2,
  Cpu,
  FileSearch,
  GitFork,
  GlobeLock,
  Loader2,
  Radio,
  RefreshCw,
  WifiOff,
  X,
} from "lucide-react";
import type { SseProgressState } from "../../types/tapis";

interface LiveProgressViewProps {
  progress: SseProgressState;
  isError: boolean;
  onCancel: () => void;
  onRetry: () => void;
  onBackToInput: () => void;
}

export function LiveProgressView({
  progress,
  isError,
  onCancel,
  onRetry,
  onBackToInput,
}: LiveProgressViewProps) {
  if (isError) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        className="mx-auto max-w-[700px] py-4"
      >
        <section
          role="alert"
          className="rounded-2xl border border-[#FCA5A5] bg-[#FFFFFF] p-6 sm:p-8"
        >
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FEE2E2] text-[#991B1B]">
              <WifiOff size={20} aria-hidden="true" />
            </span>
            <h1 className="font-display text-xl font-bold text-[#0F1115]">
              Koneksi Analisis Terputus
            </h1>
          </div>

          <p className="mt-3 text-sm leading-relaxed text-[#525866]">
            Server verifikasi tidak merespons atau perangkat sedang offline.
            Data input Anda tetap aman tersimpan di Staging Area.
          </p>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[10px] bg-[#D91E24] px-5 text-sm font-semibold text-[#FFFFFF] hover:bg-[#B5171C]"
            >
              <RefreshCw size={16} aria-hidden="true" />
              <span>Coba Lagi</span>
            </button>
            <button
              type="button"
              onClick={onBackToInput}
              className="inline-flex min-h-[44px] items-center justify-center rounded-[10px] border border-[#717784] bg-[#FFFFFF] px-5 text-sm font-semibold text-[#0F1115] hover:bg-[#F7F8FA]"
            >
              Kembali ke Input
            </button>
          </div>
        </section>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.25 }}
      className="mx-auto max-w-[700px] space-y-4"
    >
      <section className="space-y-5 rounded-2xl border border-[#E2E6ED] bg-[#FFFFFF] p-5 sm:p-8">
        <div className="space-y-2">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#FCD34D] bg-[#FFFBEB] px-3 py-1 text-xs font-semibold text-[#92400E]">
            <Radio size={14} aria-hidden="true" />
            <span>Live SSE Telemetry</span>
          </span>

          <h1 className="font-display text-2xl font-bold text-[#0F1115]">
            Sedang Menapis Konten...
          </h1>
          <p className="font-mono text-xs font-medium text-[#525866]">
            Waktu berjalan: {progress.elapsedSec.toFixed(1)} dtk ·{" "}
            {progress.selectedCount} payload diproses
          </p>
        </div>

        <div className="space-y-3">
          {/* Tahap 1 */}
          <StageBox
            title="1. Ekstraksi & Forensik Data"
            status={progress.stage1.status}
            statusLabel={
              progress.stage1.status === "done"
                ? `SELESAI · ${progress.stage1.durationLabel ?? "0.4s"}`
                : progress.stage1.status === "running"
                  ? "BERJALAN"
                  : "MENUNGGU"
            }
            detail={progress.stage1.detail}
            icon={
              progress.stage1.status === "done" ? (
                <CheckCircle2 size={18} aria-hidden="true" />
              ) : (
                <Loader2
                  size={18}
                  aria-hidden="true"
                  className={
                    progress.stage1.status === "running" ? "animate-spin" : ""
                  }
                />
              )
            }
          />

          {/* Tahap 2: Deteksi Paralel Tiga Jalur */}
          <motion.div
            layout
            className={`rounded-xl border p-4 transition-colors ${
              progress.stage2.status === "done"
                ? "border-[#6EE7B7] bg-[#ECFDF5]"
                : progress.stage2.status === "running"
                  ? "border-[#D91E24] bg-[#FFFFFF]"
                  : "border-[#E2E6ED] bg-[#F7F8FA]"
            }`}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                {progress.stage2.status === "done" ? (
                  <CheckCircle2
                    size={18}
                    aria-hidden="true"
                    className="shrink-0 text-[#065F46]"
                  />
                ) : (
                  <Loader2
                    size={18}
                    aria-hidden="true"
                    className={`shrink-0 ${
                      progress.stage2.status === "running"
                        ? "animate-spin text-[#D91E24]"
                        : "text-[#525866]"
                    }`}
                  />
                )}
                <span
                  className={`text-sm font-semibold ${
                    progress.stage2.status === "done"
                      ? "text-[#065F46]"
                      : progress.stage2.status === "running"
                        ? "text-[#0F1115]"
                        : "text-[#525866]"
                  }`}
                >
                  2. Deteksi Paralel Tiga Jalur
                </span>
              </div>

              <span
                className={`font-mono text-xs font-bold ${
                  progress.stage2.status === "done"
                    ? "text-[#065F46]"
                    : progress.stage2.status === "running"
                      ? "text-[#D91E24]"
                      : "text-[#525866]"
                }`}
              >
                {progress.stage2.status === "done"
                  ? "SELESAI"
                  : progress.stage2.status === "running"
                    ? "BERJALAN"
                    : "MENUNGGU"}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <div className="rounded-lg border border-[#C4B5FD] bg-[#F5F3FF] p-3">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#6D28D9]">
                  <Cpu size={14} aria-hidden="true" />
                  <span>Jalur A (AI Sintetik)</span>
                </div>
                <p className="mt-1 text-xs leading-snug text-[#525866]">
                  {progress.stage2.pathwayADetail}
                </p>
              </div>

              <div className="rounded-lg border border-[#F87171] bg-[#FEE2E2] p-3">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#991B1B]">
                  <GitFork size={14} aria-hidden="true" />
                  <span>Jalur B (Phishing &amp; QR)</span>
                </div>
                <p className="mt-1 text-xs leading-snug text-[#525866]">
                  {progress.stage2.pathwayBDetail}
                </p>
              </div>

              <div className="rounded-lg border border-[#E2E6ED] bg-[#F7F8FA] p-3">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0F1115]">
                  <FileSearch size={14} aria-hidden="true" />
                  <span>Jalur C (Klaim &amp; OCR)</span>
                </div>
                <p className="mt-1 text-xs leading-snug text-[#525866]">
                  {progress.stage2.pathwayCDetail}
                </p>
              </div>
            </div>
          </motion.div>

          {/* Tahap 3 */}
          <StageBox
            title="3. Verifikasi Fakta Web & Uji Bukti NLI"
            status={progress.stage3.status}
            statusLabel={
              progress.stage3.status === "done"
                ? "SELESAI"
                : progress.stage3.status === "skipped"
                  ? "SHORT-CIRCUIT"
                  : progress.stage3.status === "running"
                    ? "BERJALAN"
                    : "MENUNGGU"
            }
            detail={progress.stage3.detail}
            icon={
              progress.stage3.status === "done" ? (
                <CheckCircle2 size={18} aria-hidden="true" />
              ) : progress.stage3.status === "running" ? (
                <Loader2 size={18} aria-hidden="true" className="animate-spin" />
              ) : (
                <GlobeLock size={18} aria-hidden="true" />
              )
            }
          />
        </div>

        <button
          type="button"
          onClick={onCancel}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[10px] border border-[#717784] bg-[#FFFFFF] px-4 text-sm font-semibold text-[#525866] hover:bg-[#F7F8FA] hover:text-[#0F1115]"
        >
          <X size={16} aria-hidden="true" />
          <span>Batalkan Analisis</span>
        </button>
      </section>
    </motion.div>
  );
}

interface StageBoxProps {
  title: string;
  status: "waiting" | "running" | "done" | "skipped";
  statusLabel: string;
  detail: string;
  icon: React.ReactNode;
}

function StageBox({
  title,
  status,
  statusLabel,
  detail,
  icon,
}: StageBoxProps) {
  const tone =
    status === "done"
      ? "border-[#6EE7B7] bg-[#ECFDF5] text-[#065F46]"
      : status === "running"
        ? "border-[#D91E24] bg-[#FFFFFF] text-[#0F1115]"
        : status === "skipped"
          ? "border-[#F87171] bg-[#FEE2E2] text-[#991B1B]"
          : "border-[#E2E6ED] bg-[#F7F8FA] text-[#525866]";

  return (
    <motion.div layout className={`rounded-xl border p-4 ${tone}`}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="shrink-0">{icon}</span>
          <span className="text-sm font-semibold">{title}</span>
        </div>
        <span className="font-mono text-xs font-bold">{statusLabel}</span>
      </div>
      <p className="mt-1.5 text-xs leading-relaxed text-[#0F1115]">{detail}</p>
    </motion.div>
  );
}
