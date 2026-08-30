export type PlatformWorkstreamStatus = "implemented" | "controlled-contract" | "planned-adapter" | "evidence-gated";

export const AXI_PLATFORM_BLUEPRINT = [
  {
    id: "orchestration",
    name: "Multi-agent orchestration",
    status: "controlled-contract" as const,
    currentBoundary: "The clean workspace routes only the 20 source-backed profiles; missing or transcript-only names are never activated.",
    nextProof: "Direct profile definitions, bounded instructions, and human review for every additional profile.",
  },
  {
    id: "research-sprints",
    name: "Research sprint system",
    status: "planned-adapter" as const,
    currentBoundary: "Sprint records may be designed as human-governed work items; no autonomous research result or completion metric is claimed.",
    nextProof: "A versioned sprint schema with accountable owner, evidence links, review state, and reproducible completion criteria.",
  },
  {
    id: "knowledge-evidence",
    name: "Knowledge and evidence graph",
    status: "controlled-contract" as const,
    currentBoundary: "Vault documents, hashes, attribution, review status, and ledger links are preserved without copying protected bytes into claims.",
    nextProof: "A graph query layer that returns provenance and uncertainty alongside every relationship.",
  },
  {
    id: "truth-ledger",
    name: "Cryptographic truth ledger",
    status: "implemented" as const,
    currentBoundary: "Hash-linked events and secret-free portability records are available; a hash is tamper evidence, not proof of technical truth or legal validity.",
    nextProof: "Independent verification tooling and owner-controlled retention, backup, and key-management procedures.",
  },
  {
    id: "ip-governance",
    name: "IP and filing governance",
    status: "controlled-contract" as const,
    currentBoundary: "Confidential evidence, qualified-review states, limited-release authorizations, and non-attorney boundaries are enforced.",
    nextProof: "Qualified counsel review and attributable filing records before any legal or public statement.",
  },
  {
    id: "engineering",
    name: "Engineering provenance",
    status: "evidence-gated" as const,
    currentBoundary: "External CAD, mesh, physics simulation, slicing, machine review, and physical-test receipts are metadata-only and never certify output.",
    nextProof: "Real geometry, material, solver, machine, slicer, safety-envelope, dry-run, and independent-test artifacts.",
  },
  {
    id: "sovereign-infrastructure",
    name: "Owner-controlled infrastructure",
    status: "planned-adapter" as const,
    currentBoundary: "The migration runbook and secret-free portability manifest define replacement points; private hardware is not represented as deployed today.",
    nextProof: "Owner-controlled compute, storage, database, identity, backup, reverse proxy, monitoring, and rollback validation.",
  },
] as const;

export const PLATFORM_STATUS_LABELS: Record<PlatformWorkstreamStatus, string> = {
  implemented: "Implemented control",
  "controlled-contract": "Controlled contract",
  "planned-adapter": "Planned adapter",
  "evidence-gated": "Evidence gated",
};
