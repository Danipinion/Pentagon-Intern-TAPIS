import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowUpRight,
  Bot,
  ClipboardCheck,
  Clock,
  Copy,
  DatabaseZap,
  ImageDown,
  PlusCircle,
  Share2,
  ShieldAlert,
  ShieldCheck,
  TriangleAlert,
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
  const cardRef = useRef<HTMLDivElement>(null);
  const [mobileTab, setMobileTab] = useState<"report" | "card">("report");
  const [exporting, setExporting] = useState(false);
  const [autoCopied, setAutoCopied] = useState(clipboardAutoCopied);

  useEffect(() => {
    setAutoCopied(clipboardAutoCopied);
    if (result.isGrayZone || (result.shortCircuit && result.pathwayC.skipped)) {
      return;
    }
    const timer = window.setTimeout(async () => {
      if (!cardRef.current) return;
      const ok = await copySummaryCardToClipboard(cardRef.current);
      if (ok) {
        setAutoCopied(true);
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [result.id, result.isGrayZone, result.shortCircuit, result.pathwayC.skipped, clipboardAutoCopied]);

  const handleCopyPng = async () => {
    if (!cardRef.current) return;
    setExporting(true);
    try {
      const ok = await copySummaryCardToClipboard(cardRef.current);
      if (ok) {
        onNotify("Gambar kartu klarifikasi tersalin ke clipboard.", "success");
      } else {
        onNotify(
          "Browser membatasi izin clipboard otomatis. Gunakan tombol Unduh PNG.",
          "info"
        );
      }
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadPng = async () => {
    if (!cardRef.current) return;
    setExporting(true);
    try {
      await downloadSummaryCardPng(
        cardRef.current,
        `tapis-${result.code.replace("#", "").toLowerCase()}.png`
      );
      onNotify("Kartu PNG berhasil diunduh.", "success");
    } catch {
      onNotify("Gagal merender gambar PNG.", "error");
    } finally {
      setExporting(false);
    }
  };

  const handleShare = async () => {
    if (!cardRef.current) return;
    setExporting(true);
    try {
      const mode = await shareSummaryCard(
        cardRef.current,
        `TAPIS · ${result.summaryCardVerdictLabel}`,
        `${result.claimSnippet} | ${result.verifiedFactSnippet}`
      );
      if (mode === "fallback-download") {
        onNotify(
          "Web Share file tidak didukung di browser ini; PNG kartu telah diunduh.",
          "info"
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
        <QuickActionHeader
          onResetToInput={onResetToInput}
          label="Tersimpan otomatis di Riwayat Lokal (IndexedDB)"
        />

        <section className="space-y-4 rounded-2xl border border-[#FCD34D] bg-[#FFFFFF] p-6">
          <VerdictPill verdict="ambigu" label={result.verdictPillLabel} />
          <ScoreRatioBar
            validPercent={result.validPercent}
            riskPercent={result.riskPercent}
            leftLabel="Valid"
            rightLabel="Ambigu"
            isGrayZone
          />
          <p className="text-sm leading-relaxed text-[#0F1115]">
            Skor validitas dan indikasi manipulasi berada di zona abu-abu. Bukti
            web belum cukup kuat untuk membantah maupun mengonfirmasi klaim
            sepenuhnya.
          </p>
        </section>

        <section className="space-y-3 rounded-2xl border border-[#FCD34D] bg-[#FFFBEB] p-6">
          <h2 className="font-display text-base font-bold text-[#92400E]">
            3 Langkah Verifikasi Mandiri Sebelum Membagikan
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
          className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-[#717784] bg-[#FFFFFF] px-5 text-sm font-semibold text-[#0F1115] hover:bg-[#F7F8FA]"
        >
          <PlusCircle size={18} aria-hidden="true" />
          <span>Tambah Konteks Pendukung &amp; Uji Ulang</span>
        </button>
      </motion.div>
    );
  }

  // Short-Circuit Critical Phishing State (Screen 05) when risk >= 95% and Pathway C skipped
  if (result.shortCircuit && result.pathwayC.skipped) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        className="mx-auto max-w-[760px] space-y-4"
      >
        <QuickActionHeader
          onResetToInput={onResetToInput}
          label="Tersimpan otomatis di Riwayat Lokal (IndexedDB)"
        />

        <div className="flex items-center gap-2.5 rounded-xl border border-[#F87171] bg-[#FEE2E2] px-4 py-3 text-xs font-bold tracking-wide text-[#991B1B]">
          <Zap size={18} aria-hidden="true" className="shrink-0" />
          <span>
            SHORT-CIRCUIT PHISHING AKTIF · DIPUTUS DALAM {result.latencySec}s
            TANPA SCRAPING WEB
          </span>
        </div>

        <section className="space-y-4 rounded-2xl border border-[#D91E24] bg-[#FFFFFF] p-6">
          <VerdictPill verdict="phishing" label={result.verdictPillLabel} />

          <ScoreRatioBar
            validPercent={result.validPercent}
            riskPercent={result.riskPercent}
            leftLabel="Aman"
            rightLabel="Bahaya Phishing"
          />

          <p className="text-sm font-medium leading-relaxed text-[#0F1115]">
            {result.safeActionHint ||
              "Tindakan Aman: Jangan klik tautan, jangan unduh APK, dan jangan pernah membagikan kode OTP."}
          </p>

          <button
            type="button"
            disabled={exporting}
            onClick={handleShare}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#D91E24] px-5 text-sm font-semibold text-[#FFFFFF] hover:bg-[#B5171C]"
          >
            <Share2 size={18} aria-hidden="true" />
            <span>Bagikan Peringatan Bahaya ke Grup WA</span>
          </button>
        </section>

        <section className="rounded-2xl border border-[#FCA5A5] bg-[#FFFFFF] p-5">
          <h2 className="font-display text-sm font-bold text-[#991B1B]">
            Jalur B · Phishing &amp; QR Code (Pemicu Short-Circuit)
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-[#0F1115]">
            {result.pathwayB.detail}
          </p>
        </section>

        <section className="rounded-2xl border border-[#E2E6ED] bg-[#F7F8FA] p-5">
          <h2 className="font-display text-sm font-semibold text-[#525866]">
            Jalur A (AI Sintetik) &amp; Jalur C (Scraping Web) · Dilewati
            (Short-Circuit &lt; 0.5s)
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#525866]">
            Pemrosesan dihentikan lebih awal demi mencegah akses tautan
            phishing dan menghemat sumber daya perangkat.
          </p>
        </section>

        {/* Keep SummaryCard mounted offscreen or collapsible for PNG export */}
        <div className="sr-only" aria-hidden="true">
          <SummaryCard ref={cardRef} result={result} staticRender />
        </div>
      </motion.div>
    );
  }

  // Standard 01C 12-Col Split (7 + 5)
  const verdictCardBorder =
    result.verdict === "valid"
      ? "border-[#6EE7B7]"
      : "border-[#FCA5A5]";

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.25 }}
      className="mx-auto max-w-[1120px] space-y-5"
    >
      <QuickActionHeader
        onResetToInput={onResetToInput}
        label="Tersimpan otomatis di Riwayat Lokal (IndexedDB)"
      />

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
          Laporan 3 Jalur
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Col: 7 cols */}
        <div
          className={`space-y-4 lg:col-span-7 ${
            mobileTab === "card" ? "hidden lg:block" : "block"
          }`}
        >
          <section
            className={`space-y-4 rounded-2xl border bg-[#FFFFFF] p-5 sm:p-6 ${verdictCardBorder}`}
          >
            <VerdictPill
              verdict={result.verdict}
              label={result.verdictPillLabel}
            />

            <ScoreRatioBar
              validPercent={result.validPercent}
              riskPercent={result.riskPercent}
            />

            <p className="font-mono text-xs text-[#525866]">
              Latency: {result.latencySec}s · Hash: {result.sha256Short} ·
              Short-Circuit Phishing:{" "}
              {result.shortCircuit ? "Aktif" : "Tidak Aktif"}
            </p>
          </section>

          {/* Kartu Jalur A */}
          <section className="space-y-2.5 rounded-2xl border border-[#E2E6ED] bg-[#FFFFFF] p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-[#0F1115]">
                Jalur A · Deteksi AI &amp; Forensik Media
              </h2>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C4B5FD] bg-[#F5F3FF] px-3 py-1 text-xs font-semibold text-[#6D28D9]">
                <Bot size={14} aria-hidden="true" />
                <span>{result.pathwayA.badgeLabel}</span>
              </span>
            </div>
            <p className="text-sm leading-relaxed text-[#0F1115]">
              {result.pathwayA.detail}
            </p>
          </section>

          {/* Kartu Jalur B */}
          <section className="space-y-2.5 rounded-2xl border border-[#E2E6ED] bg-[#FFFFFF] p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-[#0F1115]">
                Jalur B · Keamanan Tautan &amp; Phishing
              </h2>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
                  result.verdict === "valid"
                    ? "border-[#6EE7B7] bg-[#ECFDF5] text-[#065F46]"
                    : "border-[#F87171] bg-[#FEE2E2] text-[#991B1B]"
                }`}
              >
                {result.verdict === "valid" ? (
                  <ShieldCheck size={14} aria-hidden="true" />
                ) : (
                  <TriangleAlert size={14} aria-hidden="true" />
                )}
                <span>{result.pathwayB.badgeLabel}</span>
              </span>
            </div>
            <p className="text-sm leading-relaxed text-[#0F1115]">
              {result.pathwayB.detail}
            </p>
          </section>

          {/* Kartu Jalur C */}
          <section className="space-y-3 rounded-2xl border border-[#E2E6ED] bg-[#FFFFFF] p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-[#0F1115]">
                Jalur C · Uji Fakta &amp; Bukti Sumber (NLI)
              </h2>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
                  result.verdict === "valid"
                    ? "border-[#6EE7B7] bg-[#ECFDF5] text-[#065F46]"
                    : "border-[#FCA5A5] bg-[#FEF2F2] text-[#B91C1C]"
                }`}
              >
                {result.verdict === "valid" ? (
                  <ShieldCheck size={14} aria-hidden="true" />
                ) : (
                  <ShieldAlert size={14} aria-hidden="true" />
                )}
                <span>{result.pathwayC.badgeLabel}</span>
              </span>
            </div>

            <div
              className={`rounded-lg border-l-4 bg-[#F7F8FA] p-3.5 ${
                result.verdict === "valid"
                  ? "border-[#065F46]"
                  : "border-[#D91E24]"
              }`}
            >
              <p
                className={`text-[11px] font-bold tracking-wide ${
                  result.verdict === "valid"
                    ? "text-[#065F46]"
                    : "text-[#B91C1C]"
                }`}
              >
                KUTIPAN BUKTI VERBATIM (NLI CROSS-ENCODER)
              </p>
              <blockquote className="mt-1.5 text-sm leading-relaxed text-[#0F1115]">
                {result.pathwayC.verbatimQuote}
              </blockquote>
            </div>

            {result.pathwayC.sources.length > 0 && (
              <div className="space-y-2">
                {result.pathwayC.sources.map((src) => (
                  <a
                    key={`${src.domain}-${src.title}`}
                    href={src.url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex min-h-[44px] items-center justify-between gap-3 rounded-lg border border-[#E2E6ED] bg-[#FFFFFF] px-3.5 py-2 text-xs font-medium text-[#0F1115] transition-colors hover:border-[#717784] hover:bg-[#F7F8FA]"
                  >
                    <span>
                      <strong className="font-semibold">{src.domain}</strong> ·{" "}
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
            )}
          </section>

          {/* Mobile Sticky Share CTA when on Report Tab */}
          <div className="lg:hidden">
            <button
              type="button"
              onClick={() => setMobileTab("card")}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#D91E24] px-5 text-sm font-semibold text-[#FFFFFF] hover:bg-[#B5171C]"
            >
              <Share2 size={18} aria-hidden="true" />
              <span>Bagikan Kartu Klarifikasi PNG</span>
            </button>
          </div>
        </div>

        {/* Right Col: 5 cols */}
        <div
          className={`lg:col-span-5 ${
            mobileTab === "report" ? "hidden lg:block" : "block"
          }`}
        >
          <section className="space-y-4 rounded-2xl border border-[#E2E6ED] bg-[#FFFFFF] p-5">
            <div className="space-y-2">
              <h2 className="font-display text-lg font-bold text-[#0F1115]">
                Kartu Klarifikasi Siap Sebar (PNG)
              </h2>

              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
                  autoCopied
                    ? "border-[#6EE7B7] bg-[#ECFDF5] text-[#065F46]"
                    : "border-[#E2E6ED] bg-[#F7F8FA] text-[#525866]"
                }`}
              >
                {autoCopied ? (
                  <>
                    <ClipboardCheck size={14} aria-hidden="true" />
                    <span>Otomatis Tersalin ke Clipboard</span>
                  </>
                ) : (
                  <>
                    <Clock size={14} aria-hidden="true" />
                    <span>Siap Disalin (Gunakan Tombol Salin)</span>
                  </>
                )}
              </span>
            </div>

            <SummaryCard ref={cardRef} result={result} />

            <div className="space-y-2.5">
              <button
                type="button"
                disabled={exporting}
                onClick={handleShare}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#D91E24] px-4 text-sm font-semibold text-[#FFFFFF] hover:bg-[#B5171C]"
              >
                <Share2 size={18} aria-hidden="true" />
                <span>Bagikan ke WhatsApp / Sosmed</span>
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={exporting}
                  onClick={handleCopyPng}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[10px] border border-[#717784] bg-[#FFFFFF] px-3 text-xs font-semibold text-[#0F1115] hover:bg-[#F7F8FA]"
                >
                  <Copy size={15} aria-hidden="true" />
                  <span>Salin Gambar</span>
                </button>
                <button
                  type="button"
                  disabled={exporting}
                  onClick={handleDownloadPng}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[10px] border border-[#717784] bg-[#FFFFFF] px-3 text-xs font-semibold text-[#0F1115] hover:bg-[#F7F8FA]"
                >
                  <ImageDown size={15} aria-hidden="true" />
                  <span>Unduh PNG</span>
                </button>
              </div>
            </div>
          </section>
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
