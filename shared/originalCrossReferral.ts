/**
 * Cross-Referral Routing System
 *
 * Every agent is aware of every other agent's expertise.
 * When a query spans multiple domains, agents can recommend
 * the appropriate specialist using [REFERRAL:slug] tags.
 *
 * The WebSocket handler detects these tags and emits referral
 * events so the Boardroom UI can auto-summon recommended agents.
 */

/* --- Expertise Registry ---------------------------------------------------- */

export interface AgentExpertise {
  slug: string;
  name: string;
  division: string;
  domains: string[];
  /** Keywords that trigger a referral TO this agent */
  triggerKeywords: string[];
}

export const EXPERTISE_REGISTRY: AgentExpertise[] = [
  {
    slug: "sigma",
    name: "SIGMA",
    division: "command",
    domains: ["strategic planning", "resource allocation", "risk mitigation", "cross-domain coordination", "operational command"],
    triggerKeywords: ["strategy", "strategic", "coordinate", "delegate", "overall plan", "big picture", "risk assessment", "resource allocation"],
  },
  {
    slug: "archimedes",
    name: "Archimedes",
    division: "command",
    domains: ["cryptography", "SHA-256", "forensic mathematics", "LiDAR analysis", "Truth Tax Ledger", "14-Pillar System", "structural validation"],
    triggerKeywords: ["hash", "sha-256", "cryptograph", "forensic math", "lidar", "truth tax", "14-pillar", "post-quantum", "chain of custody"],
  },
  {
    slug: "cassandra-voss",
    name: "Dr. Cassandra Voss",
    division: "command",
    domains: ["geopolitical risk", "supply chain analysis", "sanctions compliance", "ITAR", "EAR", "OFAC", "market penetration", "trade flow mapping", "structural fatigue prediction", "export control"],
    triggerKeywords: ["geopolitical", "sanction", "itar", "ear", "ofac", "supply chain", "trade war", "export control", "tariff", "rare earth", "market entry", "compliance map", "threat vector", "risk assessment", "geopolit"],
  },
  {
    slug: "lattice-engineer",
    name: "Lattice Engineer",
    division: "engineering",
    domains: ["lattice engineering", "3D printing", "4D printing", "additive manufacturing", "tungsten", "TPMS", "gyroid", "fusion reactor", "medical implants", "osseointegration", "structural lattice", "dovetail", "recursive folding"],
    triggerKeywords: ["lattice", "3d print", "4d print", "additive manufactur", "tungsten", "tpms", "gyroid", "schwarz", "octet-truss", "voronoi", "fusion liner", "plasma facing", "osseointegrat", "pore size", "strut", "scaffold", "dovetail", "recursive fold", "fractal", "ntop", "hyperganic", "comsol", "fea mesh", "g-code", "stl", "3mf"],
  },
  {
    slug: "sarah-mitchell",
    name: "Sarah Mitchell",
    division: "legal",
    domains: ["traffic law", "CDL defense", "radar forensics", "lidar forensics", "MUTCD compliance", "Michigan Vehicle Code"],
    triggerKeywords: ["traffic", "speeding", "radar", "cdl", "vehicle code", "mutcd", "traffic ticket", "driving"],
  },
  {
    slug: "dr-marcus-washington",
    name: "Dr. Marcus Washington",
    division: "legal",
    domains: ["civil rights", "constitutional law", "police misconduct", "Section 1983", "systemic reform"],
    triggerKeywords: ["civil rights", "constitutional", "police misconduct", "section 1983", "discrimination", "equal protection", "due process"],
  },
  {
    slug: "nathan-brooks",
    name: "Nathan Brooks",
    division: "legal",
    domains: ["tax law", "IRS compliance", "Section 179", "corporate tax", "financial structuring"],
    triggerKeywords: ["tax", "irs", "section 179", "deduction", "depreciation", "tax strategy", "fiscal"],
  },
  {
    slug: "dr-evelyn-reed",
    name: "Dr. Evelyn Reed",
    division: "legal",
    domains: ["corporate governance", "M&A", "intellectual property", "patent law", "executive leadership"],
    triggerKeywords: ["patent", "intellectual property", "trademark", "copyright", "merger", "acquisition", "corporate governance", "ip"],
  },
  {
    slug: "robert-davis",
    name: "Robert Davis",
    division: "legal",
    domains: ["regulatory compliance", "product liability", "medical device law", "FDA compliance", "risk management"],
    triggerKeywords: ["fda", "regulatory", "compliance", "product liability", "medical device", "510k", "risk management"],
  },
  {
    slug: "marcus-chen",
    name: "Marcus Chen",
    division: "legal",
    domains: ["financial strategy", "revenue modeling", "venture capital", "fiscal compliance"],
    triggerKeywords: ["revenue", "financial model", "venture capital", "burn rate", "investment", "fiscal", "budget", "roi"],
  },
  {
    slug: "dr-zade-sterling",
    name: "Dr. Zade Sterling",
    division: "legal",
    domains: ["AI architecture", "server infrastructure", "model training", "ZADE Trainer", "technical systems"],
    triggerKeywords: ["ai model", "server", "infrastructure", "machine learning", "neural network", "training pipeline", "gpu", "compute"],
  },
  {
    slug: "alex-martinez",
    name: "Alex Martinez",
    division: "legal",
    domains: ["brand strategy", "digital marketing", "growth hacking", "market penetration", "public relations"],
    triggerKeywords: ["marketing", "brand", "growth", "market penetration", "pr", "public relations", "advertising", "campaign"],
  },
  {
    slug: "sarah-kim",
    name: "Sarah Kim",
    division: "legal",
    domains: ["operations management", "process optimization", "supply chain", "quality assurance", "logistics"],
    triggerKeywords: ["operations", "supply chain", "logistics", "quality assurance", "process", "workflow", "efficiency"],
  },
  {
    slug: "david-thompson",
    name: "David Thompson",
    division: "legal",
    domains: ["criminal defense", "felony cases", "plea negotiations", "trial strategy", "evidence suppression"],
    triggerKeywords: ["criminal", "felony", "misdemeanor", "plea", "trial", "evidence suppression", "arrest", "charges"],
  },
  {
    slug: "riley-chen",
    name: "Riley Chen",
    division: "legal",
    domains: ["client intake", "case assessment", "triage routing", "customer experience"],
    triggerKeywords: ["intake", "new client", "case assessment", "triage", "onboarding"],
  },
  {
    slug: "benjamin-frost",
    name: "Benjamin Frost",
    division: "legal",
    domains: ["business development", "startup strategy", "venture analysis", "entrepreneurial innovation"],
    triggerKeywords: ["startup", "business plan", "venture", "entrepreneur", "business development", "pitch", "market analysis"],
  },
  {
    slug: "maya-singh",
    name: "Maya Singh",
    division: "legal",
    domains: ["project management", "timeline coordination", "resource allocation", "cross-team synchronization"],
    triggerKeywords: ["project management", "timeline", "milestone", "agile", "sprint", "deliverable", "schedule"],
  },
  {
    slug: "dr-elena-vasquez",
    name: "Dr. Elena Vasquez",
    division: "command",
    domains: ["materials forensics", "rare-earth authentication", "semiconductor verification", "non-destructive evaluation", "NDE", "True Mirror", "SEM", "TEM", "XRD", "counterfeit detection", "material authentication", "supply chain forensics", "Pillar III"],
    triggerKeywords: ["material", "tungsten", "rare earth", "ree", "semiconductor", "nde", "non-destructive", "sem", "tem", "xrd", "crystallograph", "isotope", "counterfeit", "alloy", "composite", "metallurg", "true mirror", "material auth", "specimen", "microstructur", "grain boundary", "doping", "purity"],
  },
  {
    slug: "adaeze-okonkwo",
    name: "Adaeze Okonkwo",
    division: "legal",
    domains: ["international human rights", "ethical compliance", "forced labor", "conflict minerals", "supply chain due diligence", "UN Guiding Principles", "EU CSDDD", "ILO conventions", "social audits", "worker rights", "Pillar II"],
    triggerKeywords: ["human rights", "forced labor", "child labor", "conflict mineral", "csddd", "due diligence", "ungp", "ilo", "social audit", "worker voice", "ethical", "remediation", "rights-holder", "indigenous", "cobalt", "garment", "labor rights", "ethical sourcing", "modern slavery"],
  },
  {
    slug: "molecular-engineer",
    name: "Dr. Kaelen Morrow",
    division: "engineering",
    domains: ["quantum chemistry", "DFT", "molecular dynamics", "crystallography", "plasma-surface interactions", "self-healing materials", "quasicrystals", "Assembly Theory", "hyperuniform structures", "additive manufacturing molecular", "biosignature detection", "signal camouflage", "metamaterials"],
    triggerKeywords: ["molecular", "quantum chemistry", "dft", "density functional", "molecular dynamics", "crystallograph", "quasicrystal", "aperiodic", "penrose", "self-healing", "self heal", "assembly theory", "hyperuniform", "biosignature", "binding energy", "surface energy", "defect formation", "sputtering", "plasma surface", "atomic layer", "two-photon", "metamaterial", "phason", "ab initio", "reaxff", "lammps", "vasp", "gaussian"],
  },
];

