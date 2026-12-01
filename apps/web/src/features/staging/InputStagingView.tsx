import { useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  Check,
  CloudUpload,
  FileCheck2,
  FileText,
  Link2,
  RotateCcw,
  ScanSearch,
  Share2,
  Video,
} from "lucide-react";
import { SCENARIO_PRESETS } from "../../data/scenarios";
import {
  countActiveSlots,
  countSelectedSlots,
  extractFirstUrl,
  inferUrlBadge,
  validateAndBuildAttachment,
} from "../../lib/analyzer";
import type { SlotKey, StagingPayload } from "../../types/tapis";

interface InputStagingViewProps {
  payload: StagingPayload;
  onChangePayload: (next: StagingPayload) => void;
  onReset: () => void;
  onStartAnalysis: (simulateSseError: boolean) => void;
  onSimulateShareTarget: () => void;
}

export function InputStagingView({
  payload,
  onChangePayload,
  onReset,
  onStartAnalysis,
  onSimulateShareTarget,
}: InputStagingViewProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [validationError, setValidationError] = useState<{
    title: string;
    detail: string;
  } | null>(null);
  const [simulateSseError, setSimulateSseError] = useState(false);

  const activeSlots = countActiveSlots(payload);
  const selectedCount = countSelectedSlots(payload);

  const handleTextChange = (value: string) => {
    const detectedUrl = extractFirstUrl(value);
    const shouldAutoCheckText = Boolean(value.trim()) && !payload.text.trim();
    const shouldAutoCheckUrl = Boolean(detectedUrl) && !payload.url.trim();

    onChangePayload({
      ...payload,
      text: value,
      url: detectedUrl || payload.url,
      urlBadge: detectedUrl ? inferUrlBadge(detectedUrl) : payload.urlBadge,
      selected: {
        ...payload.selected,
        text: value.trim()
          ? shouldAutoCheckText
            ? true
            : payload.selected.text
          : false,
        url:
          detectedUrl || payload.url.trim()
            ? shouldAutoCheckUrl
              ? true
              : payload.selected.url
            : false,
      },
    });
  };

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setValidationError(null);

    let nextPayload = { ...payload, selected: { ...payload.selected } };

    for (const file of Array.from(fileList)) {
      const outcome = await validateAndBuildAttachment(file);
      if (!outcome.ok || !outcome.slot || !outcome.attachment) {
        setValidationError({
          title:
            outcome.errorTitle || "Ukuran atau durasi file melebihi batas aman",
          detail:
            outcome.errorDetail ||
            "Batas unggah: PDF maks. 10 MB / 15 hal., Video maks. 60 dtk.",
        });
        continue;
      }

      if (outcome.slot === "pdf") {
        nextPayload = {
          ...nextPayload,
          pdf: outcome.attachment,
          selected: { ...nextPayload.selected, pdf: true },
        };
      } else if (outcome.slot === "image") {
        nextPayload = {
          ...nextPayload,
          image: outcome.attachment,
          selected: { ...nextPayload.selected, image: true },
        };
      } else if (outcome.slot === "video") {
        nextPayload = {
          ...nextPayload,
          video: outcome.attachment,
          selected: { ...nextPayload.selected, video: true },
        };
      }
    }

    onChangePayload(nextPayload);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const toggleSlot = (key: SlotKey) => {
    onChangePayload({
      ...payload,
      selected: {
        ...payload.selected,
        [key]: !payload.selected[key],
      },
    });
  };

  const applyPreset = (presetId: string) => {
    setValidationError(null);
    const preset = SCENARIO_PRESETS.find((item) => item.id === presetId);
    if (!preset) return;
    onChangePayload({
      ...preset.payload,
      selected: { ...preset.payload.selected },
    });
  };

  const triggerOversizeSampleError = () => {
    setValidationError({
      title: "Ukuran atau durasi file melebihi batas aman",
      detail:
        "Lampiran_Full.pdf (14.2 MB) ditolak karena melebihi batas PDF maks. 10 MB / 15 hal. Pilih file lain yang lebih ringkas.",
    });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.25 }}
      className="mx-auto max-w-[760px] space-y-5"
    >
      <div className="space-y-2">
        <h1 className="font-display text-[28px] leading-tight font-extrabold tracking-tight text-[#0F1115] sm:text-[36px] sm:leading-[42px]">
          Tapis <span className="text-[#D91E24]">keruhnya</span> informasi.
        </h1>
        <p className="text-[15px] leading-relaxed text-[#525866]">
          Tempel pesan berantai, tautan, PDF, gambar, atau video, atau bagikan
          langsung dari WhatsApp &amp; Telegram.
        </p>
      </div>

      {/* Skenario Uji Lokal */}
      <section
        aria-label="Skenario uji lokal"
        className="rounded-2xl border border-[#E2E6ED] bg-[#FFFFFF] p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold text-[#525866]">
            Skenario Uji Lokal (Mode Simulasi Frontend):
          </p>
          <button
            type="button"
            onClick={onSimulateShareTarget}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] px-2.5 py-1 text-xs font-semibold text-[#D91E24] hover:bg-[#FEE2E2]"
          >
            <Share2 size={13} aria-hidden="true" />
            <span>Simulasi Share OS</span>
          </button>
        </div>

        <div className="mt-2.5 flex flex-wrap gap-2">
          {SCENARIO_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyPreset(preset.id)}
              title={preset.description}
              className="inline-flex min-h-[36px] items-center rounded-lg border border-[#E2E6ED] bg-[#F7F8FA] px-3 py-1.5 text-xs font-semibold text-[#0F1115] transition-colors hover:border-[#717784] hover:bg-[#FFFFFF]"
            >
              {preset.label}
            </button>
          ))}
          <button
            type="button"
            onClick={triggerOversizeSampleError}
            className="inline-flex min-h-[36px] items-center rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-1.5 text-xs font-semibold text-[#B91C1C] transition-colors hover:bg-[#FEE2E2]"
          >
            Uji Error PDF &gt; 10 MB
          </button>
        </div>
      </section>

      {/* Universal Input & Dropzone Card */}
      <section className="space-y-4 rounded-2xl border border-[#E2E6ED] bg-[#FFFFFF] p-4 sm:p-6">
        <div>
          <label
            htmlFor="tapis-input-text"
            className="mb-2 block text-[13px] font-semibold text-[#0F1115]"
          >
            Pesan berantai atau tautan
          </label>
          <textarea
            id="tapis-input-text"
            rows={4}
            value={payload.text}
            onChange={(e) => handleTextChange(e.target.value)}
            placeholder="Tempel teks pesan WhatsApp/Telegram atau URL yang ingin diperiksa..."
            className="w-full resize-y rounded-xl border border-[#717784] bg-[#FFFFFF] p-4 text-[15px] leading-relaxed text-[#0F1115] placeholder:text-[#525866] focus:border-[#D91E24] focus:outline-none"
          />
        </div>

        <div>
          <input
            ref={fileInputRef}
            id="tapis-file-upload"
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,application/pdf"
            onChange={(e) => void handleFiles(e.target.files)}
            className="sr-only"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              void handleFiles(e.dataTransfer.files);
            }}
            className={`flex w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed p-5 text-center transition-colors ${
              isDragging
                ? "border-[#D91E24] bg-[#FEF2F2]"
                : "border-[#717784] bg-[#F7F8FA] hover:border-[#D91E24] hover:bg-[#FEF2F2]/40"
            }`}
          >
            <CloudUpload
              size={28}
              aria-hidden="true"
              className="text-[#D91E24]"
            />
            <span className="text-sm font-semibold text-[#0F1115]">
              Seret &amp; lepas file ke sini, atau klik untuk memilih
            </span>
            <span className="text-xs text-[#525866]">
              Mendukung Gambar (JPG/PNG/WEBP), Video (MP4 maks. 60 dtk), &amp;
              PDF (maks. 10 MB / 15 hal.)
            </span>
          </button>
        </div>

        <AnimatePresence>
          {validationError && (
            <motion.div
              role="alert"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              className="flex flex-col gap-3 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] p-3.5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle
                  size={18}
                  aria-hidden="true"
                  className="mt-0.5 shrink-0 text-[#B91C1C]"
                />
                <div className="text-xs leading-relaxed">
                  <p className="font-semibold text-[#991B1B]">
                    {validationError.title}
                  </p>
                  <p className="mt-0.5 text-[#7F1D1D]">
                    {validationError.detail}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setValidationError(null);
                  fileInputRef.current?.click();
                }}
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-lg border border-[#B91C1C] bg-[#FFFFFF] px-3.5 text-xs font-semibold text-[#B91C1C] hover:bg-[#FEE2E2]"
              >
                Ganti File
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {/* Multi-Slot Staging Area */}
      <section className="space-y-4 rounded-2xl border border-[#E2E6ED] bg-[#FFFFFF] p-4 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-base font-bold text-[#0F1115] sm:text-lg">
            Payload Terdeteksi ({activeSlots} Slot)
          </h2>
          <button
            type="button"
            onClick={() => {
              setValidationError(null);
              onReset();
            }}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-[#525866] hover:bg-[#F7F8FA] hover:text-[#0F1115]"
          >
            <RotateCcw size={14} aria-hidden="true" />
            <span>Reset Input</span>
          </button>
        </div>

        <div className="space-y-2.5">
          {/* Slot 1: Teks Pesan */}
          <SlotRow
            title="Teks Pesan"
            active={Boolean(payload.text.trim())}
            checked={payload.selected.text}
            onToggle={() => toggleSlot("text")}
            badge={
              payload.text.trim()
                ? `${payload.text.trim().length} karakter`
                : undefined
            }
            preview={
              payload.text.trim() || "Tidak ada teks pesan yang dimasukkan"
            }
            icon={<FileText size={18} aria-hidden="true" />}
          />

          {/* Slot 2: Tautan Eksternal */}
          <SlotRow
            title="Tautan Eksternal"
            active={Boolean(payload.url.trim())}
            checked={payload.selected.url}
            onToggle={() => toggleSlot("url")}
            badge={payload.url.trim() ? payload.urlBadge : undefined}
            badgeTone={
              payload.urlBadge?.includes("Baru") ||
              payload.urlBadge?.includes("Phishing")
                ? "danger"
                : "neutral"
            }
            preview={payload.url.trim() || "Tidak ada tautan URL terdeteksi"}
            icon={<Link2 size={18} aria-hidden="true" />}
            monoPreview={Boolean(payload.url.trim())}
          />

          {/* Slot 3: Dokumen PDF */}
          <SlotRow
            title="Dokumen PDF"
            active={Boolean(payload.pdf)}
            checked={payload.selected.pdf}
            onToggle={() => toggleSlot("pdf")}
            preview={
              payload.pdf
                ? `${payload.pdf.name} (${payload.pdf.sizeLabel})`
                : "Tidak ada dokumen PDF dilampirkan"
            }
            icon={
              <FileCheck2
                size={18}
                aria-hidden="true"
                className={payload.pdf ? "text-[#D91E24]" : "text-[#717784]"}
              />
            }
          />

          {/* Slot 4: Gambar Lampiran */}
          <SlotRow
            title="Gambar Lampiran"
            active={Boolean(payload.image)}
            checked={payload.selected.image}
            onToggle={() => toggleSlot("image")}
            preview={
              payload.image
                ? `${payload.image.name} (${payload.image.sizeLabel})`
                : "Tidak ada gambar dilampirkan"
            }
            thumbnailUrl={payload.image?.previewUrl}
            thumbnailAlt={payload.image?.name ?? "Pratinjau gambar lampiran"}
            icon={<CloudUpload size={18} aria-hidden="true" />}
          />

          {/* Slot 5: Video Lampiran */}
          <SlotRow
            title="Video Lampiran"
            active={Boolean(payload.video)}
            checked={payload.selected.video}
            onToggle={() => toggleSlot("video")}
            preview={
              payload.video
                ? `${payload.video.name} (${payload.video.sizeLabel})`
                : "Tidak ada video dilampirkan"
            }
            icon={
              <Video
                size={18}
                aria-hidden="true"
                className={payload.video ? "text-[#D91E24]" : "text-[#717784]"}
              />
            }
          />
        </div>

        {/* Toggle uji error SSE */}
        <label className="flex min-h-[44px] items-center gap-2.5 rounded-xl border border-[#E2E6ED] bg-[#F7F8FA] px-3.5 py-2 text-xs font-medium text-[#525866]">
          <input
            type="checkbox"
            checked={simulateSseError}
            onChange={(e) => setSimulateSseError(e.target.checked)}
            className="h-4 w-4 rounded accent-[#D91E24]"
          />
          <span>
            Simulasikan koneksi SSE terputus saat analisis (untuk menguji state
            pemulihan offline)
          </span>
        </label>

        <button
          type="button"
          disabled={selectedCount === 0}
          onClick={() => onStartAnalysis(simulateSseError)}
          className={`flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold transition-colors ${
            selectedCount > 0
              ? "bg-[#D91E24] text-[#FFFFFF] hover:bg-[#B5171C] active:bg-[#991B1B]"
              : "bg-[#E2E6ED] text-[#525866]"
          }`}
        >
          <ScanSearch size={18} aria-hidden="true" />
          <span>
            {selectedCount > 0
              ? `Mulai Analisis (${selectedCount} Item Terpilih)`
              : "Pilih Minimal 1 Konten"}
          </span>
        </button>
      </section>
    </motion.div>
  );
}

