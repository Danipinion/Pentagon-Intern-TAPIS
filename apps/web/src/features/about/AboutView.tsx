import { useRef } from "react";
import { motion, useScroll, useTransform } from "framer-motion";
import {
  AnimatedArrowUpRightIcon,
  AnimatedCheckSquareIcon,
  AnimatedGitForkIcon,
  AnimatedSearchIcon,
  AnimatedShareIcon,
  AnimatedShieldCheckIcon,
  AnimatedSparklesIcon,
  AnimatedUsersIcon,
} from "../../components/icons/AnimatedIcons";
import { ShareGuideSvg } from "../../components/icons/TapisMarks";

interface AboutViewProps {
  onInstallClick: () => void;
  onSimulateShareTarget: () => void;
}

const ARCH_STEPS = [
  {
    step: "Terima Instan",
    desc: "Tangkap pesan, tautan, PDF, foto, & video langsung lewat tombol Bagikan.",
    Icon: AnimatedShareIcon,
    accent: "bg-[#FEF2F2] text-[#D91E24]",
  },
  {
    step: "Periksa Isi File",
    desc: "Membaca teks, tautan tersembunyi di PDF, kode QR, serta potongan gambar & video.",
    Icon: AnimatedSearchIcon,
    accent: "bg-[#F1F3F6] text-[#0F1115]",
  },
  {
    step: "Analisis Cepat",
    desc: "Mengecek keaslian gambar, bahaya tautan penipuan, dan kebenaran klaim secara bersamaan.",
    Icon: AnimatedGitForkIcon,
    accent: "bg-[#FEF2F2] text-[#D91E24]",
  },
  {
    step: "Bukti Berita Kredibel",
    desc: "Membandingkan klaim dengan berita tepercaya tanpa mengarang jawaban.",
    Icon: AnimatedCheckSquareIcon,
    accent: "bg-[#F1F3F6] text-[#0F1115]",
  },
];

