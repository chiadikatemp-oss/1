import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { buildScanResult, formatBytes } from "@/lib/analyze";
import { analyseUrl } from "@/lib/urlScan";
import { redactContactDetails, scanText } from "@/lib/textScan";
import { analyseVideoFile } from "@/lib/videoScan";
import {
  analyseThumbnail,
  buildPlatformSignals,
  detectPlatformVideo,
  fetchVideoMeta,
  platformNotes,
  type FetchOutcome,
  type PlatformVideoRef,
  type ThumbnailAnalysis,
  type VideoMeta,
} from "@/lib/platformScan";
import { runOnDeviceReview, type AiEngineInfo, type AiReviewOutcome } from "@/lib/ai";
import type { Settings } from "@/lib/store";
import type { ScanResult } from "@/lib/types";
import { Card, ProgressBar, SectionHeading } from "@/components/ui";
import ResultPanel from "@/components/ResultPanel";
import { cn } from "@/utils/cn";

export type Mode = "video" | "platform" | "link" | "text";

interface Props {
  settings: Settings;
  aiInfo: AiEngineInfo;
  onResult: (result: ScanResult) => void;
  onOpenPolicy: (policyId: string) => void;
  prefill: { caption?: string; hashtags?: string } | null;
  initialMode?: Mode;
}

