import type { Finding, ScanKind } from "@/lib/types";

export interface AiEngineInfo {
  id: string;
  name: string;
  status: "checking" | "available" | "downloadable" | "unavailable";
  detail: string;
}
export interface AiReviewInput {
  kind: ScanKind;
  title: string;
  caption: string;
  hashtags: string;
  transcript: string;
  url?: string;
  videoSummary: string[];
}
export type AiReviewOutcome =
  | { ok: true; summary: string; findings: Array<Pick<Finding, "id" | "label" | "detail" | "sectionTitle" | "policyTitle">> }
  | { ok: false; error: string };

export const GUARD_MODEL_CARD = {
  name: "PolicyGuard local rule checks",
  kind: "Deterministic phrase and metadata heuristics",
  parameters: "No machine-learning weights",
  training: "Hand-authored patterns; not a trained model",
  runtime: "JavaScript in the app",
};

export async function detectBrowserModel(): Promise<AiEngineInfo> {
  return {
    id: "browser-llm",
    name: "Browser on-device model",
    status: "unavailable",
    detail: "No on-device language model adapter is included in this build. The local phrase and link checks remain available.",
  };
}

export async function runOnDeviceReview(_input: AiReviewInput): Promise<AiReviewOutcome> {
  return { ok: false, error: "No supported browser on-device language model is configured. The deterministic local checks are available instead." };
}
