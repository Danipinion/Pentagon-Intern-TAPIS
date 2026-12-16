import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowUpRight,
  ClipboardCheck,
  Clock,
  Copy,
  DatabaseZap,
  ImageDown,
  PlusCircle,
  Share2,
  Zap,
} from "lucide-react";
import type { AnalysisResult } from "../../types/tapis";
import { VerdictPill } from "../../components/ui/VerdictPill";
import { ScoreRatioBar } from "../../components/ui/ScoreRatioBar";
import { SummaryCard } from "../card/SummaryCard";
import {
  copySummaryCardToClipboard,
  downloadSummaryCardPng,
  shareSummaryCard,
} from "../../lib/cardExport";

interface AnalysisResultViewProps {
  result: AnalysisResult;
  clipboardAutoCopied: boolean;
  onResetToInput: () => void;
  onAddContextAndRetry: () => void;
  onNotify: (text: string, tone?: "success" | "info" | "error") => void;
}

export function AnalysisResultView({
  result,
  clipboardAutoCopied,
  onResetToInput,
  onAddContextAndRetry,
  onNotify,
}: AnalysisResultViewProps) {
  const exportCardRef = useRef<HTMLDivElement>(null);
  const [mobileTab, setMobileTab] = useState<"report" | "card">("report");
  const [exporting, setExporting] = useState(false);
  const [autoCopied, setAutoCopied] = useState(clipboardAutoCopied);

  const shareSummaryText = [
    `[TAPIS] ${result.summaryCardVerdictLabel}`,
    `Pesan: ${result.claimSnippet}`,
    `Fakta: ${result.verifiedFactSnippet}`,
    result.safeActionHint ? result.safeActionHint : "",
  ]
    .filter(Boolean)
    .join("\n");

  useEffect(() => {
    setAutoCopied(clipboardAutoCopied);
    if (result.isGrayZone || (result.shortCircuit && result.pathwayC.skipped)) {
      return;
    }
    const timer = window.setTimeout(async () => {
      if (!exportCardRef.current) return;
      const ok = await copySummaryCardToClipboard(
        exportCardRef.current,
        shareSummaryText,
      );
      if (ok) {
        setAutoCopied(true);
      }
    }, 500);
    return () => window.clearTimeout(timer);
  }, [
    result.id,
    result.isGrayZone,
    result.shortCircuit,
    result.pathwayC.skipped,
    clipboardAutoCopied,
    shareSummaryText,
  ]);

  const handleCopyPng = async () => {
    if (!exportCardRef.current) return;
    setExporting(true);
    try {
      const ok = await copySummaryCardToClipboard(
        exportCardRef.current,
        shareSummaryText,
      );
      if (ok) {
        onNotify("Kartu klarifikasi tersalin ke clipboard.", "success");
      } else {
        onNotify(
          "Browser membatasi izin clipboard otomatis. Gunakan tombol Unduh PNG.",
          "info",
        );
      }
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadPng = async () => {
    if (!exportCardRef.current) return;
    setExporting(true);
    try {
      await downloadSummaryCardPng(
        exportCardRef.current,
        `tapis-${result.code.replace("#", "").toLowerCase()}.png`,
      );
      onNotify("Kartu PNG berhasil diunduh.", "success");
    } catch {
      onNotify("Gagal merender gambar PNG.", "error");
    } finally {
      setExporting(false);
    }
  };

  const handleShare = async () => {
    if (!exportCardRef.current) return;
    setExporting(true);
    try {
      const mode = await shareSummaryCard(
        exportCardRef.current,
        `TAPIS · ${result.summaryCardVerdictLabel}`,
        `${result.claimSnippet} | ${result.verifiedFactSnippet}`,
      );
      if (mode === "fallback-download") {
        onNotify(
          "Fitur Bagikan langsung tidak didukung di browser ini; PNG kartu telah diunduh.",
          "info",
        );
      }
    } catch (err) {
      if (!(err instanceof DOMException && err.name === "AbortError")) {
        onNotify("Gagal membagikan kartu klarifikasi.", "error");
      }
    } finally {
      setExporting(false);
    }
  };

  // Gray-Zone 45%-55% State (Screen 06)
  if (result.isGrayZone) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        className="mx-auto max-w-[760px] space-y-5"
      >
        <QuickActionHeader label="Hasil Analisis" onResetToInput={onResetToInput} />

        <section className="space-y-4 rounded-lg border border-[#FCD34D] bg-[#FFFFFF] p-6">
          <VerdictPill verdict="ambigu" label={result.verdictPillLabel} />
          <p className="text-sm leading-relaxed text-[#0F1115]">
            Belum ada cukup bukti yang kuat untuk memastikan kebenaran informasi
            ini. Sebaiknya periksa kembali sumber aslinya sebelum menyebarkan.
          </p>
        </section>

        <section className="space-y-3 rounded-lg border border-[#FCD34D] bg-[#FFFBEB] p-6">
          <h2 className="font-display text-base font-bold text-[#92400E]">
            3 Langkah Cek Mandiri Sebelum Membagikan
          </h2>
          <ol className="space-y-2 text-sm leading-relaxed text-[#0F1115]">
            {(result.grayZoneSteps ?? []).map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </section>

        <button
          type="button"
          onClick={onAddContextAndRetry}
          className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-md border border-[#717784] bg-[#FFFFFF] px-5 text-sm font-bold text-[#0F1115] hover:bg-[#F7F8FA]"
        >
          <PlusCircle size={18} aria-hidden="true" />
          <span>Tambah Keterangan &amp; Cek Ulang</span>
        </button>
      </motion.div>
    );
  }

  // Tampilan Peringatan Cepat untuk Tautan Berbahaya
  if (result.shortCircuit && result.pathwayC.skipped) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        className="mx-auto max-w-[760px] space-y-5"
      >
        <QuickActionHeader label="Hasil Analisis" onResetToInput={onResetToInput} />

        <div className="flex items-center gap-2.5 rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-3 text-xs font-bold text-[#991B1B]">
          <Zap size={18} aria-hidden="true" className="shrink-0" />
          <span>
            Peringatan Bahaya: Tautan penipuan terdeteksi cepat sehingga situs
            tidak dibuka demi keamanan Anda.
          </span>
        </div>

        <section className="space-y-4 rounded-lg border border-[#D91E24] bg-[#FFFFFF] p-6">
          <VerdictPill verdict="phishing" label={result.verdictPillLabel} />

          <ScoreRatioBar
            validPercent={result.validPercent}
            riskPercent={result.riskPercent}
            leftLabel="Aman"
            rightLabel="Berisiko"
          />

          <p className="rounded-md bg-[#F7F8FA] px-4 py-3 text-sm leading-relaxed font-medium text-[#0F1115]">
            {result.safeActionHint ||
              "Tindakan Aman: Jangan klik tautan, jangan unduh file, dan jangan pernah membagikan kode rahasia (OTP)."}
          </p>

          <button
            type="button"
            disabled={exporting}
            onClick={handleShare}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-md bg-[#D91E24] px-5 text-sm font-bold text-[#FFFFFF] transition-colors hover:bg-[#B5171C]"
          >
            <Share2 size={18} aria-hidden="true" />
            <span>Bagikan Peringatan ke Grup WA</span>
          </button>
        </section>

        <section className="rounded-lg border border-[#E2E6ED] bg-[#FFFFFF] p-5">
          <h2 className="font-display text-base font-bold text-[#991B1B]">
            Kenapa Dianggap Berbahaya?
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-[#0F1115]">
            {result.pathwayB.detail}
          </p>
          <p className="mt-2 text-xs leading-relaxed text-[#525866]">
            Pengecekan berita dilewati otomatis agar perangkat Anda tidak
            mengakses tautan mencurigakan.
          </p>
        </section>

        {/* Always-mounted static offscreen card for reliable PNG export */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed top-0 -left-[9999px] w-[420px] opacity-100"
        >
          <SummaryCard ref={exportCardRef} result={result} staticRender />
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.25 }}
      className="mx-auto max-w-[1120px] space-y-5"
    >
      <QuickActionHeader label="Hasil Analisis" onResetToInput={onResetToInput} />

      {/* Mobile Segmented Tab Switcher */}
      <div
        role="tablist"
        aria-label="Pilih tampilan hasil analisis"
        className="grid grid-cols-2 gap-1 rounded-xl bg-[#E2E6ED] p-1 lg:hidden"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mobileTab === "report"}
          onClick={() => setMobileTab("report")}
          className={`min-h-[44px] rounded-lg px-3 text-xs font-semibold transition-colors ${
            mobileTab === "report"
              ? "bg-[#FFFFFF] text-[#0F1115]"
              : "text-[#525866]"
          }`}
        >
          Ringkasan Hasil
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobileTab === "card"}
          onClick={() => setMobileTab("card")}
          className={`min-h-[44px] rounded-lg px-3 text-xs font-semibold transition-colors ${
            mobileTab === "card"
              ? "bg-[#FFFFFF] text-[#0F1115]"
              : "text-[#525866]"
          }`}
        >
          Kartu Klarifikasi PNG
        </button>
      </div>

      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
        {/* Left Col: Ringkasan Mudah Dipahami (6 cols) */}
        <div
          className={`space-y-6 lg:col-span-6 ${
            mobileTab === "card" ? "hidden lg:block" : "block"
          }`}
        >
          {/* Kesimpulan Utama */}
          <section className="space-y-4 border-b border-[#E2E6ED] pb-6">
            <VerdictPill
              verdict={result.verdict}
              label={result.verdictPillLabel}
            />

            {result.verdict !== "ambigu" && (
              <ScoreRatioBar
                validPercent={result.validPercent}
                riskPercent={result.riskPercent}
              />
            )}

            {result.safeActionHint && (
              <p className="rounded-md border border-[#E2E6ED] bg-[#FFFFFF] px-4 py-3 text-sm leading-relaxed font-medium text-[#0F1115]">
                {result.safeActionHint}
              </p>
            )}
          </section>

          {/* 3 Status Singkat (Tanpa Teks Panjang) */}
          <section className="space-y-3 border-b border-[#E2E6ED] pb-6">
            <h2 className="font-display text-base font-bold text-[#0F1115]">
              Ringkasan Pemeriksaan
            </h2>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <div className="rounded-md border border-[#E2E6ED] bg-[#FFFFFF] p-3">
                <p className="text-xs text-[#525866]">Cek Berita</p>
                <p
                  className={`mt-1 text-sm font-bold ${
                    result.verdict === "valid" ||
                    result.pathwayC.summaryMiniValue === "Terkonfirmasi"
                      ? "text-[#065F46]"
                      : "text-[#B91C1C]"
                  }`}
                >
                  {result.pathwayC.summaryMiniValue}
                </p>
              </div>
              <div className="rounded-md border border-[#E2E6ED] bg-[#FFFFFF] p-3">
                <p className="text-xs text-[#525866]">Keamanan Tautan</p>
                <p
                  className={`mt-1 text-sm font-bold ${
                    result.pathwayB.summaryMiniValue.startsWith("Aman")
                      ? "text-[#065F46]"
                      : "text-[#B91C1C]"
                  }`}
                >
                  {result.pathwayB.summaryMiniValue}
                </p>
              </div>
              <div className="rounded-md border border-[#E2E6ED] bg-[#FFFFFF] p-3">
                <p className="text-xs text-[#525866]">Indikasi AI</p>
                <p className="mt-1 text-sm font-bold text-[#0F1115]">
                  {result.pathwayA.summaryMiniValue}
                </p>
              </div>
            </div>
          </section>

          {/* Sumber Berita Rujukan */}
          {result.pathwayC.sources.length > 0 && (
            <section className="space-y-2.5">
              <h2 className="font-display text-base font-bold text-[#0F1115]">
                Sumber Berita Terkait
              </h2>
              <div className="divide-y divide-[#E2E6ED] rounded-md border border-[#E2E6ED] bg-[#FFFFFF]">
                {result.pathwayC.sources.slice(0, 3).map((src) => (
                  <a
                    key={`${src.domain}-${src.title}`}
                    href={src.url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex min-h-[44px] items-center justify-between gap-3 px-4 py-2.5 text-sm font-medium text-[#0F1115] transition-colors hover:bg-[#F7F8FA]"
                  >
                    <span className="line-clamp-1">
                      <strong className="font-bold">{src.domain}</strong> ·{" "}
                      {src.title}
                    </span>
                    <ArrowUpRight
                      size={16}
                      aria-hidden="true"
                      className="shrink-0 text-[#525866]"
                    />
                  </a>
                ))}
              </div>
            </section>
          )}

          {/* Mobile Sticky Share CTA when on Report Tab */}
          <div className="lg:hidden">
            <button
              type="button"
              onClick={() => setMobileTab("card")}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-md bg-[#D91E24] px-5 text-sm font-bold text-[#FFFFFF] hover:bg-[#B5171C]"
            >
              <Share2 size={18} aria-hidden="true" />
              <span>Lihat Kartu Siap Bagikan</span>
            </button>
          </div>
        </div>

        {/* Right Col: Kartu Siap Sebar (6 cols) */}
        <div
          className={`space-y-4 lg:col-span-6 ${
            mobileTab === "report" ? "hidden lg:block" : "block"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-[#0F1115]">
              Kartu Klarifikasi Siap Sebar
            </h2>

            <span
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold ${
                autoCopied
                  ? "bg-[#ECFDF5] text-[#065F46]"
                  : "bg-[#F1F3F6] text-[#525866]"
              }`}
            >
              {autoCopied ? (
                <>
                  <ClipboardCheck size={14} aria-hidden="true" />
                  <span>Tersalin ke Clipboard</span>
                </>
              ) : (
                <>
                  <Clock size={14} aria-hidden="true" />
                  <span>Siap Dibagikan</span>
                </>
              )}
            </span>
          </div>

          <SummaryCard result={result} />

          {/* Always-mounted static offscreen card so auto-clipboard and export work on all viewports */}
          <div
            aria-hidden="true"
            className="pointer-events-none fixed top-0 -left-[9999px] w-[420px] opacity-100"
          >
            <SummaryCard ref={exportCardRef} result={result} staticRender />
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              disabled={exporting}
              onClick={handleShare}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-md bg-[#D91E24] px-4 text-sm font-bold text-[#FFFFFF] transition-colors hover:bg-[#B5171C]"
            >
              <Share2 size={18} aria-hidden="true" />
              <span>Bagikan ke WhatsApp / Sosmed</span>
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={exporting}
                onClick={handleCopyPng}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md border border-[#717784] bg-[#FFFFFF] px-3 text-sm font-semibold text-[#0F1115] transition-colors hover:bg-[#F7F8FA]"
              >
                <Copy size={15} aria-hidden="true" />
                <span>Salin Gambar</span>
              </button>
              <button
                type="button"
                disabled={exporting}
                onClick={handleDownloadPng}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md border border-[#717784] bg-[#FFFFFF] px-3 text-sm font-semibold text-[#0F1115] transition-colors hover:bg-[#F7F8FA]"
              >
                <ImageDown size={15} aria-hidden="true" />
                <span>Unduh PNG</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

function QuickActionHeader({
  label,
  onResetToInput,
}: {
  label: string;
  onResetToInput: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <span className="inline-flex items-center gap-2 rounded-full border border-[#6EE7B7] bg-[#ECFDF5] px-3.5 py-1.5 text-xs font-semibold text-[#065F46]">
        <DatabaseZap size={15} aria-hidden="true" />
        <span>{label}</span>
      </span>

      <button
        type="button"
        onClick={onResetToInput}
        className="inline-flex min-h-[44px] items-center gap-2 rounded-[10px] border border-[#717784] bg-[#FFFFFF] px-4 text-xs font-semibold text-[#0F1115] hover:bg-[#F7F8FA]"
      >
        <PlusCircle size={16} aria-hidden="true" />
        <span>Analisis Konten Lain</span>
      </button>
    </div>
  );
}
