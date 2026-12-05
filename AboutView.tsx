import { GUARD_MODEL_CARD } from "@/lib/ai";
import { ALL_POLICIES, GUIDELINE_META, GUIDELINE_SECTIONS, GUIDELINE_PRINCIPLES } from "@/data/guidelines";
import { RULE_DEFINITIONS } from "@/data/rules";
import { Card, SectionHeading } from "@/components/ui";

const ARCHITECTURE = [
  {
    title: "1 · Corpus",
    body: "Every section of the Community Guidelines — Safety & Civility, Mental & Behavioral Health, Sensitive & Mature Themes, Integrity & Authenticity, Regulated & Commercial Activities, Privacy & Security, plus moderation, enforcement and the eight community principles — is embedded in the bundle and searchable offline.",
  },
  {
    title: "2 · Classifiers",
    body: "A weighted policy lexicon, a set of high-precision personal-data detectors, link heuristics and a computer-vision pass over sampled video frames. Each signal maps back to a named guideline rule.",
  },
  {
    title: "3 · Verdict",
    body: "Findings are weighted by severity and confidence, then rolled into one decision: remove, age-restrict, FYF-ineligible, label-required, or clear — with the reasoning and the official source for every match.",
  },
];

export default function AboutView() {
  const totalRules = ALL_POLICIES.reduce(
    (acc, p) =>
      acc +
      p.notAllowed.length +
      p.ageRestricted.length +
      p.fyfIneligible.length +
      p.labels.length,
    0,
  );

  return (
    <div className="space-y-6">
      <Card className="overflow-hidden p-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-mint/80">
          PolicyGuard · offline compliance scanner
        </p>
        <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
          Check a post against the <span className="grad-text">whole Community Guidelines</span> before
          you publish it.
        </h2>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-white/60">
          PolicyGuard ships the official TikTok Community Guidelines ({GUIDELINE_META.released}, effective{" "}
          {GUIDELINE_META.effective}) inside the app. It runs two inference paths on your machine —
          a deterministic policy classifier and, when the browser exposes one, an on-device language
          model — and returns an explainable verdict with the rule behind every finding. No upload, no
          account, no network call.
        </p>
        <div className="mt-5 grid gap-3 sm:grid-cols-4">
          {[
            { label: "Guideline sections", value: GUIDELINE_SECTIONS.length },
            { label: "Named policies", value: ALL_POLICIES.length },
            { label: "Enforceable rules", value: totalRules },
            { label: "Classifier patterns", value: RULE_DEFINITIONS.length },
          ].map((stat) => (
            <div key={stat.label} className="rounded-xl border border-white/8 bg-white/3 p-3">
              <p className="text-2xl font-bold tabular-nums text-white">{stat.value}</p>
              <p className="mt-0.5 text-[11px] uppercase tracking-wider text-white/45">{stat.label}</p>
            </div>
          ))}
        </div>
      </Card>

      <div>
        <SectionHeading eyebrow="How it works" title="Architecture" />
        <div className="grid gap-3 md:grid-cols-3">
          {ARCHITECTURE.map((step) => (
            <Card key={step.title} className="p-5">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-mint">{step.title}</p>
              <p className="mt-2 text-[13px] leading-relaxed text-white/60">{step.body}</p>
            </Card>
          ))}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <SectionHeading eyebrow="Model card" title={GUARD_MODEL_CARD.name} />
          <dl className="space-y-2 text-[13px]">
            {[
              ["Type", GUARD_MODEL_CARD.kind],
              ["Parameters", GUARD_MODEL_CARD.parameters],
              ["Training data", GUARD_MODEL_CARD.training],
              ["Runtime", GUARD_MODEL_CARD.runtime],
              ["Community principles", `${GUIDELINE_PRINCIPLES.length} principles encoded in the corpus`],
            ].map(([k, v]) => (
              <div key={k} className="flex flex-col gap-0.5 border-b border-white/6 pb-2 sm:flex-row sm:gap-4">
                <dt className="w-40 shrink-0 text-white/45">{k}</dt>
                <dd className="text-white/75">{v}</dd>
              </div>
            ))}
          </dl>
        </Card>

        <Card className="p-5">
          <SectionHeading eyebrow="Boundaries" title="What this cannot do" />
          <ul className="space-y-2.5">
            {[
              "It cannot read intent. A phrase can be news, education, irony or a threat — always judge the context yourself.",
              "Visual heuristics are proxies. Skin-tone, darkness and colourfulness measurements are screening tools, not proofs of nudity or gore.",
              "It does not detect copyright infringement, deepfake artefacts inside pixels, or whether a voice was cloned.",
              "Link and video-link scans never watch the video. For YouTube and Twitch the most it can read is the public title, creator name and one thumbnail.",
              "Regional rules differ. TikTok applies these guidelines differently depending on the country and its cultural context.",
              "It is not affiliated with TikTok or ByteDance and it is not a moderation decision. Always verify against the official text.",
            ].map((item) => (
              <li key={item} className="flex gap-2 text-[13px] leading-relaxed text-white/60">
                <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-ember/70" />
                {item}
              </li>
            ))}
          </ul>
          <a
            href={GUIDELINE_META.source}
            target="_blank"
            rel="noreferrer"
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-mint/30 bg-mint/10 px-3 py-1.5 text-[11px] font-medium text-mint transition hover:bg-mint/20"
          >
            Open the official Community Guidelines ↗
          </a>
        </Card>
      </div>

      <Card className="p-5">
        <SectionHeading
          eyebrow="Privacy"
          title="What leaves this device"
          description="The service worker caches the app shell so it keeps working with no connection."
        />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { t: "Your media", d: "Videos are decoded with the browser's own media pipeline and measured on a canvas. No upload endpoint exists." },
            { t: "Your text", d: "Captions and transcripts are matched against an embedded lexicon. Nothing is transmitted." },
            { t: "Your history", d: "Scan results live in localStorage on this device and can be cleared at any time." },
            { t: "The one exception", d: "Fetching YouTube or Twitch info issues a single GET for public oEmbed metadata. It is opt-in, shown as online, and never carries your video or account." },
          ].map((item) => (
            <div key={item.t} className="rounded-xl border border-white/8 bg-white/3 p-4">
              <p className="text-sm font-semibold text-white">{item.t}</p>
              <p className="mt-1 text-[12px] leading-relaxed text-white/55">{item.d}</p>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