export function AboutView({
  onInstallClick,
  onSimulateShareTarget,
}: AboutViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const archRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start start", "end end"],
  });
  const { scrollYProgress: archProgress } = useScroll({
    target: archRef,
    offset: ["start 75%", "end 60%"],
  });

  const heroY = useTransform(scrollYProgress, [0, 0.35], [0, 96]);
  const heroBadgeY = useTransform(scrollYProgress, [0, 0.35], [0, -56]);
  const heroShapeTopY = useTransform(scrollYProgress, [0, 0.4], [0, -90]);
  const heroShapeBottomY = useTransform(scrollYProgress, [0, 0.4], [0, 110]);
  const dotsY = useTransform(scrollYProgress, [0, 1], [0, -140]);
  const guideY = useTransform(scrollYProgress, [0.35, 0.75], [40, -32]);

  return (
    <div
      ref={containerRef}
      className="relative left-1/2 -mt-6 -mb-28 w-screen -translate-x-1/2 overflow-x-clip md:-mt-8 md:-mb-14"
    >
      {/* Parallax dot-grid backdrop */}
      <motion.div
        aria-hidden="true"
        style={{
          y: dotsY,
          backgroundImage: "radial-gradient(#E2E6ED 2px, transparent 2px)",
          backgroundSize: "28px 28px",
        }}
        className="pointer-events-none fixed inset-0 z-0 opacity-70"
      />

      {/* 1. Full-Bleed Hero Section */}
      <section className="relative z-10 flex min-h-[calc(100dvh-72px)] items-center overflow-hidden border-b border-[#E2E6ED] bg-[#FFFFFF]/90 px-5 py-14 sm:px-10">
        {/* Parallax decorative elements */}
        <motion.div
          aria-hidden="true"
          style={{ y: heroShapeTopY }}
          className="pointer-events-none absolute -top-20 -right-16 h-80 w-80 rounded-full bg-[#FEF2F2]"
        />
        <motion.div
          aria-hidden="true"
          style={{ y: heroShapeBottomY }}
          className="pointer-events-none absolute -bottom-24 -left-20 h-72 w-72 rounded-full bg-[#F1F3F6]"
        />
        <motion.div
          aria-hidden="true"
          style={{
            y: heroBadgeY,
            backgroundImage: "radial-gradient(#D91E24 2.5px, transparent 2.5px)",
            backgroundSize: "18px 18px",
          }}
          className="pointer-events-none absolute top-10 right-10 hidden h-28 w-28 opacity-45 sm:block"
        />

        <div className="relative z-10 mx-auto grid w-full max-w-[1120px] grid-cols-1 items-center gap-10 lg:grid-cols-12">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: "easeOut" }}
            className="space-y-6 lg:col-span-7"
          >
            <h1 className="font-display text-4xl leading-[1.1] font-bold tracking-tight text-[#0F1115] sm:text-5xl lg:text-6xl">
              Memisahkan Sari Fakta dari{" "}
              <span className="text-[#D91E24]">Ampas Digital.</span>
            </h1>

            <p className="max-w-[58ch] text-lg leading-relaxed text-[#525866]">
              TAPIS hadir untuk semua kalangan dari remaja hingga orang tua agar
              bisa mengecek kebenaran berita, tautan phishing, dan gambar AI
              cukup lewat tombol <strong>Bagikan</strong>, lalu membagikan
              hasilnya sebagai <strong>card</strong> yang jelas.
            </p>

            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={onSimulateShareTarget}
                className="inline-flex min-h-[48px] items-center gap-2.5 rounded-md bg-[#D91E24] px-6 text-base font-bold text-[#FFFFFF] transition-colors hover:bg-[#B5171C]"
              >
                <AnimatedShareIcon size={18} />
                <span>Coba Simulasi Bagikan</span>
              </button>

              <button
                type="button"
                onClick={onInstallClick}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-md border border-[#717784] bg-[#FFFFFF] px-6 text-base font-bold text-[#0F1115] transition-colors hover:bg-[#F1F3F6]"
              >
                <AnimatedSparklesIcon size={18} className="text-[#D91E24]" />
                <span>Pasang Aplikasi</span>
              </button>
            </div>
          </motion.div>

          <motion.div style={{ y: heroY }} className="relative lg:col-span-5">
            <img
              src="https://images.unsplash.com/photo-1745398243027-5ac527601f75?fm=jpg&q=80&w=1200&auto=format&fit=crop"
              alt="Seseorang membaca berita di ponsel pintar sebelum memverifikasi kebenarannya"
              className="aspect-[4/3] w-full rounded-lg border border-[#E2E6ED] object-cover"
              loading="eager"
            />
            <motion.div
              style={{ y: heroBadgeY }}
              className="absolute -bottom-4 -left-4 inline-flex items-center gap-2 rounded-md border border-[#E2E6ED] bg-[#FFFFFF] px-3.5 py-2 text-sm font-bold text-[#0F1115]"
            >
              <AnimatedShieldCheckIcon size={18} className="text-[#D91E24]" />
              <span>Bagikan → Analisis → Card</span>
            </motion.div>
            <motion.div
              style={{ y: heroShapeTopY }}
              className="absolute -top-3 -right-3 rounded-md bg-[#D91E24] px-3 py-1.5 text-xs font-bold text-[#FFFFFF]"
            >
              100% Lokal
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* 2. Infographic Band (Inspired by Reference Slide) */}
      <section className="relative z-10 border-b border-[#E2E6ED] bg-[#F7F8FA] px-5 py-16 sm:px-10">
        <div className="mx-auto max-w-[1120px] space-y-8">
          <h2 className="font-display text-2xl font-bold text-[#0F1115] sm:text-3xl">
            Kenapa Verifikasi Cepat Itu Penting?
          </h2>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left Bold Block */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.4 }}
              className="relative flex flex-col justify-between overflow-hidden rounded-lg bg-[#D91E24] p-8 text-[#FFFFFF] lg:col-span-5"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-10 -right-10 h-40 w-40 rounded-full bg-[#B5171C]/60"
              />
              <div className="relative z-10">
                <p className="font-display text-6xl leading-none font-bold sm:text-7xl">
                  1 Ketuk
                </p>
                <p className="mt-3 text-xl font-bold text-[#FEF2F2]">
                  Dari Bagikan Langsung Jadi Card
                </p>
              </div>

              <div className="relative z-10 mt-8">
                <div className="flex items-center gap-2" aria-hidden="true">
                  {Array.from({ length: 10 }).map((_, idx) => (
                    <motion.span
                      key={idx}
                      initial={{ scaleY: 0.4, opacity: 0 }}
                      whileInView={{ scaleY: 1, opacity: 1 }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.25, delay: idx * 0.04 }}
                      className={`h-8 w-3.5 rounded-sm ${
                        idx < 8 ? "bg-[#FFFFFF]" : "bg-[#FFFFFF]/30"
                      }`}
                    />
                  ))}
                </div>
                <p className="mt-4 text-base leading-relaxed text-[#FEF2F2]">
                  Tidak perlu menyalin teks satu per satu. Bagikan langsung dari
                  media sosial ke TAPIS untuk analisis instan.
                </p>
              </div>
            </motion.div>

            {/* Right Split Stats */}
            <div className="flex flex-col justify-between gap-6 lg:col-span-7">
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.35, delay: 0.08 }}
                className="border-b border-[#E2E6ED] pb-6"
              >
                <div className="flex flex-wrap items-center gap-2.5">
                  {Array.from({ length: 10 }).map((_, idx) => (
                    <motion.div
                      key={idx}
                      initial={{ opacity: 0, y: 8 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.25, delay: idx * 0.03 }}
                    >
                      <AnimatedUsersIcon
                        size={32}
                        className={
                          idx < 8 ? "text-[#D91E24]" : "text-[#E2E6ED]"
                        }
                      />
                    </motion.div>
                  ))}
                </div>
                <p className="mt-4 font-display text-2xl font-bold text-[#0F1115]">
                  Ramah untuk Remaja hingga Usia 50-an
                </p>
                <p className="mt-1.5 text-base leading-relaxed text-[#525866]">
                  Teks besar, kontras tinggi, dan bahasa sederhana agar mudah
                  dipahami siapa saja di grup keluarga.
                </p>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.35, delay: 0.14 }}
                className="flex flex-col justify-between gap-5 rounded-lg bg-[#0F1115] p-7 text-[#FFFFFF] sm:flex-row sm:items-center"
              >
                <div className="flex shrink-0 items-center gap-3.5">
                  <span className="inline-flex h-12 w-12 items-center justify-center rounded-md bg-[#D91E24] text-[#FFFFFF]">
                    <AnimatedShieldCheckIcon size={24} />
                  </span>
                  <p className="font-display text-4xl font-bold text-[#FFFFFF]">
                    100% Lokal
                  </p>
                </div>
                <p className="max-w-[38ch] text-base leading-relaxed text-[#E2E6ED]">
                  Riwayat tersimpan di memori perangkat Anda, tidak masuk ke
                  server sama sekali. Riwayat &amp; Tentang tetap bisa diakses
                  saat offline.
                </p>
              </motion.div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Cara Kerja Lapis Demi Lapis (Vertical Parallax) */}
      <section
        ref={archRef}
        className="relative z-10 border-b border-[#E2E6ED] bg-[#FFFFFF] px-5 py-20 sm:px-10"
      >
        <div className="mx-auto grid max-w-[1120px] grid-cols-1 gap-12 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <div className="space-y-4 lg:sticky lg:top-28">
              <h2 className="font-display text-3xl font-bold text-[#0F1115] sm:text-4xl">
                Cara Kerja Lapis Demi Lapis
              </h2>
              <p className="max-w-[40ch] text-base leading-relaxed text-[#525866]">
                Setiap pesan, tautan, gambar, atau dokumen yang Anda bagikan
                diproses bertahap dari pemeriksaan isi file hingga bukti berita
                kredibel.
              </p>
            </div>
          </div>

          <div className="relative pl-8 lg:col-span-7">
            {/* Vertical parallax progress track */}
            <div
              aria-hidden="true"
              className="absolute top-2 bottom-2 left-3 w-0.5 bg-[#E2E6ED]"
            />
            <motion.div
              aria-hidden="true"
              style={{ scaleY: archProgress, transformOrigin: "top" }}
              className="absolute top-2 bottom-2 left-3 w-0.5 bg-[#D91E24]"
            />

            <div className="space-y-12">
              {ARCH_STEPS.map(({ step, desc, Icon, accent }, index) => (
                <motion.div
                  key={step}
                  initial={{ opacity: 0, y: 24 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.4 }}
                  transition={{ duration: 0.35, delay: index * 0.05 }}
                  className="relative flex items-start gap-5 border-b border-[#E2E6ED] pb-8 last:border-b-0 last:pb-0"
                >
                  <span
                    aria-hidden="true"
                    className="absolute top-2 -left-[25px] h-3 w-3 rounded-full border-2 border-[#D91E24] bg-[#FFFFFF]"
                  />
                  <motion.span
                    whileHover={{ scale: 1.1, rotate: -6 }}
                    transition={{ type: "spring", stiffness: 320, damping: 18 }}
                    className={`inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-md ${accent}`}
                  >
                    <Icon size={22} />
                  </motion.span>
                  <div className="space-y-1.5">
                    <h3 className="font-display text-xl font-bold text-[#0F1115]">
                      {step}
                    </h3>
                    <p className="text-base leading-relaxed text-[#525866]">
                      {desc}
                    </p>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 4. Parallax Panduan Pasang */}
      <section className="relative z-10 border-b border-[#E2E6ED] bg-[#F7F8FA] px-5 py-16 sm:px-10">
        <div className="mx-auto grid max-w-[1120px] grid-cols-1 items-center gap-10 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-7">
            <h2 className="font-display text-2xl font-bold text-[#0F1115] sm:text-3xl">
              Cara Pasang &amp; Pakai di HP Anda
            </h2>
            <ol className="space-y-3 text-base leading-relaxed text-[#0F1115]">
              <li>
                1. Tekan tombol <strong>Pasang Aplikasi</strong> di bawah ini
                untuk menambahkan TAPIS ke layar utama HP Anda.
              </li>
              <li>
                2. Saat ada berita atau pesan mencurigakan di WhatsApp,
                Telegram, atau media sosial, tekan tombol{" "}
                <strong>Bagikan</strong>.
              </li>
              <li>
                3. Pilih <strong>TAPIS</strong>, lalu tunggu sebentar. Hasil cek
                kebenaran langsung muncul dan siap dibagikan kembali.
              </li>
            </ol>

            <div className="pt-2">
              <button
                type="button"
                onClick={onInstallClick}
                className="inline-flex min-h-[48px] items-center gap-2.5 rounded-md bg-[#D91E24] px-6 text-base font-bold text-[#FFFFFF] transition-colors hover:bg-[#B5171C]"
              >
                <AnimatedSparklesIcon size={18} />
                <span>Pasang Aplikasi Sekarang</span>
              </button>
            </div>
          </div>

          <motion.div style={{ y: guideY }} className="lg:col-span-5">
            <ShareGuideSvg />
          </motion.div>
        </div>
      </section>

      {/* 5. Privasi & Tim */}
      <section className="relative z-10 bg-[#FFFFFF] px-5 py-16 sm:px-10">
        <div className="mx-auto grid max-w-[1120px] grid-cols-1 gap-10 lg:grid-cols-2">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <AnimatedShieldCheckIcon
                size={22}
                className="shrink-0 text-[#D91E24]"
              />
              <h2 className="font-display text-xl font-bold text-[#0F1115]">
                Privasi Lokal &amp; Batasan Aman
              </h2>
            </div>
            <p className="text-base leading-relaxed text-[#525866]">
              Seluruh riwayat analisis disimpan 100% lokal di memori
              perangkat Anda tanpa akun atau pelacakan pihak lain.
            </p>
            <p className="text-base leading-relaxed text-[#525866]">
              Batas unggah aman: PDF maks. 10 MB / 15 halaman, Video MP4 maks.
              60 detik. TAPIS merupakan alat bantu verifikasi, bukan pengganti
              otoritas resmi.
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <h2 className="font-display text-xl font-bold text-[#0F1115]">
                Tim Pengembang · Pentagon Intern
              </h2>
              <p className="mt-0.5 text-sm font-bold text-[#D91E24]">
                Politeknik Negeri Madiun · Techcomfest 2027
              </p>
            </div>

            <ol className="space-y-1.5 text-base font-medium text-[#0F1115]">
              <li>1. Mohammad Dani Taufiqurrohman</li>
              <li>2. Vicky Rizkyanto</li>
              <li>3. Dzakwan Daris Fakhruddin</li>
            </ol>

            <a
              href="https://github.com/Danipinion/Pentagon-Intern-TAPIS"
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-[48px] w-full items-center justify-between rounded-md border border-[#E2E6ED] bg-[#F7F8FA] px-4 text-sm font-bold text-[#0F1115] transition-colors hover:border-[#717784] hover:bg-[#F1F3F6]"
            >
              <span>Lihat Repositori GitHub</span>
              <AnimatedArrowUpRightIcon size={18} />
            </a>
          </div>
        </div>
      </section>

      {/* 6. Polished Footer with Full-Width Botanical Illustration */}
      <footer className="relative z-10 overflow-hidden bg-[#FFFFFF] pt-12">
        <div className="mx-auto max-w-[1120px] px-5 pb-8 text-center sm:px-10">
          <p className="font-display text-2xl font-bold text-[#0F1115] sm:text-3xl">
            Saring Sebelum Membagikan.
          </p>
          <p className="mt-2 text-sm text-[#525866]">
            Dibuat oleh <strong>Pentagon Intern</strong> · Politeknik Negeri
            Madiun
          </p>
        </div>

        <div aria-hidden="true" className="w-full leading-none">
          <svg
            viewBox="0 0 1440 160"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="block h-28 w-full object-cover sm:h-36"
            preserveAspectRatio="none"
          >
            {/* Back foliage layer */}
            <path
              d="M0 160V110C45 75 70 60 110 105C140 50 185 45 215 100C260 65 300 75 335 112C380 55 430 60 465 105C510 70 555 80 595 115C640 50 695 55 735 108C785 65 835 72 875 112C920 55 975 62 1015 108C1065 68 1110 75 1150 115C1195 52 1255 58 1295 108C1345 70 1395 75 1440 110V160H0Z"
              fill="#3F6212"
              fillOpacity="0.22"
            />
            {/* Mid grass layer */}
            <path
              d="M0 160V125C35 88 65 92 95 122C130 72 165 78 195 124C240 85 280 90 315 126C355 75 405 82 440 122C485 88 530 95 570 128C615 72 665 80 705 124C750 86 795 92 835 126C885 74 935 82 975 124C1025 88 1070 94 1110 128C1155 72 1210 80 1250 124C1295 86 1350 90 1395 122C1415 105 1428 102 1440 118V160H0Z"
              fill="#365314"
              fillOpacity="0.45"
            />
            {/* Front deep grass layer */}
            <path
              d="M0 160V138C50 108 90 112 135 138C175 102 225 106 265 138C310 112 360 115 405 140C450 104 505 108 545 140C595 112 645 116 690 140C735 102 790 106 830 140C880 112 930 116 975 140C1025 104 1075 108 1120 140C1170 112 1220 116 1265 140C1315 104 1365 108 1410 138L1440 128V160H0Z"
              fill="#1A2E05"
            />
            {/* Playful blossoms */}
            {[
              { cx: 165, cy: 112, r: 10 },
              { cx: 430, cy: 118, r: 9 },
              { cx: 720, cy: 110, r: 11 },
              { cx: 995, cy: 118, r: 9 },
              { cx: 1275, cy: 112, r: 10 },
            ].map((flower) => (
              <g key={flower.cx}>
                <circle
                  cx={flower.cx}
                  cy={flower.cy}
                  r={flower.r}
                  fill="#FACC15"
                />
                <circle
                  cx={flower.cx}
                  cy={flower.cy}
                  r={flower.r * 0.45}
                  fill="#D91E24"
                />
              </g>
            ))}
          </svg>
        </div>
      </footer>
    </div>
  );
}
