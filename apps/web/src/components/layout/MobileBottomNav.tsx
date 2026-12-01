import { motion } from "framer-motion";
import { History, Info, ScanSearch } from "lucide-react";
import type { NavTab } from "../../types/tapis";

interface MobileBottomNavProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  historyCount: number;
}

const ITEMS: Array<{
  id: NavTab;
  label: string;
  Icon: typeof ScanSearch;
}> = [
  { id: "analisis", label: "Analisis", Icon: ScanSearch },
  { id: "riwayat", label: "Riwayat", Icon: History },
  { id: "tentang", label: "Tentang", Icon: Info },
];

export function MobileBottomNav({
  activeTab,
  onSelectTab,
  historyCount,
}: MobileBottomNavProps) {
  return (
    <nav
      aria-label="Navigasi seluler"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-[#E2E6ED] bg-[#FFFFFF] pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <div className="mx-auto grid h-[68px] max-w-md grid-cols-3">
        {ITEMS.map(({ id, label, Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectTab(id)}
              aria-current={active ? "page" : undefined}
              className={`relative flex min-h-[48px] flex-col items-center justify-center gap-1 text-xs font-semibold transition-colors ${
                active ? "text-[#D91E24]" : "text-[#525866]"
              }`}
            >
              {active && (
                <motion.span
                  layoutId="mobile-nav-pill"
                  className="absolute top-0 h-0.5 w-10 rounded-full bg-[#D91E24]"
                  transition={{ type: "spring", stiffness: 380, damping: 30 }}
                />
              )}
              <span className="relative">
                <Icon size={20} aria-hidden="true" />
                {id === "riwayat" && historyCount > 0 && (
                  <span className="absolute -top-1.5 -right-3 rounded-full bg-[#F1F3F6] px-1 font-mono text-[10px] font-bold text-[#0F1115]">
                    {historyCount}
                  </span>
                )}
              </span>
              <span>{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
