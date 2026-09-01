import { RECOVERED_AGENT_PROFILES, type RecoveredAgentProfile } from "./axi";

export type CrossReferral = {
  referredSlug: string;
  referredName: string;
  referredDivision: string;
};

const PROFILE_BY_SLUG = new Map(RECOVERED_AGENT_PROFILES.map(profile => [profile.slug, profile]));

export function buildCrossReferralPrompt(agentSlug: string) {
  const current = PROFILE_BY_SLUG.get(agentSlug);
  const candidates = RECOVERED_AGENT_PROFILES
    .filter(profile => profile.slug !== agentSlug)
    .map(profile => `${profile.slug}: ${profile.title} (${profile.domains.slice(0, 3).join(", ")})`)
    .join("\n");
  return `CROSS-DOMAIN REFERRALS:\nYou may recommend another active source-backed profile when its specialty is materially relevant. Use the exact token @agent-slug only when a referral is justified; never invent a profile. You are currently ${current?.name ?? agentSlug}. Available profiles:\n${candidates}`;
}

export function detectReferralTags(content: string): CrossReferral[] {
  const seen = new Set<string>();
  const referrals: CrossReferral[] = [];
  const tagPattern = /@([a-z0-9]+(?:-[a-z0-9]+)*)/gi;
  let match: RegExpExecArray | null;
  while ((match = tagPattern.exec(content)) !== null) {
    const slug = match[1].toLowerCase();
    const profile = PROFILE_BY_SLUG.get(slug);
    if (!profile || seen.has(slug)) continue;
    seen.add(slug);
    referrals.push({ referredSlug: profile.slug, referredName: profile.name, referredDivision: profile.division });
  }
  return referrals;
}

export function suggestAgentsForQuery(query: string, excludeSlugs: string[] = [], limit = 3): RecoveredAgentProfile[] {
  const normalized = query.toLowerCase();
  return RECOVERED_AGENT_PROFILES
    .filter(profile => !excludeSlugs.includes(profile.slug))
    .map(profile => ({ profile, score: profile.routingKeywords.reduce((score, keyword) => score + (normalized.includes(keyword.toLowerCase()) ? 1 : 0), 0) }))
    .filter(item => item.score > 0)
    .sort((a, b) => b.score - a.score || a.profile.name.localeCompare(b.profile.name))
    .slice(0, Math.max(0, limit))
    .map(item => item.profile);
}
