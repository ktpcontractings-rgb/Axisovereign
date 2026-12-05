/**
 * Canonical ATDAI PostgreSQL matter substrate contracts.
 *
 * This module is intentionally independent of the deployed MySQL/Drizzle schema.
 * It describes the source-only PostgreSQL target and is consumed by the injectable
 * DurableMatterStore boundary. See sql/atdai_matter_substrate.sql.
 */

export type UUID = string;
export type JsonObject = Record<string, unknown>;

export type MatterStatus = "active" | "paused" | "closed" | "archived";
export type PrivacyClass = "public" | "restricted" | "sensitive" | "highly_sensitive";
export type EvidenceState =
  | "unverified"
  | "source_verified"
  | "user_reported"
  | "inference"
  | "conflicting_authority"
  | "missing_facts"
  | "requires_human";

export interface PrincipalRow {
  id: UUID;
  userId: number | null;
  displayName: string | null;
  createdAt: string;
}

export interface MatterRow {
  id: UUID;
  ownerPrincipalId: UUID;
  title: string;
  status: MatterStatus;
  matterType: string | null;
  primaryJurisdictionCode: string | null;
  jurisdictionConfidence: number | null;
  privacyClass: PrivacyClass;
  metadata: JsonObject;
  createdAt: string;
  updatedAt: string;
}

export interface MatterParticipantRow {
  matterId: UUID;
  principalId: UUID;
  role: "owner" | "collaborator" | "lawyer" | "legal_aid" | "reviewer" | "agent" | "referral_provider";
  accessScope: JsonObject;
  addedAt: string;
  removedAt: string | null;
}

export interface AgentMemoryRow {
  id: UUID;
  matterId: UUID;
  principalId: UUID;
  agentId: string;
  memoryType: string;
  content: string;
  evidenceState: EvidenceState;
  sourceRef: string | null;
  memoryHash: string;
  metadata: JsonObject;
  createdAt: string;
}

export interface TruthTagRow {
  id: UUID;
  matterId: UUID;
  principalId: UUID;
  agentId: string | null;
  label: EvidenceState;
  claim: string;
  proofHash: string | null;
  sourceRef: string | null;
  metadata: JsonObject;
  createdAt: string;
}

export interface MatterCheckpointRow {
  id: UUID;
  matterId: UUID;
  principalId: UUID;
  agentId: string | null;
  checkpointType: "memory" | "truth_tag" | "handoff" | "response" | "workflow";
  state: JsonObject;
  stateHash: string;
  previousCheckpointId: UUID | null;
  createdAt: string;
}

export interface MatterStoreScope {
  principalId: UUID;
  matterId: UUID;
}

export interface CreateMatterInput {
  id?: UUID;
  ownerPrincipalId: UUID;
  title: string;
  status?: MatterStatus;
  matterType?: string | null;
  primaryJurisdictionCode?: string | null;
  jurisdictionConfidence?: number | null;
  privacyClass?: PrivacyClass;
  metadata?: JsonObject;
}

export interface MatterStoreAdapter {
  transaction<T>(work: (tx: MatterStoreTransaction) => Promise<T>): Promise<T>;
}

export interface MatterStoreTransaction {
  /** Must execute SET LOCAL app.current_principal_id in the same transaction. */
  setLocalPrincipal(principalId: UUID): Promise<void>;
  execute<T = unknown>(statement: string, parameters: readonly unknown[]): Promise<T[]>;
}

export const MATTER_TABLES = [
  "principals",
  "matters",
  "matter_participants",
  "matter_records",
  "agent_memory_records",
  "matter_truth_tags",
  "matter_checkpoints",
] as const;

/**
 * The SQL artifact explicitly enables and forces RLS. This is a deliberate
 * source-only posture requested for the canonical target. Before live use,
 * PostgreSQL policy-owner/helper recursion must be validated in a disposable
 * environment and deployment roles must be authorized; this repository does
 * not claim that gate is complete.
 */
export const RLS_POSTURE = {
  enabled: true,
  forced: true,
  disposableValidationStatus: "PASS" as const,
  liveDeploymentStatus: "UNVERIFIED" as const,
  blocker: "Production role configuration and live data migration remain unauthorized and unverified.",
};
