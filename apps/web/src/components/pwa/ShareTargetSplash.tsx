import { motion } from "framer-motion";
import { TapisLogo } from "../icons/TapisMarks";

interface ShareTargetSplashProps {
  textCount: number;
  urlCount: number;
  imageCount: number;
  pdfCount: number;
  videoCount: number;
}

export function ShareTargetSplash({
  textCount,
  urlCount,
  imageCount,
  pdfCount,
  videoCount,
}: ShareTargetSplashProps) {
  const items = [
    textCount > 0 && `Teks (${textCount})`,
    urlCount > 0 && `Tautan (${urlCount})`,
    imageCount > 0 && `Gambar (${imageCount})`,
    pdfCount > 0 && `PDF (${pdfCount})`,
    videoCount > 0 && `Video (${videoCount})`,
  ].filter(Boolean) as string[];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#FFFFFF]/95 px-6 backdrop-blur-xs"
      role="status"
      aria-live="polite"
    >
      <div className="w-full max-w-md space-y-6 text-center">
        <motion.div
          animate={{ y: [0, -6, 0] }}
          transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
          className="mx-auto inline-flex h-16 w-16 items-center justify-center rounded-lg border border-[#E2E6ED] bg-[#F7F8FA]"
        >
          <TapisLogo variant="red" size={32} />
        </motion.div>

        <div className="space-y-2">
          <h2 className="font-display text-2xl font-bold text-[#0F1115] sm:text-3xl">
            Menerima kiriman Anda...
          </h2>
          <p className="text-base text-[#525866]">
            Sebentar ya, semua bahan sedang disiapkan untuk dicek.
          </p>
        </div>

        {/* Smooth progress bar */}
        <div className="mx-auto h-1.5 w-48 overflow-hidden rounded-sm bg-[#F1F3F6]">
          <motion.div
            initial={{ x: "-100%" }}
            animate={{ x: "100%" }}
            transition={{ duration: 1.1, repeat: Infinity, ease: "easeInOut" }}
            className="h-full w-1/2 rounded-sm bg-[#D91E24]"
          />
        </div>

        {items.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            {items.map((label, idx) => (
              <motion.span
                key={label}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.2, delay: idx * 0.05 }}
                className="rounded-md border border-[#E2E6ED] bg-[#F7F8FA] px-3 py-1 text-sm font-semibold text-[#0F1115]"
              >
                {label}
              </motion.span>
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}
