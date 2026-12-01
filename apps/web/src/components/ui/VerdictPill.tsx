import {
  Bot,
  Clock,
  ShieldAlert,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
import type { VerdictCategory } from "../../types/tapis";

interface VerdictPillProps {
  verdict: VerdictCategory;
  label: string;
  compact?: boolean;
}

const VERDICT_STYLE: Record<
  VerdictCategory,
  { bg: string; border: string; text: string }
> = {
  valid: {
    bg: "bg-[#ECFDF5]",
    border: "border-[#6EE7B7]",
    text: "text-[#065F46]",
  },
  hoaks: {
    bg: "bg-[#FEF2F2]",
    border: "border-[#FCA5A5]",
    text: "text-[#B91C1C]",
  },
  ai: {
    bg: "bg-[#F5F3FF]",
    border: "border-[#C4B5FD]",
    text: "text-[#6D28D9]",
  },
  phishing: {
    bg: "bg-[#FEE2E2]",
    border: "border-[#F87171]",
    text: "text-[#991B1B]",
  },
  ambigu: {
    bg: "bg-[#FFFBEB]",
    border: "border-[#FCD34D]",
    text: "text-[#92400E]",
  },
};

export function VerdictPill({
  verdict,
  label,
  compact = false,
}: VerdictPillProps) {
  const style = VERDICT_STYLE[verdict];
  const iconSize = compact ? 14 : 16;

  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border font-semibold ${style.bg} ${style.border} ${style.text} ${
        compact ? "px-3 py-1 text-xs" : "px-4 py-1.5 text-[13px]"
      }`}
    >
      {verdict === "valid" && (
        <ShieldCheck size={iconSize} aria-hidden="true" className="shrink-0" />
      )}
      {verdict === "hoaks" && (
        <ShieldAlert size={iconSize} aria-hidden="true" className="shrink-0" />
      )}
      {verdict === "ai" && (
        <Bot size={iconSize} aria-hidden="true" className="shrink-0" />
      )}
      {verdict === "phishing" && (
        <TriangleAlert
          size={iconSize}
          aria-hidden="true"
          className="shrink-0"
        />
      )}
      {verdict === "ambigu" && (
        <Clock size={iconSize} aria-hidden="true" className="shrink-0" />
      )}
      <span className="leading-tight">{label}</span>
    </span>
  );
}
