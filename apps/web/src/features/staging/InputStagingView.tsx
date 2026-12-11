import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { HeroStage } from "./HeroStage";
import {
  AlertCircle,
  Check,
  CloudUpload,
  FileCheck2,
  FileText,
  FlaskConical,
  GripVertical,
  Link2,
  Plus,
  RotateCcw,
  ScanSearch,
  Share2,
  Video,
  X,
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
  initialShowForm?: boolean;
}

export function InputStagingView({
  payload,
  onChangePayload,
  onReset,
  onStartAnalysis,
  onSimulateShareTarget,
  initialShowForm = false,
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

  const [showForm, setShowForm] = useState(
    () => initialShowForm || selectedCount > 0,
  );

  useEffect(() => {
    if (selectedCount > 0) {
      setShowForm(true);
    }
  }, [selectedCount]);

  const readFileWithProgress = (
    file: File,
    onProgress: (percent: number) => void,
  ) =>
    new Promise<void>((resolve, reject) => {
      const reader = new FileReader();
      reader.onprogress = (ev) => {
        if (ev.lengthComputable) {
          onProgress(Math.min(100, Math.round((ev.loaded / ev.total) * 100)));
        }
      };
      reader.onload = () => {
        onProgress(100);
        resolve();
      };
      reader.onerror = () => reject(reader.error);
      reader.readAsArrayBuffer(file);
    });

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setValidationError(null);

    let nextPayload = { ...payload, selected: { ...payload.selected } };

    for (const file of Array.from(fileList)) {
      setUploadProgress({ fileName: file.name, percent: 0 });
      try {
        await readFileWithProgress(file, (percent) => {
          setUploadProgress({ fileName: file.name, percent });
        });
      } catch {
        // Fallback to validation if FileReader fails
      }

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
    setUploadProgress(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  useEffect(() => {
    if (!showForm) return;

    const hasFiles = (e: DragEvent) =>
      Array.from(e.dataTransfer?.types ?? []).includes("Files");

    const onDragEnter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      dragCounterRef.current += 1;
      setIsGlobalDragging(true);
    };

    const onDragOver = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
    };

    const onDragLeave = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      dragCounterRef.current = Math.max(0, dragCounterRef.current - 1);
      if (dragCounterRef.current === 0) {
        setIsGlobalDragging(false);
      }
    };

    const onDrop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      dragCounterRef.current = 0;
      setIsGlobalDragging(false);
      void handleFiles(e.dataTransfer?.files ?? null);
    };

    window.addEventListener("dragenter", onDragEnter);
    window.addEventListener("dragover", onDragOver);
    window.addEventListener("dragleave", onDragLeave);
    window.addEventListener("drop", onDrop);

    return () => {
      window.removeEventListener("dragenter", onDragEnter);
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("dragleave", onDragLeave);
      window.removeEventListener("drop", onDrop);
    };
  }, [showForm, payload]);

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

  const [scenarioOpen, setScenarioOpen] = useState(false);
  const [isGlobalDragging, setIsGlobalDragging] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{
    fileName: string;
    percent: number;
  } | null>(null);
  const dragCounterRef = useRef(0);
  const [popupAlign, setPopupAlign] = useState<{
    horizontal: "left" | "right";
    vertical: "top" | "bottom";
  }>({ horizontal: "right", vertical: "top" });
  const fabRef = useRef<HTMLDivElement>(null);

  const updatePopupAlignment = () => {
    const el = fabRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    setPopupAlign({
      horizontal: centerX < window.innerWidth / 2 ? "left" : "right",
      vertical: centerY < window.innerHeight / 2 ? "bottom" : "top",
    });
  };

  const handleFocusInput = () => {
    setShowForm(true);
    setTimeout(() => {
      const el = document.getElementById("tapis-input-text");
      if (el) {
        el.focus({ preventScroll: true });
      }
    }, 150);
  };

  return (
    <AnimatePresence>
      {!showForm ? (
        <motion.div
          key="hero-stage"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.25 }}
        >
          <HeroStage onFocusInput={handleFocusInput} />
        </motion.div>
      ) : (
        <motion.div
          key="staging-form"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.3, ease: "easeOut" }}
          className="relative mx-auto grid max-w-[1140px] grid-cols-1 items-start gap-5 lg:grid-cols-2"
        >
          {/* Animated Ambient Background */}
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
          >
            <div
              className="absolute inset-0 opacity-65"
              style={{
                backgroundImage:
                  "radial-gradient(#E2E6ED 1.5px, transparent 1.5px)",
                backgroundSize: "24px 24px",
              }}
            />
            <motion.div
              animate={{
                x: [0, 30, -15, 0],
                y: [0, -24, 18, 0],
                scale: [1, 1.08, 0.96, 1],
              }}
              transition={{ duration: 16, repeat: Infinity, ease: "easeInOut" }}
              className="absolute -top-24 -left-24 h-80 w-80 rounded-full bg-[#FEF2F2] opacity-80 blur-3xl"
            />
            <motion.div
              animate={{
                x: [0, -28, 20, 0],
                y: [0, 22, -16, 0],
                scale: [1, 0.94, 1.06, 1],
              }}
              transition={{ duration: 18, repeat: Infinity, ease: "easeInOut" }}
              className="absolute -right-24 -bottom-24 h-96 w-96 rounded-full bg-[#F1F5F9] opacity-90 blur-3xl"
            />
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 40, repeat: Infinity, ease: "linear" }}
              className="absolute top-20 right-[6%] h-24 w-24 rounded-3xl border-2 border-[#E2E6ED] bg-[#FFFFFF]/70 shadow-sm"
            />
            <motion.div
              animate={{ y: [0, -14, 0], rotate: [10, 16, 10] }}
              transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
              className="absolute bottom-24 left-[5%] flex h-16 w-16 items-center justify-center rounded-2xl border border-[#FCA5A5]/70 bg-[#FEF2F2]/90 text-[#D91E24] shadow-sm"
            >
              <ScanSearch size={24} />
            </motion.div>
            <motion.div
              animate={{ y: [0, 12, 0], rotate: [-6, -2, -6] }}
              transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}
              className="absolute bottom-14 left-[28%] hidden items-center gap-2.5 rounded-2xl border border-[#E2E6ED] bg-[#FFFFFF]/90 px-3.5 py-2.5 shadow-[0_10px_24px_-10px_rgba(15,17,21,0.12)] lg:flex"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FEF2F2] text-[#D91E24]">
                <FileCheck2 size={16} />
              </div>
              <div>
                <p className="text-[11px] font-semibold text-[#0F1115]">
                  Verifikasi Multi-Slot
                </p>
                <p className="text-[10px] text-[#525866]">
                  Teks · Tautan · PDF · Media
                </p>
              </div>
            </motion.div>
            <motion.div
              animate={{ y: [0, -10, 0], rotate: [3, 6, 3] }}
              transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
              className="absolute right-[10%] bottom-24 hidden items-center gap-2.5 rounded-2xl border border-[#E2E6ED] bg-[#FFFFFF]/90 px-3.5 py-2.5 shadow-[0_10px_24px_-10px_rgba(15,17,21,0.12)] lg:flex"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#F7F8FA] text-[#0F1115]">
                <Link2 size={16} />
              </div>
              <div>
                <p className="text-[11px] font-semibold text-[#0F1115]">
                  Deteksi Domain &amp; QR
                </p>
                <p className="text-[10px] text-[#D91E24]">
                  Real-time Forensik
                </p>
              </div>
            </motion.div>
          </div>
          {/* Universal Input & Dropzone Card */}
          <section className="relative z-10 space-y-4 rounded-2xl border border-[#E2E6ED] bg-[#FFFFFF] p-4 shadow-[0_8px_30px_-12px_rgba(15,17,21,0.06)] sm:p-6">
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
                placeholder="Tempel teks pesan atau URL yang ingin diperiksa..."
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
              {!(payload.image || payload.pdf || payload.video) ? (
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
                  className={`flex w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed p-5 text-center transition-colors ${
                    isDragging
                      ? "border-[#D91E24] bg-[#FEF2F2]"
                      : "border-[#717784] bg-[#F7F8FA] hover:border-[#D91E24] hover:bg-[#FEF2F2]/40"
                  }`}
                >
                  <AnimatePresence>
                    {uploadProgress ? (
                      <motion.div
                        key="upload-progress"
                        initial={{ opacity: 0, scale: 0.96 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.96 }}
                        className="w-full max-w-[320px] space-y-2.5"
                      >
                        <div className="flex items-center justify-between text-xs font-semibold text-[#0F1115]">
                          <span className="truncate pr-2">
                            Memuat {uploadProgress.fileName}
                          </span>
                          <span className="shrink-0 text-[#D91E24]">
                            {uploadProgress.percent}%
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-[#E2E6ED]">
                          <motion.div
                            className="h-full rounded-full bg-[#D91E24]"
                            initial={{ width: 0 }}
                            animate={{ width: `${uploadProgress.percent}%` }}
                            transition={{ duration: 0.15, ease: "easeOut" }}
                          />
                        </div>
                      </motion.div>
                    ) : (
                      <motion.div
                        key="upload-idle"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="flex flex-col items-center gap-2"
                      >
                        <CloudUpload
                          size={28}
                          aria-hidden="true"
                          className="text-[#D91E24]"
                        />
                        <span className="text-sm font-semibold text-[#0F1115]">
                          Seret &amp; lepas file ke sini, atau klik untuk
                          memilih
                        </span>
                        <span className="text-xs text-[#525866]">
                          Mendukung Gambar (JPG/PNG/WEBP), Video (MP4 maks. 60
                          dtk), &amp; PDF (maks. 10 MB / 15 hal.)
                        </span>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </button>
              ) : (
                <div className="space-y-2.5 pt-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-[#525866]">
                      File Terlampir
                    </p>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#E2E6ED] bg-[#F7F8FA] px-3 py-1 text-xs font-semibold text-[#0F1115] transition-colors hover:border-[#D91E24] hover:bg-[#FEF2F2] hover:text-[#D91E24]"
                    >
                      <Plus size={14} aria-hidden="true" />
                      <span>Tambah File</span>
                    </button>
                  </div>

                  {uploadProgress && (
                    <div className="rounded-xl border border-[#E2E6ED] bg-[#F7F8FA] p-3">
                      <div className="flex items-center justify-between text-xs font-semibold text-[#0F1115]">
                        <span className="truncate pr-2">
                          Memuat {uploadProgress.fileName}
                        </span>
                        <span className="shrink-0 text-[#D91E24]">
                          {uploadProgress.percent}%
                        </span>
                      </div>
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#E2E6ED]">
                        <motion.div
                          className="h-full rounded-full bg-[#D91E24]"
                          initial={{ width: 0 }}
                          animate={{ width: `${uploadProgress.percent}%` }}
                          transition={{ duration: 0.15, ease: "easeOut" }}
                        />
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {payload.image && (
                      <div className="flex items-center gap-3 rounded-xl border border-[#E2E6ED] bg-[#F7F8FA] p-3">
                        <img
                          src={payload.image.previewUrl}
                          alt={payload.image.name}
                          className="h-10 w-10 shrink-0 rounded-lg border border-[#E2E6ED] object-cover"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-semibold text-[#0F1115]">
                            {payload.image.name}
                          </p>
                          <p className="mt-0.5 text-[11px] text-[#525866]">
                            Gambar · {payload.image.sizeLabel}
                          </p>
                        </div>
                        <button
                          type="button"
                          aria-label="Hapus gambar"
                          onClick={() =>
                            onChangePayload({
                              ...payload,
                              image: null,
                              selected: { ...payload.selected, image: false },
                            })
                          }
                          className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#525866] hover:bg-[#FFFFFF] hover:text-[#D91E24]"
                        >
                          <X size={14} aria-hidden="true" />
                        </button>
                      </div>
                    )}

                    {payload.pdf && (
                      <div className="flex items-center gap-3 rounded-xl border border-[#E2E6ED] bg-[#F7F8FA] p-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#E2E6ED] bg-[#FFFFFF] text-[#D91E24]">
                          <FileText size={18} aria-hidden="true" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-semibold text-[#0F1115]">
                            {payload.pdf.name}
                          </p>
                          <p className="mt-0.5 text-[11px] text-[#525866]">
                            PDF · {payload.pdf.sizeLabel}
                          </p>
                        </div>
                        <button
                          type="button"
                          aria-label="Hapus PDF"
                          onClick={() =>
                            onChangePayload({
                              ...payload,
                              pdf: null,
                              selected: { ...payload.selected, pdf: false },
                            })
                          }
                          className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#525866] hover:bg-[#FFFFFF] hover:text-[#D91E24]"
                        >
                          <X size={14} aria-hidden="true" />
                        </button>
                      </div>
                    )}

                    {payload.video && (
                      <div className="flex items-center gap-3 rounded-xl border border-[#E2E6ED] bg-[#F7F8FA] p-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#E2E6ED] bg-[#FFFFFF] text-[#D91E24]">
                          <Video size={18} aria-hidden="true" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-semibold text-[#0F1115]">
                            {payload.video.name}
                          </p>
                          <p className="mt-0.5 text-[11px] text-[#525866]">
                            Video · {payload.video.sizeLabel}
                          </p>
                        </div>
                        <button
                          type="button"
                          aria-label="Hapus video"
                          onClick={() =>
                            onChangePayload({
                              ...payload,
                              video: null,
                              selected: { ...payload.selected, video: false },
                            })
                          }
                          className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#525866] hover:bg-[#FFFFFF] hover:text-[#D91E24]"
                        >
                          <X size={14} aria-hidden="true" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}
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
              {/* Full-Screen Drag & Drop Overlay */}
              <AnimatePresence>
                {showForm && isGlobalDragging && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.15 }}
                    className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-[#FFFFFF]/85 p-6 backdrop-blur-sm"
                  >
                    <motion.div
                      initial={{ scale: 0.95, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.95, opacity: 0 }}
                      transition={{ duration: 0.18 }}
                      className="flex h-full w-full flex-col items-center justify-center rounded-3xl border-2 border-dashed border-[#D91E24] bg-[#FEF2F2]/60 text-center"
                    >
                      <motion.div
                        animate={{ y: [0, -6, 0] }}
                        transition={{
                          duration: 1.2,
                          repeat: Infinity,
                          ease: "easeInOut",
                        }}
                        className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#FFFFFF] text-[#D91E24] shadow-[0_12px_30px_-8px_rgba(217,30,36,0.28)]"
                      >
                        <CloudUpload size={32} aria-hidden="true" />
                      </motion.div>
                      <p className="font-display text-xl font-bold text-[#0F1115] sm:text-2xl">
                        Lepaskan file di mana saja
                      </p>
                      <p className="mt-1.5 text-sm text-[#525866]">
                        Mendukung Gambar (JPG/PNG/WEBP), Video (MP4), &amp; PDF
                      </p>
                    </motion.div>
                  </motion.div>
                )}
              </AnimatePresence>
            </AnimatePresence>
          </section>

          {/* Multi-Slot Staging Area */}
          <section className="relative z-10 space-y-4 rounded-2xl border border-[#E2E6ED] bg-[#FFFFFF] p-4 shadow-[0_8px_30px_-12px_rgba(15,17,21,0.06)] sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-base font-bold text-[#0F1115] sm:text-lg">
                Payload Terdeteksi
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

            <AnimatePresence>
              {activeSlots === 0 ? (
                <motion.div
                  key="empty-slots-visual"
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.25 }}
                  className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#E2E6ED] bg-[#F7F8FA]/70 px-6 py-12 text-center"
                >
                  <div className="relative flex h-24 w-24 items-center justify-center">
                    <motion.span
                      aria-hidden="true"
                      animate={{
                        scale: [1, 1.35, 1],
                        opacity: [0.45, 0, 0.45],
                      }}
                      transition={{
                        duration: 2.4,
                        repeat: Infinity,
                        ease: "easeInOut",
                      }}
                      className="absolute inset-0 rounded-full border border-[#FCA5A5] bg-[#FEF2F2]"
                    />
                    <motion.span
                      aria-hidden="true"
                      animate={{
                        scale: [1, 1.2, 1],
                        opacity: [0.6, 0.15, 0.6],
                      }}
                      transition={{
                        duration: 2.4,
                        delay: 0.4,
                        repeat: Infinity,
                        ease: "easeInOut",
                      }}
                      className="absolute inset-3 rounded-full border border-[#FCA5A5] bg-[#FEF2F2]/80"
                    />
                    <motion.div
                      animate={{ y: [0, -4, 0] }}
                      transition={{
                        duration: 2.6,
                        repeat: Infinity,
                        ease: "easeInOut",
                      }}
                      className="relative flex h-14 w-14 items-center justify-center rounded-2xl border border-[#E2E6ED] bg-[#FFFFFF] text-[#D91E24] shadow-[0_10px_24px_-8px_rgba(217,30,36,0.25)]"
                    >
                      <ScanSearch size={26} aria-hidden="true" />
                    </motion.div>
                  </div>
                  <p className="mt-4 text-sm font-semibold text-[#0F1115]">
                    Menunggu konten untuk ditapis
                  </p>
                  <p className="mt-1 max-w-[280px] text-xs leading-relaxed text-[#525866]">
                    Tempel teks/tautan di sebelah kiri atau seret file ke mana
                    saja di layar untuk memulai deteksi.
                  </p>
                </motion.div>
              ) : (
                <motion.div
                  key="active-slots-list"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-2.5"
                >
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
                      payload.text.trim() ||
                      "Tidak ada teks pesan yang dimasukkan"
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
                    preview={
                      payload.url.trim() || "Tidak ada tautan URL terdeteksi"
                    }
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
                        className={
                          payload.pdf ? "text-[#D91E24]" : "text-[#717784]"
                        }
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
                    thumbnailAlt={
                      payload.image?.name ?? "Pratinjau gambar lampiran"
                    }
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
                        className={
                          payload.video ? "text-[#D91E24]" : "text-[#717784]"
                        }
                      />
                    }
                  />
                </motion.div>
              )}
            </AnimatePresence>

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
                  ? `Mulai Analisis`
                  : "Pilih Minimal 1 Konten"}
              </span>
            </button>
          </section>
        </motion.div>
      )}

      {/* Draggable Floating Skenario Uji Popup */}
      {showForm && (
        <motion.div
          ref={fabRef}
          drag
          dragMomentum={false}
          dragElastic={0.05}
          onDragEnd={updatePopupAlignment}
          className="fixed right-5 bottom-20 z-40 md:bottom-6"
        >
          <AnimatePresence>
            {scenarioOpen && (
              <motion.section
                aria-label="Skenario uji lokal"
                initial={{
                  opacity: 0,
                  y: popupAlign.vertical === "top" ? 10 : -10,
                  scale: 0.96,
                }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{
                  opacity: 0,
                  y: popupAlign.vertical === "top" ? 8 : -8,
                  scale: 0.96,
                }}
                transition={{ duration: 0.18 }}
                className={`absolute ${
                  popupAlign.horizontal === "left" ? "left-0" : "right-0"
                } ${
                  popupAlign.vertical === "top"
                    ? "bottom-full mb-2.5"
                    : "top-full mt-2.5"
                } w-max max-w-[calc(100vw-2.5rem)] rounded-2xl border border-[#E2E6ED] bg-[#FFFFFF] p-3 shadow-[0_18px_40px_-12px_rgba(15,17,21,0.18)]`}
              >
                <div className="flex items-center justify-between gap-4">
                  <p className="text-[11px] font-semibold text-[#525866]">
                    Skenario Uji Lokal
                  </p>
                  <button
                    type="button"
                    onClick={() => setScenarioOpen(false)}
                    aria-label="Tutup skenario uji"
                    className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-[#525866] hover:bg-[#F7F8FA] hover:text-[#0F1115]"
                  >
                    <X size={13} aria-hidden="true" />
                  </button>
                </div>

                <div className="mt-2 flex flex-col gap-1.5">
                  {SCENARIO_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        applyPreset(preset.id);
                        setScenarioOpen(false);
                      }}
                      title={preset.description}
                      className="inline-flex min-h-[30px] w-full cursor-pointer items-center rounded-lg border border-[#E2E6ED] bg-[#F7F8FA] px-2.5 py-1 text-left text-[11px] font-semibold text-[#0F1115] transition-colors hover:border-[#717784] hover:bg-[#FFFFFF]"
                    >
                      {preset.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      triggerOversizeSampleError();
                      setScenarioOpen(false);
                    }}
                    className="inline-flex min-h-[30px] w-full cursor-pointer items-center rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] px-2.5 py-1 text-left text-[11px] font-semibold text-[#B91C1C] transition-colors hover:bg-[#FEE2E2]"
                  >
                    Uji Error PDF &gt; 10 MB
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSimulateShareTarget();
                      setScenarioOpen(false);
                    }}
                    className="inline-flex min-h-[30px] w-full cursor-pointer items-center gap-1.5 rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] px-2.5 py-1 text-left text-[11px] font-semibold text-[#D91E24] hover:bg-[#FEE2E2]"
                  >
                    <Share2 size={12} aria-hidden="true" />
                    <span>Simulasi Bagikan</span>
                  </button>
                </div>

                <hr className="my-2.5 border-[#E2E6ED]" />

                <label className="flex max-w-[230px] cursor-pointer items-start gap-2 text-[11px] leading-snug font-medium text-[#525866]">
                  <input
                    type="checkbox"
                    checked={simulateSseError}
                    onChange={(e) => setSimulateSseError(e.target.checked)}
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 rounded accent-[#D91E24]"
                  />
                  <span>
                    Simulasikan koneksi SSE terputus saat analisis (untuk
                    menguji state pemulihan offline)
                  </span>
                </label>
              </motion.section>
            )}
            {/* Full-Screen Drag & Drop Overlay */}
            <AnimatePresence>
              {showForm && isGlobalDragging && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.15 }}
                  className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-[#FFFFFF]/85 p-6 backdrop-blur-sm"
                >
                  <motion.div
                    initial={{ scale: 0.95, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.95, opacity: 0 }}
                    transition={{ duration: 0.18 }}
                    className="flex h-full w-full flex-col items-center justify-center rounded-3xl border-2 border-dashed border-[#D91E24] bg-[#FEF2F2]/60 text-center"
                  >
                    <motion.div
                      animate={{ y: [0, -6, 0] }}
                      transition={{
                        duration: 1.2,
                        repeat: Infinity,
                        ease: "easeInOut",
                      }}
                      className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#FFFFFF] text-[#D91E24] shadow-[0_12px_30px_-8px_rgba(217,30,36,0.28)]"
                    >
                      <CloudUpload size={32} aria-hidden="true" />
                    </motion.div>
                    <p className="font-display text-xl font-bold text-[#0F1115] sm:text-2xl">
                      Lepaskan file di mana saja
                    </p>
                    <p className="mt-1.5 text-sm text-[#525866]">
                      Mendukung Gambar (JPG/PNG/WEBP), Video (MP4), &amp; PDF
                    </p>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
          </AnimatePresence>

          <button
            type="button"
            onClick={() => {
              updatePopupAlignment();
              setScenarioOpen((prev) => !prev);
            }}
            className="inline-flex min-h-[42px] cursor-grab items-center gap-2 rounded-full border border-[#E2E6ED] bg-[#FFFFFF] px-4 py-2 text-xs font-semibold text-[#0F1115] shadow-[0_10px_28px_-8px_rgba(15,17,21,0.18)] transition-colors hover:border-[#CBD5E1] hover:bg-[#F7F8FA] active:cursor-grabbing"
          >
            <GripVertical
              size={14}
              className="text-[#94A3B8]"
              aria-hidden="true"
            />
            <FlaskConical
              size={14}
              className="text-[#D91E24]"
              aria-hidden="true"
            />
            <span>Skenario Uji</span>
          </button>
        </motion.div>
      )}
      {/* Full-Screen Drag & Drop Overlay */}
      <AnimatePresence>
        {showForm && isGlobalDragging && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-[#FFFFFF]/85 p-6 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="flex h-full w-full flex-col items-center justify-center rounded-3xl border-2 border-dashed border-[#D91E24] bg-[#FEF2F2]/60 text-center"
            >
              <motion.div
                animate={{ y: [0, -6, 0] }}
                transition={{
                  duration: 1.2,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
                className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#FFFFFF] text-[#D91E24] shadow-[0_12px_30px_-8px_rgba(217,30,36,0.28)]"
              >
                <CloudUpload size={32} aria-hidden="true" />
              </motion.div>
              <p className="font-display text-xl font-bold text-[#0F1115] sm:text-2xl">
                Lepaskan file di mana saja
              </p>
              <p className="mt-1.5 text-sm text-[#525866]">
                Mendukung Gambar (JPG/PNG/WEBP), Video (MP4), &amp; PDF
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </AnimatePresence>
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
