import { describe, expect, it } from "vitest";
import { BOARDROOM_LEADER_SLUGS, buildActiveRosterReferralPrompt, detectActiveReferralTags, leaderForSpecialist, selectIndependentSpecialists, selectRotatingHiveSpecialists, type HierarchyAgent } from "./agentHierarchy";
import { compactAgentLabel } from "../shared/agentPresentation";

const agent = (partial: Partial<HierarchyAgent> & Pick<HierarchyAgent, "slug" | "name" | "title" | "specialty">): HierarchyAgent => ({
  id: partial.id ?? Math.floor(Math.random() * 100000),
  originalAgentId: partial.originalAgentId ?? 1,
  slug: partial.slug,
  name: partial.name,
  title: partial.title,
  division: partial.division ?? "engineering",
  specialty: partial.specialty,
  sortOrder: partial.sortOrder ?? 1,
  status: partial.status ?? "active",
});

const roster: HierarchyAgent[] = [
  agent({ slug: "sigma", name: "SIGMA", title: "Chief Strategy Officer", specialty: "strategy", division: "command", sortOrder: 1 }),
  agent({ slug: "archimedes", name: "Archimedes", title: "Chief Cryptologist", specialty: "cryptography ledger", division: "command", sortOrder: 2 }),
  agent({ slug: "cassandra-voss", name: "Dr. Cassandra Voss", title: "Geopolitical Risk Strategist", specialty: "geopolitical supply chain", division: "command", sortOrder: 3 }),
  agent({ slug: "elena-vasquez", name: "Dr. Elena Vasquez", title: "Operations Lead", specialty: "operations", division: "command", sortOrder: 4 }),
  agent({ slug: "sarah-mitchell", name: "Sarah Mitchell", title: "Senior Legal Counsel", specialty: "legal", division: "legal", sortOrder: 5 }),
  agent({ slug: "drone-uas-specialist", name: "Captain Raven Skye", title: "Chief UAS Operations Officer", specialty: "drone UAS lidar autonomous navigation bridge digital twin", sortOrder: 20 }),
  agent({ slug: "cyrus-blackwell", name: "Cyrus Blackwell", title: "Chief Information Security Officer", specialty: "cybersecurity cryptography post quantum threat modeling", sortOrder: 21 }),
  agent({ slug: "lattice-engineer", name: "Dr. Kael Struthers", title: "Principal Lattice Engineer", specialty: "TPMS lattice topology LPBF", sortOrder: 22 }),
  agent({ slug: "legal-specialist", name: "Jordan Vale", title: "Counsel", specialty: "contract review", division: "legal", sortOrder: 23 }),
];

describe("five-leader hierarchical agent execution", () => {
  it("locks the established five Boardroom speakers", () => {
    expect(BOARDROOM_LEADER_SLUGS).toEqual(["sigma", "archimedes", "cassandra-voss", "elena-vasquez", "sarah-mitchell"]);
  });

  it("routes Raven, Cyrus, and lattice specialists independently by objective", () => {
    expect(selectIndependentSpecialists(roster, "Use drone lidar for bridge digital twin inspection", 4).map(item => item.agent.slug)).toContain("drone-uas-specialist");
    expect(selectIndependentSpecialists(roster, "Review post quantum cryptography and key threat model", 4).map(item => item.agent.slug)).toContain("cyrus-blackwell");
    expect(selectIndependentSpecialists(roster, "Develop an LPBF TPMS lattice topology", 4).map(item => item.agent.slug)).toContain("lattice-engineer");
  });

  it("assigns specialist packets to an accountable leader", () => {
    expect(leaderForSpecialist(roster.find(row => row.slug === "cyrus-blackwell")!)).toBe("archimedes");
    expect(leaderForSpecialist(roster.find(row => row.slug === "drone-uas-specialist")!)).toBe("elena-vasquez");
    expect(leaderForSpecialist(roster.find(row => row.slug === "legal-specialist")!)).toBe("sarah-mitchell");
  });

  it("makes the full active roster available for referrals", () => {
    const prompt = buildActiveRosterReferralPrompt("sigma", roster);
    expect(prompt).toContain("@drone-uas-specialist: Captain Raven Skye");
    expect(prompt).toContain("@cyrus-blackwell: Cyrus Blackwell");
    expect(detectActiveReferralTags("Consult @drone-uas-specialist and @cyrus-blackwell.", roster).map(item => item.referredSlug)).toEqual(["drone-uas-specialist", "cyrus-blackwell"]);
  });

  it("uses distinguishable labels instead of rendering every doctor as Dr.", () => {
    expect(compactAgentLabel("Dr. Kaelen Morrow")).toBe("Morrow");
    expect(compactAgentLabel("Dr. Kael Struthers")).toBe("Struthers");
    expect(compactAgentLabel("Captain Raven Skye")).toBe("Skye");
    expect(compactAgentLabel("Cyrus Blackwell")).toBe("Blackwell");
  });

  it("rotates autonomous work across distinct specialists while retaining relevant experts", () => {
    const first = selectRotatingHiveSpecialists(roster, "general R&D portfolio review", 2, 0).map(item => item.agent.slug);
    const second = selectRotatingHiveSpecialists(roster, "general R&D portfolio review", 2, 1).map(item => item.agent.slug);
    expect(first).toHaveLength(2);
    expect(second).toHaveLength(2);
    expect(second).not.toEqual(first);
  });
});
