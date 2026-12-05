import { createHash } from "node:crypto";
import type {
  AgentMemoryRow,
  CreateMatterInput,
  JsonObject,
  MatterCheckpointRow,
  MatterRow,
  MatterStoreAdapter,
  MatterStoreScope,
  MatterStoreTransaction,
  MatterStatus,
  TruthTagRow,
  UUID,
} from "../shared/matter_schema";

export interface MatterRecordEnvelope {
  id: UUID;
  matterId: UUID;
  principalId: UUID;
  recordType: string;
  payload: JsonObject;
  evidenceState: AgentMemoryRow["evidenceState"];
  correlationId: string;
  createdAt: string;
}

export interface CreateMemoryInput {
  id?: UUID;
  matterId: UUID;
  principalId: UUID;
  agentId: string;
  memoryType: string;
  content: string;
  evidenceState: AgentMemoryRow["evidenceState"];
  sourceRef?: string | null;
  memoryHash?: string;
  metadata?: JsonObject;
}

export interface CreateTruthTagInput {
  id?: UUID;
  matterId: UUID;
  principalId: UUID;
  agentId?: string | null;
  label: TruthTagRow["label"];
  claim: string;
  proofHash?: string | null;
  sourceRef?: string | null;
  metadata?: JsonObject;
}

export interface CreateCheckpointInput {
  id?: UUID;
  matterId: UUID;
  principalId: UUID;
  agentId?: string | null;
  checkpointType: MatterCheckpointRow["checkpointType"];
  state: JsonObject;
  stateHash?: string;
  previousCheckpointId?: UUID | null;
}

export interface VaultStatusReview {
  legacyDocumentId: number;
  reviewNote: string;
  reviewHash: string;
}

