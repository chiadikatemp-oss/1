export type RuleSeverity = "not-allowed" | "age-restricted" | "fyf-ineligible" | "label" | "advisory";
export type Verdict = "not-allowed" | "age-restricted" | "fyf-ineligible" | "label-required" | "clear";
export type ScanKind = "video" | "video-link" | "link" | "text";
export type SignalTone = "bad" | "warn" | "good" | "neutral";

export interface Finding {
  id: string;
  policyId: string;
  sectionTitle: string;
  policyTitle: string;
  label: string;
  detail: string;
  severity: RuleSeverity;
  confidence: number;
  evidence: string[];
  recommendation: string;
  source: string;
  weight?: number;
}

export interface Signal {
  id: string;
  label: string;
  value: string;
  note?: string;
  tone: SignalTone;
}

export interface PolicyCategory {
  policyId: string;
  title: string;
  score: number;
}

export interface ScanResult {
  id: string;
  createdAt: string;
  kind: ScanKind;
  title: string;
  subtitle?: string;
  score: number;
  verdict: Verdict;
  findings: Finding[];
  signals: Signal[];
  notes: string[];
  categories: PolicyCategory[];
}

export const VERDICT_META: Record<Verdict, { title: string; short: string; description: string; tone: string }> = {
  "not-allowed": {
    title: "Potential policy concern",
    short: "Review",
    description: "A local phrase or link pattern matched a potentially serious topic. This is not a confirmed violation; check the full context and official rule.",
    tone: "#fe2c55",
  },
  "age-restricted": {
    title: "Possible age restriction",
    short: "Age review",
    description: "A local signal may relate to mature content. The app does not inspect video meaning or determine age suitability.",
    tone: "#ff8a3d",
  },
  "fyf-ineligible": {
    title: "Possible recommendation concern",
    short: "Recommendation",
    description: "A local signal may relate to recommendation eligibility. This is not a prediction of platform ranking.",
    tone: "#f5d90a",
  },
  "label-required": {
    title: "Possible disclosure reminder",
    short: "Disclosure",
    description: "A disclosure or context label may be worth checking against the official policy.",
    tone: "#25f4ee",
  },
  clear: {
    title: "No local matches",
    short: "No match",
    description: "The limited local checks found no matching signal. This is not a guarantee of compliance.",
    tone: "#3ddc84",
  },
};
