import { makeFinding } from "@/lib/analyze";
import type { Finding, Signal } from "@/lib/types";

export interface VideoAnalysis {
  findings: Finding[];
  signals: Signal[];
  notes: string[];
  metrics: { width: number; height: number; duration: number; aspectLabel: string };
}

function waitFor(target: EventTarget, event: string, timeoutMs = 15000): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => { cleanup(); reject(new Error("Timed out while decoding the video.")); }, timeoutMs);
    const cleanup = () => { window.clearTimeout(timer); target.removeEventListener(event, onDone); target.removeEventListener("error", onError); };
    const onDone = () => { cleanup(); resolve(); };
    const onError = () => { cleanup(); reject(new Error("The browser could not decode this video format.")); };
    target.addEventListener(event, onDone, { once: true });
    target.addEventListener("error", onError, { once: true });
  });
}

export async function analyseVideoFile(file: File, onProgress?: (stage: string, percent: number) => void): Promise<VideoAnalysis> {
  const objectUrl = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.preload = "metadata";
  video.muted = true;
  video.playsInline = true;
  video.src = objectUrl;
  try {
    const metadata = waitFor(video, "loadedmetadata");
    video.load();
    await metadata;
    if (!Number.isFinite(video.duration) || video.duration <= 0) throw new Error("The video has no readable duration.");
    const width = video.videoWidth;
    const height = video.videoHeight;
    const aspect = width / Math.max(1, height);
    const aspectLabel = aspect > 1.15 ? "landscape" : aspect < 0.87 ? "portrait" : "square-ish";
    const canvas = document.createElement("canvas");
    canvas.width = Math.min(width, 320);
    canvas.height = Math.max(1, Math.round(canvas.width * height / Math.max(1, width)));
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new Error("Canvas inspection is not available in this browser.");

    const samples = Math.min(5, Math.max(1, Math.floor(video.duration)));
    let brightness = 0;
    let framesRead = 0;
    onProgress?.("Decoding representative frames on this device", 20);
    for (let index = 0; index < samples; index += 1) {
      const time = Math.min(Math.max(0, video.duration * (index + 0.5) / samples), Math.max(0, video.duration - 0.05));
      if (Math.abs(video.currentTime - time) > 0.02) {
        const seek = waitFor(video, "seeked");
        video.currentTime = time;
        await seek;
      }
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      let sum = 0;
      const stride = 4 * 16;
      for (let i = 0; i < pixels.length; i += stride) sum += (pixels[i] * 0.2126 + pixels[i + 1] * 0.7152 + pixels[i + 2] * 0.0722) / 255;
      brightness += sum / Math.max(1, Math.ceil(pixels.length / stride));
      framesRead += 1;
      onProgress?.(`Checking frame ${index + 1} of ${samples}`, 20 + Math.round(55 * (index + 1) / samples));
    }
    const averageBrightness = framesRead ? brightness / framesRead : 0;
    const findings: Finding[] = [];
    const signals: Signal[] = [
      { id: "video-resolution", label: "Resolution", value: `${width} × ${height}`, tone: "neutral" },
      { id: "video-duration", label: "Duration", value: `${video.duration.toFixed(1)} seconds`, tone: "neutral" },
      { id: "video-aspect", label: "Aspect", value: aspectLabel, tone: "neutral" },
      { id: "video-samples", label: "Frames sampled", value: `${framesRead} local frames`, tone: "good" },
      { id: "video-brightness", label: "Average brightness", value: `${Math.round(averageBrightness * 100)}%`, note: "A basic image measurement; it does not identify objects or content.", tone: averageBrightness < 0.08 ? "warn" : "neutral" },
    ];
    const notes = ["The video is decoded locally. Frame brightness and dimensions are coarse measurements, not recognition of people, nudity, violence or intent."];
    if (averageBrightness < 0.08) {
      findings.push(makeFinding({ policyId: "enforcement-context", label: "Very dark sampled frames", detail: "The sampled frames have low average brightness. This can result from night scenes, fades or a dark recording and is not evidence of policy-violating content.", severity: "advisory", confidence: 0.35, id: "video-low-brightness" }));
    }
    return { findings, signals, notes, metrics: { width, height, duration: video.duration, aspectLabel } };
  } finally {
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(objectUrl);
  }
}