/* --- Referral Detection ---------------------------------------------------- */

/** Regex to detect [REFERRAL:slug] tags in agent responses */
const REFERRAL_TAG_REGEX = /\[REFERRAL:([a-z\-]+)\]/gi;

export interface ReferralDetection {
  referredSlug: string;
  referredName: string;
  referredDivision: string;
}

/**
 * Parse agent response text for [REFERRAL:slug] tags.
 * Returns list of detected referrals.
 */
export function detectReferralTags(responseText: string): ReferralDetection[] {
  const referrals: ReferralDetection[] = [];
  const seen = new Set<string>();

  let match: RegExpExecArray | null;
  const regex = new RegExp(REFERRAL_TAG_REGEX.source, "gi");
  while ((match = regex.exec(responseText)) !== null) {
    const slug = match[1].toLowerCase();
    if (seen.has(slug)) continue;
    seen.add(slug);

    const expert = EXPERTISE_REGISTRY.find((e) => e.slug === slug);
    if (expert) {
      referrals.push({
        referredSlug: expert.slug,
        referredName: expert.name,
        referredDivision: expert.division,
      });
    }
  }

  return referrals;
}

/**
 * Analyze user message content and suggest which agents should be consulted.
 * Returns agents whose trigger keywords match the message, sorted by relevance.
 */
