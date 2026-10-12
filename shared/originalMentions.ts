/** Dynamic @-mention parsing for the restored Sovereign Boardroom. */
import { suggestAgentsForQuery } from "./originalCrossReferral";

export interface MentionAgentDirectoryEntry {
  slug: string;
  name: string;
  title: string;
  division: string;
  avatarColor: string;
}
export interface MentionMatch { raw: string; slugs: string[]; start: number; end: number; }
export interface MentionTarget {
  label: string; slug: string | null; type: "agent" | "collective"; color: string; description: string;
}
const MENTION_REGEX = /@([\w][\w.\-]*(?:\s[\w.\-]+)?)/g;
const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const HONORIFICS = new Set(["dr", "dr.", "doctor", "captain", "professor", "prof"]);

export function getMentionTargets(agentDefinitions: MentionAgentDirectoryEntry[]): MentionTarget[] {
  return [{ label: "Solicitor", slug: null, type: "collective", color: "#ff6b6b", description: "Legal specialists (collective routing)" },
    ...agentDefinitions.map(agent => ({ label: agent.name, slug: agent.slug, type: "agent" as const,
      color: agent.avatarColor, description: `${agent.title} · @${agent.slug}` }))];
}
function resolveSolicitorMention(fullMessage: string, agents: MentionAgentDirectoryEntry[]): string[] {
  const legalSlugs = agents.filter(agent => agent.division === "legal").map(agent => agent.slug);
  const suggested = suggestAgentsForQuery(fullMessage).filter(agent => legalSlugs.includes(agent.slug));
  if (suggested.length) return suggested.slice(0, 2).map(agent => agent.slug);
  const preferred = ["dr-evelyn-reed", "robert-davis"].filter(slug => legalSlugs.includes(slug));
  return preferred.length ? preferred : legalSlugs.slice(0, 2);
}
function resolveMention(text: string, fullMessage: string, agents: MentionAgentDirectoryEntry[]): string[] {
  const lower = text.toLowerCase();
  const exact = agents.find(a => lower === a.slug.toLowerCase() || lower === a.name.toLowerCase());
  if (exact) return [exact.slug];
  if (HONORIFICS.has(lower)) return [];
  if (["solicitor", "solicitors", "legal"].includes(lower)) return resolveSolicitorMention(fullMessage, agents);
  if (lower === "archi") return agents.filter(a => a.slug === "archimedes").map(a => a.slug);
  if (["lattice", "lattice engineer"].includes(lower)) {
    // Prefer the actual restored original; never return an absent synthetic slug.
    const original = agents.find(a => a.slug === "lattice-engineer");
    if (original) return [original.slug];
    const structural = agents.filter(a => /lattice/i.test(`${a.name} ${a.title}`));
    return structural.length === 1 ? [structural[0].slug] : [];
  }
  const candidates = agents.filter(a => {
    const parts = a.name.toLowerCase().split(/\s+/).filter(p => !HONORIFICS.has(p));
    return lower === parts[0] || lower === parts.at(-1);
  });
  return candidates.length === 1 ? [candidates[0].slug] : [];
}
export function parseMentions(text: string, agents: MentionAgentDirectoryEntry[]): MentionMatch[] {
  const matches: MentionMatch[] = [];
  const positions = /@/g;
  let position: RegExpExecArray | null;
  while ((position = positions.exec(text)) !== null) {
    const tail = text.slice(position.index + 1);
    // Exact slugs/full names win; command words after a mention are not part of its identity.
    const exact = agents.flatMap(a => [a.slug, a.name].map(label => ({ label, slug: a.slug })))
      .sort((a, b) => b.label.length - a.label.length)
      .find(a => new RegExp(`^${escapeRegex(a.label)}(?=$|[^\\w.-])`, "i").test(tail));
    let rawText: string;
    let slugs: string[];
    if (exact) { rawText = tail.slice(0, exact.label.length); slugs = [exact.slug]; }
    else {
      const raw = tail.match(/^[\w][\w.\-]*(?:\s[\w.\-]+)?/);
      if (!raw) continue;
      const two = raw[0];
      const first = two.split(/\s+/)[0];
      const resolved = resolveMention(two, text, agents);
      rawText = resolved.length ? two : first;
      slugs = resolved.length ? resolved : resolveMention(first, text, agents);
    }
    if (slugs.length) matches.push({ raw: `@${rawText}`, slugs, start: position.index, end: position.index + 1 + rawText.length });
  }
  return matches;
}
export function extractMentionedSlugs(text: string, agentDefinitions: MentionAgentDirectoryEntry[]): string[] {
  return Array.from(new Set(parseMentions(text, agentDefinitions).flatMap(match => match.slugs)));
}
/** Explicit addressing at the beginning of a request; unrelated text keeps selected-room routing. */
export function extractAddressedAgentSlugs(text: string, agents: MentionAgentDirectoryEntry[]): string[] {
  const mentions = extractMentionedSlugs(text, agents);
  if (mentions.length) return mentions;
  const trimmed = text.trim();
  const labels = agents.flatMap(a => [a.name, a.slug].map(label => ({ label, slug: a.slug })))
    .sort((a, b) => b.label.length - a.label.length);
  for (const entry of labels) {
    if (new RegExp(`^${escapeRegex(entry.label)}(?:\\s*[,!:]\\s*|\\s+(?:please\\s+)?(?:review|adopt|verify|inspect|respond|check|retrieve|acknowledge)\\b)`, "i").test(trimmed)) return [entry.slug];
  }
  if (/^lattice engineer\s*(?:[,!:]|\s+(?:please\s+)?(?:review|adopt|verify|inspect|respond|check|retrieve|acknowledge)\b)/i.test(trimmed))
    return resolveMention("lattice engineer", text, agents);
  return [];
}
export function stripMentionTags(text: string): string { return text.replace(MENTION_REGEX, "$1").trim(); }
export function getActiveMentionContext(text: string, cursorPosition: number): string | null {
  return text.slice(0, cursorPosition).match(/@([\w.\-]*)$/)?.[1] ?? null;
}
export function filterMentionTargets(partial: string, targets: MentionTarget[]): MentionTarget[] {
  if (!partial) return targets;
  const lower = partial.toLowerCase();
  return targets.filter(t => t.label.toLowerCase().startsWith(lower) || t.description.toLowerCase().includes(lower) || t.slug?.includes(lower));
}
