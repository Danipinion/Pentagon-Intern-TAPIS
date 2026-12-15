import { forwardRef } from "react";
import type { AnalysisResult } from "../../types/tapis";
import { TapisLogo } from "../../components/icons/TapisMarks";
import { VerdictPill } from "../../components/ui/VerdictPill";
import { ScoreRatioBar } from "../../components/ui/ScoreRatioBar";

interface SummaryCardProps {
  result: AnalysisResult;
  staticRender?: boolean;
}

export const SummaryCard = forwardRef<HTMLDivElement, SummaryCardProps>(
  function SummaryCard({ result, staticRender = false }, ref) {
    const stripBg =
      result.verdict === "valid"
        ? "bg-[#065F46]"
        : result.verdict === "ambigu"
          ? "bg-[#92400E]"
          : "bg-[#D91E24]";

    const headerBannerText =
      result.verdict === "valid" ? "HASIL CEK FAKTA" : "PERINGATAN INFORMASI";

    const uniqueDomains = Array.from(
      new Set(result.pathwayC.sources.map((s) => s.domain)),
    ).slice(0, 2);
    const sourcesList =
      uniqueDomains.length > 0
        ? uniqueDomains.join(", ")
        : result.inputMeta.primaryMetaLabel;

    return (
      <div
        ref={ref}
        id="tapis-summary-card"
        className="w-full overflow-hidden rounded-lg border border-[#E2E6ED] bg-[#FFFFFF]"
      >
        <div
          className={`flex items-center justify-between gap-2 px-5 py-3 text-[#FFFFFF] ${stripBg}`}
        >
          <div className="flex items-center gap-2">
            <TapisLogo variant="white" size={20} />
            <span className="font-display text-base font-bold tracking-tight">
              TAPIS
            </span>
          </div>
          <span className="text-right text-[11px] font-bold tracking-wide">
            {headerBannerText}
          </span>
        </div>

        <div className="space-y-4 p-5">
          <VerdictPill
            verdict={result.verdict}
            label={result.summaryCardVerdictLabel}
            compact
          />

          <ScoreRatioBar
            validPercent={result.validPercent}
            riskPercent={result.riskPercent}
            leftLabel="Aman"
            rightLabel={result.isGrayZone ? "Ambigu" : "Berisiko"}
            isGrayZone={result.isGrayZone}
            compact
            staticRender={staticRender}
          />

          <div className="space-y-3 border-t border-[#E2E6ED] pt-3.5">
            <div>
              <p className="text-[11px] font-bold text-[#525866]">
                Pesan yang Dicek
              </p>
              <p className="mt-1 line-clamp-3 text-sm leading-relaxed font-medium text-[#0F1115]">
                {result.claimSnippet}
              </p>
            </div>

            <div
              className={`rounded-md border p-3 ${
                result.verdict === "valid"
                  ? "border-[#6EE7B7] bg-[#ECFDF5]"
                  : "border-[#FCA5A5] bg-[#FEF2F2]"
              }`}
            >
              <p
                className={`text-[11px] font-bold ${
                  result.verdict === "valid"
                    ? "text-[#065F46]"
                    : "text-[#B91C1C]"
                }`}
              >
                {result.verdict === "valid"
                  ? "Fakta Terverifikasi"
                  : "Kesimpulan & Fakta"}
              </p>
              <p className="mt-1 line-clamp-3 text-sm leading-relaxed font-medium text-[#0F1115]">
                {result.verifiedFactSnippet}
              </p>
            </div>

            {result.safeActionHint && (
              <p className="text-xs leading-relaxed font-semibold text-[#525866]">
                {result.safeActionHint}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E6ED] bg-[#F7F8FA] px-5 py-2.5 text-[11px]">
          <span className="text-[#525866]">Sumber: {sourcesList}</span>
          <span className="font-bold text-[#0F1115]">
            Diverifikasi oleh TAPIS
          </span>
        </div>
      </div>
    );
  },
);
