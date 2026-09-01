import { createHash } from "node:crypto";

export type ObservedHiveResponse = {
  slug: string;
  content: string;
  generated: boolean;
};

const ENGINEERING_OBJECTIVE_PATTERN = /\b(lattice|gyroid|tpms|lpbf|additive|ti-6al-4v|titanium|material|powder|thermal|fea|finite element|stress test|g-code|stl)\b/i;
const SOURCE_BACKED_ENGINEERING_SLUGS = ["lattice-engineering-agent", "quantum-materials-integrator", "molecular-engineer", "dr-patricia-huang"] as const;

export function prioritizeSourceBackedHiveSpecialists(objective: string, routedSlugs: string[], limit = 4) {
  const candidates = ENGINEERING_OBJECTIVE_PATTERN.test(objective)
    ? [...SOURCE_BACKED_ENGINEERING_SLUGS, ...routedSlugs]
    : routedSlugs;
  return Array.from(new Set(candidates)).slice(0, Math.max(1, Math.min(limit, 4)));
}

export function inferHiveOpportunitySector(objective: string) {
  const normalized = objective.toLowerCase();
  if (normalized.includes("lattice") || normalized.includes("material")) return "materials" as const;
  if (normalized.includes("biomedical") || normalized.includes("medical")) return "biomedical" as const;
  if (normalized.includes("manufactur") || normalized.includes("g-code")) return "manufacturing" as const;
  if (normalized.includes("space") || normalized.includes("aerospace")) return "space" as const;
  if (normalized.includes("crypt") || normalized.includes("security")) return "cryptology" as const;
  return "other" as const;
}

export function buildLiveHiveRunHash(input: {
  sessionId: number;
  sprintId: number;
  objective: string;
  responses: ObservedHiveResponse[];
  synthesis: string;
  synthesisGenerated: boolean;
}) {
  const ordered = [...input.responses].sort((left, right) => left.slug.localeCompare(right.slug));
  return createHash("sha256").update(JSON.stringify({ ...input, responses: ordered })).digest("hex");
}

export function mayCreateHiveOpportunity(responses: ObservedHiveResponse[], synthesis: string, synthesisGenerated: boolean) {
  return synthesisGenerated && synthesis.trim().length >= 20 && responses.some(response => response.generated && response.content.trim().length >= 20);
}
