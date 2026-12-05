import { getPolicy } from "@/data/guidelines";
import type { Finding, PolicyCategory, ScanKind, ScanResult, Signal, Verdict } from "@/lib/types";
import { VERDICT_META } from "@/lib/types";
import type { Strictness } from "@/lib/store";
import { GUIDELINE_META } from "@/data/guidelines";

export function makeFinding(input: {
  policyId: string;
  label: string;
  detail: string;
  severity?: Finding["severity"];
  confidence?: number;
  evidence?: string[];
  recommendation?: string;
  id?: string;
}): Finding {
  const policy = getPolicy(input.policyId);
  return {
    id: input.id ?? `${input.policyId}-${Math.random().toString(36).slice(2, 9)}`,
    policyId: input.policyId,
    sectionTitle: policy?.sectionTitle ?? "Community Guidelines",
    policyTitle: policy?.title ?? input.policyId,
    label: input.label,
    detail: input.detail,
    severity: input.severity ?? "advisory",
    confidence: Math.max(0, Math.min(1, input.confidence ?? 0.55)),
    evidence: input.evidence ?? [],
    recommendation: input.recommendation ?? "Review the surrounding context and the official policy before posting.",
    source: policy?.source ?? GUIDELINE_META.source,
  };
}

export function buildScanResult(input: {
  kind: ScanKind;
  title: string;
  subtitle?: string;
  findings: Finding[];
  signals: Signal[];
  notes: string[];
  strictness: Strictness;
  includeAdvisories: boolean;
}): ScanResult {
  const findings = input.findings.filter((item) => input.includeAdvisories || item.severity !== "advisory");
  const weights: Record<Finding["severity"], number> = {
    "not-allowed": 92,
    "age-restricted": 66,
    "fyf-ineligible": 48,
    label: 30,
    advisory: 18,
  };
  const strictnessAdjustment = input.strictness === "strict" ? 7 : input.strictness === "lenient" ? -7 : 0;
  const score = findings.length
    ? Math.max(1, Math.min(100, Math.round(Math.max(...findings.map((f) => weights[f.severity] * f.confidence)) + strictnessAdjustment)))
    : 0;
  const highest = findings.slice().sort((a, b) => weights[b.severity] - weights[a.severity])[0];
  let verdict: Verdict = "clear";
  if (highest?.severity === "not-allowed") verdict = "not-allowed";
  else if (highest?.severity === "age-restricted") verdict = "age-restricted";
  else if (highest?.severity === "fyf-ineligible") verdict = "fyf-ineligible";
  else if (highest?.severity === "label") verdict = "label-required";

  const grouped = new Map<string, { title: string; score: number }>();
  for (const finding of findings) {
    const existing = grouped.get(finding.policyId);
    const contribution = Math.round(weights[finding.severity] * finding.confidence);
    grouped.set(finding.policyId, {
      title: finding.policyTitle,
      score: Math.min(100, (existing?.score ?? 0) + contribution),
    });
  }
  const categories: PolicyCategory[] = Array.from(grouped, ([policyId, value]) => ({ policyId, ...value }))
    .sort((a, b) => b.score - a.score);

  return {
    id: typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    createdAt: new Date().toISOString(),
    kind: input.kind,
    title: input.title || "Untitled scan",
    subtitle: input.subtitle,
    score,
    verdict,
    findings,
    signals: input.signals,
    notes: input.notes,
    categories,
  };
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "Unknown size";
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let value = bytes / 1024;
  let index = 0;
  while (value >= 1024 && index < units.length - 1) { value /= 1024; index += 1; }
  return `${value.toFixed(value < 10 ? 1 : 0)} ${units[index]}`;
}

export function reportToMarkdown(result: ScanResult): string {
  const meta = VERDICT_META[result.verdict];
  return [
    `# PolicyGuard scan: ${result.title}`,
    ``,
    `- **Verdict:** ${meta.title}`,
    `- **Risk score:** ${result.score}/100`,
    `- **Type:** ${result.kind}`,
    `- **Scanned:** ${new Date(result.createdAt).toLocaleString()}`,
    result.subtitle ? `- **Details:** ${result.subtitle}` : "",
    ``,
    `> This automated local scan is informational only. It is not a moderation decision or a guarantee of compliance.`,
    ``,
    `## Findings`,
    ...(result.findings.length ? result.findings.map((f) => `### ${f.label}\n\n**${f.sectionTitle} → ${f.policyTitle}** (${f.severity}, ${Math.round(f.confidence * 100)}% confidence)\n\n${f.detail}\n\n${f.evidence.length ? `Evidence: ${f.evidence.join(", ")}\n\n` : ""} [Official guideline](${f.source})`) : ["No matching signals were found."]),
    ``,
    `## Notes`,
    ...(result.notes.length ? result.notes.map((note) => `- ${note}`) : ["- No additional notes."]),
  ].filter(Boolean).join("\n");
}

export function downloadText(filename: string, content: string, mime = "text/plain"): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}
