/** Dynamic @-mention parsing for the restored Sovereign Boardroom. */
import { suggestAgentsForQuery } from "./originalCrossReferral";

export interface MentionAgentDirectoryEntry {
  slug: string;
  name: string;
  title: string;
  division: string;
  avatarColor: string;
}

export interface MentionMatch {
  raw: string;
  slugs: string[];
  start: number;
  end: number;
}

export interface MentionTarget {
  label: string;
  slug: string | null;
  type: "agent" | "collective";
  color: string;
  description: string;
}

const MENTION_REGEX = /@([\w][\w.\-]*(?:\s[\w.\-]+)?)/g;

export function getMentionTargets(agentDefinitions: MentionAgentDirectoryEntry[]): MentionTarget[] {
  const targets: MentionTarget[] = [{
    label: "Solicitor",
    slug: null,
    type: "collective",
    color: "#ff6b6b",
    description: "Legal specialists (collective routing)",
  }];
  for (const agent of agentDefinitions) {
    targets.push({
      label: agent.name.split(" ")[0] ?? agent.name,
      slug: agent.slug,
      type: "agent",
      color: agent.avatarColor,
      description: agent.title,
    });
  }
  return targets;
}

function resolveSolicitorMention(fullMessage: string, agentDefinitions: MentionAgentDirectoryEntry[]): string[] {
  const legalSlugs = agentDefinitions.filter(agent => agent.division === "legal").map(agent => agent.slug);
  const suggested = suggestAgentsForQuery(fullMessage).filter(agent => legalSlugs.includes(agent.slug));
  if (suggested.length) return suggested.slice(0, 2).map(agent => agent.slug);
  const preferred = ["dr-evelyn-reed", "robert-davis"].filter(slug => legalSlugs.includes(slug));
  return preferred.length ? preferred : legalSlugs.slice(0, 2);
}

function resolveMention(mentionText: string, fullMessage: string, agentDefinitions: MentionAgentDirectoryEntry[]): string[] {
  const lower = mentionText.toLowerCase();
  if (lower === "sigma") return ["sigma"];
  if (lower === "archimedes" || lower === "archi") return ["archimedes"];
  if (lower === "lattice" || lower === "lattice-engineer" || lower === "lattice engineer") return ["lattice-engineer"];
  if (lower === "solicitor" || lower === "solicitors" || lower === "legal") return resolveSolicitorMention(fullMessage, agentDefinitions);
  for (const agent of agentDefinitions) {
    const nameParts = agent.name.toLowerCase().split(/\s+/);
    if (lower === nameParts[0] || lower === nameParts.at(-1) || lower === agent.slug || agent.name.toLowerCase().includes(lower)) return [agent.slug];
  }
  return [];
}

export function parseMentions(text: string, agentDefinitions: MentionAgentDirectoryEntry[]): MentionMatch[] {
  const matches: MentionMatch[] = [];
  const regex = new RegExp(MENTION_REGEX.source, "gi");
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const resolved = resolveMention(match[1]!.trim(), text, agentDefinitions);
    if (resolved.length) matches.push({ raw: match[0], slugs: resolved, start: match.index, end: match.index + match[0].length });
  }
  return matches;
}

export function extractMentionedSlugs(text: string, agentDefinitions: MentionAgentDirectoryEntry[]): string[] {
  return Array.from(new Set(parseMentions(text, agentDefinitions).flatMap(match => match.slugs)));
}

export function stripMentionTags(text: string): string {
  return text.replace(MENTION_REGEX, "$1").trim();
}

export function getActiveMentionContext(text: string, cursorPosition: number): string | null {
  return text.slice(0, cursorPosition).match(/@([\w.\-]*)$/)?.[1] ?? null;
}

export function filterMentionTargets(partial: string, targets: MentionTarget[]): MentionTarget[] {
  if (!partial) return targets;
  const lower = partial.toLowerCase();
  return targets.filter(target => target.label.toLowerCase().startsWith(lower) || target.description.toLowerCase().includes(lower));
}
