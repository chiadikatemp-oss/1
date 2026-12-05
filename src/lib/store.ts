import type { ScanResult } from "@/lib/types";

export type Strictness = "lenient" | "standard" | "strict";
export interface Settings {
  strictness: Strictness;
  includeAdvisories: boolean;
  autoSave: boolean;
  useBrowserModel: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  strictness: "standard",
  includeAdvisories: true,
  autoSave: true,
  useBrowserModel: true,
};

const HISTORY_KEY = "policyguard.history.v1";
const SETTINGS_KEY = "policyguard.settings.v1";
const HISTORY_LIMIT = 40;

function getStorage(): Storage | null {
  try { return typeof localStorage === "undefined" ? null : localStorage; }
  catch { return null; }
}

export function loadSettings(): Settings {
  const raw = getStorage()?.getItem(SETTINGS_KEY);
  if (!raw) return DEFAULT_SETTINGS;
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object" || Array.isArray(value)) return DEFAULT_SETTINGS;
    const saved = value as Partial<Settings>;
    return {
      strictness: saved.strictness === "lenient" || saved.strictness === "strict" ? saved.strictness : "standard",
      includeAdvisories: typeof saved.includeAdvisories === "boolean" ? saved.includeAdvisories : DEFAULT_SETTINGS.includeAdvisories,
      autoSave: typeof saved.autoSave === "boolean" ? saved.autoSave : DEFAULT_SETTINGS.autoSave,
      useBrowserModel: typeof saved.useBrowserModel === "boolean" ? saved.useBrowserModel : DEFAULT_SETTINGS.useBrowserModel,
    };
  } catch { return DEFAULT_SETTINGS; }
}

export function saveSettings(settings: Settings): void {
  try { getStorage()?.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch { /* storage can be disabled */ }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isScanResult(value: unknown): value is ScanResult {
  if (!isRecord(value)) return false;
  const validKinds = ["video", "video-link", "link", "text"];
  const validVerdicts = ["not-allowed", "age-restricted", "fyf-ineligible", "label-required", "clear"];
  if (typeof value.id !== "string" || typeof value.createdAt !== "string" || !validKinds.includes(String(value.kind))) return false;
  if (typeof value.title !== "string" || typeof value.score !== "number" || !validVerdicts.includes(String(value.verdict))) return false;
  if (!Array.isArray(value.findings) || !Array.isArray(value.signals) || !Array.isArray(value.notes) || !Array.isArray(value.categories)) return false;
  const validSeverities = ["not-allowed", "age-restricted", "fyf-ineligible", "label", "advisory"];
  const findingsValid = value.findings.every((item) => isRecord(item)
    && typeof item.id === "string" && typeof item.policyId === "string"
    && typeof item.label === "string" && typeof item.detail === "string"
    && validSeverities.includes(String(item.severity)));
  const signalsValid = value.signals.every((item) => isRecord(item)
    && typeof item.id === "string" && typeof item.label === "string" && typeof item.value === "string");
  const categoriesValid = value.categories.every((item) => isRecord(item)
    && typeof item.policyId === "string" && typeof item.title === "string" && typeof item.score === "number");
  return findingsValid && signalsValid && categoriesValid && value.notes.every((note) => typeof note === "string");
}

export function loadHistory(): ScanResult[] {
  const raw = getStorage()?.getItem(HISTORY_KEY);
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) ? value.filter(isScanResult).slice(0, HISTORY_LIMIT) : [];
  } catch { return []; }
}

function persistHistory(items: ScanResult[]): void {
  try { getStorage()?.setItem(HISTORY_KEY, JSON.stringify(items.slice(0, HISTORY_LIMIT))); } catch { /* keep the app usable when storage is full */ }
}

export function addToHistory(result: ScanResult): ScanResult[] {
  const items = [result, ...loadHistory().filter((item) => item.id !== result.id)].slice(0, HISTORY_LIMIT);
  persistHistory(items);
  return items;
}

export function removeFromHistory(id: string): ScanResult[] {
  const items = loadHistory().filter((item) => item.id !== id);
  persistHistory(items);
  return items;
}

export function clearHistory(): void {
  try { getStorage()?.removeItem(HISTORY_KEY); } catch { /* ignore */ }
}
