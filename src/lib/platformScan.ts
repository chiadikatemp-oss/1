import type { Signal } from "@/lib/types";

export interface PlatformVideoRef {
  platform: "youtube" | "twitch" | "tiktok";
  platformLabel: string;
  id: string;
  kindLabel: string;
  canonicalUrl: string;
  deterministicThumbnail?: string;
  channel?: string;
  timestampSeconds?: number;
}
export interface VideoMeta {
  title: string;
  author: string;
  authorUrl?: string;
  thumbnailUrl?: string;
  via: string;
  fetchedAt: string;
}
export interface FetchOutcome {
  ok: boolean;
  meta: VideoMeta | null;
  error?: string;
  attempts: Array<{ endpoint: string }>;
}
export interface ThumbnailAnalysis {
  pixelsReadable: boolean;
  width?: number;
  height?: number;
  averageBrightness?: number;
  note: string;
}

function youtubeId(url: URL): string | null {
  if (url.hostname === "youtu.be") return url.pathname.split("/").filter(Boolean)[0] ?? null;
  if (url.pathname.startsWith("/shorts/") || url.pathname.startsWith("/embed/")) return url.pathname.split("/")[2] ?? null;
  return url.searchParams.get("v");
}

export function detectPlatformVideo(value: string): PlatformVideoRef | null {
  try {
    const input = /^[a-z][a-z\d+.-]*:\/\//i.test(value) ? value : `https://${value}`;
    const url = new URL(input);
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    if (["youtube.com", "m.youtube.com", "youtu.be", "youtube-nocookie.com"].includes(host) || host.endsWith(".youtube.com")) {
      const id = youtubeId(url);
      if (!id || !/^[\w-]{6,20}$/.test(id)) return null;
      const canonicalUrl = `https://www.youtube.com/watch?v=${encodeURIComponent(id)}`;
      return { platform: "youtube", platformLabel: "YouTube", id, kindLabel: url.pathname.includes("shorts") ? "Short" : "Video", canonicalUrl, deterministicThumbnail: `https://i.ytimg.com/vi/${encodeURIComponent(id)}/hqdefault.jpg`, timestampSeconds: Number(url.searchParams.get("t")?.replace(/s$/, "")) || undefined };
    }
    if (host === "twitch.tv" || host.endsWith(".twitch.tv")) {
      const segments = url.pathname.split("/").filter(Boolean);
      if (segments[0] === "videos" && segments[1]) {
        return { platform: "twitch", platformLabel: "Twitch", id: segments[1], kindLabel: "VOD", canonicalUrl: `https://www.twitch.tv/videos/${encodeURIComponent(segments[1])}` };
      }
      if (host === "clips.twitch.tv" && segments[0]) {
        return { platform: "twitch", platformLabel: "Twitch", id: segments[0], kindLabel: "Clip", canonicalUrl: `https://clips.twitch.tv/${encodeURIComponent(segments[0])}` };
      }
      if (segments.length && !["directory", "downloads", "p", "settings"].includes(segments[0])) {
        return { platform: "twitch", platformLabel: "Twitch", id: segments[0], kindLabel: "Channel", channel: segments[0], canonicalUrl: `https://www.twitch.tv/${encodeURIComponent(segments[0])}` };
      }
    }
    if (host === "tiktok.com" || host.endsWith(".tiktok.com")) {
      const match = url.pathname.match(/^\/@([\w.]+)\/video\/(\d+)/);
      if (match) return { platform: "tiktok", platformLabel: "TikTok", id: match[2], kindLabel: "Video", channel: match[1], canonicalUrl: `https://www.tiktok.com/@${match[1]}/video/${match[2]}` };
      const shortPath = url.pathname.match(/^\/t\/([\w-]+)/);
      if ((host === "vm.tiktok.com" || host === "vt.tiktok.com" || shortPath) && url.pathname.length > 1) {
        const id = shortPath?.[1] ?? url.pathname.split("/").filter(Boolean)[0];
        return { platform: "tiktok", platformLabel: "TikTok", id, kindLabel: "Shared link", canonicalUrl: url.href.split(/[?#]/)[0] };
      }
    }
  } catch { /* not a valid supported video URL */ }
  return null;
}

export async function fetchVideoMeta(ref: PlatformVideoRef): Promise<FetchOutcome> {
  const endpointByPlatform: Record<PlatformVideoRef["platform"], string> = {
    youtube: `https://www.youtube.com/oembed?url=${encodeURIComponent(ref.canonicalUrl)}&format=json`,
    tiktok: `https://www.tiktok.com/oembed?url=${encodeURIComponent(ref.canonicalUrl)}`,
    twitch: `https://www.twitch.tv/oembed?url=${encodeURIComponent(ref.canonicalUrl)}`,
  };
  const endpoint = endpointByPlatform[ref.platform];
  const providerName = `${ref.platformLabel} oEmbed`;
  try {
    const response = await fetch(endpoint, { method: "GET", mode: "cors", headers: { Accept: "application/json" }, signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error(`The provider returned HTTP ${response.status}.`);
    const data = await response.json() as { title?: unknown; author_name?: unknown; author_url?: unknown; thumbnail_url?: unknown };
    const title = typeof data.title === "string" ? data.title : "";
    const author = typeof data.author_name === "string" ? data.author_name : "";
    if (!title && !author) throw new Error("The provider returned no public title or creator name.");
    return {
      ok: true,
      meta: {
        title,
        author,
        authorUrl: typeof data.author_url === "string" ? data.author_url : undefined,
        thumbnailUrl: typeof data.thumbnail_url === "string" ? data.thumbnail_url : ref.deterministicThumbnail,
        via: providerName,
        fetchedAt: new Date().toISOString(),
      },
      attempts: [{ endpoint: providerName }],
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "The metadata request failed.";
    return { ok: false, meta: null, error: `${message} The platform may block browser-based metadata requests.`, attempts: [{ endpoint: providerName }] };
  }
}

export async function analyseThumbnail(url: string): Promise<ThumbnailAnalysis> {
  return new Promise((resolve) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    const timeout = window.setTimeout(() => resolve({ pixelsReadable: false, note: "Thumbnail could not be read before timeout." }), 7000);
    image.onload = () => {
      window.clearTimeout(timeout);
      try {
        const canvas = document.createElement("canvas");
        canvas.width = Math.min(image.naturalWidth, 200);
        canvas.height = Math.max(1, Math.round(canvas.width * image.naturalHeight / image.naturalWidth));
        const context = canvas.getContext("2d", { willReadFrequently: true });
        if (!context) throw new Error("Canvas unavailable");
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        const data = context.getImageData(0, 0, canvas.width, canvas.height).data;
        let sum = 0; let count = 0;
        for (let index = 0; index < data.length; index += 32) { sum += data[index] * 0.2126 + data[index + 1] * 0.7152 + data[index + 2] * 0.0722; count += 1; }
        resolve({ pixelsReadable: true, width: image.naturalWidth, height: image.naturalHeight, averageBrightness: count ? sum / count / 255 : 0, note: "Basic pixel statistics only; the thumbnail is not interpreted as a person, object or policy category." });
      } catch {
        resolve({ pixelsReadable: false, width: image.naturalWidth, height: image.naturalHeight, note: "The image loaded, but browser pixel access was blocked by its origin policy." });
      }
    };
    image.onerror = () => { window.clearTimeout(timeout); resolve({ pixelsReadable: false, note: "The thumbnail was not available to the browser." }); };
    image.src = url;
  });
}

export function buildPlatformSignals(ref: PlatformVideoRef, meta?: VideoMeta, thumbnail?: ThumbnailAnalysis, online = false): Signal[] {
  const signals: Signal[] = [
    { id: "platform-source", label: "Platform", value: ref.platformLabel, tone: "neutral" },
    { id: "platform-id", label: "Video reference", value: ref.id, tone: "neutral" },
    { id: "platform-fetch", label: "Metadata", value: online ? (meta ? "Fetched" : "Not available") : "Not requested", tone: meta ? "good" : "neutral" },
  ];
  if (thumbnail) signals.push({ id: "platform-thumbnail", label: "Thumbnail pixels", value: thumbnail.pixelsReadable ? `${thumbnail.width} × ${thumbnail.height}` : "Not readable", note: thumbnail.note, tone: thumbnail.pixelsReadable ? "good" : "warn" });
  return signals;
}

export function platformNotes(ref: PlatformVideoRef, meta?: VideoMeta, online = false): string[] {
  const notes = [`This check does not download or watch the ${ref.platformLabel} video. It checks the URL and, when available, public title/creator text plus any caption or transcript you supply.`];
  if (online && !meta) notes.push("Public metadata was unavailable or blocked by the provider. The local URL and supplied text checks still ran.");
  if (ref.kindLabel === "Shared link") notes.push("This is a redirect-style share URL; the destination was not followed or verified.");
  return notes;
}
