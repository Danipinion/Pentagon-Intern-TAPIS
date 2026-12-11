import { useRef } from "react";
import { motion, useScroll, useTransform } from "framer-motion";
import {
  FileText,
  MessageSquare,
  QrCode,
  ShieldAlert,
  Video,
} from "lucide-react";
import { TapisLogo } from "../../components/icons/TapisMarks";

interface HeroStageProps {
  onFocusInput: () => void;
}

/**
 * Centered hero stage with subtle dot-matrix backdrop and TAPIS-themed
 * floating peripheral cards (hidden below `lg` to preserve mobile clarity).
 */
export function HeroStage({ onFocusInput }: HeroStageProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start start", "end start"],
  });
  const bgY = useTransform(scrollYProgress, [0, 1], [0, -60]);
  const topAssetY = useTransform(scrollYProgress, [0, 1], [0, -40]);
  const bottomAssetY = useTransform(scrollYProgress, [0, 1], [0, 48]);

  return (
    <section
      ref={sectionRef}
      aria-label="Pengantar TAPIS"
      className="relative left-1/2 -mt-6 -mb-28 flex h-[calc(100dvh-64px)] w-screen -translate-x-1/2 flex-col items-center justify-center overflow-hidden px-4 sm:px-8 md:-mt-8 md:-mb-14"
    >
      {/* Subtle micro-dot texture with radial fade */}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-55"
        style={{
          y: bgY,
          backgroundImage: "radial-gradient(#717784 1.5px, transparent 1.5px)",
          backgroundSize: "24px 24px",
          maskImage:
            "radial-gradient(ellipse 75% 70% at 50% 50%, #0F1115 45%, transparent 100%)",
          WebkitMaskImage:
            "radial-gradient(ellipse 75% 70% at 50% 50%, #0F1115 45%, transparent 100%)",
        }}
      />

      {/* Top-Left Floating Asset: Forwarded Message / Phishing Snippet */}
      <motion.div
        aria-hidden="true"
        style={{ y: topAssetY }}
        initial={{ opacity: 0, x: -24, y: -12, rotate: -6 }}
        animate={{ opacity: 1, x: 0, y: 0, rotate: -3 }}
        transition={{ duration: 0.5, delay: 0.1, ease: "easeOut" }}
        className="pointer-events-none absolute top-6 left-4 hidden w-56 select-none lg:block xl:left-12"
      >
        <div className="relative rounded-2xl border border-[#E2E6ED] bg-[#FFFFFF] p-3.5 shadow-[0_12px_30px_-12px_rgba(15,17,21,0.12)]">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold tracking-wide text-[#525866] uppercase">
              Pesan Terusan
            </span>
            <span className="rounded-full bg-[#FEF2F2] px-2 py-0.5 text-[10px] font-semibold text-[#D91E24]">
              Indikasi Phishing
            </span>
          </div>
          <p className="mt-2 line-clamp-2 text-[11px] leading-relaxed text-[#0F1115]">
            &ldquo;Bantuan dana tunai Rp 2.500.000 cair hari ini! Daftar di
            tautan berikut...&rdquo;
          </p>
          <div className="absolute -right-3 -bottom-3 flex h-10 w-10 items-center justify-center rounded-xl border border-[#FCA5A5] bg-[#FFFFFF] text-[#D91E24] shadow-md">
            <ShieldAlert size={18} />
          </div>
        </div>
      </motion.div>

      {/* Top-Right Floating Asset: QR & URL Scanner */}
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0, x: 24, y: -12, rotate: 6 }}
        animate={{ opacity: 1, x: 0, y: 0, rotate: 3 }}
        transition={{ duration: 0.5, delay: 0.16, ease: "easeOut" }}
        className="pointer-events-none absolute top-6 right-4 hidden w-56 select-none lg:block xl:right-12"
      >
        <div className="relative rounded-2xl border border-[#E2E6ED] bg-[#FFFFFF] p-3.5 shadow-[0_12px_30px_-12px_rgba(15,17,21,0.12)]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F7F8FA] text-[#0F1115]">
              <QrCode size={18} />
            </div>
            <div className="min-w-0">
              <p className="truncate text-[11px] font-semibold text-[#0F1115]">
                Pemindai Tautan &amp; QR
              </p>
              <p className="truncate font-mono text-[10px] text-[#525866]">
                klaim-bansos-2026.xyz
              </p>
            </div>
          </div>
          <div className="mt-2.5 flex items-center justify-between rounded-lg bg-[#FEF2F2] px-2.5 py-1">
            <span className="text-[10px] font-medium text-[#B91C1C]">
              Domain Baru
            </span>
            <span className="text-[10px] font-bold text-[#D91E24]">
              Risiko Tinggi
            </span>
          </div>
        </div>
      </motion.div>

      {/* Bottom-Left Floating Asset: Forensic Breakdown */}
      <motion.div
        aria-hidden="true"
        style={{ y: bottomAssetY }}
        initial={{ opacity: 0, x: -24, y: 16, rotate: 5 }}
        animate={{ opacity: 1, x: 0, y: 0, rotate: 2 }}
        transition={{ duration: 0.5, delay: 0.22, ease: "easeOut" }}
        className="pointer-events-none absolute bottom-6 left-6 hidden w-60 select-none lg:block xl:left-16"
      >
        <div className="rounded-2xl border border-[#E2E6ED] bg-[#FFFFFF] p-3.5 shadow-[0_12px_30px_-12px_rgba(15,17,21,0.12)]">
          <p className="text-[11px] font-semibold text-[#0F1115]">
            Lapisan Analisis
          </p>
          <div className="mt-2.5 space-y-2">
            <div>
              <div className="flex justify-between text-[10px] text-[#525866]">
                <span>Kredibilitas Sumber</span>
                <span className="font-semibold text-[#0F1115]">92%</span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#F1F3F6]">
                <div className="h-full w-[92%] rounded-full bg-[#0F1115]" />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-[10px] text-[#525866]">
                <span>Deteksi Manipulasi AI</span>
                <span className="font-semibold text-[#D91E24]">78%</span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#F1F3F6]">
                <div className="h-full w-[78%] rounded-full bg-[#D91E24]" />
              </div>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Bottom-Right Floating Asset: Supported Formats */}
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0, x: 24, y: 16, rotate: -5 }}
        animate={{ opacity: 1, x: 0, y: 0, rotate: -2 }}
        transition={{ duration: 0.5, delay: 0.28, ease: "easeOut" }}
        className="pointer-events-none absolute right-6 bottom-6 hidden w-56 select-none lg:block xl:right-16"
      >
        <div className="rounded-2xl border border-[#E2E6ED] bg-[#FFFFFF] p-3.5 shadow-[0_12px_30px_-12px_rgba(15,17,21,0.12)]">
          <p className="text-[11px] font-semibold text-[#0F1115]">
            Format Didukung
          </p>
          <div className="mt-2.5 flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E2E6ED] bg-[#F7F8FA] text-[#0F1115]">
              <MessageSquare size={16} />
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E2E6ED] bg-[#F7F8FA] text-[#D91E24]">
              <FileText size={16} />
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E2E6ED] bg-[#F7F8FA] text-[#0F1115]">
              <Video size={16} />
            </div>
            <span className="ml-auto text-[10px] font-semibold text-[#525866]">
              WA · PDF · MP4
            </span>
          </div>
        </div>
      </motion.div>

      {/* Centered Hero Content */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: "easeOut" }}
        className="relative z-10 mx-auto flex max-w-[540px] flex-col items-center text-center"
      >
        <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-lg border border-[#E2E6ED] bg-[#FFFFFF]">
          <TapisLogo variant="red" size={28} />
        </div>

        <h1 className="font-display text-4xl leading-[1.12] font-bold tracking-tight text-[#0F1115] sm:text-5xl">
          Tapis <span className="text-[#D91E24]">keruhnya</span>
          <span className="block font-bold text-[#525866]">
            informasi digital.
          </span>
        </h1>

        <p className="mt-4 max-w-[48ch] text-base leading-relaxed text-[#525866]">
          Tempel pesan berantai, tautan, PDF, gambar, atau video, atau bagikan
          langsung dari WhatsApp &amp; Telegram.
        </p>

        <motion.button
          type="button"
          onClick={onFocusInput}
          whileHover={{ scale: 1.03 }}
          whileTap={{ scale: 0.97 }}
          className="mt-6 inline-flex min-h-[48px] cursor-pointer items-center justify-center rounded-md bg-[#D91E24] px-8 text-base font-bold text-[#FFFFFF] transition-colors hover:bg-[#B5171C]"
        >
          Mulai Sekarang
        </motion.button>
      </motion.div>
    </section>
  );
}
