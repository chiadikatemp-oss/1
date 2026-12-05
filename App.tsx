import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import GuidelinesBrowser from "@/components/GuidelinesBrowser";
import Scanner, { type Mode } from "@/components/Scanner";
import HistoryView from "@/components/HistoryView";
import AboutView from "@/components/AboutView";
import { Card, Toggle } from "@/components/ui";
import { detectBrowserModel, type AiEngineInfo } from "@/lib/ai";
import {
  DEFAULT_SETTINGS,
  addToHistory,
  clearHistory,
  loadHistory,
  loadSettings,
  removeFromHistory,
  saveSettings,
  type Settings,
  type Strictness,
} from "@/lib/store";
import type { ScanResult } from "@/lib/types";
import { cn } from "@/utils/cn";
import type { PolicyRule } from "@/data/guidelines";

type Tab = "guidelines" | "scanner" | "history" | "about";

const TABS: { id: Tab; label: string; icon: ReactNode }[] = [
  {
    id: "guidelines",
    label: "Guidelines",
    icon: (
      <path d="M5 4h9l5 5v11a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Zm9 0v5h5M8 13h8M8 17h6" />
    ),
  },
  {
    id: "scanner",
    label: "Scanner",
    icon: (
      <>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </>
    ),
  },
  {
    id: "history",
    label: "History",
    icon: (
      <>
        <path d="M3 12a9 9 0 1 0 3-6.7" />
        <path d="M3 4v5h5M12 7v5l3 2" />
      </>
    ),
  },
  {
    id: "about",
    label: "About",
    icon: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 11v5M12 8h.01" />
      </>
    ),
  },
];

