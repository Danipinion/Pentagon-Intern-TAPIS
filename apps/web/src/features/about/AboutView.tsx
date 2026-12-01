import { motion } from "framer-motion";
import {
  ArrowUpRight,
  CheckSquare,
  FileSearch,
  GitFork,
  Share2,
  ShieldCheck,
} from "lucide-react";
import {
  HeroEditorialSvg,
  ShareGuideSvg,
} from "../../components/icons/TapisMarks";

interface AboutViewProps {
  onInstallClick: () => void;
  onSimulateShareTarget: () => void;
}

const ARCH_STEPS = [
  {
    step: "01. Terima Instan",
    desc: "Tangkap pesan, link, PDF, gambar, & video lewat menu Share OS.",
    Icon: Share2,
    iconColor: "text-[#D91E24]",
  },
  {
    step: "02. Bongkar Forensik",
    desc: "Ekstrak teks, URI tersembunyi PDF, QR Code, C2PA, & keyframe video.",
    Icon: FileSearch,
    iconColor: "text-[#0F1115]",
  },
  {
    step: "03. Analisis Paralel",
    desc: "3 jalur AI (Sintetik, Phishing, Klaim) berjalan di CPU ONNX INT8.",
    Icon: GitFork,
    iconColor: "text-[#D91E24]",
  },
  {
    step: "04. Bukti Verbatim",
    desc: "Uji klaim dengan berita kredibel via SearXNG + NLI tanpa halusinasi LLM.",
    Icon: CheckSquare,
    iconColor: "text-[#065F46]",
  },
];

