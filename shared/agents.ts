import { RECOVERED_AGENT_PROFILES } from "./axi";

export type AgentDef = {
  slug: string;
  name: string;
  title: string;
  division: "command" | "legal" | "infrastructure" | "engineering";
  specialty: string;
  systemPrompt: string;
  avatarColor: string;
  sortOrder: number;
  knowledgeBaseId?: string;
};

/**
 * Compatibility surface for the original Boardroom interaction model.
 * It intentionally derives only from the 20 currently source-backed profiles;
 * incomplete historical names are never activated by this adapter.
 */
export const AGENT_DEFINITIONS: AgentDef[] = RECOVERED_AGENT_PROFILES.map((profile, index) => ({
  slug: profile.slug,
  name: profile.name,
  title: profile.title,
  division: profile.division === "assurance" ? "legal" : profile.division,
  specialty: profile.specialty,
  systemPrompt: profile.instruction,
  avatarColor: profile.accent,
  sortOrder: index + 1,
}));

export const AGENT_LOOKUP = Object.fromEntries(AGENT_DEFINITIONS.map(agent => [agent.slug, agent]));

export const AGENTS_BY_DIVISION = AGENT_DEFINITIONS.reduce<Record<string, AgentDef[]>>((groups, agent) => {
  (groups[agent.division] ??= []).push(agent);
  return groups;
}, {});

export function generateAgentCryptoHash(slug: string): string {
  let hash = 0;
  for (const char of slug) hash = ((hash << 5) - hash) + char.charCodeAt(0) | 0;
  return Math.abs(hash).toString(16).padStart(8, "0").repeat(8).slice(0, 64);
}
