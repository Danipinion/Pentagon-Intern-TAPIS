import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  FileText,
  RefreshCw,
  Search,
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

  const activeStep =
    progress.stage1.status !== "done"
      ? 1
      : progress.stage2.status !== "done"
        ? 2
        : 3;

  const stepLabel =
    activeStep === 1
      ? "Langkah 1 dari 3 · Mengekstrak teks, tautan & metadata forensik..."
      : activeStep === 2
        ? "Langkah 2 dari 3 · Menjalankan deteksi AI sintetis, phishing & klaim..."
        : "Langkah 3 dari 3 · Memverifikasi fakta web & uji bukti NLI...";

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
      className="flex min-h-[calc(100dvh-140px)] flex-col items-center justify-center px-4 text-center"
    >
      {/* Animated Magnifying Glass Scanning Row */}
      <div className="relative flex items-center justify-center gap-3 py-6 sm:gap-4">
        {[0, 1, 2, 3, 4, 5, 6].map((idx) => {
          const isChecked = idx > 3;
          const isCenter = idx === 3;
          return (
            <motion.div
              key={idx}
              animate={{
                x: [0, -28, 0],
                opacity:
                  idx === 0 || idx === 6 ? [0.35, 0.7, 0.35] : [0.65, 1, 0.65],
              }}
              transition={{
                duration: 2.2,
                repeat: Infinity,
                ease: "easeInOut",
                delay: idx * 0.06,
              }}
              className={`flex h-10 w-9 items-center justify-center rounded-lg border transition-colors sm:h-11 sm:w-10 ${
                isCenter
                  ? "border-transparent bg-transparent"
                  : isChecked
                    ? "border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]"
                    : "border-[#E2E6ED] bg-[#F7F8FA] text-[#94A3B8]"
              }`}
            >
              {!isCenter &&
                (isChecked ? (
                  <Check size={16} strokeWidth={2.5} aria-hidden="true" />
                ) : (
                  <FileText size={16} aria-hidden="true" />
                ))}
            </motion.div>
          );
        })}

        {/* Center Magnifying Glass */}
        <motion.div
          animate={{ scale: [1, 1.06, 1] }}
          transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
          className="absolute left-1/2 flex h-16 w-16 -translate-x-1/2 items-center justify-center rounded-full border-4 border-[#D91E24] bg-[#FFFFFF] text-[#D91E24] shadow-[0_14px_32px_-8px_rgba(217,30,36,0.28)] sm:h-[72px] sm:w-[72px]"
        >
          <Search size={26} strokeWidth={2.2} aria-hidden="true" />
          <span
            aria-hidden="true"
            className="absolute -right-2.5 -bottom-2.5 h-5 w-1.5 rotate-45 rounded-full bg-[#D91E24]"
          />
        </motion.div>
      </div>

      {/* Dynamic Step Text */}
      <div className="mt-4 max-w-[440px] space-y-2">
        <AnimatePresence mode="wait">
          <motion.p
            key={activeStep}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2 }}
            className="font-display text-base font-bold text-[#0F1115] sm:text-lg"
          >
            {stepLabel}
          </motion.p>
        </AnimatePresence>

        <p className="font-mono text-xs text-[#525866]">
          {progress.elapsedSec.toFixed(1)} dtk · {progress.selectedCount} payload
          diproses
        </p>
      </div>

      {/* Cancel Button */}
      <button
        type="button"
        onClick={onCancel}
        className="mt-8 inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full border border-[#E2E6ED] bg-[#FFFFFF] px-5 py-2 text-xs font-semibold text-[#525866] transition-colors hover:border-[#D91E24] hover:text-[#D91E24]"
      >
        <X size={14} aria-hidden="true" />
        <span>Batalkan Analisis</span>
      </button>
    </motion.div>
  );
}
