import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, MotionConfig } from "framer-motion";
import type {
  AnalysisPhase,
  AnalysisResult,
  NavTab,
  ShareTargetPreview,
  SseProgressState,
  StagingPayload,
} from "./types/tapis";
import { DEFAULT_STAGING_PAYLOAD, SCENARIO_PRESETS } from "./data/scenarios";
import {
  buildSimulatedAnalysisResult,
  countSelectedSlots,
  extractFirstUrl,
  formatBytes,
  inferUrlBadge,
} from "./lib/analyzer";
import {
  clearAllHistory,
  deleteHistoryItem,
  getAllHistory,
  resetSeedHistory,
  saveHistoryItem,
  seedInitialHistoryIfNeeded,
} from "./lib/db";
import { TopNav } from "./components/layout/TopNav";
import { MobileBottomNav } from "./components/layout/MobileBottomNav";
import { InstallPwaModal } from "./components/pwa/InstallPwaModal";
import { ShareTargetSplash } from "./components/pwa/ShareTargetSplash";
import { ToastBanner, type ToastMessage } from "./components/ui/ToastBanner";
import { InputStagingView } from "./features/staging/InputStagingView";
import { LiveProgressView } from "./features/analysis/LiveProgressView";
import { AnalysisResultView } from "./features/analysis/AnalysisResultView";
import { HistoryView } from "./features/history/HistoryView";
import { HistoryDetailModal } from "./features/history/HistoryDetailModal";
import { AboutView } from "./features/about/AboutView";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const EMPTY_PAYLOAD: StagingPayload = {
  text: "",
  url: "",
  pdf: null,
  image: null,
  video: null,
  selected: {
    text: false,
    url: false,
    pdf: false,
    image: false,
    video: false,
  },
};

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>("analisis");
  const [phase, setPhase] = useState<AnalysisPhase>("staging");
  const [payload, setPayload] = useState<StagingPayload>(
    DEFAULT_STAGING_PAYLOAD
  );
  const [currentResult, setCurrentResult] = useState<AnalysisResult | null>(
    null
  );

  // History state (IndexedDB)
  const [historyItems, setHistoryItems] = useState<AnalysisResult[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [detailItem, setDetailItem] = useState<AnalysisResult | null>(null);

  // PWA & Share Target state
  const [installPromptEvent, setInstallPromptEvent] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const [installModalOpen, setInstallModalOpen] = useState(false);
  const [shareSplash, setShareSplash] = useState<ShareTargetPreview | null>(
    null
  );

  // Toast feedback
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // SSE simulation state
  const [sseProgress, setSseProgress] = useState<SseProgressState>({
    elapsedSec: 0,
    selectedCount: 0,
    stage1: {
      status: "waiting",
      detail:
        "Menyiapkan dekomposisi teks, PDF (PyMuPDF), Exif/C2PA, dan keyframe video.",
    },
    stage2: {
      status: "waiting",
      pathwayADetail: "Menunggu ekstraksi...",
      pathwayBDetail: "Menunggu ekstraksi...",
      pathwayCDetail: "Menunggu ekstraksi...",
    },
    stage3: {
      status: "waiting",
      detail:
        "Pencarian sumber kredibel via SearXNG & pencocokan kalimat verbatim (mDeBERTa NLI).",
    },
  });
  const sseTimersRef = useRef<number[]>([]);

  const showToast = useCallback(
    (text: string, tone: "success" | "info" | "error" = "info") => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({ id: Date.now(), text, tone });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, 3600);
    },
    []
  );

  const clearSseTimers = useCallback(() => {
    for (const id of sseTimersRef.current) {
      window.clearTimeout(id);
      window.clearInterval(id);
    }
    sseTimersRef.current = [];
  }, []);

  // Load IndexedDB history on boot
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        await seedInitialHistoryIfNeeded();
        const list = await getAllHistory();
        if (mounted) {
          setHistoryItems(list);
        }
      } finally {
        if (mounted) setHistoryLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // PWA install prompt & standalone check
  useEffect(() => {
    const checkStandalone = () => {
      const standaloneMatch = window.matchMedia(
        "(display-mode: standalone)"
      ).matches;
      setIsStandalone(standaloneMatch);
    };
    checkStandalone();

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPromptEvent(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
    };
  }, []);

  // Check if launched from real Service Worker POST /share-target
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("share_target") !== "1") return;

    (async () => {
      try {
        const cache = await caches.open("tapis-share-staging-v1");
        const metaResp = await cache.match("/__share-cache/meta.json");
        if (!metaResp) return;

        const meta = (await metaResp.json()) as {
          title?: string;
          text?: string;
          url?: string;
          files?: Array<{
            key: string;
            name: string;
            type: string;
            size: number;
          }>;
        };

        const combinedText = [meta.title, meta.text]
          .filter(Boolean)
          .join("\n")
          .trim();
        const detectedUrl = meta.url || extractFirstUrl(combinedText);

        let pdf = null;
        let image = null;
        let video = null;

        for (const f of meta.files ?? []) {
          const resp = await cache.match(f.key);
          if (!resp) continue;
          const blob = await resp.blob();
          if (f.type === "application/pdf" || f.name.endsWith(".pdf")) {
            pdf = {
              name: f.name,
              sizeBytes: f.size,
              sizeLabel: formatBytes(f.size),
              mimeType: "application/pdf",
            };
          } else if (f.type.startsWith("image/")) {
            image = {
              name: f.name,
              sizeBytes: f.size,
              sizeLabel: formatBytes(f.size),
              mimeType: f.type,
              previewUrl: URL.createObjectURL(blob),
            };
          } else if (f.type.startsWith("video/")) {
            video = {
              name: f.name,
              sizeBytes: f.size,
              sizeLabel: formatBytes(f.size),
              mimeType: f.type,
            };
          }
          await cache.delete(f.key);
        }
        await cache.delete("/__share-cache/meta.json");

        setShareSplash({
          textCount: combinedText ? 1 : 0,
          urlCount: detectedUrl ? 1 : 0,
          imageCount: image ? 1 : 0,
          pdfCount: pdf ? 1 : 0,
          videoCount: video ? 1 : 0,
        });

        setPayload({
          text: combinedText,
          url: detectedUrl,
          urlBadge: inferUrlBadge(detectedUrl),
          pdf,
          image,
          video,
          selected: {
            text: Boolean(combinedText),
            url: Boolean(detectedUrl),
            pdf: Boolean(pdf),
            image: Boolean(image),
            video: Boolean(video),
          },
        });

        window.setTimeout(() => {
          setShareSplash(null);
          setActiveTab("analisis");
          setPhase("staging");
        }, 900);
      } catch {
        setShareSplash(null);
      } finally {
        window.history.replaceState({}, "", "/");
      }
    })();
  }, []);

  const triggerSimulatedShareTarget = useCallback(() => {
    const sample = SCENARIO_PRESETS[0].payload;
    setActiveTab("analisis");
    setShareSplash({
      textCount: 1,
      urlCount: 1,
      imageCount: 1,
      pdfCount: 1,
      videoCount: 0,
    });
    window.setTimeout(() => {
      setPayload(sample);
      setShareSplash(null);
      setPhase("staging");
      showToast(
        "Payload Share OS diterima oleh Service Worker ke Staging Area.",
        "success"
      );
    }, 950);
  }, [showToast]);

  const startAnalysis = useCallback(
    (simulateError: boolean) => {
      clearSseTimers();
      const selectedCount = countSelectedSlots(payload);
      if (selectedCount === 0) return;

      const nextSeq = historyItems.length + 17;
      const simulatedResult = buildSimulatedAnalysisResult(payload, nextSeq);

      setActiveTab("analisis");
      setPhase("progress");
      setSseProgress({
        elapsedSec: 0,
        selectedCount,
        stage1: {
          status: "running",
          detail:
            "Mengekstrak teks mentah, URI tersembunyi PDF (PyMuPDF), & metadata Exif/C2PA...",
        },
        stage2: {
          status: "waiting",
          pathwayADetail: "Menunggu ekstraksi selesai...",
          pathwayBDetail: "Menunggu ekstraksi selesai...",
          pathwayCDetail: "Menunggu ekstraksi selesai...",
        },
        stage3: {
          status: "waiting",
          detail:
            "Pencarian sumber kredibel via SearXNG & pencocokan kalimat verbatim (mDeBERTa NLI).",
        },
      });

      const startTs = performance.now();
      const intervalId = window.setInterval(() => {
        setSseProgress((prev) => ({
          ...prev,
          elapsedSec: (performance.now() - startTs) / 1000,
        }));
      }, 100);
      sseTimersRef.current.push(intervalId);

      // Stage 1 done at 550ms
      const t1 = window.setTimeout(() => {
        setSseProgress((prev) => ({
          ...prev,
          stage1: {
            status: "done",
            durationLabel: "0.4s",
            detail:
              "Ekstrak teks mentah, URI tersembunyi PDF (PyMuPDF), & metadata Exif/C2PA selesai.",
          },
          stage2: {
            status: "running",
            pathwayADetail: "Menganalisis pola LLM & piksel...",
            pathwayBDetail: "Memindai URL & QR Code...",
            pathwayCDetail: "Menyaring 3 klaim faktual...",
          },
        }));
      }, 550);
      sseTimersRef.current.push(t1);

      // If simulating SSE drop
      if (simulateError) {
        const tErr = window.setTimeout(() => {
          clearSseTimers();
          setPhase("error");
        }, 1250);
        sseTimersRef.current.push(tErr);
        return;
      }

      // Short-circuit fast path if critical phishing
      if (simulatedResult.shortCircuit && simulatedResult.pathwayC.skipped) {
        const tShort = window.setTimeout(async () => {
          clearSseTimers();
          setSseProgress((prev) => ({
            ...prev,
            stage2: {
              ...prev.stage2,
              status: "done",
              pathwayBDetail: "Terdeteksi domain phishing kritis!",
            },
            stage3: {
              status: "skipped",
              detail:
                "Short-Circuit aktif: verifikasi web dilewati demi mencegah akses tautan berbahaya.",
            },
          }));
          await saveHistoryItem(simulatedResult);
          setHistoryItems((prev) => [simulatedResult, ...prev]);
          setCurrentResult(simulatedResult);
          setPhase("result");
        }, 1050);
        sseTimersRef.current.push(tShort);
        return;
      }

      // Stage 2 done -> Stage 3 running at 1450ms
      const t2 = window.setTimeout(() => {
        setSseProgress((prev) => ({
          ...prev,
          stage2: {
            status: "done",
            pathwayADetail: simulatedResult.pathwayA.badgeLabel,
            pathwayBDetail: simulatedResult.pathwayB.badgeLabel,
            pathwayCDetail: "3 klaim inti siap diuji.",
          },
          stage3: {
            status: "running",
            detail:
              "Mengirim klaim inti ke SearXNG & mengadu kutipan berita dengan mDeBERTa NLI...",
          },
        }));
      }, 1450);
      sseTimersRef.current.push(t2);

      // Complete at 2250ms
      const t3 = window.setTimeout(async () => {
        clearSseTimers();
        await saveHistoryItem(simulatedResult);
        setHistoryItems((prev) => [simulatedResult, ...prev]);
        setCurrentResult(simulatedResult);
        setPhase("result");
      }, 2250);
      sseTimersRef.current.push(t3);
    },
    [clearSseTimers, historyItems.length, payload]
  );

  const handleInstallNative = async () => {
    if (!installPromptEvent) return;
    await installPromptEvent.prompt();
    const { outcome } = await installPromptEvent.userChoice;
    if (outcome === "accepted") {
      setIsStandalone(true);
      setInstallModalOpen(false);
      showToast("TAPIS berhasil dipasang ke perangkat.", "success");
    }
    setInstallPromptEvent(null);
  };

  const handleDeleteHistory = async (id: string) => {
    await deleteHistoryItem(id);
    setHistoryItems((prev) => prev.filter((item) => item.id !== id));
    showToast("Riwayat analisis dihapus dari IndexedDB.", "info");
  };

  const handleClearAllHistory = async () => {
    await clearAllHistory();
    setHistoryItems([]);
    showToast("Seluruh riwayat lokal berhasil dihapus.", "info");
  };

  const handleRestoreSeed = async () => {
    await resetSeedHistory();
    const list = await getAllHistory();
    setHistoryItems(list);
    showToast("Data skenario uji dipulihkan ke IndexedDB.", "success");
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-dvh bg-[#F7F8FA] text-[#0F1115]">
        <TopNav
          activeTab={activeTab}
          onSelectTab={(tab) => {
            setActiveTab(tab);
          }}
          onInstallClick={() => setInstallModalOpen(true)}
          isStandalone={isStandalone}
          historyCount={historyItems.length}
        />

        <main className="px-4 pt-6 pb-28 sm:px-6 md:pt-8 md:pb-14">
          {shareSplash ? (
            <ShareTargetSplash preview={shareSplash} />
          ) : (
            <AnimatePresence mode="wait">
              {activeTab === "analisis" && (
                <div key="tab-analisis">
                  <AnimatePresence mode="wait">
                    {phase === "staging" && (
                      <InputStagingView
                        key="phase-staging"
                        payload={payload}
                        onChangePayload={setPayload}
                        onReset={() => setPayload(EMPTY_PAYLOAD)}
                        onStartAnalysis={startAnalysis}
                        onSimulateShareTarget={triggerSimulatedShareTarget}
                      />
                    )}

                    {(phase === "progress" || phase === "error") && (
                      <LiveProgressView
                        key="phase-progress"
                        progress={sseProgress}
                        isError={phase === "error"}
                        onCancel={() => {
                          clearSseTimers();
                          setPhase("staging");
                        }}
                        onRetry={() => startAnalysis(false)}
                        onBackToInput={() => {
                          clearSseTimers();
                          setPhase("staging");
                        }}
                      />
                    )}

                    {phase === "result" && currentResult && (
                      <AnalysisResultView
                        key={`phase-result-${currentResult.id}`}
                        result={currentResult}
                        clipboardAutoCopied={false}
                        onResetToInput={() => {
                          setPayload(EMPTY_PAYLOAD);
                          setCurrentResult(null);
                          setPhase("staging");
                        }}
                        onAddContextAndRetry={() => {
                          setPhase("staging");
                        }}
                        onNotify={showToast}
                      />
                    )}
                  </AnimatePresence>
                </div>
              )}

              {activeTab === "riwayat" && (
                <HistoryView
                  key="tab-riwayat"
                  items={historyItems}
                  loading={historyLoading}
                  onStartFirstAnalysis={() => {
                    setActiveTab("analisis");
                    setPhase("staging");
                  }}
                  onSelectDetail={(item) => setDetailItem(item)}
                  onDeleteItem={(id) => void handleDeleteHistory(id)}
                  onClearAll={() => void handleClearAllHistory()}
                  onRestoreSeedData={() => void handleRestoreSeed()}
                  onNotify={showToast}
                />
              )}

              {activeTab === "tentang" && (
                <AboutView
                  key="tab-tentang"
                  onInstallClick={() => setInstallModalOpen(true)}
                  onSimulateShareTarget={triggerSimulatedShareTarget}
                />
              )}
            </AnimatePresence>
          )}
        </main>

        <MobileBottomNav
          activeTab={activeTab}
          onSelectTab={(tab) => setActiveTab(tab)}
          historyCount={historyItems.length}
        />

        <InstallPwaModal
          open={installModalOpen}
          onClose={() => setInstallModalOpen(false)}
          canPromptNative={Boolean(installPromptEvent)}
          onPromptNative={handleInstallNative}
          isStandalone={isStandalone}
          onSimulateShareTarget={triggerSimulatedShareTarget}
        />

        <HistoryDetailModal
          item={detailItem}
          onClose={() => setDetailItem(null)}
          onNotify={showToast}
        />

        <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
      </div>
    </MotionConfig>
  );
}
