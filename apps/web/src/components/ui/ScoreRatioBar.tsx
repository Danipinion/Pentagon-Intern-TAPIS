import { motion } from "framer-motion";

interface ScoreRatioBarProps {
  validPercent: number;
  riskPercent: number;
  leftLabel?: string;
  rightLabel?: string;
  isGrayZone?: boolean;
  compact?: boolean;
  staticRender?: boolean;
}

export function ScoreRatioBar({
  validPercent,
  riskPercent,
  leftLabel = "Valid / Aman",
  rightLabel = "Risiko Manipulasi / Hoaks",
  isGrayZone = false,
  compact = false,
  staticRender = false,
}: ScoreRatioBarProps) {
  const rightColor = isGrayZone ? "bg-[#92400E]" : "bg-[#D91E24]";
  const rightTextColor = isGrayZone ? "text-[#92400E]" : "text-[#D91E24]";

  return (
    <div className="w-full space-y-2.5">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p
            className={`font-mono font-bold tabular-nums text-[#065F46] ${
              compact ? "text-xl leading-none" : "text-[28px] leading-none"
            }`}
          >
            {validPercent}%
          </p>
          <p className="mt-1 text-xs font-medium text-[#525866]">{leftLabel}</p>
        </div>

        <div className="text-right">
          <p
            className={`font-mono font-bold tabular-nums ${rightTextColor} ${
              compact ? "text-xl leading-none" : "text-[28px] leading-none"
            }`}
          >
            {riskPercent}%
          </p>
          <p className="mt-1 text-xs font-medium text-[#525866]">
            {rightLabel}
          </p>
        </div>
      </div>

      <div
        className="flex h-3 w-full overflow-hidden rounded-full bg-[#F1F3F6]"
        role="img"
        aria-label={`Rasio skor: ${validPercent}% ${leftLabel}, ${riskPercent}% ${rightLabel}`}
      >
        {staticRender ? (
          <>
            <div
              className="h-full bg-[#065F46]"
              style={{ width: `${validPercent}%` }}
            />
            <div
              className={`h-full ${rightColor}`}
              style={{ width: `${riskPercent}%` }}
            />
          </>
        ) : (
          <>
            <motion.div
              className="h-full bg-[#065F46]"
              initial={{ width: 0 }}
              animate={{ width: `${validPercent}%` }}
              transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            />
            <motion.div
              className={`h-full ${rightColor}`}
              initial={{ width: 0 }}
              animate={{ width: `${riskPercent}%` }}
              transition={{
                duration: 0.65,
                delay: 0.08,
                ease: [0.22, 1, 0.36, 1],
              }}
            />
          </>
        )}
      </div>
    </div>
  );
}
