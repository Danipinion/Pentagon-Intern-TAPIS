import { motion } from "framer-motion";
import { Check, Download, History, Info, ScanSearch } from "lucide-react";
import type { NavTab } from "../../types/tapis";
import { TapisLogo } from "../icons/TapisMarks";

interface TopNavProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onInstallClick: () => void;
  isStandalone: boolean;
  historyCount: number;
}

const NAV_ITEMS: Array<{
  id: NavTab;
  label: string;
  Icon: typeof ScanSearch;
}> = [
  { id: "analisis", label: "Analisis", Icon: ScanSearch },
  { id: "riwayat", label: "Riwayat", Icon: History },
  { id: "tentang", label: "Tentang", Icon: Info },
];

export function TopNav({
  activeTab,
  onSelectTab,
  onInstallClick,
  isStandalone,
  historyCount,
}: TopNavProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#E2E6ED] bg-[#FFFFFF]">
      <div className="mx-auto flex h-14 max-w-[1160px] items-center justify-between gap-4 px-4 md:h-16 md:px-6">
        <button
          type="button"
          onClick={() => onSelectTab("analisis")}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg pr-2 text-left"
        >
          <TapisLogo variant="red" size={22} />
          <span className="font-display text-lg font-extrabold tracking-tight text-[#0F1115]">
            TAPIS
          </span>
          <span className="rounded-full bg-[#F1F3F6] px-2.5 py-0.5 text-[11px] font-semibold text-[#525866]">
            PWA v1.0
          </span>
        </button>

        <nav
          aria-label="Navigasi utama"
          className="hidden items-center gap-1 md:flex"
        >
          {NAV_ITEMS.map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectTab(id)}
                aria-current={active ? "page" : undefined}
                className={`relative inline-flex min-h-[44px] items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
                  active
                    ? "text-[#D91E24]"
                    : "text-[#525866] hover:bg-[#F7F8FA] hover:text-[#0F1115]"
                }`}
              >
                <Icon size={18} aria-hidden="true" />
                <span>{label}</span>
                {id === "riwayat" && historyCount > 0 && (
                  <span className="rounded-full bg-[#F1F3F6] px-1.5 py-0.5 font-mono text-[11px] font-medium text-[#525866]">
                    {historyCount}
                  </span>
                )}
                {active && (
                  <motion.span
                    layoutId="desktop-nav-underline"
                    className="absolute right-3 bottom-0 left-3 h-0.5 rounded-full bg-[#D91E24]"
                    transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  />
                )}
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={onInstallClick}
          className={`inline-flex min-h-[44px] items-center gap-2 rounded-full border px-3.5 py-1.5 text-[13px] font-semibold transition-colors md:px-4 ${
            isStandalone
              ? "border-[#6EE7B7] bg-[#ECFDF5] text-[#065F46]"
              : "border-[#FCA5A5] bg-[#FEF2F2] text-[#D91E24] hover:bg-[#FEE2E2]"
          }`}
        >
          {isStandalone ? (
            <>
              <Check size={15} aria-hidden="true" />
              <span className="hidden sm:inline">Aplikasi Terpasang</span>
              <span className="sm:hidden">Terpasang</span>
            </>
          ) : (
            <>
              <Download size={15} aria-hidden="true" />
              <span className="hidden sm:inline">Pasang Aplikasi</span>
              <span className="sm:hidden">Pasang</span>
            </>
          )}
        </button>
      </div>
    </header>
  );
}
