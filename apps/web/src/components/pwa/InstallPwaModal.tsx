import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import {
  AnimatedShareIcon,
  AnimatedSparklesIcon,
} from "../icons/AnimatedIcons";

interface InstallPwaModalProps {
  open: boolean;
  onClose: () => void;
  canPromptNative: boolean;
  onPromptNative: () => Promise<void>;
  isStandalone: boolean;
  onSimulateShareTarget: () => void;
}

export function InstallPwaModal({
  open,
  onClose,
  canPromptNative,
  onPromptNative,
  isStandalone,
  onSimulateShareTarget,
}: InstallPwaModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F1115]/50 p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-modal-title"
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.2 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-lg border border-[#E2E6ED] bg-[#FFFFFF] p-6"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-[#FEF2F2] text-[#D91E24]">
                  <AnimatedSparklesIcon size={20} />
                </span>
                <div>
                  <h2
                    id="pwa-modal-title"
                    className="font-display text-xl font-bold text-[#0F1115]"
                  >
                    {isStandalone
                      ? "TAPIS Sudah Terpasang"
                      : "Pasang TAPIS di Perangkat"}
                  </h2>
                  <p className="text-sm text-[#525866]">
                    Aplikasi ringan untuk layar utama HP Anda
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup dialog pemasangan aplikasi"
                className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-md border border-[#E2E6ED] bg-[#F7F8FA] text-[#0F1115] transition-colors hover:bg-[#F1F3F6]"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <div className="mt-5 space-y-4 text-sm leading-relaxed text-[#525866]">
              <p className="text-base text-[#0F1115]">
                Dengan memasang TAPIS di HP Anda, aplikasi muncul langsung di
                menu <strong className="font-bold">Bagikan</strong>{" "}
                WhatsApp, Telegram, dan media sosial.
              </p>

              <div className="space-y-3 border-t border-[#E2E6ED] pt-4">
                <p className="font-display text-base font-bold text-[#0F1115]">
                  Langkah Pemasangan
                </p>
                <ol className="space-y-2.5 text-sm text-[#0F1115]">
                  <li className="flex items-start gap-2.5">
                    <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-sm bg-[#D91E24] text-xs font-bold text-[#FFFFFF]">
                      1
                    </span>
                    <span>
                      <strong>Android / Chrome / Edge:</strong> Ketuk tombol{" "}
                      <em>Pasang Sekarang</em> di bawah atau ikon install pada
                      bilah alamat browser.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-sm bg-[#D91E24] text-xs font-bold text-[#FFFFFF]">
                      2
                    </span>
                    <span>
                      <strong>iOS Safari:</strong> Ketuk ikon{" "}
                      <em>Bagikan (Kotak Panah Atas)</em> lalu pilih{" "}
                      <em>Add to Home Screen</em>.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-sm bg-[#D91E24] text-xs font-bold text-[#FFFFFF]">
                      3
                    </span>
                    <span>
                      Setelah terpasang, teruskan pesan mencurigakan lewat menu{" "}
                      <em>Bagikan</em> dan pilih <strong>TAPIS</strong>.
                    </span>
                  </li>
                </ol>
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
              {canPromptNative && !isStandalone && (
                <button
                  type="button"
                  onClick={onPromptNative}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-md bg-[#D91E24] px-4 py-2.5 text-sm font-bold text-[#FFFFFF] transition-colors hover:bg-[#B5171C]"
                >
                  <AnimatedSparklesIcon size={16} />
                  <span>Pasang Sekarang</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSimulateShareTarget();
                }}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-md border border-[#717784] bg-[#FFFFFF] px-4 py-2.5 text-sm font-bold text-[#0F1115] transition-colors hover:bg-[#F1F3F6]"
              >
                <AnimatedShareIcon size={16} />
                <span>Coba Simulasi Bagikan</span>
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
