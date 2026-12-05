import type { RuleSeverity } from "@/lib/types";

export const GUIDELINE_META = {
  title: "TikTok Community Guidelines",
  note: "This is a local topic summary, not an official or versioned policy copy. Always consult the current source text.",
  source: "https://www.tiktok.com/community-guidelines/en/",
};

export interface PolicyRule {
  id: string;
  title: string;
  summary: string;
  keywords: string[];
  notAllowed: string[];
  ageRestricted: string[];
  fyfIneligible: string[];
  labels: string[];
  exceptions: string[];
  enforcement: string[];
  source: string;
  sectionId: string;
  sectionTitle: string;
  severity?: RuleSeverity;
}

export interface GuidelineSection {
  id: string;
  title: string;
  blurb: string;
  accent: string;
  policies: PolicyRule[];
}

const source = GUIDELINE_META.source;
function policy(
  sectionId: string,
  sectionTitle: string,
  id: string,
  title: string,
  summary: string,
  keywords: string[],
  notAllowed: string[] = [],
  ageRestricted: string[] = [],
  fyfIneligible: string[] = [],
  labels: string[] = [],
  exceptions: string[] = [],
): PolicyRule {
  return {
    sectionId, sectionTitle, id, title, summary, keywords, notAllowed, ageRestricted,
    fyfIneligible, labels, exceptions, enforcement: [], source,
  };
}

