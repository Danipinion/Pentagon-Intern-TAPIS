import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, ImageDown, Share2, X } from "lucide-react";
import type { AnalysisResult } from "../../types/tapis";
import { VerdictPill } from "../../components/ui/VerdictPill";
import { ScoreRatioBar } from "../../components/ui/ScoreRatioBar";
import { SummaryCard } from "../card/SummaryCard";
import {
  downloadSummaryCardPng,
  shareSummaryCard,
} from "../../lib/cardExport";

interface HistoryDetailModalProps {
  item: AnalysisResult | null;
  onClose: () => void;
  onNotify: (text: string, tone?: "success" | "info" | "error") => void;
}

export function HistoryDetailModal({
  item,
  onClose,
  onNotify,
}: HistoryDetailModalProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!item) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [item, onClose]);

  const handleDownload = async () => {
    if (!item || !cardRef.current) return;
    setBusy(true);
    try {
      await downloadSummaryCardPng(
        cardRef.current,
        `tapis-${item.code.replace("#", "").toLowerCase()}.png`
      );
      onNotify(`Kartu PNG ${item.code} berhasil diunduh.`, "success");
    } catch {
      onNotify("Gagal mengekspor gambar PNG.", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleShare = async () => {
    if (!item || !cardRef.current) return;
    setBusy(true);
    try {
      const mode = await shareSummaryCard(
        cardRef.current,
        `TAPIS · ${item.summaryCardVerdictLabel}`,
        `${item.claimSnippet} | ${item.verifiedFactSnippet}`
      );
      if (mode === "fallback-download") {
        onNotify(
          "Fitur Bagikan langsung tidak didukung di browser ini; PNG kartu telah diunduh.",
          "info"
        );
      }
    } catch (err) {
      if (!(err instanceof DOMException && err.name === "AbortError")) {
        onNotify("Gagal membagikan kartu.", "error");
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <AnimatePresence>
      {item && (
        <motion.div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#0F1115]/60 md:items-center md:p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="detail-modal-title"
            initial={{ y: "100%", opacity: 0.9 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: "100%", opacity: 0.9 }}
            transition={{ type: "spring", stiffness: 360, damping: 34 }}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90dvh] w-full overflow-y-auto rounded-t-[20px] border border-[#E2E6ED] bg-[#FFFFFF] px-4 pt-3 pb-6 shadow-2xl md:max-w-[720px] md:rounded-2xl md:p-6"
          >
            {/* Mobile drag handle */}
            <div
              className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#CBD5E1] md:hidden"
              aria-hidden="true"
            />

            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h2
                  id="detail-modal-title"
                  className="font-display text-lg font-bold text-[#0F1115] sm:text-xl"
                >
                  Detail Riwayat Analisis · {item.code}
                </h2>
                <p className="mt-1 font-mono text-xs text-[#525866]">
                  {item.timestampLabel} · Latency {item.latencySec}s ·{" "}
                  {item.sha256Short}
                </p>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup detail riwayat"
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#E2E6ED] bg-[#F7F8FA] text-[#0F1115] hover:bg-[#F1F3F6]"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            {/* Verdict Summary Box */}
            <div
              className={`mt-4 space-y-3 rounded-xl border p-4 ${
                item.verdict === "valid"
                  ? "border-[#6EE7B7] bg-[#ECFDF5]"
                  : item.verdict === "ambigu"
                    ? "border-[#FCD34D] bg-[#FFFBEB]"
                    : "border-[#FCA5A5] bg-[#FEF2F2]"
              }`}
            >
              <VerdictPill
                verdict={item.verdict}
                label={item.summaryCardVerdictLabel}
                compact
              />
              <ScoreRatioBar
                validPercent={item.validPercent}
                riskPercent={item.riskPercent}
                isGrayZone={item.isGrayZone}
                compact
              />
            </div>

            {/* 3 Jalur Ringkas */}
            <div className="mt-4 space-y-2.5">
              <div className="rounded-xl border border-[#C4B5FD] bg-[#F5F3FF] p-3.5">
                <p className="text-xs font-bold text-[#6D28D9]">
                  Jalur A · {item.pathwayA.badgeLabel}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#0F1115]">
                  {item.pathwayA.detail}
                </p>
              </div>

              <div className="rounded-xl border border-[#F87171] bg-[#FEE2E2] p-3.5">
                <p className="text-xs font-bold text-[#991B1B]">
                  Jalur B · {item.pathwayB.badgeLabel}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#0F1115]">
                  {item.pathwayB.detail}
                </p>
              </div>
            </div>

            {/* Bukti Verbatim & Sumber */}
            <div className="mt-4 space-y-2.5 rounded-xl border border-[#E2E6ED] bg-[#F7F8FA] p-4">
              <p className="text-[11px] font-bold tracking-wide text-[#B91C1C]">
                KUTIPAN BUKTI VERBATIM (NLI)
              </p>
              <p className="text-xs leading-relaxed text-[#0F1115]">
                {item.pathwayC.verbatimQuote}
              </p>
              {item.pathwayC.sources.map((src, idx) => (
                <a
                  key={`${src.domain}-${src.title}-${idx}`}
                  href={src.url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex min-h-[40px] items-center justify-between gap-2 rounded-lg border border-[#E2E6ED] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#0F1115] hover:border-[#717784]"
                >
                  <span>
                    {src.domain} · {src.title}
                  </span>
                  <ArrowUpRight
                    size={14}
                    aria-hidden="true"
                    className="shrink-0 text-[#525866]"
                  />
                </a>
              ))}
            </div>

            {/* Drawer Footer Actions */}
            <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
              <button
                type="button"
                disabled={busy}
                onClick={handleDownload}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#717784] bg-[#FFFFFF] px-4 text-xs font-semibold text-[#0F1115] hover:bg-[#F7F8FA] sm:w-[175px]"
              >
                <ImageDown size={16} aria-hidden="true" />
                <span>Unduh Card PNG</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleShare}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#D91E24] px-4 text-xs font-semibold text-[#FFFFFF] hover:bg-[#B5171C]"
              >
                <Share2 size={16} aria-hidden="true" />
                <span>Bagikan ke WhatsApp / Sosmed</span>
              </button>
            </div>

            {/* Offscreen SummaryCard for PNG rendering */}
            <div
              className="pointer-events-none fixed -left-[9999px] top-0 w-[420px]"
              aria-hidden="true"
            >
              <SummaryCard ref={cardRef} result={item} staticRender />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
