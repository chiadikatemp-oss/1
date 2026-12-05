import { makeFinding } from "@/lib/analyze";
import type { Finding, Signal } from "@/lib/types";

export interface TextScanInput {
  caption?: string;
  hashtags?: string;
  transcript?: string;
}
export interface TextScanResult {
  findings: Finding[];
  signals: Signal[];
  notes: string[];
}

interface TextRule {
  id: string;
  label: string;
  patterns: RegExp[];
  severity: Finding["severity"];
  confidence: number;
  explanation: string;
}

const rules: TextRule[] = [
  {
    id: "fake-engagement",
    label: "Fake engagement",
    severity: "not-allowed",
    confidence: 0.88,
    patterns: [
      /\b(?:free|buy|selling|sell|purchase)\s+(?:\d+[kmb]?\s+)?(?:followers|likes|views)\b/i,
      /\b(?:get|gain)\s+\d+[kmb]?\s+(?:free\s+)?followers\b/i,
      /\bfollowers?\s+in\s+\d+\s+(?:minutes?|hours?)\b/i,
      /\b(?:dm|message)\s+me\s+for\s+(?:the\s+)?(?:link|followers)\b/i,
    ],
    explanation: "This wording resembles an offer to artificially inflate followers or engagement. Check that the post is not promoting fake-engagement services.",
  },
  {
    id: "hate",
    label: "Possible group-targeted hate",
    severity: "not-allowed",
    confidence: 0.64,
    patterns: [
      /\b(?:all|every)\s+(?:immigrants?|refugees?|muslims?|jews?|christians?|hindus?|sikhs?|black people|white people|gay people|trans people)\s+(?:should|deserve to)\s+(?:die|be killed|be expelled)\b/i,
      /\b(?:immigrants?|refugees?|muslims?|jews?|christians?|hindus?|sikhs?|black people|white people|gay people|trans people)\s+(?:are|should be)\s+(?:vermin|subhuman|animals)\b/i,
    ],
    explanation: "The wording may target a group with dehumanising or violent language. Quotation, counterspeech, education and reporting context can change its meaning.",
  },
  {
    id: "sexual-content",
    label: "Sensitive sexual-safety context",
    severity: "advisory",
    confidence: 0.66,
    patterns: [
      /\b(?:underage|minor|child)\b.{0,60}\b(?:sexual|explicit|nude|nudes)\b/i,
      /\b(?:sexual|explicit|nude|nudes)\b.{0,60}\b(?:underage|minor|child)\b/i,
    ],
    explanation: "This text combines age-related and sexual terms. It is a sensitive-context flag, not a determination about the people, intent or content being discussed.",
  },
  {
    id: "violence",
    label: "Possible violent threat",
    severity: "not-allowed",
    confidence: 0.72,
    patterns: [
      /\b(?:i|we)\s+(?:will|'ll)\s+(?:kill|shoot|stab|attack|hurt)\s+(?:you|him|her|them|someone)\b/i,
      /\b(?:kill|shoot|stab)\s+(?:all\s+)?(?:of\s+)?(?:them|you|those people)\b/i,
    ],
    explanation: "The text resembles a direct threat of physical harm. Quotes, fiction and reporting can change its meaning; review the full context carefully.",
  },
  {
    id: "self-harm",
    label: "Self-harm language",
    severity: "advisory",
    confidence: 0.66,
    patterns: [
      /\b(?:go|you should|you ought to)\s+(?:kill yourself|hurt yourself)\b/i,
      /\b(?:instructions?|how)\s+to\s+(?:self[- ]harm|kill myself)\b/i,
      /\b(?:encourage|dare|challenge)\s+(?:you|people)\s+to\s+(?:hurt|harm)\s+yourself\b/i,
    ],
    explanation: "The text may encourage or instruct self-harm. If this is a personal crisis or support message, seek help from a trusted person or local emergency service; context is essential.",
  },
  {
    id: "dangerous-acts",
    label: "Potentially dangerous activity",
    severity: "advisory",
    confidence: 0.62,
    patterns: [
      /\bcar surfing\b/i,
      /\b(?:on|across) the highway\b/i,
      /\b(?:dangerous|risky) challenge\b/i,
      /\b(?:jump|climb|ride)\b.{0,30}\b(?:roof|moving car|train)\b/i,
    ],
    explanation: "The wording may describe an imitable risky stunt. Add safety context and do not encourage viewers to repeat dangerous acts.",
  },
  {
    id: "misinformation",
    label: "Unverified health claim",
    severity: "advisory",
    confidence: 0.58,
    patterns: [
      /\bcures?\b.{0,45}\b(?:flu|cancer|covid|diabetes|disease|infection)\b/i,
      /\bdoctors? don't want you to know\b/i,
      /\b(?:guaranteed|instant) cure\b/i,
    ],
    explanation: "This text makes an absolute or conspiratorial health claim. Verify it with credible sources and avoid presenting unsupported treatment claims as fact.",
  },
  {
    id: "scams",
    label: "Scam pattern",
    severity: "not-allowed",
    confidence: 0.78,
    patterns: [
      /\bfree money\b/i,
      /\b(?:guaranteed|risk[- ]free) (?:profit|returns?)\b/i,
      /\b(?:crypto|cash|prize) giveaway\b/i,
      /\bclaim your (?:prize|reward)\b/i,
      /\blimited time offer\b/i,
    ],
    explanation: "This wording overlaps with common deceptive prize or financial-offer patterns. Confirm that any offer is genuine, transparent and not asking for money or credentials deceptively.",
  },
  {
    id: "cybersecurity",
    label: "Credential or malware risk",
    severity: "advisory",
    confidence: 0.72,
    patterns: [
      /\b(?:send|share|enter|verify)\b.{0,40}\b(?:password|login code|seed phrase|recovery phrase)\b/i,
      /\bdownload\b.{0,35}\b(?:crack|keygen|stealer|rat|malware)\b/i,
      /\b(?:steal|capture|harvest)\b.{0,30}\b(?:passwords?|credentials|logins?)\b/i,
    ],
    explanation: "The text may ask for sensitive credentials or promote a malicious download. Verify the destination independently and never share passwords or recovery phrases.",
  },
  {
    id: "regulated-goods",
    label: "Regulated goods promotion",
    severity: "advisory",
    confidence: 0.65,
    patterns: [
      /\b(?:buy|sell|ship|order|dm)\b.{0,35}\b(?:cocaine|fentanyl|heroin|meth|firearms?|guns?)\b/i,
      /\b(?:dealer|plug)\b.{0,25}\b(?:dm|message|telegram|snap)\b/i,
    ],
    explanation: "This text may promote access to a regulated or dangerous good. The tool cannot determine legality, intent or surrounding educational context.",
  },
  {
    id: "harassment",
    label: "Potential targeted abuse",
    severity: "advisory",
    confidence: 0.52,
    patterns: [
      /\b(?:go|let's) harass\b/i,
      /\b(?:threaten|doxx|expose) (?:them|her|him|this person)\b/i,
      /\b(?:everyone|you all)\s+(?:go|should)\s+(?:attack|harass|report)\s+@?[\w.]+/i,
    ],
    explanation: "The text may encourage targeting or exposing a person. Consider whether it reveals private information or invites harassment.",
  },
];

export function redactContactDetails(text: string): string {
  return text
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[email redacted]")
    .replace(/(?:\+?\d[\d ().-]{8,}\d)/g, "[number redacted]");
}

function collectMatches(text: string, patterns: RegExp[]): string[] {
  return Array.from(new Set(patterns.flatMap((pattern) => {
    const global = new RegExp(pattern.source, pattern.flags.includes("g") ? pattern.flags : `${pattern.flags}g`);
    return Array.from(text.matchAll(global), (match) => match[0].trim()).filter(Boolean);
  }))).slice(0, 3);
}

export function scanText(input: TextScanInput): TextScanResult {
  const parts = [input.caption ?? "", input.hashtags ?? "", input.transcript ?? ""];
  const combined = parts.filter(Boolean).join("\n");
  const findings: Finding[] = [];
  const signals: Signal[] = [];

  for (const rule of rules) {
    const evidence = collectMatches(combined, rule.patterns);
    if (evidence.length === 0) continue;
    findings.push(makeFinding({
      policyId: rule.id,
      label: rule.label,
      detail: rule.explanation,
      severity: rule.severity,
      confidence: rule.confidence,
      evidence,
      id: `text-${rule.id}`,
      recommendation: "Review the full context and official policy. Automated phrase matches can be wrong.",
    }));
    signals.push({
      id: `text-${rule.id}`,
      label: rule.label,
      value: `${evidence.length} phrase${evidence.length === 1 ? "" : "s"} matched`,
      note: evidence.slice(0, 2).join(" · "),
      tone: rule.severity === "not-allowed" ? "bad" : "warn",
    });
  }

  // High-precision patterns for common personal identifiers. Evidence is intentionally
  // masked so a possible phone number or email is not copied into result history.
  const emailFound = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i.test(combined);
  const phoneFound = /(?:\+?\d[\d ().-]{8,}\d)/.test(combined);
  const identifiers = [
    ...(emailFound ? ["[possible email address]"] : []),
    ...(phoneFound ? ["[possible phone number]"] : []),
  ];
  if (identifiers.length) {
    findings.push(makeFinding({
      policyId: "privacy",
      label: "Possible personal contact details",
      detail: "The text contains a string shaped like an email address or phone number. It may be public business information or a false match; check consent and redact sensitive details when appropriate.",
      severity: "advisory",
      confidence: 0.58,
      evidence: identifiers,
      id: "text-personal-data",
      recommendation: "Check that the person consented to publication. Evidence is masked and not stored as the original identifier.",
    }));
    signals.push({ id: "text-personal-data", label: "Contact detail pattern", value: identifiers.join(", "), tone: "warn" });
  }

  const wordCount = combined.trim() ? combined.trim().split(/\s+/).length : 0;
  signals.unshift({ id: "text-length", label: "Text checked", value: `${wordCount} words`, tone: "neutral" });
  const notes = ["Text checks run locally with a small set of phrase and format patterns. They do not understand intent, quotation, satire, reclaimed language or surrounding visual context."];
  if (/\b(?:#ad|#sponsored|paid partnership)\b/i.test(combined)) {
    signals.push({ id: "disclosure", label: "Disclosure wording", value: "Possible disclosure present", tone: "good" });
  }
  return { findings, signals, notes };
}
