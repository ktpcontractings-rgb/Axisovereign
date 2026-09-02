/**
 * @-Mention Parsing System for the Sovereign Boardroom
 *
 * Supports three mention types:
 *   @Sigma       → routes to SIGMA (Lattice Lead)
 *   @Archimedes  → routes to Archimedes (Forensic Lead)
 *   @Solicitor   → routes to the most relevant Legal Expert(s) based on query context
 *   @<AgentName> → routes to any specific agent by first name or slug
 */

import { AGENT_DEFINITIONS, type AgentDef } from "./originalAgents";
import { suggestAgentsForQuery } from "./crossReferral";

export interface MentionMatch {
  /** The raw text matched (e.g., "@Sigma") */
  raw: string;
  /** Resolved agent slug(s) */
  slugs: string[];
  /** Start index in the original string */
  start: number;
  /** End index in the original string */
  end: number;
}

/** All mentionable targets for the autocomplete dropdown */
export interface MentionTarget {
  label: string;
  slug: string | null; // null for @Solicitor (collective)
  type: "agent" | "collective";
  color: string;
  description: string;
}

/**
 * Build the list of mentionable targets for the autocomplete UI.
 */
export function getMentionTargets(): MentionTarget[] {
  const targets: MentionTarget[] = [
    {
      label: "Sigma",
      slug: "sigma",
      type: "agent",
      color: "#00ff88",
      description: "Lattice Lead — 15,000 PSI physicist",
    },
    {
      label: "Archimedes",
      slug: "archimedes",
      type: "agent",
      color: "#ffd700",
      description: "Forensic Lead — PQC-SHA-256 cryptographer",
    },
    {
      label: "Solicitor",
      slug: null,
      type: "collective",
      color: "#ff6b6b",
      description: "The 13 Legal Experts (collective voice)",
    },
  ];

  // Add individual agents (excluding sigma/archimedes already listed)
  for (const def of AGENT_DEFINITIONS) {
    if (def.slug === "sigma" || def.slug === "archimedes") continue;
    const firstName = def.name.split(" ")[0];
    targets.push({
      label: firstName,
      slug: def.slug,
      type: "agent",
      color: def.avatarColor,
      description: def.title,
    });
  }

  return targets;
}

/**
 * Regex to detect @mentions in user input.
 * Matches @Word or @Two-Words (e.g., @Sigma, @Dr. Marcus, @Lattice Engineer)
 */
const MENTION_REGEX = /@([\w][\w.\-]*(?:\s[\w.\-]+)?)/g;

/**
 * Parse @mentions from user input text.
 * Returns the resolved agent slug(s) for each mention.
 */
export function parseMentions(text: string): MentionMatch[] {
  const matches: MentionMatch[] = [];
  const regex = new RegExp(MENTION_REGEX.source, "gi");
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    const mentionText = match[1].trim().toLowerCase();
    const resolved = resolveMention(mentionText, text);

    if (resolved.length > 0) {
      matches.push({
        raw: match[0],
        slugs: resolved,
        start: match.index,
        end: match.index + match[0].length,
      });
    }
  }

  return matches;
}

/**
 * Resolve a mention text to agent slug(s).
 */
function resolveMention(mentionText: string, fullMessage: string): string[] {
  const lower = mentionText.toLowerCase();

  // Direct matches
  if (lower === "sigma") return ["sigma"];
  if (lower === "archimedes" || lower === "archi") return ["archimedes"];
  if (lower === "lattice" || lower === "lattice-engineer" || lower === "lattice engineer") {
    return ["lattice-engineer"];
  }

  // Solicitor collective — fan out to the most relevant legal expert(s)
  if (lower === "solicitor" || lower === "solicitors" || lower === "legal") {
    return resolveSolicitorMention(fullMessage);
  }

  // Match by agent first name or slug
  for (const def of AGENT_DEFINITIONS) {
    const firstName = def.name.split(" ")[0].toLowerCase();
    const lastName = def.name.split(" ").slice(-1)[0].toLowerCase();
    if (lower === firstName || lower === lastName || lower === def.slug) {
      return [def.slug];
    }
  }

  // Match by partial name (e.g., "Dr. Marcus" → dr-marcus-washington)
  for (const def of AGENT_DEFINITIONS) {
    if (def.name.toLowerCase().includes(lower)) {
      return [def.slug];
    }
  }

  return [];
}

/**
 * Resolve @Solicitor to the most relevant legal expert(s) based on the message context.
 * Falls back to Dr. Evelyn Reed (CEO/Corporate Law) + Robert Davis (General Counsel) if no specific match.
 */
function resolveSolicitorMention(fullMessage: string): string[] {
  // Use the existing smart routing to find relevant legal agents
  const legalSlugs = AGENT_DEFINITIONS
    .filter((d) => d.division === "legal")
    .map((d) => d.slug);

  const suggested = suggestAgentsForQuery(fullMessage);
  const legalSuggested = suggested.filter((s) => legalSlugs.includes(s.slug));

  if (legalSuggested.length > 0) {
    // Return top 2 most relevant legal experts
    return legalSuggested.slice(0, 2).map((s) => s.slug);
  }

  // Default: CEO (Evelyn Reed) + General Counsel (Robert Davis)
  return ["dr-evelyn-reed", "robert-davis"];
}

/**
 * Extract all unique agent slugs from @mentions in a message.
 * This is what gets sent as targetAgentSlugs to the WebSocket.
 */
export function extractMentionedSlugs(text: string): string[] {
  const mentions = parseMentions(text);
  const slugSet = new Set<string>();
  for (const m of mentions) {
    for (const s of m.slugs) slugSet.add(s);
  }
  return Array.from(slugSet);
}

/**
 * Strip @mention tags from display text for clean rendering.
 */
export function stripMentionTags(text: string): string {
  return text.replace(MENTION_REGEX, "$1").trim();
}

/**
 * Check if the cursor is currently in an @mention context (for autocomplete).
 * Returns the partial text after @ if in context, null otherwise.
 */
export function getActiveMentionContext(
  text: string,
  cursorPosition: number
): string | null {
  // Look backwards from cursor for an @ that starts a mention
  const beforeCursor = text.slice(0, cursorPosition);
  const atMatch = beforeCursor.match(/@([\w.\-]*)$/);
  if (atMatch) {
    return atMatch[1]; // The partial text after @
  }
  return null;
}

/**
 * Filter mention targets based on partial input for autocomplete.
 */
export function filterMentionTargets(
  partial: string,
  targets: MentionTarget[]
): MentionTarget[] {
  if (!partial) return targets; // Show all if just "@"
  const lower = partial.toLowerCase();
  return targets.filter(
    (t) =>
      t.label.toLowerCase().startsWith(lower) ||
      t.description.toLowerCase().includes(lower)
  );
}
