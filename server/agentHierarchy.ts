export const BOARDROOM_LEADER_SLUGS = [
  "sigma",
  "archimedes",
  "cassandra-voss",
  "elena-vasquez",
  "sarah-mitchell",
] as const;

export type BoardroomLeaderSlug = typeof BOARDROOM_LEADER_SLUGS[number];

export type HierarchyAgent = {
  id: number;
  originalAgentId: number | null;
  slug: string;
  name: string;
  title: string;
  division: string;
  specialty: string;
  sortOrder: number;
  status: string;
};

const LEADER_SET = new Set<string>(BOARDROOM_LEADER_SLUGS);
const STOP_WORDS = new Set([
  "about", "after", "again", "against", "also", "been", "before", "being", "between", "could", "from", "have", "into", "need", "only", "other", "should", "that", "their", "them", "then", "there", "these", "they", "this", "those", "through", "what", "when", "where", "which", "while", "with", "would", "your",
]);

const ROUTING_ALIASES: Record<string, string[]> = {
  "drone-uas-specialist": ["drone", "uas", "uav", "lidar", "flight", "autonomous navigation", "bridge inspection", "digital twin", "infrastructure scan"],
  "cyrus-blackwell": ["cyrus", "cyber", "cybersecurity", "cryptography", "encryption", "post quantum", "pqc", "key management", "threat model", "zero trust"],
  "lattice-engineer": ["lattice", "gyroid", "tpms", "topology", "lpbf", "additive", "print", "fea", "stress", "dovetail"],
  "lattice-engineering-agent": ["lattice", "gyroid", "tpms", "topology", "lpbf", "additive", "print", "fea", "stress", "dovetail"],
  "molecular-engineer": ["material", "molecular", "metallurgy", "alloy", "weld", "powder", "microstructure", "nde", "dot"],
  "quantum-materials-integrator": ["quantum", "material", "dft", "tddft", "operando", "failure", "metrology"],
};

function searchableText(agent: HierarchyAgent) {
  return `${agent.slug} ${agent.name} ${agent.title} ${agent.division} ${agent.specialty}`.toLowerCase();
}

function queryTerms(objective: string) {
  return Array.from(new Set(objective.toLowerCase().match(/[a-z0-9][a-z0-9-]{2,}/g) ?? []))
    .filter(term => !STOP_WORDS.has(term));
}

export function isBoardroomLeader(slug: string): slug is BoardroomLeaderSlug {
  return LEADER_SET.has(slug);
}

export function leaderForSpecialist(agent: HierarchyAgent): BoardroomLeaderSlug {
  const text = searchableText(agent);
  if (agent.division === "legal") return "sarah-mitchell";
  if (/crypt|cyber|security|ledger|forensic|custody|pqc|encryption/.test(text)) return "archimedes";
  if (/geopolit|market|supply chain|regulat|government|defense contract|capture|policy/.test(text)) return "cassandra-voss";
  if (/operation|project|program management|infrastructure|robot|automation|systems architect|digital twin|metrology/.test(text)) return "elena-vasquez";
  return "sigma";
}

export function scoreSpecialistForObjective(agent: HierarchyAgent, objective: string) {
  const text = searchableText(agent);
  const normalizedObjective = objective.toLowerCase();
  let score = 0;
  for (const term of queryTerms(objective)) if (text.includes(term)) score += term.length >= 8 ? 3 : 1;
  for (const alias of ROUTING_ALIASES[agent.slug] ?? []) if (normalizedObjective.includes(alias)) score += 12;
  if (normalizedObjective.includes(agent.name.toLowerCase()) || normalizedObjective.includes(agent.slug)) score += 50;
  return score;
}