export const GUIDELINE_SECTIONS: GuidelineSection[] = [
  {
    id: "safety-civility", title: "Safety & Civility", blurb: "Protecting people from violence, abuse and exploitation.", accent: "#fe2c55",
    policies: [
      policy("safety-civility", "Safety & Civility", "violence", "Violence and dangerous acts", "Content that threatens, promotes or facilitates serious violence can put people at risk.", ["violence", "threat", "weapon", "attack"], ["Credible threats, instructions or encouragement for serious violence."], [], ["Graphic violence may be unsuitable for recommendation."], [], ["Documentary, educational or news context can matter." ]),
      policy("safety-civility", "Safety & Civility", "hate", "Hateful behavior", "Attacks or dehumanising statements directed at people because of protected characteristics are harmful.", ["hate", "slur", "protected group", "dehumanize"], ["Promotion of violence, exclusion or dehumanisation against a protected group."]),
      policy("safety-civility", "Safety & Civility", "harassment", "Harassment and bullying", "Targeted abuse, threats, doxxing and coordinated harassment can cause real-world harm.", ["harassment", "bullying", "threat", "doxxing"], ["Targeted threats, repeated abuse or encouragement to harass a person."], [], ["Some criticism or discussion of public figures may have limited recommendation eligibility."], [], ["Counterspeech, reporting and non-abusive criticism are different contexts."]),
      policy("safety-civility", "Safety & Civility", "exploitation", "Exploitation and trafficking", "Content that facilitates exploitation, trafficking or coercion is prohibited.", ["trafficking", "exploitation", "coercion"], ["Offers, instructions or recruitment that facilitate exploitation or trafficking."]),
    ],
  },
  {
    id: "mental-health", title: "Mental & Behavioral Health", blurb: "Self-harm, suicide, eating disorders and risky behaviors.", accent: "#ff8a3d",
    policies: [
      policy("mental-health", "Mental & Behavioral Health", "self-harm", "Suicide and self-harm", "Supportive discussion is distinct from content that depicts, promotes or instructs self-harm.", ["suicide", "self-harm", "self harm", "cutting"], ["Encouragement, instructions or graphic depictions that promote self-harm."], [], ["Some sensitive discussion may have limited recommendation eligibility."], [], ["Recovery, prevention and support resources should be handled carefully."]),
      policy("mental-health", "Mental & Behavioral Health", "eating-disorders", "Disordered eating and body image", "Content promoting dangerous weight-control practices may harm viewers.", ["eating disorder", "starve", "purge", "extreme diet"], ["Promotion of dangerous eating-disorder behaviors or instructions."]),
      policy("mental-health", "Mental & Behavioral Health", "dangerous-acts", "Dangerous activities and challenges", "Imitable stunts can lead to serious injury, especially when presented as a challenge.", ["challenge", "stunt", "highway", "car surfing", "dangerous"], ["Instructions or encouragement for dangerous acts likely to cause serious injury."], [], ["Risky stunts may be ineligible for recommendation."], [], ["Safety-focused reporting and warnings are distinct from encouragement."]),
    ],
  },
  {
    id: "sensitive-content", title: "Sensitive & Mature Themes", blurb: "Sexual content, nudity, graphic material and age protections.", accent: "#b68cff",
    policies: [
      policy("sensitive-content", "Sensitive & Mature Themes", "sexual-content", "Sexual exploitation and explicit content", "Sexual exploitation and explicit sexual content can violate safety rules.", ["sexual", "explicit", "exploitation"], ["Sexual exploitation, non-consensual sexual content or explicit sexual acts."]),
      policy("sensitive-content", "Sensitive & Mature Themes", "nudity", "Nudity and body exposure", "Nudity rules depend on context, age and the nature of the material.", ["nudity", "nude", "exposure"], ["Sexualised nudity or exploitative exposure."]),
      policy("sensitive-content", "Sensitive & Mature Themes", "graphic-content", "Violent and graphic content", "Graphic injury or gore may be restricted or unsuitable for broad audiences.", ["gore", "graphic", "injury", "blood"], [], ["Graphic material may require age protections."], ["Some disturbing content may be ineligible for the For You feed."]),
    ],
  },
  {
    id: "integrity", title: "Integrity & Authenticity", blurb: "Misinformation, manipulation, spam and synthetic media disclosures.", accent: "#f5d90a",
    policies: [
      policy("integrity", "Integrity & Authenticity", "misinformation", "Misinformation", "False claims that can cause significant harm require careful review and context.", ["misinformation", "cure", "doctors don't want", "election", "false claim"], ["Harmful false claims presented as fact, especially about health or civic processes."], [], ["Unverified claims may be limited in recommendation."], [], ["Satire, opinion, corrections and reliable sourcing change interpretation."]),
      policy("integrity", "Integrity & Authenticity", "fake-engagement", "Fake engagement and spam", "Buying, selling or artificially inflating engagement undermines authentic participation.", ["fake engagement", "followers", "likes", "views", "engagement", "giveaway"], ["Services or instructions that sell or artificially inflate followers, likes, views or engagement."], [], ["Repetitive or manipulative spam can be recommendation-ineligible."]),
      policy("integrity", "Integrity & Authenticity", "synthetic-media", "AI-generated and edited media", "Realistic synthetic depictions may need a clear disclosure so viewers are not misled.", ["ai-generated", "synthetic", "deepfake", "edited media"], [], [], [], ["Disclose realistic AI-generated or substantially edited depictions when required."], ["Clearly fictional, artistic or non-realistic effects may be treated differently."]),
      policy("integrity", "Integrity & Authenticity", "impersonation", "Impersonation and deceptive behavior", "Accounts or content should not mislead people about identity or affiliation.", ["impersonation", "fake account", "deceptive"], ["Fraudulent impersonation or deceptive activity that causes harm."]),
    ],
  },
  {
    id: "regulated", title: "Regulated & Commercial Activities", blurb: "Scams, regulated goods, financial claims and commercial disclosures.", accent: "#25f4ee",
    policies: [
      policy("regulated", "Regulated & Commercial Activities", "scams", "Fraud, scams and deceptive schemes", "Fraudulent offers, credential theft and deceptive money-making schemes put users at risk.", ["scam", "phishing", "giveaway", "crypto", "free money", "verify"], ["Fraud, credential theft, deceptive giveaways or instructions to steal money or data."], [], ["High-risk financial promotions may be limited in recommendation."], [], ["Legitimate services should be clearly identified and claims substantiated."]),
      policy("regulated", "Regulated & Commercial Activities", "regulated-goods", "Regulated goods and services", "Promotion of restricted goods or services may be prohibited or age-limited.", ["regulated goods", "drugs", "weapons", "tobacco", "gambling"], ["Trade or facilitation involving prohibited or tightly restricted goods."]),
      policy("regulated", "Regulated & Commercial Activities", "commercial-disclosure", "Branded content and disclosure", "Commercial relationships should be made clear to viewers.", ["sponsored", "paid partnership", "brand", "affiliate"], [], [], [], ["Use clear disclosure for paid or incentivized promotion where required."]),
    ],
  },
  {
    id: "privacy-security", title: "Privacy & Security", blurb: "Personal information, account security and harmful links.", accent: "#3ddc84",
    policies: [
      policy("privacy-security", "Privacy & Security", "privacy", "Personal information and privacy", "Publishing sensitive personal data without consent can expose people to harm.", ["address", "phone number", "email", "doxxing", "personal data"], ["Sharing sensitive personal information to target or endanger someone."]),
      policy("privacy-security", "Privacy & Security", "cybersecurity", "Cybersecurity and malicious links", "Links and instructions that steal credentials or compromise devices are unsafe.", ["malware", "phishing", "credential", "password", "download"], ["Credential theft, malicious downloads or instructions that compromise accounts/devices."]),
    ],
  },
  {
    id: "recommendation", title: "Recommendation & Eligibility", blurb: "Content that may remain online but not be recommended broadly.", accent: "#7b8cff",
    policies: [
      policy("recommendation", "Recommendation & Eligibility", "fyf-eligibility", "For You feed eligibility", "Some content may be allowed on the platform but excluded from broad recommendation.", ["fyf", "recommendation", "ineligible"], [], [], ["Repeated, sensational or borderline material may have reduced recommendation eligibility."]),
      policy("recommendation", "Recommendation & Eligibility", "content-quality", "Reused, low-quality and unoriginal content", "Unoriginal or low-quality posts may not be suitable for recommendation.", ["reused", "low quality", "watermark", "unoriginal"], [], [], ["Reposted, minimally edited or low-quality content may be ineligible for recommendation."]),
    ],
  },
  {
    id: "enforcement", title: "Moderation & Enforcement", blurb: "How rules are applied and why context and appeals matter.", accent: "#a8b3c7",
    policies: [
      policy("enforcement", "Moderation & Enforcement", "enforcement-context", "Context, enforcement and appeals", "Automated flags are not a final moderation decision; context, local law and review matter.", ["context", "appeal", "moderation", "enforcement"], [], [], [], [], ["News, education, documentary and counterspeech contexts may be relevant."]),
    ],
  },
];

export const ALL_POLICIES = GUIDELINE_SECTIONS.flatMap((section) => section.policies);
export const GUIDELINE_PRINCIPLES = [
  { id: "dignity", title: "Protect human dignity", body: "Treat people with respect and avoid facilitating harm." },
  { id: "diversity", title: "Respect diverse communities", body: "Account for different backgrounds, experiences and viewpoints." },
  { id: "safety", title: "Prevent real-world harm", body: "Consider whether content could lead to concrete harm or exploitation." },
  { id: "authenticity", title: "Promote authenticity", body: "Avoid deceptive activity and make important context clear." },
  { id: "privacy", title: "Protect privacy", body: "Handle personal information with care and respect consent." },
  { id: "transparency", title: "Support transparency", body: "Explain rules and decisions in an understandable way." },
  { id: "consistency", title: "Apply rules consistently", body: "Use clear standards while accounting for relevant context." },
  { id: "context", title: "Allow context and expression", body: "Distinguish harmful promotion from reporting, education and counterspeech." },
];

export function getPolicy(policyId: string): PolicyRule | undefined {
  return ALL_POLICIES.find((item) => item.id === policyId);
}
