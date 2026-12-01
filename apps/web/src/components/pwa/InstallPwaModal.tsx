import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Download, Share2, Smartphone, X } from "lucide-react";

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
            className="w-full max-w-lg rounded-2xl border border-[#E2E6ED] bg-[#FFFFFF] p-6 shadow-xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] text-[#D91E24]">
                  <Smartphone size={20} aria-hidden="true" />
                </span>
                <div>
                  <h2
                    id="pwa-modal-title"
                    className="font-display text-lg font-bold text-[#0F1115]"
                  >
                    {isStandalone
                      ? "TAPIS Sudah Terpasang"
                      : "Pasang TAPIS di Perangkat"}
                  </h2>
                  <p className="text-xs text-[#525866]">
                    PWA + Web Share Target API (POST Multipart)
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup dialog pemasangan PWA"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#E2E6ED] bg-[#F7F8FA] text-[#0F1115] hover:bg-[#F1F3F6]"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <div className="mt-5 space-y-3 text-sm leading-relaxed text-[#525866]">
              <p className="text-[#0F1115]">
                Dengan memasang TAPIS sebagai PWA, aplikasi muncul langsung di
                menu <strong className="font-semibold">Bagikan (Share)</strong>{" "}
                WhatsApp, Telegram, dan media sosial layaknya aplikasi native.
              </p>

              <div className="rounded-xl border border-[#E2E6ED] bg-[#F7F8FA] p-4 space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#0F1115]">
                  Langkah Pemasangan
                </p>
                <ol className="list-decimal space-y-1.5 pl-4 text-[13px]">
                  <li>
                    <strong>Android / Chrome / Edge:</strong> Ketuk tombol{" "}
                    <em>Pasang Aplikasi</em> di bawah atau ikon install pada
                    bilah alamat browser.
                  </li>
                  <li>
                    <strong>iOS Safari:</strong> Ketuk ikon{" "}
                    <em>Share (Kotak Panah Atas)</em> lalu pilih{" "}
                    <em>Add to Home Screen</em>.
                  </li>
                  <li>
                    Setelah terpasang, teruskan pesan mencurigakan lewat menu{" "}
                    <em>Bagikan</em> dan pilih <strong>TAPIS</strong>.
                  </li>
                </ol>
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
              {canPromptNative && !isStandalone && (
                <button
                  type="button"
                  onClick={onPromptNative}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#D91E24] px-4 py-2.5 text-sm font-semibold text-[#FFFFFF] hover:bg-[#B5171C]"
                >
                  <Download size={16} aria-hidden="true" />
                  <span>Pasang Sekarang</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSimulateShareTarget();
                }}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-[#717784] bg-[#FFFFFF] px-4 py-2.5 text-sm font-semibold text-[#0F1115] hover:bg-[#F7F8FA]"
              >
                <Share2 size={16} aria-hidden="true" />
                <span>Simulasi Share OS</span>
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