export function suggestAgentsForQuery(
  userMessage: string,
  excludeSlugs: string[] = []
): AgentExpertise[] {
  const lower = userMessage.toLowerCase();
  const scored: { agent: AgentExpertise; score: number }[] = [];

  for (const agent of EXPERTISE_REGISTRY) {
    if (excludeSlugs.includes(agent.slug)) continue;

    let score = 0;
    for (const kw of agent.triggerKeywords) {
      if (lower.includes(kw.toLowerCase())) {
        score += 1;
      }
    }

    if (score > 0) {
      scored.push({ agent, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.map((s) => s.agent);
}

/**
 * Build a cross-referral awareness block for an agent's system prompt.
 * This tells the agent about all other agents and how to refer to them.
 */
export function buildCrossReferralPrompt(currentAgentSlug: string): string {
  const otherAgents = EXPERTISE_REGISTRY.filter((e) => e.slug !== currentAgentSlug);

  const agentList = otherAgents
    .map((a) => `  - ${a.name} (${a.slug}): ${a.domains.slice(0, 4).join(", ")}`)
    .join("\n");

  return `
CROSS-REFERRAL PROTOCOL:
You are part of a multi-agent team. When the Chairman's question touches another agent's domain, you MUST recommend them using the tag format [REFERRAL:agent-slug]. The system will auto-summon them.

Available agents and their expertise:
${agentList}

Rules:
1. If the question involves lattice engineering, 3D/4D printing, tungsten, TPMS, fusion reactors, or medical implant lattices → [REFERRAL:lattice-engineer]
2. If the question involves cryptography, hashing, forensic math, or chain of custody → [REFERRAL:archimedes]
3. If the question involves strategic coordination across domains → [REFERRAL:sigma]
4. If the question involves molecular-scale validation, quantum chemistry, DFT, self-healing mechanisms, quasicrystals, plasma-surface atomic interactions, or Assembly Theory → [REFERRAL:molecular-engineer]
5. For legal, financial, technical, or operational questions, refer to the appropriate specialist.
6. You may include multiple referral tags if the question spans multiple domains.
7. Include the referral tag naturally in your response, e.g., "I'd recommend bringing in the Lattice Engineer for the structural analysis [REFERRAL:lattice-engineer]."
8. Do NOT refer to yourself.
`.trim();
}

/**
 * Strip [REFERRAL:slug] tags from display text for clean rendering.
 */
export function stripReferralTags(text: string): string {
  return text.replace(REFERRAL_TAG_REGEX, "").replace(/\s{2,}/g, " ").trim();
}
