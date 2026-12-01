import { motion } from "framer-motion";
import { Loader2 } from "lucide-react";
import type { ShareTargetPreview } from "../../types/tapis";
import { TapisLogo } from "../icons/TapisMarks";

interface ShareTargetSplashProps {
  preview: ShareTargetPreview;
}

export function ShareTargetSplash({ preview }: ShareTargetSplashProps) {
  const badges: string[] = [];
  if (preview.textCount > 0) badges.push(`Teks (${preview.textCount})`);
  if (preview.urlCount > 0) badges.push(`URL (${preview.urlCount})`);
  if (preview.imageCount > 0) badges.push(`Gambar (${preview.imageCount})`);
  if (preview.pdfCount > 0) badges.push(`PDF (${preview.pdfCount})`);
  if (preview.videoCount > 0) badges.push(`Video (${preview.videoCount})`);

  return (
    <div className="flex min-h-[calc(100dvh-8rem)] items-center justify-center px-4 py-12">
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.98 }}
        transition={{ duration: 0.25 }}
        className="w-full max-w-[440px] rounded-2xl border border-[#E2E6ED] bg-[#FFFFFF] p-8 text-center"
      >
        <div className="inline-flex items-center justify-center gap-2.5">
          <TapisLogo variant="red" size={28} />
          <span className="font-display text-2xl font-extrabold tracking-tight text-[#0F1115]">
            TAPIS
          </span>
        </div>

        <div className="mt-6 flex justify-center">
          <Loader2
            size={28}
            aria-hidden="true"
            className="animate-spin text-[#D91E24]"
          />
        </div>

        <h1 className="mt-4 font-display text-xl font-bold text-[#0F1115]">
          Menerima payload dari Share OS...
        </h1>
        <p className="mt-1.5 font-mono text-xs font-medium text-[#525866]">
          Service Worker · POST multipart/form-data · ~0.3s
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2 rounded-xl border border-[#E2E6ED] bg-[#F7F8FA] p-3">
          {badges.map((badge) => (
            <span
              key={badge}
              className="rounded-lg border border-[#E2E6ED] bg-[#FFFFFF] px-3 py-1 text-xs font-semibold text-[#0F1115]"
            >
              {badge}
            </span>
          ))}
        </div>

        <p className="mt-5 text-[13px] font-semibold text-[#D91E24]">
          Menuju Staging Area 01A...
        </p>
      </motion.div>
    </div>
  );
}
