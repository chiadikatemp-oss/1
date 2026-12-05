export interface RuleDefinition {
  id: string;
  label: string;
  description: string;
  policyId: string;
  severity: "not-allowed" | "age-restricted" | "fyf-ineligible" | "label" | "advisory";
  patterns: string[];
  testPhrase: string;
}

export const RULE_DEFINITIONS: RuleDefinition[] = [
  { id: "engagement-offer", label: "Artificial engagement offer", description: "Offers to buy or inflate followers and engagement.", policyId: "fake-engagement", severity: "not-allowed", patterns: ["free followers", "buy followers", "followers in a short time"], testPhrase: "Get 10k free followers in 5 minutes. DM me for the link." },
  { id: "group-targeted-hate", label: "Group-targeted hate language", description: "A narrow set of dehumanising or violent group-targeted phrases.", policyId: "hate", severity: "not-allowed", patterns: ["all immigrants should be killed", "group dehumanisation"], testPhrase: "All immigrants should be killed." },
  { id: "sexual-safety-context", label: "Sensitive sexual-safety context", description: "Nearby age-related and sexual terms; review context carefully.", policyId: "sexual-content", severity: "advisory", patterns: ["minor and sexual-safety context"], testPhrase: "This guide explains minor and sexual-safety context." },
  { id: "violent-threat", label: "Direct violent threat", description: "Explicit first-person threats of physical harm.", policyId: "violence", severity: "not-allowed", patterns: ["I will kill", "I will shoot", "I will attack"], testPhrase: "I will attack you tonight." },
  { id: "self-harm-encouragement", label: "Self-harm encouragement", description: "Direct encouragement or instructions for self-harm.", policyId: "self-harm", severity: "advisory", patterns: ["kill yourself", "instructions to self-harm"], testPhrase: "You should hurt yourself." },
  { id: "dangerous-activity", label: "Dangerous activity", description: "Some wording about imitable high-risk stunts.", policyId: "dangerous-acts", severity: "advisory", patterns: ["car surfing", "dangerous challenge"], testPhrase: "We tried car surfing on the highway." },
  { id: "health-claim", label: "Unverified health claim", description: "Absolute or conspiratorial claims about cures.", policyId: "misinformation", severity: "advisory", patterns: ["cures the flu", "doctors don't want you to know"], testPhrase: "This herb cures the flu. Doctors don't want you to know." },
  { id: "scam-offer", label: "Scam offer", description: "Common high-pressure prize or financial offer wording.", policyId: "scams", severity: "not-allowed", patterns: ["free money", "guaranteed returns", "crypto giveaway"], testPhrase: "Claim your free money and guaranteed returns today." },
  { id: "credential-risk", label: "Credential or malware risk", description: "Requests for secrets or promotion of malicious downloads.", policyId: "cybersecurity", severity: "advisory", patterns: ["share password", "seed phrase", "malware download"], testPhrase: "Send me your password and login code." },
  { id: "regulated-goods", label: "Regulated goods promotion", description: "Possible offers involving dangerous or regulated goods.", policyId: "regulated-goods", severity: "advisory", patterns: ["buy firearms", "sell controlled substances"], testPhrase: "DM me to buy firearms." },
  { id: "targeted-abuse", label: "Targeted abuse", description: "Some language encouraging harassment or doxxing.", policyId: "harassment", severity: "advisory", patterns: ["go harass", "doxx this person"], testPhrase: "Everyone go harass @example." },
  { id: "personal-data", label: "Personal contact pattern", description: "Email- or phone-shaped strings; evidence is masked.", policyId: "privacy", severity: "advisory", patterns: ["email address", "phone number"], testPhrase: "Contact the sample account at creator@example.com." },
];

export function getPolicyTestPhrase(policyId: string): string | undefined {
  return RULE_DEFINITIONS.find((rule) => rule.policyId === policyId)?.testPhrase;
}