interface SlotRowProps {
  title: string;
  active: boolean;
  checked: boolean;
  onToggle: () => void;
  preview: string;
  badge?: string;
  badgeTone?: "neutral" | "danger";
  icon: React.ReactNode;
  thumbnailUrl?: string;
  thumbnailAlt?: string;
  monoPreview?: boolean;
}

function SlotRow({
  title,
  active,
  checked,
  onToggle,
  preview,
  badge,
  badgeTone = "neutral",
  icon,
  thumbnailUrl,
  thumbnailAlt,
  monoPreview = false,
}: SlotRowProps) {
  return (
    <motion.div
      layout
      className={`flex items-center gap-3 rounded-xl border p-3 transition-colors ${
        active
          ? "border-[#E2E6ED] bg-[#FFFFFF]"
          : "border-[#E2E6ED] bg-[#F7F8FA]"
      }`}
    >
      <button
        type="button"
        role="checkbox"
        aria-checked={active && checked}
        aria-label={`Pilih slot ${title}`}
        disabled={!active}
        onClick={onToggle}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg hover:bg-[#F7F8FA] disabled:hover:bg-transparent"
      >
        <span
          className={`flex h-5 w-5 items-center justify-center rounded border transition-colors ${
            !active
              ? "border-[#CBD5E1] bg-[#FFFFFF]"
              : checked
                ? "border-[#D91E24] bg-[#D91E24] text-[#FFFFFF]"
                : "border-[#717784] bg-[#FFFFFF]"
          }`}
        >
          {active && checked && <Check size={14} aria-hidden="true" />}
        </span>
      </button>

      {thumbnailUrl ? (
        <img
          src={thumbnailUrl}
          alt={thumbnailAlt || title}
          width={40}
          height={40}
          className="h-10 w-10 shrink-0 rounded-lg border border-[#E2E6ED] bg-[#F1F3F6] object-cover"
        />
      ) : (
        <span
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E2E6ED] ${
            active
              ? "bg-[#F7F8FA] text-[#0F1115]"
              : "bg-[#F1F3F6] text-[#717784]"
          }`}
        >
          {icon}
        </span>
      )}

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`text-sm font-semibold ${
              active ? "text-[#0F1115]" : "text-[#525866]"
            }`}
          >
            {title}
          </span>
          {badge && (
            <span
              className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                badgeTone === "danger"
                  ? "bg-[#FEF2F2] text-[#B91C1C]"
                  : "bg-[#F1F3F6] text-[#525866]"
              }`}
            >
              {badge}
            </span>
          )}
        </div>
        <p
          className={`mt-0.5 truncate text-xs ${
            monoPreview ? "font-mono" : ""
          } ${active ? "text-[#0F1115]" : "text-[#525866]"}`}
        >
          {preview}
        </p>
      </div>
    </motion.div>
  );
}
