import { useEffect, useMemo, useState } from "react";
import {
  GUIDELINE_META,
  GUIDELINE_PRINCIPLES,
  GUIDELINE_SECTIONS,
  type PolicyRule,
} from "@/data/guidelines";
import { cn } from "@/utils/cn";
import { Card } from "@/components/ui";

interface Props {
  focusPolicyId?: string | null;
  onFocusHandled?: () => void;
  onTestPolicy?: (policy: PolicyRule) => void;
}

function highlight(text: string, query: string) {
  if (!query.trim()) return text;
  const terms = query
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (!terms.length) return text;
  const re = new RegExp(`(${terms.join("|")})`, "gi");
  return text.split(re).map((part, i) =>
    re.test(part) && i % 2 === 1 ? (
      <mark key={i} className="rounded bg-mint/25 px-0.5 text-mint">
        {part}
      </mark>
    ) : (
      <span key={i}>{part}</span>
    ),
  );
}

function RuleBadge({ children, tone }: { children: string; tone: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider",
        tone,
      )}
    >
      {children}
    </span>
  );
}

export default function GuidelinesBrowser({ focusPolicyId, onFocusHandled, onTestPolicy }: Props) {
  const [query, setQuery] = useState("");
  const [openPolicies, setOpenPolicies] = useState<Set<string>>(new Set());

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return GUIDELINE_SECTIONS.map((s) => ({ section: s, policies: s.policies }));
    const terms = q.split(/\s+/);
    return GUIDELINE_SECTIONS.map((section) => ({
      section,
      policies: section.policies.filter((p) => {
        const haystack = [
          p.title,
          p.summary,
          p.keywords.join(" "),
          p.notAllowed.join(" "),
          p.ageRestricted.join(" "),
          p.fyfIneligible.join(" "),
          p.labels.join(" "),
          p.exceptions.join(" "),
        ]
          .join(" ")
          .toLowerCase();
        return terms.every((t) => haystack.includes(t));
      }),
    })).filter((entry) => entry.policies.length > 0);
  }, [query]);

  const totalHits = results.reduce((acc, r) => acc + r.policies.length, 0);

  useEffect(() => {
    if (!focusPolicyId) return;
    setOpenPolicies((prev) => new Set(prev).add(focusPolicyId));
    onFocusHandled?.();
  }, [focusPolicyId, onFocusHandled]);

  const toggle = (id: string) => {
    setOpenPolicies((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[250px_minmax(0,1fr)]">
      <aside className="lg:sticky lg:top-24 lg:self-start">
        <Card className="p-4">
          <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.18em] text-white/45">
            Search the guidelines
          </label>
          <div className="relative">
            <svg
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/35"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g. harassment, nudity, scam…"
              className="w-full rounded-xl border border-white/10 bg-black/35 py-2.5 pl-9 pr-3 text-sm text-white placeholder:text-white/30 focus:border-mint/50 focus:outline-none"
            />
          </div>
          <p className="mt-2 text-[11px] text-white/40">
            {query ? `${totalHits} rules match` : `${GUIDELINE_SECTIONS.length} sections · offline copy`}
          </p>
          <nav className="mt-3 space-y-1">
            {GUIDELINE_SECTIONS.map((s) => (
              <a
                key={s.id}
                href={`#section-${s.id}`}
                className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-white/60 transition hover:bg-white/5 hover:text-white"
              >
                <span className="h-2 w-2 rounded-full" style={{ background: s.accent }} />
                <span className="flex-1 truncate">{s.title}</span>
                <span className="text-[10px] text-white/30">{s.policies.length}</span>
              </a>
            ))}
            <a
              href="#section-principles"
              className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-white/60 transition hover:bg-white/5 hover:text-white"
            >
              <span className="h-2 w-2 rounded-full bg-white/40" />
              <span className="flex-1 truncate">Community Principles</span>
              <span className="text-[10px] text-white/30">{GUIDELINE_PRINCIPLES.length}</span>
            </a>
          </nav>
        </Card>

        <Card className="mt-4 p-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/45">
            Source of truth
          </p>
          <p className="mt-2 text-xs leading-relaxed text-white/55">
            {GUIDELINE_META.title} — released {GUIDELINE_META.released}, effective{" "}
            {GUIDELINE_META.effective}.
          </p>
          <a
            href={GUIDELINE_META.source}
            target="_blank"
            rel="noreferrer"
            className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-2.5 py-1.5 text-[11px] font-medium text-white/70 transition hover:border-mint/40 hover:text-mint"
          >
            Read the official text ↗
          </a>
        </Card>
      </aside>

      <div className="space-y-6">
        {results.length === 0 ? (
          <Card className="p-8 text-center">
            <p className="text-sm text-white/60">No rule matches “{query}”.</p>
            <p className="mt-1 text-xs text-white/35">
              Try a broader term such as “nudity”, “scam”, “privacy” or “AI”.
            </p>
          </Card>
        ) : null}

        {results.map(({ section, policies }) => (
          <section key={section.id} id={`section-${section.id}`} className="scroll-mt-24">
            <div className="mb-3 flex items-center gap-3">
              <span className="h-6 w-1 rounded-full" style={{ background: section.accent }} />
              <div>
                <h3 className="text-lg font-semibold tracking-tight text-white">{section.title}</h3>
                <p className="text-xs text-white/45">{section.blurb}</p>
              </div>
            </div>

            <div className="space-y-2.5">
              {policies.map((policy) => {
                const isOpen = openPolicies.has(policy.id) || (focusPolicyId === policy.id && !query);
                return (
                  <Card key={policy.id} className="overflow-hidden">
                    <button
                      type="button"
                      onClick={() => toggle(policy.id)}
                      className="flex w-full items-start gap-3 p-4 text-left"
                    >
                      <span
                        className={cn(
                          "mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border text-[10px] transition",
                          isOpen ? "border-mint/50 bg-mint/15 text-mint" : "border-white/15 text-white/40",
                        )}
                      >
                        {isOpen ? "−" : "+"}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-white">
                            {highlight(policy.title, query)}
                          </span>
                          {policy.notAllowed.length ? (
                            <RuleBadge tone="border-rosepop/40 bg-rosepop/10 text-rosepop">
                              Not allowed
                            </RuleBadge>
                          ) : null}
                          {policy.ageRestricted.length ? (
                            <RuleBadge tone="border-ember/40 bg-ember/10 text-ember">18+</RuleBadge>
                          ) : null}
                          {policy.fyfIneligible.length ? (
                            <RuleBadge tone="border-amberpop/40 bg-amberpop/10 text-amberpop">
                              FYF ineligible
                            </RuleBadge>
                          ) : null}
                          {policy.labels.length ? (
                            <RuleBadge tone="border-mint/40 bg-mint/10 text-mint">Label</RuleBadge>
                          ) : null}
                        </span>
                        <span className="mt-1 block text-[13px] leading-relaxed text-white/55">
                          {highlight(policy.summary, query)}
                        </span>
                      </span>
                    </button>

                    {isOpen ? (
                      <div className="space-y-4 border-t border-white/8 px-4 py-4">
                        {policy.notAllowed.length ? (
                          <div>
                            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-rosepop">
                              Not allowed
                            </p>
                            <ul className="space-y-1.5">
                              {policy.notAllowed.map((item) => (
                                <li
                                  key={item}
                                  className="flex gap-2 text-[13px] leading-relaxed text-white/70"
                                >
                                  <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-rosepop/70" />
                                  {highlight(item, query)}
                                </li>
                              ))}
                            </ul>
                          </div>
                        ) : null}

                        {policy.ageRestricted.length ? (
                          <div>
                            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-ember">
                              Age-restricted (18+)
                            </p>
                            <ul className="space-y-1.5">
                              {policy.ageRestricted.map((item) => (
                                <li
                                  key={item}
                                  className="flex gap-2 text-[13px] leading-relaxed text-white/70"
                                >
                                  <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-ember/70" />
                                  {highlight(item, query)}
                                </li>
                              ))}
                            </ul>
                          </div>
                        ) : null}

                        {policy.fyfIneligible.length ? (
                          <div>
                            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-amberpop">
                              Not eligible for the For You feed
                            </p>
                            <ul className="space-y-1.5">
                              {policy.fyfIneligible.map((item) => (
                                <li
                                  key={item}
                                  className="flex gap-2 text-[13px] leading-relaxed text-white/70"
                                >
                                  <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-amberpop/70" />
                                  {highlight(item, query)}
                                </li>
                              ))}
                            </ul>
                          </div>
                        ) : null}

                        {policy.labels.length ? (
                          <div>
                            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-mint">
                              Labels required
                            </p>
                            <ul className="space-y-1.5">
                              {policy.labels.map((item) => (
                                <li
                                  key={item}
                                  className="flex gap-2 text-[13px] leading-relaxed text-white/70"
                                >
                                  <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-mint/70" />
                                  {highlight(item, query)}
                                </li>
                              ))}
                            </ul>
                          </div>
                        ) : null}

                        {policy.exceptions.length ? (
                          <div>
                            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-white/45">
                              Exceptions & context
                            </p>
                            <ul className="space-y-1.5">
                              {policy.exceptions.map((item) => (
                                <li
                                  key={item}
                                  className="flex gap-2 text-[13px] leading-relaxed text-white/60"
                                >
                                  <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-white/35" />
                                  {highlight(item, query)}
                                </li>
                              ))}
                            </ul>
                          </div>
                        ) : null}

                        {policy.enforcement.length ? (
                          <div>
                            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-white/45">
                              Enforcement
                            </p>
                            <ul className="space-y-1.5">
                              {policy.enforcement.map((item) => (
                                <li
                                  key={item}
                                  className="flex gap-2 text-[13px] leading-relaxed text-white/60"
                                >
                                  <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-white/35" />
                                  {highlight(item, query)}
                                </li>
                              ))}
                            </ul>
                          </div>
                        ) : null}

                        <div className="flex flex-wrap items-center gap-2 border-t border-white/6 pt-3">
                          <a
                            href={policy.source}
                            target="_blank"
                            rel="noreferrer"
                            className="rounded-lg border border-white/10 px-2.5 py-1.5 text-[11px] font-medium text-white/70 transition hover:border-mint/40 hover:text-mint"
                          >
                            Official source ↗
                          </a>
                          {onTestPolicy ? (
                            <button
                              type="button"
                              onClick={() => onTestPolicy(policy)}
                              className="rounded-lg border border-mint/30 bg-mint/10 px-2.5 py-1.5 text-[11px] font-medium text-mint transition hover:bg-mint/20"
                            >
                              Test this rule in the scanner →
                            </button>
                          ) : null}
                        </div>
                      </div>
                    ) : null}
                  </Card>
                );
              })}
            </div>
          </section>
        ))}

        <section id="section-principles" className="scroll-mt-24">
          <div className="mb-3 flex items-center gap-3">
            <span className="h-6 w-1 rounded-full bg-white/40" />
            <div>
              <h3 className="text-lg font-semibold tracking-tight text-white">Community Principles</h3>
              <p className="text-xs text-white/45">
                The eight principles that guide how the rules are written and enforced.
              </p>
            </div>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {GUIDELINE_PRINCIPLES.map((p, i) => (
              <Card key={p.id} className="p-4">
                <p className="font-mono text-[10px] text-mint/70">{String(i + 1).padStart(2, "0")}</p>
                <p className="mt-1 text-sm font-semibold text-white">{p.title}</p>
                <p className="mt-1.5 text-[13px] leading-relaxed text-white/55">{p.body}</p>
              </Card>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