export interface DurableMatterStore {
  createMatter(input: CreateMatterInput, principalId: UUID): Promise<MatterRow>;
  getMatter(scope: MatterStoreScope): Promise<MatterRow | null>;
  listMatters(principalId: UUID, status?: MatterStatus): Promise<MatterRow[]>;
  recordAgentMemory(input: CreateMemoryInput, scope: MatterStoreScope): Promise<AgentMemoryRow>;
  listAgentMemory(scope: MatterStoreScope, agentId?: string): Promise<AgentMemoryRow[]>;
  recordTruthTag(input: CreateTruthTagInput, scope: MatterStoreScope): Promise<TruthTagRow>;
  createCheckpoint(input: CreateCheckpointInput, scope: MatterStoreScope): Promise<MatterCheckpointRow>;
  listMatterRecords(scope: MatterStoreScope, recordType: string): Promise<MatterRecordEnvelope[]>;
  recordMatterRecord(scope: MatterStoreScope, input: { recordType: string; payload: JsonObject; correlationId: string; createdAt?: string }): Promise<MatterRecordEnvelope>;
  updateMatterRecordPayload(scope: MatterStoreScope, recordId: UUID, payload: JsonObject, review?: VaultStatusReview): Promise<MatterRecordEnvelope | null>;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const HASH_RE = /^[0-9a-f]{64}$/i;

function assertUuid(value: string, label: string): asserts value is UUID {
  if (!UUID_RE.test(value)) throw new Error(`${label} must be a valid UUID`);
}

function assertHash(value: string, label: string): void {
  if (!HASH_RE.test(value)) throw new Error(`${label} must be a lowercase or uppercase SHA-256 hex digest`);
}

function assertScope(scope: MatterStoreScope): void {
  assertUuid(scope.principalId, "principalId");
  assertUuid(scope.matterId, "matterId");
}

function digestJson(value: unknown): string {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

function requiredScope(scope: MatterStoreScope, matterId: string, principalId: string): void {
  assertScope(scope);
  assertUuid(matterId, "matterId");
  assertUuid(principalId, "principalId");
  if (scope.matterId !== matterId || scope.principalId !== principalId) {
    throw new Error("Matter scope does not match the authenticated principal and matter");
  }
}

export class PostgresDurableMatterStore implements DurableMatterStore {
  public constructor(private readonly adapter: MatterStoreAdapter) {}

  private async scoped<T>(scope: MatterStoreScope, work: (tx: MatterStoreTransaction) => Promise<T>): Promise<T> {
    assertScope(scope);
    return this.adapter.transaction(async tx => {
      await tx.setLocalPrincipal(scope.principalId);
      return work(tx);
    });
  }

  async createMatter(input: CreateMatterInput, principalId: UUID): Promise<MatterRow> {
    assertUuid(principalId, "principalId");
    assertUuid(input.ownerPrincipalId, "ownerPrincipalId");
    if (principalId !== input.ownerPrincipalId) throw new Error("Only the matter owner principal may create the matter");
    const params = [
      input.id ?? null,
      input.ownerPrincipalId,
      input.title,
      input.status ?? "active",
      input.matterType ?? null,
      input.primaryJurisdictionCode ?? null,
      input.jurisdictionConfidence ?? null,
      input.privacyClass ?? "restricted",
      JSON.stringify(input.metadata ?? {}),
    ] as const;
    const rows = await this.adapter.transaction(async tx => {
      await tx.setLocalPrincipal(principalId);
      return tx.execute<MatterRow>(
        `INSERT INTO matters (id, owner_principal_id, title, status, matter_type, primary_jurisdiction_code, jurisdiction_confidence, privacy_class, metadata)
         VALUES (COALESCE($1::uuid, gen_random_uuid()), $2::uuid, $3, $4, $5, $6, $7, $8, $9::jsonb)
         RETURNING id, owner_principal_id AS "ownerPrincipalId", title, status, matter_type AS "matterType", primary_jurisdiction_code AS "primaryJurisdictionCode", jurisdiction_confidence AS "jurisdictionConfidence", privacy_class AS "privacyClass", metadata, created_at AS "createdAt", updated_at AS "updatedAt"`,
        params,
      );
    });
    if (!rows[0]) throw new Error("Matter insert returned no row");
    return rows[0];
  }

  async getMatter(scope: MatterStoreScope): Promise<MatterRow | null> {
    return this.scoped(scope, async tx => {
      const rows = await tx.execute<MatterRow>(
        `SELECT id, owner_principal_id AS "ownerPrincipalId", title, status, matter_type AS "matterType", primary_jurisdiction_code AS "primaryJurisdictionCode", jurisdiction_confidence AS "jurisdictionConfidence", privacy_class AS "privacyClass", metadata, created_at AS "createdAt", updated_at AS "updatedAt" FROM matters WHERE id = $1::uuid AND app_can_access_matter(id)`,
        [scope.matterId],
      );
      return rows[0] ?? null;
    });
  }

  async listMatters(principalId: UUID, status?: MatterStatus): Promise<MatterRow[]> {
    assertUuid(principalId, "principalId");
    return this.adapter.transaction(async tx => {
      await tx.setLocalPrincipal(principalId);
      return tx.execute<MatterRow>(
        `SELECT id, owner_principal_id AS "ownerPrincipalId", title, status, matter_type AS "matterType", primary_jurisdiction_code AS "primaryJurisdictionCode", jurisdiction_confidence AS "jurisdictionConfidence", privacy_class AS "privacyClass", metadata, created_at AS "createdAt", updated_at AS "updatedAt" FROM matters WHERE app_can_access_matter(id) AND ($1::text IS NULL OR status = $1::text) ORDER BY updated_at DESC`,
        [status ?? null],
      );
    });
  }

  async recordAgentMemory(input: CreateMemoryInput, scope: MatterStoreScope): Promise<AgentMemoryRow> {
    requiredScope(scope, input.matterId, input.principalId);
    const memoryHash = input.memoryHash ?? digestJson({ content: input.content, evidenceState: input.evidenceState, sourceRef: input.sourceRef ?? null });
    assertHash(memoryHash, "memoryHash");
    const rows = await this.scoped(scope, tx => tx.execute<AgentMemoryRow>(
      `INSERT INTO agent_memory_records (id, matter_id, principal_id, agent_id, memory_type, content, evidence_state, source_ref, memory_hash, metadata) VALUES (COALESCE($1::uuid, gen_random_uuid()), $2::uuid, $3::uuid, $4, $5, $6, $7, $8, $9, $10::jsonb) RETURNING id, matter_id AS "matterId", principal_id AS "principalId", agent_id AS "agentId", memory_type AS "memoryType", content, evidence_state AS "evidenceState", source_ref AS "sourceRef", memory_hash AS "memoryHash", metadata, created_at AS "createdAt"`,
      [input.id ?? null, input.matterId, input.principalId, input.agentId, input.memoryType, input.content, input.evidenceState, input.sourceRef ?? null, memoryHash, JSON.stringify(input.metadata ?? {})],
    ));
    if (!rows[0]) throw new Error("Agent memory insert returned no row");
    return rows[0];
  }

  async listAgentMemory(scope: MatterStoreScope, agentId?: string): Promise<AgentMemoryRow[]> {
    return this.scoped(scope, tx => tx.execute<AgentMemoryRow>(
      `SELECT id, matter_id AS "matterId", principal_id AS "principalId", agent_id AS "agentId", memory_type AS "memoryType", content, evidence_state AS "evidenceState", source_ref AS "sourceRef", memory_hash AS "memoryHash", metadata, created_at AS "createdAt" FROM agent_memory_records WHERE matter_id = $1::uuid AND app_can_access_matter(matter_id) AND ($2::text IS NULL OR agent_id = $2::text) ORDER BY created_at ASC`,
      [scope.matterId, agentId ?? null],
    ));
  }

  async recordTruthTag(input: CreateTruthTagInput, scope: MatterStoreScope): Promise<TruthTagRow> {
    requiredScope(scope, input.matterId, input.principalId);
    if (input.proofHash) assertHash(input.proofHash, "proofHash");
    const rows = await this.scoped(scope, tx => tx.execute<TruthTagRow>(
      `INSERT INTO matter_truth_tags (id, matter_id, principal_id, agent_id, label, claim, proof_hash, source_ref, metadata) VALUES (COALESCE($1::uuid, gen_random_uuid()), $2::uuid, $3::uuid, $4, $5, $6, $7, $8, $9::jsonb) RETURNING id, matter_id AS "matterId", principal_id AS "principalId", agent_id AS "agentId", label, claim, proof_hash AS "proofHash", source_ref AS "sourceRef", metadata, created_at AS "createdAt"`,
      [input.id ?? null, input.matterId, input.principalId, input.agentId ?? null, input.label, input.claim, input.proofHash ?? null, input.sourceRef ?? null, JSON.stringify(input.metadata ?? {})],
    ));
    if (!rows[0]) throw new Error("Truth tag insert returned no row");
    return rows[0];
  }

  async createCheckpoint(input: CreateCheckpointInput, scope: MatterStoreScope): Promise<MatterCheckpointRow> {
    requiredScope(scope, input.matterId, input.principalId);
    const stateHash = input.stateHash ?? digestJson(input.state);
    assertHash(stateHash, "stateHash");
    const rows = await this.scoped(scope, tx => tx.execute<MatterCheckpointRow>(
      `INSERT INTO matter_checkpoints (id, matter_id, principal_id, agent_id, checkpoint_type, state, state_hash, previous_checkpoint_id) VALUES (COALESCE($1::uuid, gen_random_uuid()), $2::uuid, $3::uuid, $4, $5, $6::jsonb, $7, $8::uuid) RETURNING id, matter_id AS "matterId", principal_id AS "principalId", agent_id AS "agentId", checkpoint_type AS "checkpointType", state, state_hash AS "stateHash", previous_checkpoint_id AS "previousCheckpointId", created_at AS "createdAt"`,
      [input.id ?? null, input.matterId, input.principalId, input.agentId ?? null, input.checkpointType, JSON.stringify(input.state), stateHash, input.previousCheckpointId ?? null],
    ));
    if (!rows[0]) throw new Error("Checkpoint insert returned no row");
    return rows[0];
  }

  async listMatterRecords(scope: MatterStoreScope, recordType: string): Promise<MatterRecordEnvelope[]> {
    if (!recordType.trim()) throw new Error("recordType is required");
    return this.scoped(scope, tx => tx.execute<MatterRecordEnvelope>(
      `SELECT id, matter_id AS "matterId", principal_id AS "principalId", record_type AS "recordType", payload, evidence_state AS "evidenceState", correlation_id AS "correlationId", created_at AS "createdAt" FROM matter_records WHERE matter_id = $1::uuid AND record_type = $2 AND app_can_access_matter(matter_id) ORDER BY created_at DESC`,
      [scope.matterId, recordType],
    ));
  }

  async updateMatterRecordPayload(scope: MatterStoreScope, recordId: UUID, payload: JsonObject, review?: VaultStatusReview): Promise<MatterRecordEnvelope | null> {
    assertUuid(recordId, "recordId");
    if (!["pending", "verified", "rejected"].includes(String(payload.status)) || Object.keys(payload).some(key => key !== "status")) {
      throw new Error("Only a valid vault intake status patch is accepted");
    }
    if (review) {
      if (!Number.isSafeInteger(review.legacyDocumentId) || review.legacyDocumentId <= 0 || review.reviewNote.trim().length < 3 || review.reviewNote.length > 2000) throw new Error("Invalid vault review note");
      assertHash(review.reviewHash, "reviewHash");
    }
    return this.scoped(scope, async tx => {
      const rows = await tx.execute<MatterRecordEnvelope>(
        `UPDATE matter_records SET payload = jsonb_set(payload, '{status}', $3::jsonb) WHERE id = $1::uuid AND matter_id = $2::uuid AND record_type = 'legacy.vault_document' AND app_can_write_matter(matter_id) AND principal_id = app_current_principal_id() RETURNING id, matter_id AS "matterId", principal_id AS "principalId", record_type AS "recordType", payload, evidence_state AS "evidenceState", correlation_id AS "correlationId", created_at AS "createdAt"`,
        [recordId, scope.matterId, JSON.stringify(payload.status)],
      );
      if (!rows[0]) return null;
      if (review && rows[0].payload.id !== review.legacyDocumentId) throw new Error("Review note belongs to another legacy document");
      await tx.execute(
        `INSERT INTO matter_records (matter_id, principal_id, record_type, payload, correlation_id) VALUES ($1::uuid, $2::uuid, 'legacy.vault_status_change', $3::jsonb, gen_random_uuid()::text)`,
        [scope.matterId, scope.principalId, JSON.stringify({ targetRecordId: recordId, status: payload.status, payloadHash: digestJson(rows[0].payload), technicalValidation: false, legalApproval: false })],
      );
      if (review) await tx.execute(
        `INSERT INTO matter_records (matter_id, principal_id, record_type, payload, correlation_id) VALUES ($1::uuid, $2::uuid, 'legacy.vault_review_note', $3::jsonb, $4)`,
        [scope.matterId, scope.principalId, JSON.stringify({ ...review, status: payload.status, targetRecordId: recordId, technicalValidation: false, legalApproval: false }), `vault-review:${review.reviewHash}`],
      );
      return rows[0];
    });
  }

  async recordMatterRecord(scope: MatterStoreScope, input: { recordType: string; payload: JsonObject; correlationId: string; createdAt?: string }): Promise<MatterRecordEnvelope> {
    if (!input.recordType.trim() || !input.correlationId.trim()) throw new Error("Record type and correlation ID are required");
    const rows = await this.scoped(scope, tx => tx.execute<MatterRecordEnvelope>(
      `INSERT INTO matter_records (matter_id, principal_id, record_type, payload, correlation_id, created_at) VALUES ($1::uuid, $2::uuid, $3, $4::jsonb, $5, COALESCE($6::timestamptz, now())) RETURNING id, matter_id AS "matterId", principal_id AS "principalId", record_type AS "recordType", payload, evidence_state AS "evidenceState", correlation_id AS "correlationId", created_at AS "createdAt"`,
      [scope.matterId, scope.principalId, input.recordType, JSON.stringify(input.payload), input.correlationId, input.createdAt ?? null],
    ));
    if (!rows[0]) throw new Error("Matter record insert returned no row");
    return rows[0];
  }
}
