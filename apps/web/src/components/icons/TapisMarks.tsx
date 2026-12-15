import { useId } from "react";
import { motion } from "framer-motion";

interface TapisLogoProps {
  variant?: "red" | "white";
  size?: number;
}

export function TapisLogo({ variant = "red", size = 22 }: TapisLogoProps) {
  const uid = useId().replace(/:/g, "");
  const shieldMainId = `shieldMain-${uid}`;
  const shieldInnerId = `shieldInner-${uid}`;
  const waveId = `wave-${uid}`;
  const checkId = `check-${uid}`;
  const shieldMaskId = `shieldCutouts-${uid}`;
  const waveMaskId = `waveCutouts-${uid}`;

  const isWhite = variant === "white";

  return (
    <svg
      width={size}
      height={size}
      viewBox="150 150 700 700"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <defs>
        <linearGradient id={shieldMainId} x1="15%" y1="50%" x2="85%" y2="50%">
          <stop offset="0%" stopColor={isWhite ? "#FFFFFF" : "#e31937"} />
          <stop offset="100%" stopColor={isWhite ? "#FFFFFF" : "#ec3333"} />
        </linearGradient>
        <linearGradient id={shieldInnerId} x1="20%" y1="20%" x2="80%" y2="80%">
          <stop offset="0%" stopColor={isWhite ? "#FFFFFF" : "#9e1123"} />
          <stop offset="50%" stopColor={isWhite ? "#F1F3F6" : "#c41a2b"} />
          <stop offset="100%" stopColor={isWhite ? "#FFFFFF" : "#a81523"} />
        </linearGradient>
        <linearGradient id={waveId} x1="15%" y1="40%" x2="85%" y2="60%">
          <stop offset="0%" stopColor={isWhite ? "#FFFFFF" : "#e51c39"} />
          <stop offset="100%" stopColor={isWhite ? "#FFFFFF" : "#ee3838"} />
        </linearGradient>
        <linearGradient id={checkId} x1="40%" y1="70%" x2="85%" y2="30%">
          <stop offset="0%" stopColor={isWhite ? "#FFFFFF" : "#e21938"} />
          <stop offset="100%" stopColor={isWhite ? "#FFFFFF" : "#ee3636"} />
        </linearGradient>
        <mask id={shieldMaskId}>
          <rect x="0" y="0" width="1000" height="1000" fill="white" />
          <path
            d="M 178 368 C 285 340, 385 370, 500 448 C 615 526, 710 558, 795 538"
            fill="none"
            stroke="black"
            strokeWidth="46"
            strokeLinecap="butt"
          />
          <path
            d="M 196 442 C 295 422, 385 450, 488 518 C 585 582, 665 606, 755 590"
            fill="none"
            stroke="black"
            strokeWidth="44"
            strokeLinecap="butt"
          />
          <path
            d="M 218 518 C 315 522, 395 492, 488 438 C 585 382, 675 358, 770 368"
            fill="none"
            stroke="black"
            strokeWidth="46"
            strokeLinecap="butt"
          />
          <path
            d="M 244 590 C 335 588, 415 562, 505 510 C 575 470, 635 446, 695 440"
            fill="none"
            stroke="black"
            strokeWidth="44"
            strokeLinecap="butt"
          />
          <path
            d="M 412 586 L 500 674 L 786 388 L 832 434 L 500 766 L 366 632 Z"
            fill="black"
          />
        </mask>
        <mask id={waveMaskId}>
          <rect x="0" y="0" width="1000" height="1000" fill="white" />
          <path
            d="M 412 586 L 500 674 L 786 388 L 832 434 L 500 766 L 366 632 Z"
            fill="black"
          />
        </mask>
      </defs>

      <g mask={`url(#${shieldMaskId})`}>
        <path
          d="M 500 176 C 415 245, 325 268, 229 268 L 229 452 C 229 635, 355 758, 500 826 C 645 758, 771 635, 771 452 L 771 268 C 675 268, 585 245, 500 176 Z M 500 228 C 578 286, 658 308, 728 310 L 728 452 C 728 606, 622 712, 500 772 C 378 712, 272 606, 272 452 L 272 310 C 342 308, 422 286, 500 228 Z"
          fill={`url(#${shieldMainId})`}
        />
        <path
          d="M 500 206 C 582 268, 666 290, 746 292 L 746 452 C 746 618, 632 732, 500 796 C 368 732, 254 618, 254 452 L 254 292 C 334 290, 418 268, 500 206 Z M 500 228 C 422 286, 342 308, 272 310 L 272 452 C 272 606, 378 712, 500 772 C 622 712, 728 606, 728 452 L 728 310 C 658 308, 578 286, 500 228 Z"
          fill={`url(#${shieldInnerId})`}
        />
      </g>

      <g mask={`url(#${waveMaskId})`}>
        <path
          d="M 182 368 C 285 340, 385 370, 500 448 C 572 497, 636 528, 696 539"
          fill="none"
          stroke={`url(#${waveId})`}
          strokeWidth="25"
          strokeLinecap="butt"
        />
        <path
          d="M 199 442 C 295 422, 385 450, 488 518 C 550 559, 606 584, 662 591"
          fill="none"
          stroke={`url(#${waveId})`}
          strokeWidth="24"
          strokeLinecap="butt"
        />
        <path
          d="M 220 518 C 315 522, 395 492, 488 438 C 585 382, 675 358, 764 368"
          fill="none"
          stroke={`url(#${waveId})`}
          strokeWidth="25"
          strokeLinecap="butt"
        />
        <path
          d="M 246 590 C 335 588, 415 562, 505 510 C 562 477, 612 455, 662 444"
          fill="none"
          stroke={`url(#${waveId})`}
          strokeWidth="24"
          strokeLinecap="butt"
        />
      </g>

      <path
        d="M 412 604 L 500 692 L 786 406 L 814 434 L 500 748 L 384 632 Z"
        fill={`url(#${checkId})`}
      />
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
        <circle cx="92" cy="148" r="24" fill="#FFFFFF" stroke="#E2E6ED" />
        <g transform="translate(72 128) scale(0.04)">
          <path
            d="M 500 176 C 415 245, 325 268, 229 268 L 229 452 C 229 635, 355 758, 500 826 C 645 758, 771 635, 771 452 L 771 268 C 675 268, 585 245, 500 176 Z M 500 228 C 578 286, 658 308, 728 310 L 728 452 C 728 606, 622 712, 500 772 C 378 712, 272 606, 272 452 L 272 310 C 342 308, 422 286, 500 228 Z"
            fill="#D91E24"
          />
          <path
            d="M 412 604 L 500 692 L 786 406 L 814 434 L 500 748 L 384 632 Z"
            fill="#D91E24"
          />
        </g>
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
