import type { ReactNode } from "react";
import { cn } from "@/utils/cn";
import type { Finding, RuleSeverity, Verdict } from "@/lib/types";
import { VERDICT_META } from "@/lib/types";

export function Card({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("glass rounded-2xl shadow-[0_18px_50px_-28px_rgba(0,0,0,0.9)]", className)}>
      {children}
    </div>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  right,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  right?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        {eyebrow ? (
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.22em] text-mint/80">
            {eyebrow}
          </p>
        ) : null}
        <h2 className="text-xl font-semibold tracking-tight text-white sm:text-2xl">{title}</h2>
        {description ? (
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-white/55">{description}</p>
        ) : null}
      </div>
      {right}
    </div>
  );
}

const SEVERITY_STYLE: Record<RuleSeverity, { label: string; cls: string; dot: string }> = {
  "not-allowed": {
    label: "Potential violation signal",
    cls: "border-rosepop/40 bg-rosepop/12 text-rosepop",
    dot: "bg-rosepop",
  },
  "age-restricted": {
    label: "18+ only",
    cls: "border-ember/40 bg-ember/12 text-ember",
    dot: "bg-ember",
  },
  "fyf-ineligible": {
    label: "FYF ineligible",
    cls: "border-amberpop/40 bg-amberpop/12 text-amberpop",
    dot: "bg-amberpop",
  },
  label: {
    label: "Label required",
    cls: "border-mint/40 bg-mint/12 text-mint",
    dot: "bg-mint",
  },
  advisory: {
    label: "Advisory",
    cls: "border-white/15 bg-white/5 text-white/60",
    dot: "bg-white/45",
  },
};

export function SeverityPill({
  severity,
  className,
}: {
  severity: RuleSeverity;
  className?: string;
}) {
  const style = SEVERITY_STYLE[severity];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide",
        style.cls,
        className,
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", style.dot)} />
      {style.label}
    </span>
  );
}

export function VerdictBadge({ verdict, className }: { verdict: Verdict; className?: string }) {
  const meta = VERDICT_META[verdict];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide",
        className,
      )}
      style={{ background: `${meta.tone}22`, color: meta.tone, border: `1px solid ${meta.tone}55` }}
    >
      {meta.short}
    </span>
  );
}

export function ProgressBar({
  value,
  tone = "#25f4ee",
  className,
}: {
  value: number;
  tone?: string;
  className?: string;
}) {
  return (
    <div className={cn("h-1.5 w-full overflow-hidden rounded-full bg-white/8", className)}>
      <div
        className="h-full rounded-full transition-all duration-500"
        style={{ width: `${Math.max(0, Math.min(100, value))}%`, background: tone }}
      />
    </div>
  );
}

export function RiskGauge({ score, tone }: { score: number; tone: string }) {
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - Math.max(0, Math.min(100, score)) / 100);
  return (
    <div className="relative h-[136px] w-[136px] shrink-0">
      <svg viewBox="0 0 136 136" className="h-full w-full -rotate-90">
        <circle
          cx="68"
          cy="68"
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth="11"
        />
        <circle
          cx="68"
          cy="68"
          r={radius}
          fill="none"
          stroke={tone}
          strokeWidth="11"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 700ms cubic-bezier(.22,1,.36,1)" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-3xl font-bold tabular-nums text-white">{score}</span>
        <span className="text-[10px] uppercase tracking-[0.2em] text-white/40">risk</span>
      </div>
    </div>
  );
}

export function ConfidenceBar({ value }: { value: number }) {
  const pct = Math.round(value * 100);
  const tone = pct >= 70 ? "#fe2c55" : pct >= 45 ? "#ff8a3d" : pct >= 25 ? "#f5d90a" : "#3ddc84";
  return (
    <div className="flex items-center gap-2">
      <div className="h-1 w-16 overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: tone }} />
      </div>
      <span className="font-mono text-[11px] tabular-nums text-white/50">{pct}%</span>
    </div>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  description?: string;
}) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4 rounded-xl border border-white/8 bg-white/3 p-3 transition hover:border-white/15">
      <span>
        <span className="block text-sm font-medium text-white/90">{label}</span>
        {description ? (
          <span className="mt-0.5 block text-xs leading-relaxed text-white/45">{description}</span>
        ) : null}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative h-6 w-11 shrink-0 rounded-full border transition",
          checked ? "border-mint/50 bg-mint/25" : "border-white/12 bg-white/8",
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 h-4.5 w-4.5 rounded-full transition-all",
            checked ? "left-[22px] bg-mint" : "left-0.5 bg-white/55",
          )}
          style={{ height: 18, width: 18 }}
        />
      </button>
    </label>
  );
}

export function FindingRow({
  finding,
  onOpenPolicy,
}: {
  finding: Finding;
  onOpenPolicy?: (policyId: string) => void;
}) {
  return (
    <div className="glass-soft rounded-xl p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <SeverityPill severity={finding.severity} />
          <span className="text-sm font-semibold text-white">{finding.label}</span>
        </div>
        <ConfidenceBar value={finding.confidence} />
      </div>
      <p className="mt-2 text-sm leading-relaxed text-white/65">{finding.detail}</p>
      {finding.evidence.length ? (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {finding.evidence.map((e, i) => (
            <span
              key={`${e}-${i}`}
              className="rounded-md border border-white/10 bg-black/30 px-2 py-0.5 font-mono text-[11px] text-white/60"
            >
              {e}
            </span>
          ))}
        </div>
      ) : null}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/6 pt-3">
        <p className="text-xs text-white/50">
          <span className="text-white/35">{finding.sectionTitle} → </span>
          {finding.policyTitle}
        </p>
        <div className="flex items-center gap-2">
          {onOpenPolicy ? (
            <button
              type="button"
              onClick={() => onOpenPolicy(finding.policyId)}
              className="rounded-lg border border-white/10 px-2.5 py-1 text-[11px] font-medium text-white/70 transition hover:border-mint/40 hover:text-mint"
            >
              View rule
            </button>
          ) : null}
          <a
            href={finding.source}
            target="_blank"
            rel="noreferrer"
            className="rounded-lg border border-white/10 px-2.5 py-1 text-[11px] font-medium text-white/70 transition hover:border-white/30"
          >
            Official source ↗
          </a>
        </div>
      </div>
      <p className="mt-2 text-xs leading-relaxed text-mint/80">→ {finding.recommendation}</p>
    </div>
  );
}
