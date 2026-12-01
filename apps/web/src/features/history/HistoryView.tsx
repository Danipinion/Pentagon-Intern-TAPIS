import { useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bot,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  FileCheck2,
  FileText,
  HardDrive,
  ImageDown,
  Link2,
  RotateCcw,
  ScanSearch,
  Search,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  TriangleAlert,
  Video,
} from "lucide-react";
import type { AnalysisResult, VerdictCategory } from "../../types/tapis";
import { EmptyHistoryDocSvg } from "../../components/icons/TapisMarks";
import { SummaryCard } from "../card/SummaryCard";
import {
  downloadSummaryCardPng,
  shareSummaryCard,
} from "../../lib/cardExport";

type FilterOption = "all" | VerdictCategory;

interface HistoryViewProps {
  items: AnalysisResult[];
  loading: boolean;
  onStartFirstAnalysis: () => void;
  onSelectDetail: (item: AnalysisResult) => void;
  onDeleteItem: (id: string) => void;
  onClearAll: () => void;
  onRestoreSeedData: () => void;
  onNotify: (text: string, tone?: "success" | "info" | "error") => void;
}

export function HistoryView({
  items,
  loading,
  onStartFirstAnalysis,
  onSelectDetail,
  onDeleteItem,
  onClearAll,
  onRestoreSeedData,
  onNotify,
}: HistoryViewProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<FilterOption>("all");
  const [pageSize, setPageSize] = useState<number>(5);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const exportRef = useRef<HTMLDivElement>(null);
  const [exportTarget, setExportTarget] = useState<AnalysisResult | null>(null);

  const counts = useMemo(() => {
    const map: Record<FilterOption, number> = {
      all: items.length,
      valid: 0,
      hoaks: 0,
      ai: 0,
      phishing: 0,
      ambigu: 0,
    };
    for (const item of items) {
      map[item.verdict] += 1;
    }
    return map;
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (activeFilter !== "all" && item.verdict !== activeFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.claimSnippet.toLowerCase().includes(q) ||
        item.inputMeta.primaryMetaLabel.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q)
      );
    });
  }, [items, activeFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const pageItems = filteredItems.slice(startIdx, startIdx + pageSize);

  const handleRowExport = async (
    item: AnalysisResult,
    mode: "download" | "share"
  ) => {
    setExportTarget(item);
    await new Promise((r) => setTimeout(r, 40));
    if (!exportRef.current) return;
    try {
      if (mode === "download") {
        await downloadSummaryCardPng(
          exportRef.current,
          `tapis-${item.code.replace("#", "").toLowerCase()}.png`
        );
        onNotify(`Kartu ${item.code} berhasil diunduh.`, "success");
      } else {
        const res = await shareSummaryCard(
          exportRef.current,
          `TAPIS · ${item.summaryCardVerdictLabel}`,
          `${item.claimSnippet} | ${item.verifiedFactSnippet}`
        );
        if (res === "fallback-download") {
          onNotify(
            "Web Share file tidak didukung di browser ini; PNG kartu telah diunduh.",
            "info"
          );
        }
      }
    } catch (err) {
      if (!(err instanceof DOMException && err.name === "AbortError")) {
        onNotify("Gagal mengekspor kartu PNG.", "error");
      }
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-[1120px] rounded-2xl border border-[#E2E6ED] bg-[#FFFFFF] p-8 text-center">
        <p className="text-sm font-medium text-[#525866]">
          Memuat riwayat lokal dari IndexedDB...
        </p>
      </div>
    );
  }

  // 02 - History Empty State
  if (items.length === 0) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        className="flex min-h-[60dvh] items-center justify-center px-2"
      >
        <section className="w-full max-w-[560px] rounded-2xl border border-[#E2E6ED] bg-[#FFFFFF] p-8 text-center">
          <div className="mx-auto flex h-[120px] w-[120px] items-center justify-center rounded-2xl border border-[#E2E6ED] bg-[#F7F8FA]">
            <EmptyHistoryDocSvg />
          </div>

          <h1 className="mt-6 font-display text-2xl font-bold text-[#0F1115]">
            Belum Ada Riwayat Tapisan
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#525866]">
            Semua hasil analisis Anda tersimpan aman 100% di browser perangkat
            ini.
          </p>

          <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <button
              type="button"
              onClick={onStartFirstAnalysis}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#D91E24] px-6 text-sm font-semibold text-[#FFFFFF] hover:bg-[#B5171C]"
            >
              <ScanSearch size={18} aria-hidden="true" />
              <span>Mulai Analisis Pertama</span>
            </button>
            <button
              type="button"
              onClick={onRestoreSeedData}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[#717784] bg-[#FFFFFF] px-4 text-xs font-semibold text-[#0F1115] hover:bg-[#F7F8FA]"
            >
              <RotateCcw size={15} aria-hidden="true" />
              <span>Muat Data Skenario Uji</span>
            </button>
          </div>
        </section>
      </motion.div>
    );
  }

  const filterChips: Array<{ id: FilterOption; label: string }> = [
    { id: "all", label: `Semua (${counts.all})` },
    { id: "valid", label: `Valid (${counts.valid})` },
    { id: "hoaks", label: `Hoaks (${counts.hoaks})` },
    { id: "ai", label: `AI (${counts.ai})` },
    { id: "phishing", label: `Phishing (${counts.phishing})` },
    ...(counts.ambigu > 0
      ? [{ id: "ambigu" as FilterOption, label: `Ambigu (${counts.ambigu})` }]
      : []),
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.25 }}
      className="mx-auto max-w-[1120px] space-y-5"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-display text-2xl font-bold text-[#0F1115]">
            Riwayat Analisis
          </h1>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E6ED] bg-[#FFFFFF] px-3 py-1 text-xs font-semibold text-[#525866]">
            <HardDrive size={14} aria-hidden="true" />
            <span>{items.length} Tersimpan di Perangkat (Offline Ready)</span>
          </span>
        </div>

        {confirmClearAll ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setConfirmClearAll(false);
                onClearAll();
              }}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[10px] bg-[#D91E24] px-4 text-xs font-semibold text-[#FFFFFF] hover:bg-[#B5171C]"
            >
              Ya, Hapus Semua
            </button>
            <button
              type="button"
              onClick={() => setConfirmClearAll(false)}
              className="inline-flex min-h-[44px] items-center rounded-[10px] border border-[#717784] bg-[#FFFFFF] px-3.5 text-xs font-semibold text-[#0F1115] hover:bg-[#F7F8FA]"
            >
              Batal
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmClearAll(true)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-[10px] border border-[#FCA5A5] bg-[#FFFFFF] px-4 text-xs font-semibold text-[#B91C1C] hover:bg-[#FEF2F2]"
          >
            <Trash2 size={16} aria-hidden="true" />
            <span>Hapus Semua</span>
          </button>
        )}
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 lg:max-w-[540px]">
          <label htmlFor="history-search" className="sr-only">
            Cari riwayat analisis
          </label>
          <Search
            size={18}
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[#525866]"
          />
          <input
            id="history-search"
            type="search"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="Cari cuplikan klaim, domain, atau nama file..."
            className="min-h-[44px] w-full rounded-xl border border-[#717784] bg-[#FFFFFF] pr-4 pl-10 text-sm text-[#0F1115] placeholder:text-[#525866] focus:border-[#D91E24] focus:outline-none"
          />
        </div>

        <div
          role="group"
          aria-label="Filter kategori hasil"
          className="flex items-center gap-2 overflow-x-auto pb-1 lg:pb-0"
        >
          {filterChips.map((chip) => {
            const active = activeFilter === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setActiveFilter(chip.id);
                  setCurrentPage(1);
                }}
                className={`inline-flex min-h-[40px] shrink-0 items-center rounded-full border px-3.5 text-xs font-semibold transition-colors ${
                  active
                    ? "border-[#0F1115] bg-[#0F1115] text-[#FFFFFF]"
                    : "border-[#E2E6ED] bg-[#FFFFFF] text-[#525866] hover:border-[#717784] hover:text-[#0F1115]"
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Filtered empty state */}
      {filteredItems.length === 0 ? (
        <section className="rounded-2xl border border-[#E2E6ED] bg-[#FFFFFF] p-8 text-center">
          <p className="font-display text-base font-bold text-[#0F1115]">
            Tidak ada riwayat yang cocok dengan filter
          </p>
          <p className="mt-1 text-sm text-[#525866]">
            Ubah kata kunci pencarian atau tampilkan semua kategori riwayat.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery("");
              setActiveFilter("all");
              setCurrentPage(1);
            }}
            className="mt-4 inline-flex min-h-[44px] items-center rounded-xl border border-[#717784] bg-[#FFFFFF] px-4 text-xs font-semibold text-[#0F1115] hover:bg-[#F7F8FA]"
          >
            Reset Filter
          </button>
        </section>
      ) : (
        <>
          {/* Rows List */}
          <div className="space-y-3">
            <AnimatePresence initial={false}>
              {pageItems.map((item) => (
                <HistoryRowCard
                  key={item.id}
                  item={item}
                  onDetail={() => onSelectDetail(item)}
                  onDownload={() => void handleRowExport(item, "download")}
                  onShare={() => void handleRowExport(item, "share")}
                  onDelete={() => onDeleteItem(item.id)}
                />
              ))}
            </AnimatePresence>
          </div>

          {/* Pagination Bar */}
          <div className="flex flex-col gap-3 rounded-2xl border border-[#E2E6ED] bg-[#FFFFFF] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 text-xs text-[#525866]">
              <label htmlFor="history-page-size">Tampilkan</label>
              <div className="relative">
                <select
                  id="history-page-size"
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setCurrentPage(1);
                  }}
                  className="min-h-[36px] appearance-none rounded-lg border border-[#717784] bg-[#FFFFFF] pr-7 pl-2.5 text-xs font-semibold text-[#0F1115]"
                >
                  {[5, 10, 15, 20].map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  size={14}
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-[#525866]"
                />
              </div>
              <span>per halaman</span>
            </div>

            <p className="text-xs font-medium text-[#525866]">
              Menampilkan {startIdx + 1}–
              {Math.min(startIdx + pageSize, filteredItems.length)} dari{" "}
              {filteredItems.length} riwayat
            </p>

            <div className="flex items-center justify-between gap-1.5 sm:justify-end">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-[#E2E6ED] bg-[#FFFFFF] px-3 text-xs font-semibold text-[#0F1115] hover:bg-[#F7F8FA] disabled:text-[#525866] disabled:opacity-50"
              >
                <ChevronLeft size={16} aria-hidden="true" />
                <span>Sebelumnya</span>
              </button>

              <div className="hidden items-center gap-1 sm:flex">
                {Array.from({ length: totalPages }, (_, idx) => idx + 1).map(
                  (pageNum) => (
                    <button
                      key={pageNum}
                      type="button"
                      onClick={() => setCurrentPage(pageNum)}
                      aria-current={safePage === pageNum ? "page" : undefined}
                      className={`inline-flex h-10 w-10 items-center justify-center rounded-lg border text-xs font-semibold ${
                        safePage === pageNum
                          ? "border-[#0F1115] bg-[#0F1115] text-[#FFFFFF]"
                          : "border-[#E2E6ED] bg-[#FFFFFF] text-[#0F1115] hover:bg-[#F7F8FA]"
                      }`}
                    >
                      {pageNum}
                    </button>
                  )
                )}
              </div>

              <span className="text-xs font-semibold text-[#0F1115] sm:hidden">
                Hal. {safePage} dari {totalPages}
              </span>

              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() =>
                  setCurrentPage((p) => Math.min(totalPages, p + 1))
                }
                className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-[#717784] bg-[#FFFFFF] px-3 text-xs font-semibold text-[#0F1115] hover:bg-[#F7F8FA] disabled:border-[#E2E6ED] disabled:text-[#525866] disabled:opacity-50"
              >
                <span>Berikutnya</span>
                <ChevronRight size={16} aria-hidden="true" />
              </button>
            </div>
          </div>
        </>
      )}

      {/* Offscreen SummaryCard used for instant PNG download/share from History list */}
      {exportTarget && (
        <div
          className="pointer-events-none fixed -left-[9999px] top-0 w-[420px]"
          aria-hidden="true"
        >
          <SummaryCard ref={exportRef} result={exportTarget} staticRender />
        </div>
      )}
    </motion.div>
  );
}

interface HistoryRowCardProps {
  item: AnalysisResult;
  onDetail: () => void;
  onDownload: () => void;
  onShare: () => void;
  onDelete: () => void;
}

function HistoryRowCard({
  item,
  onDetail,
  onDownload,
  onShare,
  onDelete,
}: HistoryRowCardProps) {
  const pillMeta = getShortRowBadge(item);
  const barWidth =
    item.verdict === "valid" ? item.validPercent : item.riskPercent;
  const barColor =
    item.verdict === "valid"
      ? "bg-[#065F46]"
      : item.verdict === "ai"
        ? "bg-[#6D28D9]"
        : item.verdict === "ambigu"
          ? "bg-[#92400E]"
          : "bg-[#D91E24]";

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.2 }}
      className="flex flex-col gap-3 rounded-2xl border border-[#E2E6ED] bg-[#FFFFFF] p-4 lg:flex-row lg:items-center lg:justify-between"
    >
      {/* Mobile top row / Desktop Col 1 */}
      <div className="flex items-center justify-between gap-3 lg:w-[156px] lg:shrink-0 lg:flex-col lg:items-start lg:gap-2">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${pillMeta.classes}`}
        >
          <pillMeta.Icon size={13} aria-hidden="true" />
          <span>{pillMeta.label}</span>
        </span>

        <div className="hidden h-2 w-[116px] overflow-hidden rounded-full bg-[#E2E6ED] lg:block">
          <div
            className={`h-full rounded-full ${barColor}`}
            style={{ width: `${barWidth}%` }}
          />
        </div>

        <span className="text-xs text-[#525866] lg:hidden">
          {item.timestampLabel}
        </span>
      </div>

      {/* Col 2: Title & Meta */}
      <div className="min-w-0 flex-1 space-y-1">
        <h2 className="line-clamp-2 text-sm font-semibold text-[#0F1115] lg:truncate">
          {item.title}
        </h2>
        <div className="flex items-center gap-2 text-xs text-[#525866]">
          {item.inputMeta.hasPdf && (
            <FileCheck2 size={14} aria-hidden="true" className="shrink-0" />
          )}
          {item.inputMeta.hasVideo && (
            <Video size={14} aria-hidden="true" className="shrink-0" />
          )}
          {item.inputMeta.hasText && (
            <FileText size={14} aria-hidden="true" className="shrink-0" />
          )}
          {item.inputMeta.hasUrl && (
            <Link2 size={14} aria-hidden="true" className="shrink-0" />
          )}
          <span className="truncate font-mono text-[12px]">
            {item.inputMeta.primaryMetaLabel}
          </span>
        </div>
      </div>

      {/* Desktop Timestamp */}
      <span className="hidden shrink-0 text-xs text-[#525866] lg:inline">
        {item.timestampLabel}
      </span>

      {/* Actions */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onDetail}
          className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#E2E6ED] bg-[#F7F8FA] px-3 text-xs font-semibold text-[#0F1115] hover:border-[#717784] lg:flex-initial"
        >
          <Eye size={15} aria-hidden="true" />
          <span>Detail</span>
        </button>

        <button
          type="button"
          onClick={onDownload}
          aria-label={`Unduh kartu PNG ${item.code}`}
          title="Unduh PNG"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[#E2E6ED] bg-[#FFFFFF] text-[#0F1115] hover:border-[#717784]"
        >
          <ImageDown size={16} aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onShare}
          aria-label={`Bagikan hasil ${item.code}`}
          title="Bagikan"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[#E2E6ED] bg-[#FFFFFF] text-[#0F1115] hover:border-[#717784]"
        >
          <Share2 size={16} aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onDelete}
          aria-label={`Hapus riwayat ${item.code}`}
          title="Hapus"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] text-[#B91C1C] hover:bg-[#FEE2E2]"
        >
          <Trash2 size={16} aria-hidden="true" />
        </button>
      </div>
    </motion.article>
  );
}

function getShortRowBadge(item: AnalysisResult) {
  switch (item.verdict) {
    case "valid":
      return {
        label: `Valid ${item.validPercent}%`,
        classes: "border-[#6EE7B7] bg-[#ECFDF5] text-[#065F46]",
        Icon: ShieldCheck,
      };
    case "hoaks":
      return {
        label: `Hoaks ${item.riskPercent}%`,
        classes: "border-[#FCA5A5] bg-[#FEF2F2] text-[#B91C1C]",
        Icon: ShieldAlert,
      };
    case "ai":
      return {
        label: `AI ${item.riskPercent}%`,
        classes: "border-[#C4B5FD] bg-[#F5F3FF] text-[#6D28D9]",
        Icon: Bot,
      };
    case "ambigu":
      return {
        label: `Ambigu ${item.riskPercent}%`,
        classes: "border-[#FCD34D] bg-[#FFFBEB] text-[#92400E]",
        Icon: Clock,
      };
    default:
      return {
        label: `Phishing ${item.riskPercent}%`,
        classes: "border-[#F87171] bg-[#FEE2E2] text-[#991B1B]",
        Icon: TriangleAlert,
      };
  }
}