export function selectIndependentSpecialists<T extends HierarchyAgent>(activeAgents: T[], objective: string, limit = 10) {
  const boundedLimit = Math.max(1, Math.min(12, Math.trunc(limit)));
  const specialists = activeAgents.filter(agent => agent.status === "active" && agent.originalAgentId !== null && !isBoardroomLeader(agent.slug));
  const ranked = specialists
    .map(agent => ({ agent, score: scoreSpecialistForObjective(agent, objective), leaderSlug: leaderForSpecialist(agent) }))
    .sort((left, right) => right.score - left.score || left.agent.sortOrder - right.agent.sortOrder);

  const selected: typeof ranked = [];
  const selectedSlugs = new Set<string>();
  for (const candidate of ranked.filter(candidate => candidate.score > 0)) {
    if (selected.length >= boundedLimit) break;
    selected.push(candidate);
    selectedSlugs.add(candidate.agent.slug);
  }
  for (const leaderSlug of BOARDROOM_LEADER_SLUGS) {
    if (selected.length >= boundedLimit || selected.some(candidate => candidate.leaderSlug === leaderSlug)) continue;
    const candidate = ranked.find(item => item.leaderSlug === leaderSlug && !selectedSlugs.has(item.agent.slug));
    if (candidate) {
      selected.push(candidate);
      selectedSlugs.add(candidate.agent.slug);
    }
  }
  for (const candidate of ranked) {
    if (selected.length >= boundedLimit) break;
    if (!selectedSlugs.has(candidate.agent.slug)) {
      selected.push(candidate);
      selectedSlugs.add(candidate.agent.slug);
    }
  }
  return selected;
}

export function selectRotatingHiveSpecialists<T extends HierarchyAgent>(activeAgents: T[], objective: string, limit: number, runCount: number) {
  const boundedLimit = Math.max(1, Math.min(12, Math.trunc(limit)));
  const specialists = activeAgents.filter(agent => agent.status === "active" && agent.originalAgentId !== null && !isBoardroomLeader(agent.slug));
  const ranked = specialists
    .map(agent => ({ agent, score: scoreSpecialistForObjective(agent, objective), leaderSlug: leaderForSpecialist(agent) }))
    .sort((left, right) => right.score - left.score || left.agent.sortOrder - right.agent.sortOrder);
  const selected = ranked.filter(item => item.score > 0).slice(0, Math.max(1, Math.ceil(boundedLimit / 2)));
  const selectedSlugs = new Set(selected.map(item => item.agent.slug));
  if (ranked.length) {
    const offset = Math.max(0, Math.trunc(runCount)) * boundedLimit % ranked.length;
    const rotated = [...ranked.slice(offset), ...ranked.slice(0, offset)];
    for (const item of rotated) {
      if (selected.length >= boundedLimit) break;
      if (!selectedSlugs.has(item.agent.slug)) {
        selected.push(item);
        selectedSlugs.add(item.agent.slug);
      }
    }
  }
  return selected;
}

export function buildActiveRosterReferralPrompt(currentAgentSlug: string, activeAgents: HierarchyAgent[]) {
  const directory = activeAgents
    .filter(agent => agent.status === "active" && agent.slug !== currentAgentSlug)
    .sort((left, right) => left.sortOrder - right.sortOrder)
    .map(agent => `@${agent.slug}: ${agent.name} — ${agent.title}`)
    .join("\n");
  return `ACTIVE TEAM DIRECTORY:\nYou may refer work to another active individual when its specialty is materially relevant. Use that agent's exact @slug and state the requested work; never invent an identity.\n${directory}`;
}

export function detectActiveReferralTags(content: string, activeAgents: HierarchyAgent[]) {
  const bySlug = new Map(activeAgents.map(agent => [agent.slug.toLowerCase(), agent]));
  const seen = new Set<string>();
  const referrals: Array<{ referredSlug: string; referredName: string; referredDivision: string }> = [];
  const pattern = /@([a-z0-9]+(?:-[a-z0-9]+)*)/gi;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(content)) !== null) {
    const slug = match[1].toLowerCase();
    const agent = bySlug.get(slug);
    if (!agent || seen.has(slug)) continue;
    seen.add(slug);
    referrals.push({ referredSlug: agent.slug, referredName: agent.name, referredDivision: agent.division });
  }
  return referrals;
}
