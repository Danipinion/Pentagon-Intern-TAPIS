import { motion } from "framer-motion";

interface TapisLogoProps {
  variant?: "red" | "white";
  size?: number;
}

export function TapisLogo({ variant = "red", size = 22 }: TapisLogoProps) {
  const outerColor = variant === "red" ? "#D91E24" : "#FFFFFF";
  const innerColor = variant === "red" ? "#FFFFFF" : "#D91E24";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 22 22"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M2.75 4.58H19.25L13.29 11.46V16.5L8.71 18.79V11.46L2.75 4.58Z"
        fill={outerColor}
        stroke={outerColor}
        strokeWidth="1"
        strokeLinejoin="round"
      />
      <circle cx="11" cy="8.25" r="1.6" fill={innerColor} />
    </svg>
  );
}

export function HeroEditorialSvg() {
  return (
    <svg
      viewBox="0 0 448 252"
      width="448"
      height="252"
      className="h-auto w-full rounded-2xl"
      role="img"
      aria-label="Ilustrasi penyaringan pesan digital oleh TAPIS"
    >
      <rect width="448" height="252" rx="16" fill="#FEF2F2" />

      <motion.path
        d="M 0 63.95 C 112 27.95 180 99.95 280 67.95 C 356 43.95 404 71.95 448 55.95"
        fill="none"
        stroke="#FCA5A5"
        strokeWidth="2.5"
        initial={{ pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 0.7, ease: "easeOut" }}
      />
      <motion.path
        d="M 0 103.99 C 104 69.99 196 139.99 296 105.99 C 366 81.99 412 109.99 448 95.99"
        fill="none"
        stroke="#F87171"
        strokeWidth="2.5"
        initial={{ pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 0.8, delay: 0.1, ease: "easeOut" }}
      />
      <motion.path
        d="M 0 144.0 C 116 112.0 206 184.0 312 146.0 C 376 122.0 418 148.0 448 136.0"
        fill="none"
        stroke="#D91E24"
        strokeWidth="2.5"
        initial={{ pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 0.9, delay: 0.2, ease: "easeOut" }}
      />

      <motion.g
        initial={{ y: 8, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.45, delay: 0.15 }}
      >
        <rect
          x="176"
          y="42"
          width="96"
          height="168"
          rx="16"
          fill="#FFFFFF"
          stroke="#0F1115"
          strokeWidth="2"
        />
        <path
          d="M196 86H252L232 118V154L216 164V118L196 86Z"
          fill="#D91E24"
        />
        <circle cx="224" cy="100" r="5" fill="#FFFFFF" />
      </motion.g>

      <motion.circle
        cx="96"
        cy="96"
        r="6"
        fill="#D91E24"
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ delay: 0.35, type: "spring", stiffness: 260, damping: 18 }}
      />
      <motion.circle
        cx="352"
        cy="156"
        r="6"
        fill="#065F46"
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ delay: 0.45, type: "spring", stiffness: 260, damping: 18 }}
      />
    </svg>
  );
}

export function ShareGuideSvg() {
  return (
    <svg
      viewBox="0 0 360 270"
      width="360"
      height="270"
      className="h-auto w-full rounded-xl"
      role="img"
      aria-label="Diagram alur Web Share Target dari aplikasi pesan ke TAPIS"
    >
      <rect
        x="0.5"
        y="0.5"
        width="359"
        height="269"
        rx="12"
        fill="#F7F8FA"
        stroke="#E2E6ED"
      />

      <motion.g
        initial={{ x: -8, opacity: 0 }}
        whileInView={{ x: 0, opacity: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 0.4 }}
      >
        <rect
          x="24"
          y="24"
          width="136"
          height="222"
          rx="16"
          fill="#FFFFFF"
          stroke="#0F1115"
          strokeWidth="2"
        />
        <rect
          x="40"
          y="48"
          width="104"
          height="40"
          rx="8"
          fill="#ECFDF5"
          stroke="#6EE7B7"
        />
        <rect x="40" y="100" width="104" height="126" rx="12" fill="#F1F3F6" />
        <circle cx="92" cy="148" r="22" fill="#D91E24" />
        <path
          d="M84 142H100L94 150V158L90 160V150L84 142Z"
          fill="#FFFFFF"
        />
      </motion.g>

      <motion.g
        initial={{ opacity: 0, x: -6 }}
        whileInView={{ opacity: 1, x: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.4, delay: 0.15 }}
      >
        <line
          x1="172"
          y1="135"
          x2="212"
          y2="135"
          stroke="#D91E24"
          strokeWidth="2.5"
        />
        <path
          d="M202 125L214 135L202 145"
          fill="none"
          stroke="#D91E24"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </motion.g>

      <motion.g
        initial={{ x: 8, opacity: 0 }}
        whileInView={{ x: 0, opacity: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 0.4, delay: 0.2 }}
      >
        <rect
          x="226"
          y="44"
          width="110"
          height="182"
          rx="14"
          fill="#FFFFFF"
          stroke="#D91E24"
          strokeWidth="2"
        />
        <rect
          x="240"
          y="64"
          width="82"
          height="24"
          rx="6"
          fill="#FEF2F2"
          stroke="#FCA5A5"
        />
        <rect
          x="240"
          y="98"
          width="82"
          height="24"
          rx="6"
          fill="#F7F8FA"
          stroke="#E2E6ED"
        />
        <rect
          x="240"
          y="132"
          width="82"
          height="24"
          rx="6"
          fill="#F7F8FA"
          stroke="#E2E6ED"
        />
        <rect x="240" y="172" width="82" height="34" rx="8" fill="#D91E24" />
      </motion.g>
    </svg>
  );
}

export function EmptyHistoryDocSvg() {
  return (
    <svg
      width="64"
      height="64"
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
    >
      <rect
        x="10.7"
        y="5.3"
        width="32"
        height="42.7"
        rx="5.3"
        fill="#FFFFFF"
        stroke="#525866"
        strokeWidth="2"
      />
      <path
        d="M21.4 16H32.07M21.4 26.67H37.4M21.4 37.33H29.4"
        stroke="#525866"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle
        cx="44"
        cy="44"
        r="12"
        fill="#FEF2F2"
        stroke="#D91E24"
        strokeWidth="2"
      />
      <line
        x1="52.8"
        y1="52.8"
        x2="59.5"
        y2="59.5"
        stroke="#D91E24"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