export function AboutView({
  onInstallClick,
  onSimulateShareTarget,
}: AboutViewProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.25 }}
      className="mx-auto max-w-[1120px] space-y-8"
    >
      {/* Section 1: Hero Filosofi */}
      <section className="grid grid-cols-1 items-center gap-8 rounded-2xl border border-[#E2E6ED] bg-[#FFFFFF] p-6 lg:grid-cols-12 lg:p-8">
        <div className="space-y-4 lg:col-span-7">
          <span className="inline-block rounded-full border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-1 text-[11px] font-bold tracking-wide text-[#D91E24]">
            TECHCOMFEST 2027 · DIGITAL WELLBEING (SDG 3)
          </span>

          <h1 className="font-display text-3xl leading-tight font-extrabold tracking-tight text-[#0F1115] sm:text-4xl">
            Memisahkan Sari Fakta dari Ampas Digital.
          </h1>

          <p className="text-[15px] leading-relaxed text-[#525866]">
            TAPIS terinspirasi dari alat penyaring halus untuk memisahkan hoaks,
            deepfake AI, dan tautan phishing sebelum memicu kecemasan digital
            di grup percakapan.
          </p>
        </div>

        <div className="lg:col-span-5">
          <HeroEditorialSvg />
        </div>
      </section>

      {/* Section 2: Cara Kerja Lapis Demi Lapis */}
      <section className="space-y-4">
        <h2 className="font-display text-xl font-bold text-[#0F1115]">
          Cara Kerja Lapis Demi Lapis
        </h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {ARCH_STEPS.map(({ step, desc, Icon, iconColor }, index) => (
            <motion.div
              key={step}
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.25, delay: index * 0.05 }}
              className="flex flex-col gap-3 rounded-2xl border border-[#E2E6ED] bg-[#FFFFFF] p-5"
            >
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E2E6ED] bg-[#F7F8FA]">
                <Icon size={18} aria-hidden="true" className={iconColor} />
              </span>
              <h3 className="font-display text-base font-bold text-[#0F1115]">
                {step}
              </h3>
              <p className="text-xs leading-relaxed text-[#525866]">{desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Section 3: Panduan Pasang PWA & Web Share Target */}
      <section className="grid grid-cols-1 items-center gap-6 rounded-2xl border border-[#E2E6ED] bg-[#FFFFFF] p-6 lg:grid-cols-12 lg:p-8">
        <div className="space-y-4 lg:col-span-7">
          <h2 className="font-display text-xl font-bold text-[#0F1115]">
            Panduan Pasang PWA &amp; Web Share Target
          </h2>
          <ol className="space-y-2.5 text-sm leading-relaxed text-[#0F1115]">
            <li>
              1. Tekan tombol <strong>Pasang Aplikasi</strong> di bar navigasi
              untuk memasang TAPIS sebagai PWA di perangkat.
            </li>
            <li>
              2. Saat menerima pesan berantai di WhatsApp atau Telegram, ketuk
              ikon <strong>Bagikan (Share OS)</strong>.
            </li>
            <li>
              3. Pilih <strong>TAPIS</strong> dari daftar aplikasi; seluruh
              teks, tautan, gambar, dan PDF langsung masuk ke Staging Area.
            </li>
          </ol>

          <div className="flex flex-wrap gap-3 pt-1">
            <button
              type="button"
              onClick={onInstallClick}
              className="inline-flex min-h-[44px] items-center rounded-xl bg-[#D91E24] px-4 text-xs font-semibold text-[#FFFFFF] hover:bg-[#B5171C]"
            >
              Buka Panduan Pemasangan
            </button>
            <button
              type="button"
              onClick={onSimulateShareTarget}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#717784] bg-[#FFFFFF] px-4 text-xs font-semibold text-[#0F1115] hover:bg-[#F7F8FA]"
            >
              <Share2 size={15} aria-hidden="true" />
              <span>Simulasi Share Target OS</span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-5">
          <ShareGuideSvg />
        </div>
      </section>

      {/* Section 4: Privasi & Tim */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="space-y-3 rounded-2xl border border-[#E2E6ED] bg-[#FFFFFF] p-6">
          <div className="flex items-center gap-2.5">
            <ShieldCheck
              size={20}
              aria-hidden="true"
              className="shrink-0 text-[#065F46]"
            />
            <h2 className="font-display text-lg font-bold text-[#0F1115]">
              Privasi Lokal &amp; Batasan Aman
            </h2>
          </div>
          <p className="text-sm leading-relaxed text-[#525866]">
            Seluruh riwayat analisis disimpan 100% lokal di IndexedDB perangkat
            Anda tanpa akun atau pelacakan pihak ketiga.
          </p>
          <p className="text-sm leading-relaxed text-[#525866]">
            Batas unggah aman: PDF maks. 10 MB / 15 halaman, Video MP4 maks. 60
            detik. TAPIS merupakan alat bantu verifikasi, bukan pengganti
            otoritas resmi.
          </p>
        </div>

        <div className="space-y-3 rounded-2xl border border-[#E2E6ED] bg-[#FFFFFF] p-6">
          <div>
            <h2 className="font-display text-lg font-bold text-[#0F1115]">
              Tim Pengembang · Pentagon Intern
            </h2>
            <p className="mt-0.5 text-xs font-semibold text-[#D91E24]">
              Politeknik Negeri Madiun · Techcomfest 2027
            </p>
          </div>

          <ol className="space-y-1 text-sm font-medium text-[#0F1115]">
            <li>1. Mohammad Dani Taufiqurrohman</li>
            <li>2. Vicky Rizkyanto</li>
            <li>3. Dzakwan Daris Fakhruddin</li>
          </ol>

          <a
            href="https://github.com/Danipinion/Pentagon-Intern-TAPIS"
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-[44px] w-full items-center justify-between rounded-xl bg-[#0F1115] px-4 text-xs font-semibold text-[#FFFFFF] hover:bg-[#1E222B]"
          >
            <span className="truncate font-mono">
              github.com/Danipinion/Pentagon-Intern-TAPIS
            </span>
            <ArrowUpRight size={16} aria-hidden="true" className="shrink-0" />
          </a>
        </div>
      </section>
    </motion.div>
  );
}
