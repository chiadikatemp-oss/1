import { useState } from "react";
import type { AiEngineInfo, AiReviewOutcome } from "@/lib/ai";
import { downloadText, reportToMarkdown } from "@/lib/analyze";
import type { ScanResult } from "@/lib/types";
import { VERDICT_META } from "@/lib/types";
import { Card, FindingRow, ProgressBar, RiskGauge, SectionHeading } from "@/components/ui";
import { cn } from "@/utils/cn";

interface Props {
  result: ScanResult;
  aiInfo: AiEngineInfo;
  aiOutcome: AiReviewOutcome | null;
  aiLoading: boolean;
  onAiReview: () => void;
  onOpenPolicy: (policyId: string) => void;
}

export default function ResultPanel({
  result,
  aiInfo,
  aiOutcome,
  aiLoading,
  onAiReview,
  onOpenPolicy,
}: Props) {
  const [copied, setCopied] = useState(false);
  const meta = VERDICT_META[result.verdict];
  const tone = meta.tone;

  const copySummary = async () => {
    try {
      await navigator.clipboard.writeText(reportToMarkdown(result));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card className="overflow-hidden">
        <div
          className="h-1 w-full"
          style={{ background: `linear-gradient(90deg, ${tone}, transparent)` }}
        />
        <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center">
          <RiskGauge score={result.score} tone={tone} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide"
                style={{ background: `${tone}22`, color: tone, border: `1px solid ${tone}55` }}
              >
                {meta.title}
              </span>
              <span className="text-xs text-white/40">
                {result.kind.toUpperCase()} · {new Date(result.createdAt).toLocaleString()}
              </span>
            </div>
            <h3 className="mt-2 text-lg font-semibold leading-snug text-white">{result.title}</h3>
            {result.subtitle ? (
              <p className="mt-1 text-[13px] leading-relaxed text-white/50">{result.subtitle}</p>
            ) : null}
            <p className="mt-2 text-[13px] leading-relaxed text-white/60">{meta.description}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  downloadText(
                    `policyguard-${result.kind}-${result.id}.md`,
                    reportToMarkdown(result),
                    "text/markdown",
                  )
                }
                className="rounded-lg border border-white/12 bg-white/5 px-3 py-1.5 text-[11px] font-medium text-white/80 transition hover:border-mint/40 hover:text-mint"
              >
                Export report (.md)
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadText(
                    `policyguard-${result.kind}-${result.id}.json`,
                    JSON.stringify(result, null, 2),
                    "application/json",
                  )
                }
                className="rounded-lg border border-white/12 bg-white/5 px-3 py-1.5 text-[11px] font-medium text-white/80 transition hover:border-white/30"
              >
                Export JSON
              </button>
              <button
                type="button"
                onClick={copySummary}
                className="rounded-lg border border-white/12 bg-white/5 px-3 py-1.5 text-[11px] font-medium text-white/80 transition hover:border-white/30"
              >
                {copied ? "Copied ✓" : "Copy summary"}
              </button>
            </div>
          </div>
        </div>
      </Card>

      {result.categories.length ? (
        <Card className="p-5">
          <SectionHeading
            eyebrow="Risk distribution"
            title="Which policies are triggered"
            description="Each bar is the weighted contribution of the findings for that guideline area."
          />
          <div className="space-y-2.5">
            {result.categories.map((c) => (
              <div key={c.policyId}>
                <div className="mb-1 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onOpenPolicy(c.policyId)}
                    className="truncate text-left text-[13px] text-white/75 transition hover:text-mint"
                  >
                    {c.title}
                  </button>
                  <span className="font-mono text-[11px] tabular-nums text-white/45">
                    {c.score}
                  </span>
                </div>
                <ProgressBar
                  value={c.score}
                  tone={c.score > 55 ? "#fe2c55" : c.score > 30 ? "#ff8a3d" : "#f5d90a"}
                />
              </div>
            ))}
          </div>
        </Card>
      ) : null}

      <Card className="p-5">
        <SectionHeading
          eyebrow={`${result.findings.length} finding${result.findings.length === 1 ? "" : "s"}`}
          title="Rule matches"
          description="Each match points to a related policy topic. These heuristic matches are not verbatim rules or authoritative moderation outcomes."
        />
        {result.findings.length === 0 ? (
          <p className="rounded-xl border border-lime/25 bg-lime/8 p-4 text-sm text-lime/90">
            No rule matched the signals that could be measured offline. That is not a guarantee of
            compliance — re-read the official guidelines before posting.
          </p>
        ) : (
          <div className="space-y-2.5">
            {result.findings.map((f) => (
              <FindingRow key={f.id} finding={f} onOpenPolicy={onOpenPolicy} />
            ))}
          </div>
        )}
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <SectionHeading eyebrow="Measurements" title="Signals captured on device" />
          <div className="grid grid-cols-2 gap-2">
            {result.signals.map((s) => (
              <div
                key={s.id}
                className={cn(
                  "rounded-xl border p-3",
                  s.tone === "bad"
                    ? "border-rosepop/30 bg-rosepop/8"
                    : s.tone === "warn"
                      ? "border-ember/25 bg-ember/8"
                      : s.tone === "good"
                        ? "border-lime/25 bg-lime/8"
                        : "border-white/8 bg-white/3",
                )}
              >
                <p className="text-[10px] uppercase tracking-wider text-white/45">{s.label}</p>
                <p className="mt-0.5 truncate text-sm font-semibold text-white">{s.value}</p>
                {s.note ? (
                  <p className="mt-0.5 text-[11px] leading-snug text-white/45">{s.note}</p>
                ) : null}
              </div>
            ))}
          </div>
        </Card>

        <div className="space-y-4">
          <Card className="p-5">
            <SectionHeading
              eyebrow="Optional model"
              title="On-device review unavailable"
              description={aiInfo.detail}
            />
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onAiReview}
                disabled={aiLoading || aiInfo.status === "unavailable"}
                className={cn(
                  "rounded-lg border px-3 py-1.5 text-[11px] font-medium transition",
                  aiInfo.status === "unavailable"
                    ? "cursor-not-allowed border-white/10 text-white/30"
                    : "border-mint/40 bg-mint/10 text-mint hover:bg-mint/20",
                )}
              >
                {aiLoading ? "Reviewing on device…" : "Run on-device model review"}
              </button>
              <span className="text-[11px] text-white/40">
                {aiInfo.status === "available"
                  ? "Model: ready"
                  : aiInfo.status === "downloadable"
                    ? "Model: downloadable by the browser"
                    : "Model: not included in this build"}
              </span>
            </div>
            {aiOutcome?.ok ? (
              <div className="mt-3 space-y-2">
                {aiOutcome.summary ? (
                  <p className="text-[13px] leading-relaxed text-white/70">{aiOutcome.summary}</p>
                ) : null}
                {aiOutcome.findings.map((f) => (
                  <div key={f.id} className="rounded-xl border border-white/8 bg-white/3 p-3">
                    <p className="text-[13px] font-semibold text-white">{f.label}</p>
                    <p className="mt-1 text-[12px] leading-relaxed text-white/55">{f.detail}</p>
                    <p className="mt-1 text-[11px] text-mint/70">
                      {f.sectionTitle} → {f.policyTitle}
                    </p>
                  </div>
                ))}
              </div>
            ) : null}
            {aiOutcome && !aiOutcome.ok ? (
              <p className="mt-3 rounded-lg border border-ember/25 bg-ember/8 p-3 text-[12px] text-ember/90">
                {aiOutcome.error}
              </p>
            ) : null}
          </Card>

          {result.notes.length ? (
            <Card className="p-5">
              <SectionHeading eyebrow="Caveats" title="Notes" />
              <ul className="space-y-2">
                {result.notes.map((n) => (
                  <li key={n} className="flex gap-2 text-[12px] leading-relaxed text-white/55">
                    <span className="mt-[6px] h-1 w-1 shrink-0 rounded-full bg-white/40" />
                    {n}
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}
