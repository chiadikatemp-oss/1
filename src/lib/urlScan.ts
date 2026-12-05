import { makeFinding } from "@/lib/analyze";
import type { Finding, Signal } from "@/lib/types";

export interface ParsedLink {
  kind: "web" | "other";
  href: string;
  host?: string;
  protocol?: string;
  registrableDomain?: string;
  isTiktok?: boolean;
  tiktokHandle?: string;
}
export interface UrlAnalysis { parsed?: ParsedLink; findings: Finding[]; signals: Signal[]; notes: string[] }

function registrable(host: string): string {
  const labels = host.toLowerCase().replace(/^www\./, "").split(".");
  return labels.length > 1 ? labels.slice(-2).join(".") : host;
}

function extractCandidate(input: string): string | null {
  const candidate = input.match(/(?:https?:\/\/)?(?:[\w-]+\.)+[a-z]{2,}(?::\d+)?(?:\/[^\s<>"']*)?/i)?.[0];
  if (candidate) return candidate.replace(/[),.;!?]+$/, "");
  return null;
}

export function analyseUrl(input: string): UrlAnalysis {
  const candidate = extractCandidate(input.trim()) ?? input.trim();
  const findings: Finding[] = [];
  const signals: Signal[] = [];
  const notes = ["A link check does not visit the destination or prove that a site is safe. Domains can change ownership and redirect targets may differ."];
  let parsed: ParsedLink | undefined;

  try {
    const normalized = /^[a-z][a-z\d+.-]*:\/\//i.test(candidate) ? candidate : `https://${candidate}`;
    const url = new URL(normalized);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      parsed = { kind: "other", href: candidate, protocol: url.protocol.replace(":", "") };
      return { parsed, findings, signals: [{ id: "link-scheme", label: "Link type", value: url.protocol, tone: "warn" }], notes };
    }
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    const isTiktok = /(^|\.)tiktok\.com$/.test(host);
    const handle = isTiktok ? url.pathname.match(/^\/@([\w.]+)/)?.[1] : undefined;
    parsed = { kind: "web", href: url.href, host, protocol: url.protocol.replace(":", ""), registrableDomain: registrable(host), isTiktok, tiktokHandle: handle };

    const riskyTerms = /(?:free[-_ ]?(?:money|crypto|followers|likes)|giveaway|claim[-_ ]?(?:prize|reward)|verify[-_ ]?(?:account|login)|password|wallet|airdrop|followers)/i;
    const shortener = /^(?:bit\.ly|tinyurl\.com|t\.co|is\.gd|shorturl\.at|cutt\.ly)$/i.test(host);
    const lookalike = /(?:tiktok|tik-tok)[-.](?:verify|support|rewards?|claim)/i.test(host) || /\.(?:zip|mov)$/i.test(host);
    const suspicious = riskyTerms.test(`${url.hostname}${url.pathname}${url.search}`);

    if (lookalike || (shortener && suspicious) || suspicious) {
      const evidence = [url.hostname, url.pathname].filter(Boolean).slice(0, 2);
      findings.push(makeFinding({
        policyId: "scams",
        label: "Scam pattern",
        detail: "The address contains wording or a domain pattern often used in deceptive prize, credential or engagement offers. This is a heuristic, not a reputation verdict.",
        severity: "not-allowed",
        confidence: lookalike ? 0.82 : 0.68,
        evidence,
        recommendation: "Do not enter passwords, payment details or recovery phrases unless you independently verify the destination and the offer.",
        id: "link-scam-pattern",
      }));
    }
    if (url.protocol === "http:") {
      findings.push(makeFinding({
        policyId: "cybersecurity", label: "Unencrypted connection", detail: "The link uses HTTP, so its connection is not protected by HTTPS.",
        severity: "advisory", confidence: 0.92, evidence: [host], id: "link-http",
      }));
    }
    signals.push({ id: "link-domain", label: "Domain", value: host, tone: suspicious || lookalike ? "warn" : "neutral" });
    signals.push({ id: "link-transport", label: "Connection", value: url.protocol.toUpperCase(), tone: url.protocol === "https:" ? "good" : "warn" });
    if (shortener) signals.push({ id: "link-shortener", label: "Short link", value: "Redirect target not checked", tone: "warn" });
    if (isTiktok) signals.push({ id: "link-tiktok", label: "TikTok link", value: handle ? `@${handle}` : "TikTok domain", tone: "neutral" });
  } catch {
    findings.push(makeFinding({
      policyId: "cybersecurity", label: "Unrecognised link", detail: "This text could not be parsed as a web address. Check for typos before opening it.",
      severity: "advisory", confidence: 0.7, evidence: [candidate.slice(0, 120)], id: "link-invalid",
    }));
    signals.push({ id: "link-domain", label: "Address", value: "Could not parse", tone: "warn" });
  }
  return { parsed, findings, signals, notes };
}
