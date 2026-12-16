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
            className="max-h-[90dvh] w-full overflow-y-auto rounded-t-lg border border-[#E2E6ED] bg-[#FFFFFF] px-5 pt-4 pb-6 md:max-w-[640px] md:rounded-lg md:p-6"
          >
            {/* Mobile drag handle */}
            <div
              className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#E2E6ED] md:hidden"
              aria-hidden="true"
            />

            <div className="flex items-start justify-between gap-4 border-b border-[#E2E6ED] pb-4">
              <div className="min-w-0">
                <h2
                  id="detail-modal-title"
                  className="font-display text-xl font-bold text-[#0F1115]"
                >
                  Detail Riwayat
                </h2>
                <p className="mt-0.5 text-sm text-[#525866]">
                  {item.timestampLabel}
                </p>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup detail riwayat"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-[#E2E6ED] bg-[#F7F8FA] text-[#0F1115] transition-colors hover:bg-[#F1F3F6]"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            {/* Kesimpulan & Persentase */}
            <div className="space-y-3 border-b border-[#E2E6ED] py-5">
              <VerdictPill
                verdict={item.verdict}
                label={item.summaryCardVerdictLabel}
                compact
              />
              {item.verdict !== "ambigu" && (
                <ScoreRatioBar
                  validPercent={item.validPercent}
                  riskPercent={item.riskPercent}
                  compact
                />
              )}
              {item.safeActionHint && (
                <p className="rounded-md bg-[#F7F8FA] px-3.5 py-2.5 text-sm leading-relaxed font-medium text-[#0F1115]">
                  {item.safeActionHint}
                </p>
              )}
            </div>

            {/* 3 Status Singkat */}
            <div className="grid grid-cols-1 gap-2.5 border-b border-[#E2E6ED] py-5 sm:grid-cols-3">
              <div className="rounded-md border border-[#E2E6ED] bg-[#F7F8FA] p-3">
                <p className="text-xs text-[#525866]">Cek Berita</p>
                <p
                  className={`mt-1 text-sm font-bold ${
                    item.verdict === "valid" ||
                    item.pathwayC.summaryMiniValue === "Terkonfirmasi"
                      ? "text-[#065F46]"
                      : "text-[#B91C1C]"
                  }`}
                >
                  {item.pathwayC.summaryMiniValue}
                </p>
              </div>
              <div className="rounded-md border border-[#E2E6ED] bg-[#F7F8FA] p-3">
                <p className="text-xs text-[#525866]">Keamanan Tautan</p>
                <p
                  className={`mt-1 text-sm font-bold ${
                    item.pathwayB.summaryMiniValue.startsWith("Aman")
                      ? "text-[#065F46]"
                      : "text-[#B91C1C]"
                  }`}
                >
                  {item.pathwayB.summaryMiniValue}
                </p>
              </div>
              <div className="rounded-md border border-[#E2E6ED] bg-[#F7F8FA] p-3">
                <p className="text-xs text-[#525866]">Indikasi AI</p>
                <p className="mt-1 text-sm font-bold text-[#0F1115]">
                  {item.pathwayA.summaryMiniValue}
                </p>
              </div>
            </div>

            {/* Ringkasan Berita & Sumber */}
            {(item.pathwayC.verbatimQuote || item.pathwayC.sources.length > 0) && (
              <div className="space-y-3 py-5">
                {item.pathwayC.verbatimQuote && (
                  <div>
                    <p className="text-xs font-bold text-[#525866]">
                      Ringkasan Berita Terkait
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-[#0F1115]">
                      {item.pathwayC.verbatimQuote}
                    </p>
                  </div>
                )}

                {item.pathwayC.sources.length > 0 && (
                  <div className="divide-y divide-[#E2E6ED] rounded-md border border-[#E2E6ED] bg-[#FFFFFF]">
                    {item.pathwayC.sources.slice(0, 3).map((src, idx) => (
                      <a
                        key={`${src.domain}-${src.title}-${idx}`}
                        href={src.url}
                        target="_blank"
                        rel="noreferrer"
                        className="flex min-h-[42px] items-center justify-between gap-2 px-3.5 py-2 text-sm font-medium text-[#0F1115] transition-colors hover:bg-[#F7F8FA]"
                      >
                        <span className="line-clamp-1">
                          <strong className="font-bold">{src.domain}</strong> ·{" "}
                          {src.title}
                        </span>
                        <ArrowUpRight
                          size={15}
                          aria-hidden="true"
                          className="shrink-0 text-[#525866]"
                        />
                      </a>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Drawer Footer Actions */}
            <div className="flex flex-col gap-2.5 border-t border-[#E2E6ED] pt-4 sm:flex-row">
              <button
                type="button"
                disabled={busy}
                onClick={handleDownload}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md border border-[#717784] bg-[#FFFFFF] px-4 text-sm font-semibold text-[#0F1115] transition-colors hover:bg-[#F7F8FA] sm:w-[175px]"
              >
                <ImageDown size={16} aria-hidden="true" />
                <span>Unduh Gambar</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleShare}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-md bg-[#D91E24] px-4 text-sm font-bold text-[#FFFFFF] transition-colors hover:bg-[#B5171C]"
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
