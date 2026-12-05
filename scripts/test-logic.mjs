import assert from "node:assert/strict";
import { createServer } from "vite";

const vite = await createServer({
  optimizeDeps: { noDiscovery: true, entries: [] },
  server: { middlewareMode: true },
  appType: "custom",
});

try {
  const { redactContactDetails, scanText } = await vite.ssrLoadModule("/src/lib/textScan.ts");
  const { analyseUrl } = await vite.ssrLoadModule("/src/lib/urlScan.ts");
  const { detectPlatformVideo, fetchVideoMeta } = await vite.ssrLoadModule("/src/lib/platformScan.ts");
  const { buildScanResult } = await vite.ssrLoadModule("/src/lib/analyze.ts");
  const { RULE_DEFINITIONS } = await vite.ssrLoadModule("/src/data/rules.ts");

  for (const rule of RULE_DEFINITIONS) {
    const result = scanText({ caption: rule.testPhrase });
    assert.ok(result.findings.some((item) => item.policyId === rule.policyId), `Sample for ${rule.label} should activate its detector`);
  }

  const engagement = scanText({ caption: "Get 10k FREE followers in 5 minutes. DM me for the link!" });
  assert.ok(engagement.findings.some((item) => item.label === "Fake engagement"));
  assert.equal(
    buildScanResult({ ...engagement, kind: "text", title: "test", strictness: "standard", includeAdvisories: true }).verdict,
    "not-allowed",
  );

  const pii = scanText({ caption: "Contact me at creator@example.com" });
  assert.ok(pii.findings.some((item) => item.policyId === "privacy"));
  assert.ok(!pii.findings.some((item) => item.evidence.includes("creator@example.com")));
  assert.equal(redactContactDetails("Email creator@example.com"), "Email [email redacted]");

  const dangerous = scanText({ caption: "Nobody believes we did the car surfing challenge on the highway" });
  assert.ok(dangerous.findings.some((item) => item.policyId === "dangerous-acts"));

  const suspiciousLink = analyseUrl("http://bit.ly/free-money-crypto-giveaway");
  assert.ok(suspiciousLink.findings.some((item) => item.label === "Scam pattern"));
  assert.equal(analyseUrl("https://example.com/about").findings.length, 0);

  assert.equal(detectPlatformVideo("https://youtu.be/dQw4w9WgXcQ?t=90")?.platform, "youtube");
  assert.equal(detectPlatformVideo("https://www.youtube.com/shorts/ABCD1234567")?.kindLabel, "Short");
  assert.equal(detectPlatformVideo("https://www.twitch.tv/videos/1234567890")?.kindLabel, "VOD");
  assert.equal(detectPlatformVideo("https://clips.twitch.tv/ImportantClipSlug")?.kindLabel, "Clip");
  assert.equal(detectPlatformVideo("https://www.tiktok.com/@creator/video/7283812345678912345")?.platform, "tiktok");
  assert.equal(detectPlatformVideo("https://vm.tiktok.com/ZMxx12345/")?.kindLabel, "Shared link");

  const originalFetch = globalThis.fetch;
  const requestedHosts = [];
  globalThis.fetch = async (url) => {
    requestedHosts.push(new URL(String(url)).hostname);
    return { ok: true, json: async () => ({ title: "Public sample title", author_name: "Sample creator" }) };
  };
  try {
    for (const url of [
      "https://youtu.be/dQw4w9WgXcQ",
      "https://www.twitch.tv/videos/1234567890",
      "https://www.tiktok.com/@creator/video/7283812345678912345",
    ]) {
      const ref = detectPlatformVideo(url);
      assert.ok(ref);
      assert.equal((await fetchVideoMeta(ref)).ok, true);
    }
  } finally {
    globalThis.fetch = originalFetch;
  }
  assert.deepEqual(requestedHosts, ["www.youtube.com", "www.twitch.tv", "www.tiktok.com"]);

  console.log("PolicyGuard checks passed: detectors, PII masking, verdicts, platform URLs and metadata requests.");
} finally {
  await vite.close();
}