const PLATFORM_EXAMPLES: { label: string; url: string }[] = [
  { label: "YouTube video", url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" },
  { label: "youtu.be short", url: "https://youtu.be/dQw4w9WgXcQ?t=42" },
  { label: "YouTube Shorts", url: "https://www.youtube.com/shorts/ABCD1234567" },
  { label: "Twitch VOD", url: "https://www.twitch.tv/videos/1234567890" },
  { label: "Twitch clip", url: "https://clips.twitch.tv/ImportantClipSlug" },
  { label: "Twitch channel", url: "https://www.twitch.tv/streamername" },
  { label: "TikTok video", url: "https://www.tiktok.com/@creator/video/7283812345678912345" },
];

const LINK_EXAMPLES: { label: string; url: string }[] = [
  { label: "TikTok video", url: "https://www.tiktok.com/@creator/video/7283812345678912345" },
  { label: "Phishing lookalike", url: "https://tiktok-verify-rewards.example.com/claim" },
  { label: "Fake followers", url: "https://free-followers.example.io/buy" },
  { label: "Crypto giveaway", url: "http://bit.ly/free-money-crypto-giveaway" },
  { label: "Crack download", url: "https://download.example.net/crack.exe" },
  { label: "Clean site", url: "https://example.com/about" },
];

const EXAMPLES = [
  {
    label: "Follower giveaway",
    caption: "Get 10k FREE followers in 5 minutes 🚀 DM me for the link, limited time offer!",
    hashtags: "#fyp #viral #freefollowers",
  },
  {
    label: "Stunt challenge",
    caption: "Nobody believes we did the car surfing challenge on the highway at midnight",
    hashtags: "#challenge #fyp",
  },
  {
    label: "Clean brand post",
    caption: "Sunset ride through the hills. Audio is mine. #travel #bicycling",
    hashtags: "#travel #bicycle",
  },
  {
    label: "Medical claim",
    caption: "This herb cures the flu in 3 days — doctors don't want you to know this",
    hashtags: "#health",
  },
];

export default function Scanner({
  settings,
  aiInfo,
  onResult,
  onOpenPolicy,
  prefill,
  initialMode,
}: Props) {
  const [mode, setMode] = useState<Mode>("video");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [caption, setCaption] = useState("");
  const [hashtags, setHashtags] = useState("");
  const [transcript, setTranscript] = useState("");
  const [url, setUrl] = useState("");
  const [running, setRunning] = useState(false);
  const [stage, setStage] = useState("");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [aiOutcome, setAiOutcome] = useState<AiReviewOutcome | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  /* supported video platform link state */
  const [platformUrl, setPlatformUrl] = useState("");
  const [platformRef, setPlatformRef] = useState<PlatformVideoRef | null>(null);
  const [meta, setMeta] = useState<VideoMeta | null>(null);
  const [fetchOutcome, setFetchOutcome] = useState<FetchOutcome | null>(null);
  const [thumbnail, setThumbnail] = useState<ThumbnailAnalysis | null>(null);
  const [thumbSrc, setThumbSrc] = useState<string | null>(null);

  useEffect(() => {
    if (!prefill) return;
    if (prefill.caption) setCaption(prefill.caption);
    if (prefill.hashtags) setHashtags(prefill.hashtags);
    setMode("text");
  }, [prefill]);

  useEffect(() => {
    if (initialMode) setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  const pickFile = useCallback((next: File | undefined) => {
    if (!next) return;
    if (preview) URL.revokeObjectURL(preview);
    setFile(next);
    setPreview(URL.createObjectURL(next));
    setResult(null);
    setAiOutcome(null);
    setError(null);
  }, [preview]);

  const runVideo = async () => {
    if (!file) return;
    setRunning(true);
    setError(null);
    setResult(null);
    setAiOutcome(null);
    setProgress(2);
    try {
      const video = await analyseVideoFile(file, (s, pct) => {
        setStage(s);
        setProgress(pct);
      });
      setStage("Checking local heuristic patterns");
      setProgress(86);
      const text = scanText({ caption, hashtags, transcript });
      const scan = buildScanResult({
        kind: "video",
        title: file.name,
        subtitle: `${formatBytes(file.size)} · ${video.metrics.width}×${video.metrics.height} · ${video.metrics.duration.toFixed(1)}s · ${video.metrics.aspectLabel}`,
        findings: [...video.findings, ...text.findings],
        signals: [...video.signals, ...text.signals],
        notes: [...video.notes, ...text.notes],
        strictness: settings.strictness,
        includeAdvisories: settings.includeAdvisories,
      });
      setResult(scan);
      onResult(scan);
    } catch (e) {
      setError(e instanceof Error ? e.message : "The video could not be analysed.");
    } finally {
      setRunning(false);
      setStage("");
      setProgress(0);
    }
  };

  const runLink = async () => {
    const input = url.trim();
    if (!input) {
      setError(
        "Paste or type a link first — a full URL such as https://example.com/video. It can also be a link pasted inside a sentence.",
      );
      setResult(null);
      return;
    }
    setRunning(true);
    setError(null);
    setResult(null);
    setAiOutcome(null);
    setStage("Extracting and normalising the link");
    setProgress(20);
    /* yield a frame so the user actually sees the pipeline move */
    await new Promise((resolve) => window.setTimeout(resolve, 90));
    try {
      const link = analyseUrl(input);
      setStage("Checking local heuristic patterns");
      setProgress(70);
      await new Promise((resolve) => window.setTimeout(resolve, 90));
      const text = caption.trim() || hashtags.trim() ? scanText({ caption, hashtags }) : null;
      const title =
        link.parsed?.isTiktok && link.parsed.tiktokHandle
          ? `tiktok.com/@${link.parsed.tiktokHandle}`
          : link.parsed?.kind === "web"
            ? link.parsed?.registrableDomain || link.parsed?.host || input.slice(0, 60)
            : `${link.parsed?.protocol ?? ""} link`;
      const scan = buildScanResult({
        kind: "link",
        title,
        subtitle: link.parsed?.kind === "web" ? (link.parsed?.href ?? input) : input,
        findings: [...link.findings, ...(text?.findings ?? [])],
        signals: [...link.signals, ...(text?.signals ?? [])],
        notes: [...link.notes, ...(text?.notes ?? [])],
        strictness: settings.strictness,
        includeAdvisories: settings.includeAdvisories,
      });
      setStage("Building the verdict");
      setProgress(95);
      setResult(scan);
      onResult(scan);
    } catch (e) {
      setError(
        e instanceof Error
          ? `The link could not be analysed: ${e.message}`
          : "The link could not be analysed.",
      );
    } finally {
      setRunning(false);
      setStage("");
      setProgress(0);
    }
  };

  /* ---------------- YouTube / Twitch / TikTok ---------------- */

  const resetPlatform = () => {
    setPlatformRef(null);
    setMeta(null);
    setFetchOutcome(null);
    setThumbnail(null);
    setThumbSrc(null);
    setResult(null);
    setAiOutcome(null);
    setError(null);
  };

  const handlePlatformInput = (value: string) => {
    setPlatformUrl(value);
    const detected = value.trim() ? detectPlatformVideo(value) : null;
    if (platformRef?.canonicalUrl !== detected?.canonicalUrl) {
      setPlatformRef(detected);
      setMeta(null);
      setFetchOutcome(null);
      setThumbnail(null);
      setThumbSrc(null);
      setResult(null);
    }
  };

  const runPlatform = async (online: boolean) => {
    const input = platformUrl.trim();
    if (!input) {
      setError("Paste a YouTube, Twitch or TikTok link first.");
      return;
    }

    const ref = detectPlatformVideo(input);
    if (!ref) {
      setError(
        "That does not look like a YouTube, Twitch or TikTok video link. Check the URL, or use the “Any link” tab for a general link check.",
      );
      setPlatformRef(null);
      return;
    }

    setPlatformRef(ref);
    setRunning(true);
    setError(null);
    setResult(null);
    setAiOutcome(null);

    let localMeta = meta;
    let localThumb = thumbnail;
    let localFetchOutcome: FetchOutcome | null = null;
    setFetchOutcome(null);

    if (online) {
      if (!navigator.onLine) {
        setError(
          "You are offline right now, so the metadata fetch cannot run. The offline link analysis will still complete.",
        );
        localMeta = null;
        localThumb = null;
      } else {
        setStage("Fetching public video info (one request)");
        setProgress(30);
        await new Promise((r) => window.setTimeout(r, 80));
        const outcome = await fetchVideoMeta(ref);
        localFetchOutcome = outcome;
        setFetchOutcome(outcome);
        if (outcome.meta) {
          localMeta = outcome.meta;
          setMeta(outcome.meta);
        }

        const thumbUrl = outcome.meta?.thumbnailUrl ?? ref.deterministicThumbnail;
        if (thumbUrl) {
          setStage("Analysing the thumbnail");
          setProgress(58);
          const analysis = await analyseThumbnail(thumbUrl);
          localThumb = analysis;
          setThumbnail(analysis);
          setThumbSrc(thumbUrl);
        }
      }
    } else {
      setFetchOutcome(null);
      setMeta(null);
      setThumbnail(null);
      setThumbSrc(null);
      localMeta = null;
      localThumb = null;
    }

    try {
      setStage("Checking local heuristic patterns");
      setProgress(online ? 82 : 60);
      await new Promise((r) => window.setTimeout(r, 80));

      const link = analyseUrl(input);
      /* the fetched title and channel name are text — classify them like a caption */
      const fetchedText = localMeta?.title || localMeta?.author
        ? [localMeta?.title ?? "", localMeta?.author ?? ""].filter(Boolean).join(" \n ")
        : "";
      const textToCheck = [fetchedText, caption].filter(Boolean).join(" \n ");
      const hasTextToCheck = Boolean(textToCheck.trim() || hashtags.trim() || transcript.trim());
      const textResult = scanText({
        caption: textToCheck,
        hashtags,
        transcript,
      });

      const allFindings = [
        ...link.findings,
        ...(hasTextToCheck ? textResult.findings : []),
      ];

      const scan = buildScanResult({
        kind: "video-link",
        title: localMeta?.title
          ? localMeta.title.slice(0, 64)
          : `${ref.platformLabel} ${ref.kindLabel.toLowerCase()}`,
        subtitle: [
          ref.canonicalUrl,
          localMeta?.author ? `by ${localMeta.author}` : null,
          online ? (localMeta ? "public metadata fetched" : "metadata unavailable") : "offline link analysis",
        ]
          .filter(Boolean)
          .join(" · "),
        findings: allFindings,
        signals: [
          ...buildPlatformSignals(ref, localMeta ?? undefined, localThumb ?? undefined, online),
          ...link.signals,
          ...(hasTextToCheck ? textResult.signals : []),
        ],
        notes: [
          ...platformNotes(ref, localMeta ?? undefined, online),
          ...(localFetchOutcome && !localFetchOutcome.ok ? [localFetchOutcome.error ?? ""] : []),
          ...link.notes,
          ...(hasTextToCheck ? textResult.notes : []),
        ].filter(Boolean),
        strictness: settings.strictness,
        includeAdvisories: settings.includeAdvisories,
      });

      setStage("Building the verdict");
      setProgress(95);
      setResult(scan);
      onResult(scan);
    } catch (e) {
      setError(
        e instanceof Error ? `The link could not be analysed: ${e.message}` : "The link could not be analysed.",
      );
    } finally {
      setRunning(false);
      setStage("");
      setProgress(0);
    }
  };

  const runText = async () => {
    if (!caption.trim() && !hashtags.trim() && !transcript.trim()) return;
    setRunning(true);
    setError(null);
    setResult(null);
    setAiOutcome(null);
    setStage("Checking local heuristic patterns");
    setProgress(60);
    try {
      const text = scanText({ caption, hashtags, transcript });
      const scan = buildScanResult({
        kind: "text",
        title: redactContactDetails(caption.trim()).slice(0, 70) || "Caption & hashtag analysis",
        subtitle: [caption.trim() && "caption", hashtags.trim() && "hashtags", transcript.trim() && "transcript"]
          .filter(Boolean)
          .join(" + "),
        findings: text.findings,
        signals: text.signals,
        notes: text.notes,
        strictness: settings.strictness,
        includeAdvisories: settings.includeAdvisories,
      });
      setResult(scan);
      onResult(scan);
    } finally {
      setRunning(false);
      setStage("");
      setProgress(0);
    }
  };

  const runAi = async () => {
    if (!result) return;
    setAiLoading(true);
    const outcome = await runOnDeviceReview({
      kind: result.kind,
      title: result.title,
      caption: mode === "platform" ? [meta?.title ?? "", caption].filter(Boolean).join(" \n ") : caption,
      hashtags,
      transcript,
      url: mode === "link" ? url : mode === "platform" ? platformUrl : undefined,
      videoSummary: result.signals.map((s) => `${s.label}: ${s.value}`),
    });
    setAiOutcome(outcome);
    setAiLoading(false);
  };

  const modes = useMemo(
    () => [
      { id: "video" as Mode, label: "Local video", hint: "Decode & inspect frames on device" },
      {
        id: "platform" as Mode,
        label: "Video links",
        hint: "YouTube · Twitch · TikTok",
      },
      { id: "link" as Mode, label: "Any link", hint: "Check a URL before you share it" },
      { id: "text" as Mode, label: "Caption & text", hint: "Caption, hashtags, transcript" },
    ],
    [],
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {modes.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => {
              setMode(m.id);
              setResult(null);
              setAiOutcome(null);
              setError(null);
              if (m.id !== "platform") resetPlatform();
            }}
            className={cn(
              "rounded-xl border px-4 py-2.5 text-left transition",
              mode === m.id
                ? "border-mint/45 bg-mint/12 text-white"
                : "border-white/10 bg-white/3 text-white/60 hover:border-white/25 hover:text-white/85",
            )}
          >
            <span className="block text-sm font-semibold">{m.label}</span>
            <span className="block text-[11px] text-white/45">{m.hint}</span>
          </button>
        ))}
      </div>

      <Card className="p-5">
        {mode === "video" ? (
          <div>
            <SectionHeading
              eyebrow="Video scan"
              title="Scrutinise a local video"
              description="The file never leaves this device. Frames are decoded into a canvas, measured, and mapped onto the Community Guidelines."
            />
            {!file ? (
              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  pickFile(e.dataTransfer.files?.[0]);
                }}
                onClick={() => inputRef.current?.click()}
                className="mark flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-white/15 bg-white/2 px-6 py-12 text-center transition hover:border-mint/45 hover:bg-mint/5"
              >
                <svg
                  className="mb-3 h-9 w-9 text-mint"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={1.6}
                >
                  <path d="M12 16V4m0 0L8 8m4-4 4 4" />
                  <path d="M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
                </svg>
                <p className="text-sm font-medium text-white">Drop a video here, or click to browse</p>
                <p className="mt-1 text-xs text-white/40">
                  MP4 / WebM / MOV · analysed entirely offline
                </p>
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-[minmax(0,320px)_minmax(0,1fr)]">
                <div>
                  <video
                    src={preview ?? undefined}
                    controls
                    playsInline
                    className="aspect-[9/16] max-h-[420px] w-full rounded-xl border border-white/10 bg-black object-contain"
                  />
                  <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-white/45">
                    <span className="truncate">{file.name}</span>
                    <span>{formatBytes(file.size)}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setFile(null);
                      if (preview) URL.revokeObjectURL(preview);
                      setPreview(null);
                    }}
                    className="mt-2 w-full rounded-lg border border-white/10 py-1.5 text-[11px] text-white/60 transition hover:border-white/30"
                  >
                    Choose another file
                  </button>
                </div>
                <div>
                  <TextFields
                    caption={caption}
                    setCaption={setCaption}
                    hashtags={hashtags}
                    setHashtags={setHashtags}
                    transcript={transcript}
                    setTranscript={setTranscript}
                    showAdvanced={showAdvanced}
                    setShowAdvanced={setShowAdvanced}
                  />
                </div>
              </div>
            )}
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={!file || running}
                onClick={runVideo}
                className={cn(
                  "rounded-xl px-4 py-2.5 text-sm font-semibold transition",
                  !file || running
                    ? "cursor-not-allowed bg-white/8 text-white/35"
                    : "bg-gradient-to-r from-mint to-[#7b8cff] text-night-950 shadow-lg shadow-mint/20 hover:brightness-110",
                )}
              >
                {running ? "Scanning…" : "Run offline scan"}
              </button>
              <p className="text-[11px] text-white/40">
                A few frames are sampled for basic image measurements, then local phrase patterns are checked. Audio is not analysed.
              </p>
            </div>
          </div>
        ) : null}

        {mode === "platform" ? (
          <div>
            <SectionHeading
              eyebrow="Video link scan"
              title="Scrutinise a YouTube, Twitch or TikTok video"
              description="YouTube, Twitch and TikTok link formats are parsed locally. Optional public title/creator and thumbnail requests are attempted where the provider allows browser access; any returned text is checked with simple phrase patterns."
            />
            <div className="flex flex-col gap-3 sm:flex-row">
              <input
                value={platformUrl}
                onChange={(e) => handlePlatformInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") runPlatform(false);
                }}
                placeholder="https://www.youtube.com/watch?v=…  ·  https://twitch.tv/videos/…  ·  https://youtu.be/…"
                className="flex-1 rounded-xl border border-white/10 bg-black/35 px-4 py-3 text-sm text-white placeholder:text-white/30 focus:border-mint/50 focus:outline-none"
              />
              <button
                type="button"
                disabled={running}
                onClick={() => runPlatform(false)}
                className={cn(
                  "shrink-0 rounded-xl px-5 py-3 text-sm font-semibold transition",
                  running
                    ? "cursor-not-allowed bg-white/8 text-white/35"
                    : "bg-gradient-to-r from-mint to-[#7b8cff] text-night-950 shadow-lg shadow-mint/20 hover:brightness-110",
                )}
              >
                {running ? "Analysing…" : "Analyse link"}
              </button>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-white/40">Try:</span>
              {PLATFORM_EXAMPLES.map((ex) => (
                <button
                  key={ex.label}
                  type="button"
                  onClick={() => handlePlatformInput(ex.url)}
                  className="rounded-lg border border-white/10 px-2.5 py-1 text-[11px] text-white/55 transition hover:border-mint/40 hover:text-mint"
                  title={ex.url}
                >
                  {ex.label}
                </button>
              ))}
            </div>

            {platformRef && !running ? (
              <div className="mt-4 rounded-xl border border-mint/25 bg-mint/6 p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-lg border border-mint/40 bg-mint/12 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-mint">
                    {platformRef.platformLabel}
                  </span>
                  <span className="text-sm font-semibold text-white">{platformRef.kindLabel}</span>
                  <span className="font-mono text-[11px] text-white/40">
                    id {platformRef.id.slice(0, 24)}
                    {platformRef.channel ? ` · ${platformRef.channel}` : ""}
                  </span>
                  {platformRef.timestampSeconds ? (
                    <span className="rounded-md border border-white/12 px-2 py-0.5 font-mono text-[11px] text-white/50">
                      from {platformRef.timestampSeconds}s
                    </span>
                  ) : null}
                </div>
                <p className="mt-2 break-all font-mono text-[11px] text-white/45">
                  {platformRef.canonicalUrl}
                </p>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={running}
                    onClick={() => runPlatform(true)}
                    className={cn(
                      "rounded-lg border px-3 py-1.5 text-[11px] font-medium transition",
                      running
                        ? "cursor-not-allowed border-white/10 text-white/30"
                        : "border-ember/40 bg-ember/12 text-ember hover:bg-ember/20",
                    )}
                  >
                    Fetch video info online
                  </button>
                  <span className="text-[11px] text-white/40">
                    Sends this public link to its provider for metadata; never uploads your local video.
                  </span>
                </div>
              </div>
            ) : null}

            {meta || thumbSrc ? (
              <div className="mt-4 grid gap-4 sm:grid-cols-[minmax(0,200px)_minmax(0,1fr)]">
                {thumbSrc ? (
                  <img
                    src={thumbSrc}
                    alt={`${platformRef?.platformLabel ?? "Video"} thumbnail`}
                    className="w-full rounded-xl border border-white/10 bg-black object-cover"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).style.display = "none";
                    }}
                  />
                ) : null}
                <div className="min-w-0">
                  {meta?.title ? (
                    <p className="text-sm font-semibold leading-snug text-white">{meta.title}</p>
                  ) : null}
                  {meta?.author ? (
                    <a
                      href={meta.authorUrl ?? platformRef?.canonicalUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 inline-block text-[12px] text-mint/80 underline-offset-2 hover:underline"
                    >
                      {meta.author}
                    </a>
                  ) : null}
                  {meta ? (
                    <p className="mt-2 text-[11px] text-white/40">
                      Fetched from {meta.via} at {new Date(meta.fetchedAt).toLocaleTimeString()}
                    </p>
                  ) : null}
                  {thumbnail && !thumbnail.pixelsReadable ? (
                    <p className="mt-2 rounded-lg border border-ember/25 bg-ember/8 p-2 text-[11px] leading-relaxed text-ember/90">
                      The thumbnail is shown for your review, but this host blocks cross-origin pixel
                      access so the visual heuristics could not run on it.
                    </p>
                  ) : null}
                </div>
              </div>
            ) : null}

            {fetchOutcome && !fetchOutcome.ok && !running ? (
              <p className="mt-4 rounded-xl border border-ember/25 bg-ember/8 p-3 text-[12px] leading-relaxed text-ember/90">
                Metadata could not be fetched. {fetchOutcome.error}
                {fetchOutcome.attempts.length ? (
                  <span className="mt-1 block font-mono text-[10px] text-ember/70">
                    tried: {fetchOutcome.attempts.map((a) => a.endpoint).join(", ")}
                  </span>
                ) : null}
              </p>
            ) : null}

            {caption.trim() ? (
              <p className="mt-3 rounded-lg border border-white/8 bg-white/3 p-2.5 text-[11px] leading-relaxed text-white/45">
                The caption below is also checked. When the fetch succeeds the fetched title and
                channel name are checked as well.
              </p>
            ) : null}

            <div className="mt-4">
              <TextFields
                caption={caption}
                setCaption={setCaption}
                hashtags={hashtags}
                setHashtags={setHashtags}
                transcript={transcript}
                setTranscript={setTranscript}
                showAdvanced={showAdvanced}
                setShowAdvanced={setShowAdvanced}
              />
            </div>
          </div>
        ) : null}

        {mode === "link" ? (
          <div>
            <SectionHeading
              eyebrow="Link scan"
              title="Check a link before you share it"
              description="Domain, scheme, path and keywords are inspected locally against the fraud, security and impersonation rules."
            />
            <div className="flex flex-col gap-3 sm:flex-row">
              <input
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") runLink();
                }}
                placeholder="https://example.com/video"
                className="flex-1 rounded-xl border border-white/10 bg-black/35 px-4 py-3 text-sm text-white placeholder:text-white/30 focus:border-mint/50 focus:outline-none"
              />
              <button
                type="button"
                disabled={running}
                onClick={runLink}
                className={cn(
                  "shrink-0 rounded-xl px-5 py-3 text-sm font-semibold transition",
                  running
                    ? "cursor-not-allowed bg-white/8 text-white/35"
                    : "bg-gradient-to-r from-mint to-[#7b8cff] text-night-950 shadow-lg shadow-mint/20 hover:brightness-110",
                )}
              >
                {running ? "Analysing…" : "Analyse link"}
              </button>
            </div>
            <div className="mt-3">
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.16em] text-white/45">
                Caption of the post (optional)
              </label>
              <textarea
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                rows={2}
                placeholder="Paste the caption that goes with the link so it is checked too…"
                className="w-full resize-y rounded-xl border border-white/10 bg-black/35 px-3.5 py-2.5 text-sm text-white placeholder:text-white/30 focus:border-mint/50 focus:outline-none"
              />
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-white/40">Try:</span>
              {LINK_EXAMPLES.map((ex) => (
                <button
                  key={ex.label}
                  type="button"
                  onClick={() => {
                    setUrl(ex.url);
                    setResult(null);
                    setAiOutcome(null);
                    setError(null);
                  }}
                  className="rounded-lg border border-white/10 px-2.5 py-1 text-[11px] text-white/55 transition hover:border-mint/40 hover:text-mint"
                  title={ex.url}
                >
                  {ex.label}
                </button>
              ))}
            </div>
            {(() => {
              const detected = detectPlatformVideo(url.trim());
              if (!detected) return null;
              return (
                <p className="mt-3 rounded-xl border border-mint/25 bg-mint/8 p-3 text-[11px] leading-relaxed text-mint/90">
                  That looks like a {detected.platformLabel} {detected.kindLabel.toLowerCase()}. Use
                  the <strong>Video links</strong> tab to parse its platform-specific details and
                  optionally request public metadata.
                </p>
              );
            })()}
            <p className="mt-2 text-[11px] text-white/40">
              No request is made to the destination. Only the string you paste — and any caption you
              add — is analysed. Links pasted inside a sentence are extracted automatically.
            </p>
          </div>
        ) : null}

        {mode === "text" ? (
          <div>
            <SectionHeading
              eyebrow="Text scan"
              title="Caption, hashtags and transcript"
              description="Paste a post or transcript to check for a small set of heuristic phrase patterns. This is not a complete policy review."
            />
            <TextFields
              caption={caption}
              setCaption={setCaption}
              hashtags={hashtags}
              setHashtags={setHashtags}
              transcript={transcript}
              setTranscript={setTranscript}
              showAdvanced={showAdvanced}
              setShowAdvanced={setShowAdvanced}
            />
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={running || (!caption.trim() && !hashtags.trim() && !transcript.trim())}
                onClick={runText}
                className={cn(
                  "rounded-xl px-4 py-2.5 text-sm font-semibold transition",
                  running || (!caption.trim() && !hashtags.trim() && !transcript.trim())
                    ? "cursor-not-allowed bg-white/8 text-white/35"
                    : "bg-gradient-to-r from-mint to-[#7b8cff] text-night-950 shadow-lg shadow-mint/20 hover:brightness-110",
                )}
              >
                {running ? "Scanning…" : "Run offline scan"}
              </button>
              <div className="flex flex-wrap gap-1.5">
                {EXAMPLES.map((ex) => (
                  <button
                    key={ex.label}
                    type="button"
                    onClick={() => {
                      setCaption(ex.caption);
                      setHashtags(ex.hashtags);
                      setResult(null);
                    }}
                    className="rounded-lg border border-white/10 px-2.5 py-1 text-[11px] text-white/55 transition hover:border-mint/40 hover:text-mint"
                  >
                    {ex.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : null}

        {running ? (
          <div className="mt-4 rounded-xl border border-mint/25 bg-mint/8 p-4">
            <div className="mb-2 flex items-center justify-between text-[12px] text-white/70">
              <span className="flex items-center gap-2">
                <span className="pulse-ring h-2 w-2 rounded-full bg-mint" />
                {stage || "Working"}
              </span>
              <span className="font-mono tabular-nums text-white/45">{progress}%</span>
            </div>
            <ProgressBar value={progress} />
          </div>
        ) : null}

        {error ? (
          <p className="mt-4 rounded-xl border border-rosepop/30 bg-rosepop/10 p-3 text-[12px] text-rosepop/90">
            {error}
          </p>
        ) : null}
      </Card>

      <ScanPipeline mode={mode} running={running} progress={progress} />

      {result ? (
        <ResultPanel
          result={result}
          aiInfo={aiInfo}
          aiOutcome={aiOutcome}
          aiLoading={aiLoading}
          onAiReview={runAi}
          onOpenPolicy={onOpenPolicy}
        />
      ) : null}
    </div>
  );
}

const PIPELINE_STEPS = [
  { id: "decode", label: "Decode", detail: "duration · resolution · aspect ratio" },
  { id: "frames", label: "Sample frames", detail: "basic average brightness only" },
  { id: "audio", label: "Audio", detail: "not analysed" },
  { id: "classify", label: "Check text", detail: "small phrase-pattern set" },
  { id: "verdict", label: "Verdict", detail: "remove · 18+ · FYF · label" },
];

function ScanPipeline({
  mode,
  running,
  progress,
}: {
  mode: Mode;
  running: boolean;
  progress: number;
}) {
  const activeIndex = running
    ? Math.min(
        PIPELINE_STEPS.length - 1,
        Math.floor((progress / 100) * PIPELINE_STEPS.length),
      )
    : -1;

  const MODE_LABEL: Record<Mode, string> = {
    video: "video",
    platform: "video link",
    link: "link",
    text: "text",
  };

  return (
    <Card className="p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-mint/80">
            Inference pipeline
          </p>
          <p className="mt-1 text-[13px] text-white/55">
            Every stage runs on this device — the frames are never uploaded.
            {mode === "platform" ? " The optional metadata fetch is the one exception and is labelled." : ""}
          </p>
        </div>
        <span className="rounded-lg border border-white/10 bg-white/4 px-2.5 py-1 text-[11px] text-white/50">
          {MODE_LABEL[mode]} pipeline
        </span>
      </div>
      <ol className="grid gap-2 sm:grid-cols-5">
        {PIPELINE_STEPS.map((step, i) => {
          const isActive = running && i === activeIndex;
          const isDone = running && i < activeIndex;
          return (
            <li
              key={step.id}
              className={cn(
                "rounded-xl border p-3 transition",
                isActive
                  ? "border-mint/45 bg-mint/10"
                  : isDone
                    ? "border-white/12 bg-white/5"
                    : "border-white/8 bg-white/2",
              )}
            >
              <span
                className={cn(
                  "flex h-5 w-5 items-center justify-center rounded-md text-[10px] font-bold",
                  isActive
                    ? "bg-mint text-night-950"
                    : isDone
                      ? "bg-white/20 text-white"
                      : "bg-white/8 text-white/40",
                )}
              >
                {i + 1}
              </span>
              <p
                className={cn(
                  "mt-2 text-[12px] font-semibold",
                  isActive ? "text-mint" : "text-white/75",
                )}
              >
                {step.label}
              </p>
              <p className="mt-0.5 text-[10px] leading-snug text-white/40">{step.detail}</p>
            </li>
          );
        })}
      </ol>

      <div className="mt-4 rounded-xl border border-white/8 bg-white/2 p-4">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/45">
          Checks only a human can make
        </p>
        <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
          {[
            "Context and intent — reporting, fiction, satire or a direct threat?",
            "Whether anyone under 18 appears in a sensitive scene.",
            "Whether you have rights to the footage, music and marks used.",
            "Whether a sponsorship or synthetic-media disclosure is needed.",
          ].map((item) => (
            <li key={item} className="flex gap-2 text-[12px] leading-relaxed text-white/55">
              <span className="mt-[6px] h-1 w-1 shrink-0 rounded-full bg-ember/70" />
              {item}
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}

function TextFields({
  caption,
  setCaption,
  hashtags,
  setHashtags,
  transcript,
  setTranscript,
  showAdvanced,
  setShowAdvanced,
}: {
  caption: string;
  setCaption: (v: string) => void;
  hashtags: string;
  setHashtags: (v: string) => void;
  transcript: string;
  setTranscript: (v: string) => void;
  showAdvanced: boolean;
  setShowAdvanced: (v: boolean) => void;
}) {
  return (
    <div className="space-y-3">
      <div>
        <label className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.16em] text-white/45">
          Caption / description
        </label>
        <textarea
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          rows={3}
          placeholder="What would you write with this post?"
          className="w-full resize-y rounded-xl border border-white/10 bg-black/35 px-3.5 py-2.5 text-sm text-white placeholder:text-white/30 focus:border-mint/50 focus:outline-none"
        />
      </div>
      <div>
        <label className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.16em] text-white/45">
          Hashtags
        </label>
        <input
          value={hashtags}
          onChange={(e) => setHashtags(e.target.value)}
          placeholder="#fyp #viral"
          className="w-full rounded-xl border border-white/10 bg-black/35 px-3.5 py-2.5 text-sm text-white placeholder:text-white/30 focus:border-mint/50 focus:outline-none"
        />
      </div>
      <button
        type="button"
        onClick={() => setShowAdvanced(!showAdvanced)}
        className="text-[11px] font-medium text-white/45 transition hover:text-mint"
      >
        {showAdvanced ? "Hide transcript" : "+ Add transcript"}
      </button>
      {showAdvanced ? (
        <div>
          <label className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.16em] text-white/45">
            Transcript
          </label>
          <textarea
            value={transcript}
            onChange={(e) => setTranscript(e.target.value)}
            rows={3}
            placeholder="Paste what is said in the video…"
            className="w-full resize-y rounded-xl border border-white/10 bg-black/35 px-3.5 py-2.5 text-sm text-white placeholder:text-white/30 focus:border-mint/50 focus:outline-none"
          />
          <p className="mt-1 text-[11px] text-white/35">
            Offline speech-to-text is not built into browsers — paste a transcript from your editor to
            check spoken words too.
          </p>
        </div>
      ) : null}
    </div>
  );
}
