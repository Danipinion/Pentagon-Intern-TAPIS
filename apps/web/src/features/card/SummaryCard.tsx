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
      result.verdict === "valid"
        ? "HASIL VERIFIKASI TAPIS INFORMASI"
        : "PERINGATAN HASIL TAPIS INFORMASI";

    const sourcesList =
      result.pathwayC.sources.length > 0
        ? result.pathwayC.sources.map((s) => s.domain).join(", ")
        : result.inputMeta.primaryMetaLabel;

    return (
      <div
        ref={ref}
        id="tapis-summary-card"
        className="w-full overflow-hidden rounded-2xl border border-[#E2E6ED] bg-[#FFFFFF]"
      >
        <div
          className={`flex items-center justify-between gap-2 px-5 py-3 text-[#FFFFFF] ${stripBg}`}
        >
          <div className="flex items-center gap-2">
            <TapisLogo variant="white" size={20} />
            <span className="font-display text-base font-extrabold tracking-tight">
              TAPIS
            </span>
          </div>
          <span className="text-right text-[10px] font-bold tracking-wider">
            {headerBannerText}
          </span>
        </div>

        <div className="space-y-4 p-5">
          <div>
            <VerdictPill
              verdict={result.verdict}
              label={result.summaryCardVerdictLabel}
              compact
            />
          </div>

          <ScoreRatioBar
            validPercent={result.validPercent}
            riskPercent={result.riskPercent}
            leftLabel="Aman"
            rightLabel={result.isGrayZone ? "Ambigu" : "Berisiko"}
            isGrayZone={result.isGrayZone}
            compact
            staticRender={staticRender}
          />

          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-lg border border-[#C4B5FD] bg-[#F5F3FF] p-2.5">
              <p className="text-[10px] font-semibold text-[#6D28D9]">
                {result.pathwayA.summaryMiniLabel}
              </p>
              <p className="mt-0.5 text-xs font-bold text-[#6D28D9]">
                {result.pathwayA.summaryMiniValue}
              </p>
            </div>
            <div
              className={`rounded-lg border p-2.5 ${
                result.verdict === "valid" ||
                result.pathwayB.summaryMiniValue.startsWith("Aman")
                  ? "border-[#6EE7B7] bg-[#ECFDF5] text-[#065F46]"
                  : "border-[#F87171] bg-[#FEE2E2] text-[#991B1B]"
              }`}
            >
              <p className="text-[10px] font-semibold">
                {result.pathwayB.summaryMiniLabel}
              </p>
              <p className="mt-0.5 text-xs font-bold">
                {result.pathwayB.summaryMiniValue}
              </p>
            </div>
            <div
              className={`rounded-lg border p-2.5 ${
                result.verdict === "valid" ||
                result.pathwayC.summaryMiniValue === "Terkonfirmasi"
                  ? "border-[#6EE7B7] bg-[#ECFDF5] text-[#065F46]"
                  : "border-[#FCA5A5] bg-[#FEF2F2] text-[#B91C1C]"
              }`}
            >
              <p className="text-[10px] font-semibold">
                {result.pathwayC.summaryMiniLabel}
              </p>
              <p className="mt-0.5 text-xs font-bold">
                {result.pathwayC.summaryMiniValue}
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="rounded-lg border border-[#E2E6ED] bg-[#F7F8FA] p-3">
              <p className="text-[10px] font-bold tracking-wide text-[#525866]">
                KLAIM BEREDAR{" "}
                {result.scenarioTag
                  ? `(${result.scenarioTag.toUpperCase()})`
                  : ""}
              </p>
              <p className="mt-1 text-xs leading-relaxed font-medium text-[#0F1115]">
                {result.claimSnippet}
              </p>
            </div>

            <div
              className={`rounded-lg border p-3 ${
                result.verdict === "valid"
                  ? "border-[#6EE7B7] bg-[#ECFDF5]"
                  : "border-[#FCA5A5] bg-[#FEF2F2]"
              }`}
            >
              <p
                className={`text-[10px] font-bold tracking-wide ${
                  result.verdict === "valid"
                    ? "text-[#065F46]"
                    : "text-[#B91C1C]"
                }`}
              >
                {result.verdict === "valid"
                  ? "FAKTA TERVERIFIKASI"
                  : "KLARIFIKASI & BUKTI PEMBANTAH"}
              </p>
              <p className="mt-1 text-xs leading-relaxed font-medium text-[#0F1115]">
                {result.verifiedFactSnippet}
              </p>
            </div>

            {result.safeActionHint && (
              <div className="rounded-lg border border-[#E2E6ED] bg-[#F7F8FA] p-3">
                <p className="text-xs leading-relaxed font-semibold text-[#0F1115]">
                  {result.safeActionHint}
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E6ED] bg-[#F7F8FA] px-5 py-2.5 text-[11px]">
          <span className="text-[#525866]">Sumber: {sourcesList}</span>
          <span className="font-semibold text-[#0F1115]">
            Diverifikasi oleh TAPIS
          </span>
        </div>
      </div>
    );
  },
);
