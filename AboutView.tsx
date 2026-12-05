import { GUARD_MODEL_CARD } from "@/lib/ai";
import { ALL_POLICIES, GUIDELINE_META, GUIDELINE_SECTIONS, GUIDELINE_PRINCIPLES } from "@/data/guidelines";
import { RULE_DEFINITIONS } from "@/data/rules";
import { Card, SectionHeading } from "@/components/ui";

const ARCHITECTURE = [
  {
    title: "1 · Corpus",
    body: "A compact set of locally stored topic summaries and examples is searchable offline. It is not the full official Community Guidelines and should be checked against the linked source.",
  },
  {
    title: "2 · Local checks",
    body: "Small phrase-pattern checks, URL parsing and basic local video measurements. These are heuristics, not trained classifiers or content recognition, and can miss violations or flag harmless material.",
  },
  {
    title: "3 · Verdict",
    body: "A rough signal score groups possible matches into a result with caveats and links to the official source. It is not an enforcement decision or a prediction of TikTok moderation.",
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
          Review a post with <span className="grad-text">local policy heuristics</span> before
          you publish it.
        </h2>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-white/60">
          PolicyGuard includes a small, locally bundled set of policy summaries and heuristic checks. It does not contain the full official TikTok Community Guidelines, and it does not include a trained AI model. Text and local video checks run on this device; optional public video metadata fetching is an online request. The summaries are not versioned or authoritative—review the current linked source before making decisions.
        </p>
        <div className="mt-5 grid gap-3 sm:grid-cols-4">
          {[
            { label: "Topic groups", value: GUIDELINE_SECTIONS.length },
            { label: "Policy summaries", value: ALL_POLICIES.length },
            { label: "Reference notes", value: totalRules },
            { label: "Pattern families", value: RULE_DEFINITIONS.length },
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

      <Card className="border-mint/20 bg-mint/[0.04] p-5">
        <SectionHeading
          eyebrow="Installable web app"
          title="Use PolicyGuard offline"
          description="Open this app once while online to cache its app shell, then install it from the browser menu or use the Install app button when available. After installation, the scanner, bundled summaries, and saved history work offline."
        />
        <p className="text-[12px] leading-relaxed text-white/50">
          Offline scans never fetch platform metadata or video content. Metadata and thumbnail requests only happen if you explicitly choose the online metadata action while connected. The external official-guidelines link requires internet access.
        </p>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <SectionHeading eyebrow="Model card" title={GUARD_MODEL_CARD.name} />
          <dl className="space-y-2 text-[13px]">
            {[
              ["Type", GUARD_MODEL_CARD.kind],
              ["Parameters", GUARD_MODEL_CARD.parameters],
              ["Training data", GUARD_MODEL_CARD.training],
              ["Runtime", GUARD_MODEL_CARD.runtime],
              ["Reference principles", `${GUIDELINE_PRINCIPLES.length} general summaries`],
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
              "Video checks only measure duration, frame dimensions and average brightness. They do not interpret the visual content or inspect audio.",
              "It does not detect copyright infringement, deepfake artefacts inside pixels, or whether a voice was cloned.",
              "Link and video-link scans never watch the video. If a provider permits it, the app may read public title/creator metadata and a thumbnail; it also checks any caption or transcript you supply.",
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
          description="The installed web app and desktop bundle run locally. Public metadata and thumbnail fetching are optional and need an internet connection."
        />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { t: "Your media", d: "Videos are decoded with the browser's own media pipeline and measured on a canvas. No upload endpoint exists." },
            { t: "Your text", d: "Captions and any transcript you paste are checked locally with phrase patterns; their raw text is not sent to a server." },
            { t: "Your history", d: "Scan results live in localStorage on this device and can be cleared at any time." },
            { t: "Optional online request", d: "The video URL is sent to its platform's public metadata endpoint when you opt in. CORS may block it. Local video, caption and account data are not uploaded." },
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