export default function App() {
  const [tab, setTab] = useState<Tab>("scanner");
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [history, setHistory] = useState<ScanResult[]>([]);
  const [aiInfo, setAiInfo] = useState<AiEngineInfo>({
    id: "browser-llm",
    name: "Browser on-device model",
    status: "checking",
    detail: "Looking for an on-device language model…",
  });
  const [focusPolicyId, setFocusPolicyId] = useState<string | null>(null);
  const [prefill, setPrefill] = useState<{ caption?: string; hashtags?: string } | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [initialMode, setInitialMode] = useState<Mode | undefined>(undefined);
  const [online, setOnline] = useState(
    typeof navigator === "undefined" ? true : navigator.onLine,
  );

  useEffect(() => {
    setSettings(loadSettings());
    setHistory(loadHistory());
    detectBrowserModel().then(setAiInfo);

    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get("tab");
    if (tabParam === "guidelines" || tabParam === "scanner" || tabParam === "history" || tabParam === "about") {
      setTab(tabParam);
    }
    const modeParam = params.get("mode");
    if (modeParam === "video" || modeParam === "link" || modeParam === "text") {
      setInitialMode(modeParam);
      setTab("scanner");
    }
  }, []);

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  const updateSettings = (patch: Partial<Settings>) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    saveSettings(next);
  };

  const handleResult = useCallback(
    (result: ScanResult) => {
      if (!settings.autoSave) return;
      setHistory(addToHistory(result));
    },
    [settings.autoSave],
  );

  const openPolicy = useCallback((policyId: string) => {
    setFocusPolicyId(policyId);
    setTab("guidelines");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const testPolicy = useCallback((policy: PolicyRule) => {
    const sample = policy.notAllowed[0] ?? policy.summary;
    setPrefill({ caption: sample, hashtags: "" });
    setTab("scanner");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const engineLabel = useMemo(() => {
    if (aiInfo.status === "available") return "GuardModel + on-device LLM";
    if (aiInfo.status === "downloadable") return "GuardModel (LLM downloadable)";
    return "GuardModel · embedded";
  }, [aiInfo.status]);

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 border-b border-white/8 bg-night-950/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={() => setTab("scanner")}
            className="flex items-center gap-3 text-left"
          >
            <span className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-mint via-[#7b8cff] to-rosepop shadow-lg shadow-mint/20">
              <svg viewBox="0 0 24 24" className="h-5 w-5 text-night-950" fill="none" stroke="currentColor" strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 3 4 6v6c0 4.4 3.2 8.3 8 9 4.8-.7 8-4.6 8-9V6l-8-3Z" />
                <path d="m9 12 2 2 4-4" />
              </svg>
            </span>
            <span>
              <span className="block text-[15px] font-bold tracking-tight text-white">PolicyGuard</span>
              <span className="block text-[11px] text-white/45">
                Offline Community Guidelines scanner
              </span>
            </span>
          </button>

          <nav className="ml-auto hidden items-center gap-1 rounded-xl border border-white/10 bg-white/3 p-1 md:flex">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={cn(
                  "flex items-center gap-2 rounded-lg px-3 py-1.5 text-[13px] font-medium transition",
                  tab === t.id ? "bg-white/10 text-white" : "text-white/55 hover:text-white",
                )}
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
                  {t.icon}
                </svg>
                {t.label}
              </button>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-2 md:ml-0">
            <span
              className={cn(
                "hidden items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium sm:inline-flex",
                online
                  ? "border-lime/25 bg-lime/8 text-lime/90"
                  : "border-amberpop/30 bg-amberpop/10 text-amberpop",
              )}
              title={online ? "Network available — the app still runs fully offline" : "Offline — everything still works"}
            >
              <span className={cn("h-1.5 w-1.5 rounded-full", online ? "bg-lime" : "bg-amberpop")} />
              {online ? "Online" : "Offline"}
            </span>
            <span
              className="hidden rounded-lg border border-white/10 bg-white/4 px-2.5 py-1.5 text-[11px] text-white/60 lg:inline-flex"
              title={aiInfo.detail}
            >
              {engineLabel}
            </span>
            <button
              type="button"
              onClick={() => setShowSettings((v) => !v)}
              className={cn(
                "rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition",
                showSettings
                  ? "border-mint/45 bg-mint/12 text-mint"
                  : "border-white/10 bg-white/4 text-white/60 hover:text-white",
              )}
            >
              Settings
            </button>
          </div>
        </div>

        <nav className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-3 pb-2 md:hidden">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={cn(
                "flex-1 rounded-lg px-3 py-1.5 text-[13px] font-medium transition",
                tab === t.id ? "bg-white/10 text-white" : "text-white/55 hover:text-white",
              )}
            >
              {t.label}
            </button>
          ))}
        </nav>
      </header>

      {showSettings ? (
        <div className="mx-auto max-w-7xl px-4 pt-5 sm:px-6">
          <Card className="p-5">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-3">
                <div>
                  <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.16em] text-white/45">
                    Sensitivity
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(["lenient", "standard", "strict"] as Strictness[]).map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => updateSettings({ strictness: s })}
                        className={cn(
                          "rounded-xl border px-3 py-2 text-[12px] font-medium capitalize transition",
                          settings.strictness === s
                            ? "border-mint/45 bg-mint/12 text-mint"
                            : "border-white/10 bg-white/3 text-white/55 hover:text-white",
                        )}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-white/40">
                    Changes the confidence a match needs before it changes the verdict.
                  </p>
                </div>
                <Toggle
                  checked={settings.includeAdvisories}
                  onChange={(v) => updateSettings({ includeAdvisories: v })}
                  label="Show advisory signals"
                  description="Includes soft signals (fast edits, flashing imagery, caption bands) that are worth a manual look."
                />
                <Toggle
                  checked={settings.autoSave}
                  onChange={(v) => updateSettings({ autoSave: v })}
                  label="Save scans to this device"
                  description="Keeps a local history so you can compare posts over time."
                />
              </div>
              <div className="space-y-3">
                <div className="rounded-xl border border-white/8 bg-white/3 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/45">
                    Inference engines
                  </p>
                  <p className="mt-2 text-[12px] leading-relaxed text-white/60">
                    <span className="font-semibold text-white">GuardModel</span> — the embedded
                    classifier. Always on, fully offline.
                  </p>
                  <p className="mt-1.5 text-[12px] leading-relaxed text-white/60">
                    <span className="font-semibold text-white">Browser on-device model</span> —{" "}
                    {aiInfo.detail}
                  </p>
                </div>
                <Toggle
                  checked={settings.useBrowserModel}
                  onChange={(v) => updateSettings({ useBrowserModel: v })}
                  label="Offer a second opinion from the on-device model"
                  description="When the browser exposes an on-device language model, the Scanner can run a semantic review over the same guideline corpus."
                />
              </div>
            </div>
          </Card>
        </div>
      ) : null}

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {tab === "guidelines" ? (
          <GuidelinesBrowser
            focusPolicyId={focusPolicyId}
            onFocusHandled={() => setFocusPolicyId(null)}
            onTestPolicy={testPolicy}
          />
        ) : null}
        {tab === "scanner" ? (
          <Scanner
            settings={settings}
            aiInfo={aiInfo}
            onResult={handleResult}
            onOpenPolicy={openPolicy}
            prefill={prefill}
            initialMode={initialMode}
          />
        ) : null}
        {tab === "history" ? (
          <HistoryView
            history={history}
            onClear={() => {
              clearHistory();
              setHistory([]);
            }}
            onRemove={(id) => setHistory(removeFromHistory(id))}
            onOpenPolicy={openPolicy}
          />
        ) : null}
        {tab === "about" ? <AboutView /> : null}
      </main>

      <footer className="border-t border-white/8 px-4 py-8 sm:px-6">
        <div className="mx-auto max-w-7xl space-y-2 text-[11px] leading-relaxed text-white/35">
          <p>
            PolicyGuard is an independent offline tool. It is not affiliated with, endorsed by or
            connected to TikTok or ByteDance. The Community Guidelines text referenced here is the
            official public policy — always read it on tiktok.com before publishing.
          </p>
          <p>
            Automated analysis cannot determine context or intent. Treat the output as decision
            support, never as a moderation decision.
          </p>
        </div>
      </footer>
    </div>
  );
}
