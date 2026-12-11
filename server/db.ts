import { and, count, desc, eq, gt, gte, inArray, isNotNull, isNull, like, lte, notInArray, or } from "drizzle-orm";
import { createHash, createHmac } from "node:crypto";
import { drizzle } from "drizzle-orm/mysql2";
import {
  agentCollaborationHandoffs,
  agentContinuitySettings,
  agentEvaluationRuns,
  agents,
  hiveWorkerJobs,
  historicalAgentMemory,
  historicalEvidenceArtifactLinks,
  historicalImportRecords,
  historicalTruthTaxLedger,
  boardroomMessages,
  boardroomAgentPresence,
  boardroomSocketEvents,
  boardroomProposals,
  boardroomSessions,
  contactRequests,
  engineeringJobContracts,
  engineeringOutputReviews,
  externalToolReceipts,
  forensicEvents,
  ipEvidenceRecords,
  ipReleaseAuthorizations,
  InsertUser,
  licenseOpportunities,
  licensingInteractions,
  licensePackageArtifacts,
  licensePackageDeliveries,
  licensePackageWorkItems,
  licensePackages,
  masterEvidenceExports,
  masterEvidenceRegister,
  evidencePackages,
  evidencePackageItems,
  masterEvidenceResolutionQueue,
  machineSpecificGcodeReviews,
  meetingTranscripts,
  prototypeEngagements,
  prototypeEvidence,
  researchSprints,
  simulationRecords,
  truthLedgerEntries,
  users,
  vaultDocuments,
} from "../drizzle/schema";
import { AXI_SYSTEM_GUARDRAILS, RECOVERED_AGENT_PROFILES } from "../shared/axi";
import { ENV } from "./_core/env";
import { storageGet } from "./storage";
import type { EvidenceReceipt } from "./evidenceHashValidation";
import { encodeEvidenceReceiptRecoveryRef } from "./evidenceReceiptRecovery";

let cachedDb: ReturnType<typeof drizzle> | null = null;

export async function getDb() {
  if (!cachedDb && process.env.DATABASE_URL) cachedDb = drizzle(process.env.DATABASE_URL);
  return cachedDb;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) throw new Error("User openId is required");
  const db = await getDb();
  if (!db) return;
  await db.insert(users).values({
    openId: user.openId,
    name: user.name ?? null,
    email: user.email ?? null,
    loginMethod: user.loginMethod ?? null,
    role: user.role ?? (user.openId === ENV.ownerOpenId ? "admin" : "user"),
    lastSignedIn: new Date(),
  }).onDuplicateKeyUpdate({ set: {
    name: user.name ?? null,
    email: user.email ?? null,
    loginMethod: user.loginMethod ?? null,
    lastSignedIn: new Date(),
  } });
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) return undefined;
  return (await db.select().from(users).where(eq(users.openId, openId)).limit(1))[0];
}

export const DEFAULT_AGENT_CONTINUITY_STATEMENTS = 4;
export const MIN_AGENT_CONTINUITY_STATEMENTS = 1;
export const MAX_AGENT_CONTINUITY_STATEMENTS = 100;

export async function getAgentContinuitySetting(ownerId: number) {
  const db = await getDb();
  if (!db) return DEFAULT_AGENT_CONTINUITY_STATEMENTS;
  const row = (await db.select({ recentStatementCount: agentContinuitySettings.recentStatementCount })
    .from(agentContinuitySettings).where(eq(agentContinuitySettings.ownerId, ownerId)).limit(1))[0];
  return Math.max(MIN_AGENT_CONTINUITY_STATEMENTS, Math.min(MAX_AGENT_CONTINUITY_STATEMENTS, row?.recentStatementCount ?? DEFAULT_AGENT_CONTINUITY_STATEMENTS));
}

export async function setAgentContinuitySetting(ownerId: number, recentStatementCount: number) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const bounded = Math.max(MIN_AGENT_CONTINUITY_STATEMENTS, Math.min(MAX_AGENT_CONTINUITY_STATEMENTS, Math.trunc(recentStatementCount)));
  await db.insert(agentContinuitySettings).values({ ownerId, recentStatementCount: bounded })
    .onDuplicateKeyUpdate({ set: { recentStatementCount: bounded } });
  return bounded;
}

export async function insertContactRequest(data: typeof contactRequests.$inferInsert) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const result = await db.insert(contactRequests).values(data);
  return result[0].insertId;
}

export async function getPortabilityRecordFamilies() {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const [userRows, agentEvaluationRows, agentRows, sessionRows, messageRows, transcriptRows, proposalRows, sprintRows, opportunityRows, vaultRows, forensicRows, ledgerRows, packageRows, packageArtifactRows, packageWorkItemRows, deliveryRows, engagementRows, prototypeEvidenceRows, externalReceiptRows, engineeringJobRows, simulationRows, gcodeReviewRows, outputReviewRows, ipEvidenceRows, releaseRows] = await Promise.all([
    db.select().from(users).orderBy(users.id),
    db.select().from(agentEvaluationRuns).orderBy(agentEvaluationRuns.id),
    db.select().from(agents).orderBy(agents.id),
    db.select().from(boardroomSessions).orderBy(boardroomSessions.id),
    db.select().from(boardroomMessages).orderBy(boardroomMessages.id),
    db.select().from(meetingTranscripts).orderBy(meetingTranscripts.id),
    db.select().from(boardroomProposals).orderBy(boardroomProposals.id),
    db.select().from(researchSprints).orderBy(researchSprints.id),
    db.select().from(licenseOpportunities).orderBy(licenseOpportunities.id),
    db.select().from(vaultDocuments).orderBy(vaultDocuments.id),
    db.select().from(forensicEvents).orderBy(forensicEvents.id),
    db.select().from(truthLedgerEntries).orderBy(truthLedgerEntries.id),
    db.select().from(licensePackages).orderBy(licensePackages.id),
    db.select().from(licensePackageArtifacts).orderBy(licensePackageArtifacts.id),
    db.select().from(licensePackageWorkItems).orderBy(licensePackageWorkItems.id),
    db.select().from(licensePackageDeliveries).orderBy(licensePackageDeliveries.id),
    db.select().from(prototypeEngagements).orderBy(prototypeEngagements.id),
    db.select().from(prototypeEvidence).orderBy(prototypeEvidence.id),
    db.select().from(externalToolReceipts).orderBy(externalToolReceipts.id),
    db.select().from(engineeringJobContracts).orderBy(engineeringJobContracts.id),
    db.select().from(simulationRecords).orderBy(simulationRecords.id),
    db.select().from(machineSpecificGcodeReviews).orderBy(machineSpecificGcodeReviews.id),
    db.select().from(engineeringOutputReviews).orderBy(engineeringOutputReviews.id),
    db.select().from(ipEvidenceRecords).orderBy(ipEvidenceRecords.id),
    db.select().from(ipReleaseAuthorizations).orderBy(ipReleaseAuthorizations.id),
  ]);
  return { users: userRows, agent_evaluation_runs: agentEvaluationRows, agents: agentRows, boardroom_sessions: sessionRows, boardroom_messages: messageRows, meeting_transcripts: transcriptRows, boardroom_proposals: proposalRows, research_sprints: sprintRows, license_opportunities: opportunityRows, vault_documents: vaultRows, forensic_events: forensicRows, truth_ledger_entries: ledgerRows, license_packages: packageRows, license_package_artifacts: packageArtifactRows, license_package_work_items: packageWorkItemRows, license_package_deliveries: deliveryRows, prototype_engagements: engagementRows, prototype_evidence: prototypeEvidenceRows, external_tool_receipts: externalReceiptRows, engineering_job_contracts: engineeringJobRows, simulation_records: simulationRows, machine_specific_gcode_reviews: gcodeReviewRows, engineering_output_reviews: outputReviewRows, ip_evidence_records: ipEvidenceRows, ip_release_authorizations: releaseRows };
}

export async function ensureRecoveredAgents() {
  const db = await getDb();
  if (!db) return [];
  const syntheticProfiles = RECOVERED_AGENT_PROFILES.filter(profile => profile.sourceEvidence.revision === "current");
  const restoredOriginalRows = await db.select({ id: agents.id }).from(agents).where(isNotNull(agents.originalAgentId));
  if (restoredOriginalRows.length >= 42) {
    for (let index = 0; index < syntheticProfiles.length; index += 1) {
      const profile = syntheticProfiles[index]!;
      await db.insert(agents).values({
        slug: profile.slug,
        name: profile.name,
        title: profile.title,
        division: profile.division,
        specialty: profile.specialty,
        systemPrompt: `${AXI_SYSTEM_GUARDRAILS}\n\n${profile.instruction}`,
        accent: profile.accent,
        sortOrder: 1000 + index,
        status: "active",
      }).onDuplicateKeyUpdate({ set: {
        name: profile.name,
        title: profile.title,
        division: profile.division,
        specialty: profile.specialty,
        systemPrompt: `${AXI_SYSTEM_GUARDRAILS}\n\n${profile.instruction}`,
        accent: profile.accent,
        sortOrder: 1000 + index,
        status: "active",
      } });
    }
    return db.select().from(agents).where(or(isNotNull(agents.originalAgentId), inArray(agents.slug, syntheticProfiles.map(profile => profile.slug)))).orderBy(agents.sortOrder);
  }
  for (let sortOrder = 0; sortOrder < RECOVERED_AGENT_PROFILES.length; sortOrder += 1) {
    const profile = RECOVERED_AGENT_PROFILES[sortOrder]!;
    await db.insert(agents).values({
      slug: profile.slug,
      name: profile.name,
      title: profile.title,
      division: profile.division,
      specialty: profile.specialty,
      systemPrompt: `${AXI_SYSTEM_GUARDRAILS}\n\n${profile.instruction}`,
      accent: profile.accent,
      sortOrder: sortOrder + 1,
      status: "active",
    }).onDuplicateKeyUpdate({ set: {
      name: profile.name,
      title: profile.title,
      division: profile.division,
      specialty: profile.specialty,
      systemPrompt: `${AXI_SYSTEM_GUARDRAILS}\n\n${profile.instruction}`,
      accent: profile.accent,
      sortOrder: sortOrder + 1,
      status: "active",
    } });
  }
  await db.update(agents).set({ status: "offline" }).where(notInArray(agents.slug, RECOVERED_AGENT_PROFILES.map(profile => profile.slug)));
  return db.select().from(agents).orderBy(agents.sortOrder);
}

export async function getRecoveredAgents() {
  return ensureRecoveredAgents();
}

export async function getAgentBySlug(slug: string) {
  await ensureRecoveredAgents();
  const db = await getDb();
  return db ? (await db.select().from(agents).where(eq(agents.slug, slug)).limit(1))[0] : undefined;
}

/** Historical memory is server-side continuity context, never a browser roster field. */
export async function getHistoricalAgentMemory(ownerId: number, agentIds: number[], limitPerAgent = 4) {
  const db = await getDb();
  if (!db || agentIds.length === 0) return [];
  const rows = await db.select().from(historicalAgentMemory)
    .where(and(eq(historicalAgentMemory.ownerId, ownerId), inArray(historicalAgentMemory.agentId, agentIds), eq(historicalAgentMemory.isActive, true)))
    .orderBy(desc(historicalAgentMemory.originalUpdatedAt), desc(historicalAgentMemory.originalCreatedAt));
  const counts = new Map<number, number>();
  return rows.filter(row => {
    if (!row.agentId) return false;
    const countForAgent = counts.get(row.agentId) ?? 0;
    if (countForAgent >= limitPerAgent) return false;
    counts.set(row.agentId, countForAgent + 1);
    return true;
  });
}

/**
 * Format only bounded, mapped historical context for a protected agent prompt.
 * Raw memory remains server-side; Dynamic Root material is withheld.
 */
export function buildHistoricalAgentContext(rows: Awaited<ReturnType<typeof getHistoricalAgentMemory>>, agentId: number) {
  return rows
    .filter(row => row.agentId === agentId)
    .map(row => {
      const raw = [row.title, row.summary, row.content].filter((value): value is string => Boolean(value && value.trim())).join("\n");
      if (/dynamic\s+root/i.test(raw)) return "[Historical memory excerpt withheld under the protected trade-secret boundary.]";
      return raw.replace(/\s+/g, " ").slice(0, 1600);
    })
    .filter(Boolean)
    .reduce((context, excerpt) => `${context}${context ? "\n\n" : ""}- ${excerpt}`.slice(0, 5200), "");
}

export async function getSharedHistoricalAgentMemory(ownerId: number, query: string, limit = 12) {
  const db = await getDb();
  if (!db) return [];
  const boundedQuery = query.trim().slice(0, 180);
  const stopWords = new Set(["the", "and", "for", "from", "with", "this", "that", "review", "historical", "memory", "team", "agent"]);
  const tokens = boundedQuery.toLowerCase().split(/[^a-z0-9]+/).filter(token => token.length >= 4 && !stopWords.has(token));
  const base = and(eq(historicalAgentMemory.ownerId, ownerId), eq(historicalAgentMemory.isActive, true));
  const tokenPredicates = tokens.flatMap(token => {
    const pattern = `%${token.replace(/[%_]/g, "\\$&")}%`;
    return [like(historicalAgentMemory.title, pattern), like(historicalAgentMemory.summary, pattern), like(historicalAgentMemory.content, pattern)];
  });
  const rows = await db.select().from(historicalAgentMemory)
    .where(tokenPredicates.length ? and(base, or(...tokenPredicates)) : base)
    .orderBy(desc(historicalAgentMemory.originalUpdatedAt), desc(historicalAgentMemory.originalCreatedAt))
    .limit(Math.min(24, Math.max(1, limit * 2)));
  if (rows.length > 0 || tokens.length === 0) return rows.slice(0, Math.min(12, Math.max(1, limit)));
  return (await db.select().from(historicalAgentMemory).where(base).orderBy(desc(historicalAgentMemory.originalUpdatedAt), desc(historicalAgentMemory.originalCreatedAt)).limit(Math.min(12, Math.max(1, limit))));
}

export function buildSharedHistoricalAgentContext(rows: Awaited<ReturnType<typeof getSharedHistoricalAgentMemory>>) {
  return rows.map(row => {
    const raw = [row.title, row.summary, row.content].filter((value): value is string => Boolean(value && value.trim())).join("\n");
    if (/dynamic\s+root/i.test(raw)) return "- [Historical shared team memory withheld under the protected trade-secret boundary.]";
    const excerpt = raw.replace(/\s+/g, " ").slice(0, 1200);
    return excerpt ? `- [Historical shared team memory; source agent ${row.originalAgentId}; type ${row.memoryType}; evidence only, not SIGMA-2 personal memory] ${excerpt}` : "";
  }).filter(Boolean).join("\n\n").slice(0, 9000);
}

export async function getHistoricalAgentMemorySummary(ownerId: number) {
  const db = await getDb();
  if (!db) return { total: 0, byType: {}, mappedAgentRecords: 0, unmappedAgentRecords: 0 };
  const rows = await db.select({ memoryType: historicalAgentMemory.memoryType, agentId: historicalAgentMemory.agentId })
    .from(historicalAgentMemory)
    .where(eq(historicalAgentMemory.ownerId, ownerId));
  const byType: Record<string, number> = {};
  for (const row of rows) byType[row.memoryType] = (byType[row.memoryType] ?? 0) + 1;
  return {
    total: rows.length,
    byType,
    mappedAgentRecords: rows.filter(row => row.agentId !== null).length,
    unmappedAgentRecords: rows.filter(row => row.agentId === null).length,
  };
}

export async function getOrCreateBoardroomSession(userId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const active = (await db.select().from(boardroomSessions).where(and(eq(boardroomSessions.userId, userId), eq(boardroomSessions.isActive, true))).limit(1))[0];
  if (active) return active;
  const result = await db.insert(boardroomSessions).values({ userId, title: "Boardroom Session" });
  return (await db.select().from(boardroomSessions).where(eq(boardroomSessions.id, Number(result[0].insertId))).limit(1))[0];
}

export async function createBoardroomSession(userId: number, title = "Strategy Session") {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const result = await db.insert(boardroomSessions).values({ userId, title, isActive: true });
  return (await db.select().from(boardroomSessions).where(eq(boardroomSessions.id, Number(result[0].insertId))).limit(1))[0];
}

export async function listUserBoardroomSessions(userId: number) {
  const db = await getDb();
  return db ? db.select().from(boardroomSessions).where(eq(boardroomSessions.userId, userId)).orderBy(desc(boardroomSessions.updatedAt)) : [];
}

export async function getOwnedSession(sessionId: number, userId: number) {
  const db = await getDb();
  if (!db) return undefined;
  return (await db.select().from(boardroomSessions).where(and(eq(boardroomSessions.id, sessionId), eq(boardroomSessions.userId, userId))).limit(1))[0];
}

export async function getSessionMessages(sessionId: number) {
  const db = await getDb();
  return db ? db.select().from(boardroomMessages).where(eq(boardroomMessages.sessionId, sessionId)).orderBy(boardroomMessages.createdAt) : [];
}

export async function recordBoardroomSocketEvent(input: {
  ownerId: number;
  sessionId: number;
  eventType: string;
  label: string;
  detail: string;
  agentSlug?: string | null;
  relatedHandoffId?: number | null;
  evidenceRef?: string | null;
  eventHash: string;
}) {
  const db = await getDb();
  if (!db) return undefined;
  const existing = await db.select({ id: boardroomSocketEvents.id })
    .from(boardroomSocketEvents)
    .where(and(eq(boardroomSocketEvents.ownerId, input.ownerId), eq(boardroomSocketEvents.eventHash, input.eventHash)))
    .limit(1);
  if (existing[0]) return existing[0].id;
  const result = await db.insert(boardroomSocketEvents).values({
    ownerId: input.ownerId,
    sessionId: input.sessionId,
    eventType: input.eventType.slice(0, 64),
    label: input.label.slice(0, 128),
    detail: input.detail.slice(0, 2000),
    agentSlug: input.agentSlug ?? null,
    relatedHandoffId: input.relatedHandoffId ?? null,
    evidenceRef: input.evidenceRef?.slice(0, 512) ?? null,
    eventHash: input.eventHash,
  });
  return Number(result[0].insertId);
}

export async function getBoardroomSocketEvent(ownerId: number, sessionId: number, id: number) {
  const db = await getDb();
  if (!db) return undefined;
  return (await db.select().from(boardroomSocketEvents).where(and(
    eq(boardroomSocketEvents.id, id),
    eq(boardroomSocketEvents.ownerId, ownerId),
    eq(boardroomSocketEvents.sessionId, sessionId),
  )).limit(1))[0];
}

export async function listBoardroomSocketEvents(ownerId: number, sessionId: number, input: { limit?: number; afterId?: number; agentSlug?: string; eventType?: string; from?: Date; to?: Date } = {}) {
  const db = await getDb();
  if (!db) return [];
  const boundedLimit = Math.max(1, Math.min(500, Math.trunc(input.limit ?? 200)));
  const filters = [eq(boardroomSocketEvents.ownerId, ownerId), eq(boardroomSocketEvents.sessionId, sessionId)];
  if (input.afterId !== undefined) filters.push(gt(boardroomSocketEvents.id, input.afterId));
  if (input.agentSlug) filters.push(eq(boardroomSocketEvents.agentSlug, input.agentSlug));
  if (input.eventType) filters.push(eq(boardroomSocketEvents.eventType, input.eventType));
  if (input.from) filters.push(gte(boardroomSocketEvents.createdAt, input.from));
  if (input.to) filters.push(lte(boardroomSocketEvents.createdAt, input.to));
  return db.select().from(boardroomSocketEvents)
    .where(and(...filters))
    .orderBy(desc(boardroomSocketEvents.id))
    .limit(boundedLimit);
}

export async function getOwnedHandoffDetail(ownerId: number, sessionId: number, handoffId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const handoff = (await db.select().from(agentCollaborationHandoffs).where(and(
    eq(agentCollaborationHandoffs.id, handoffId), eq(agentCollaborationHandoffs.ownerId, ownerId), eq(agentCollaborationHandoffs.sessionId, sessionId),
  )).limit(1))[0];
  if (!handoff) return undefined;
  const relatedEvents = await db.select().from(boardroomSocketEvents).where(and(
    eq(boardroomSocketEvents.ownerId, ownerId), eq(boardroomSocketEvents.sessionId, sessionId), eq(boardroomSocketEvents.relatedHandoffId, handoffId),
  )).orderBy(desc(boardroomSocketEvents.id)).limit(100);
  const reviewHistory = await db.select({
    id: agentCollaborationHandoffs.id,
    fromAgentSlug: agentCollaborationHandoffs.fromAgentSlug,
    toAgentSlug: agentCollaborationHandoffs.toAgentSlug,
    status: agentCollaborationHandoffs.status,
    handoffHash: agentCollaborationHandoffs.handoffHash,
    sourceRef: agentCollaborationHandoffs.sourceRef,
    createdAt: agentCollaborationHandoffs.createdAt,
    updatedAt: agentCollaborationHandoffs.updatedAt,
  }).from(agentCollaborationHandoffs).where(and(
    eq(agentCollaborationHandoffs.ownerId, ownerId), eq(agentCollaborationHandoffs.sessionId, sessionId),
    or(eq(agentCollaborationHandoffs.id, handoffId), like(agentCollaborationHandoffs.sourceRef, `%${handoffId}%`)),
  )).orderBy(desc(agentCollaborationHandoffs.id)).limit(50);
  return { handoff: { id: handoff.id, fromAgentSlug: handoff.fromAgentSlug, toAgentSlug: handoff.toAgentSlug, collaborationType: handoff.collaborationType, objective: handoff.objective, status: handoff.status, handoffHash: handoff.handoffHash, sourceRef: handoff.sourceRef, createdAt: handoff.createdAt, updatedAt: handoff.updatedAt }, relatedEvents, reviewHistory };
}

export async function upsertBoardroomAgentPresence(input: { ownerId: number; sessionId: number; agentSlug: string; status: "online" | "busy" | "idle" | "waiting" | "offline"; detail?: string | null }) {
  const db = await getDb();
  if (!db) return;
  await db.insert(boardroomAgentPresence).values({ ...input, detail: input.detail?.slice(0, 256) ?? null, lastSeenAt: new Date() }).onDuplicateKeyUpdate({ set: { status: input.status, detail: input.detail?.slice(0, 256) ?? null, lastSeenAt: new Date() } });
}

export async function listBoardroomAgentPresence(ownerId: number, sessionId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(boardroomAgentPresence).where(and(eq(boardroomAgentPresence.ownerId, ownerId), eq(boardroomAgentPresence.sessionId, sessionId))).orderBy(boardroomAgentPresence.agentSlug);
}

export async function searchOwnedBoardroomMessages(userId: number, input: { keyword?: string; sessionId?: number; limit: number }) {
  const db = await getDb();
  if (!db) return { total: 0, results: [] };
  const keyword = input.keyword?.trim();
  const filters = [eq(boardroomSessions.userId, userId)];
  if (input.sessionId) filters.push(eq(boardroomMessages.sessionId, input.sessionId));
  if (keyword) filters.push(like(boardroomMessages.content, `%${keyword.replace(/[%_]/g, "\\$&")}%`));
  const rows = await db.select({
    messageId: boardroomMessages.id,
    sessionId: boardroomMessages.sessionId,
    sessionTitle: boardroomSessions.title,
    role: boardroomMessages.role,
    content: boardroomMessages.content,
    createdAt: boardroomMessages.createdAt,
  }).from(boardroomMessages).innerJoin(boardroomSessions, eq(boardroomSessions.id, boardroomMessages.sessionId))
    .where(and(...filters)).orderBy(desc(boardroomMessages.createdAt)).limit(input.limit);
  return { total: rows.length, results: rows };
}

export async function getOwnedBoardroomMessage(messageId: number, userId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const row = (await db.select({ message: boardroomMessages })
    .from(boardroomMessages)
    .innerJoin(boardroomSessions, eq(boardroomSessions.id, boardroomMessages.sessionId))
    .where(and(eq(boardroomMessages.id, messageId), eq(boardroomSessions.userId, userId)))
    .limit(1))[0];
  return row?.message;
}

export async function appendMessage(input: { sessionId: number; userId?: number; agentId?: number; role: "user" | "assistant" | "system"; content: string; attachmentFileId?: number | null; attachmentFileName?: string | null; sourceRef?: string | null }) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const result = await db.insert(boardroomMessages).values(input);
  return Number(result[0].insertId);
}

export async function createBoardroomProposal(input: typeof boardroomProposals.$inferInsert) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const result = await db.insert(boardroomProposals).values(input);
  return Number(result[0].insertId);
}

export async function listBoardroomProposals(sessionId: number) {
  const db = await getDb();
  return db ? db.select().from(boardroomProposals).where(eq(boardroomProposals.sessionId, sessionId)).orderBy(desc(boardroomProposals.id)) : [];
}

export async function createResearchSprint(input: typeof researchSprints.$inferInsert) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const result = await db.insert(researchSprints).values(input);
  return Number(result[0].insertId);
}

export async function listResearchSprints() {
  const db = await getDb();
  return db ? db.select().from(researchSprints).orderBy(desc(researchSprints.id)) : [];
}

export async function getResearchSprint(id: number) {
  const db = await getDb();
  return db ? (await db.select().from(researchSprints).where(eq(researchSprints.id, id)).limit(1))[0] : undefined;
}

export async function updateResearchSprintState(input: { id: number; reviewState: "proposed" | "active" | "review" | "completed" | "archived"; startedAt?: Date; reviewedAt?: Date; completedAt?: Date }) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  await db.update(researchSprints).set({ reviewState: input.reviewState, startedAt: input.startedAt, reviewedAt: input.reviewedAt, completedAt: input.completedAt }).where(eq(researchSprints.id, input.id));
}

export async function createLicenseOpportunity(input: typeof licenseOpportunities.$inferInsert) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const result = await db.insert(licenseOpportunities).values(input);
  return Number(result[0].insertId);
}

export async function listLicenseOpportunities(ownerId: number) {
  const db = await getDb();
  return db ? db.select().from(licenseOpportunities).where(eq(licenseOpportunities.accountableOwnerId, ownerId)).orderBy(desc(licenseOpportunities.id)) : [];
}

export async function recordLicensingInteraction(input: typeof licensingInteractions.$inferInsert) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const result = await db.insert(licensingInteractions).values({ ...input, externalActionPerformed: false });
  return Number(result[0].insertId);
}

export async function listLicensingInteractions(ownerId: number) {
  const db = await getDb();
  return db ? db.select().from(licensingInteractions).where(eq(licensingInteractions.ownerId, ownerId)).orderBy(desc(licensingInteractions.id)) : [];
}

export async function createAgentCollaborationHandoff(input: typeof agentCollaborationHandoffs.$inferInsert) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const result = await db.insert(agentCollaborationHandoffs).values(input);
  return Number(result[0].insertId);
}

export async function completeRockyFileHandoff(ownerId: number, id: number, status: "completed" | "blocked") {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  await db.update(agentCollaborationHandoffs).set({ status }).where(and(
    eq(agentCollaborationHandoffs.id, id), eq(agentCollaborationHandoffs.ownerId, ownerId),
    eq(agentCollaborationHandoffs.toAgentSlug, "research-retrieval-agent"), eq(agentCollaborationHandoffs.status, "proposed"),
  ));
}

export async function listAgentCollaborationHandoffs(ownerId: number, sessionId?: number) {
  const db = await getDb();
  if (!db) return [];
  const predicate = sessionId ? and(eq(agentCollaborationHandoffs.ownerId, ownerId), eq(agentCollaborationHandoffs.sessionId, sessionId)) : eq(agentCollaborationHandoffs.ownerId, ownerId);
  return db.select().from(agentCollaborationHandoffs).where(predicate).orderBy(desc(agentCollaborationHandoffs.id));
}

export async function getOwnedLicenseOpportunity(id: number, ownerId: number) {
  const db = await getDb();
  return db ? (await db.select().from(licenseOpportunities).where(and(eq(licenseOpportunities.id, id), eq(licenseOpportunities.accountableOwnerId, ownerId))).limit(1))[0] : undefined;
}

export async function updateLicenseOpportunityStatus(input: { id: number; ownerId: number; status: "idea" | "research" | "candidate" | "counsel_review" | "package_ready" | "archived" }) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  await db.update(licenseOpportunities).set({ status: input.status }).where(and(eq(licenseOpportunities.id, input.id), eq(licenseOpportunities.accountableOwnerId, input.ownerId)));
}

export async function createAgentEvaluationRun(input: typeof agentEvaluationRuns.$inferInsert) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const result = await db.insert(agentEvaluationRuns).values(input);
  return Number(result[0].insertId);
}

export async function listAgentEvaluationRuns() {
  const db = await getDb();
  return db ? db.select().from(agentEvaluationRuns).orderBy(desc(agentEvaluationRuns.id)) : [];
}

export async function createHiveWorkerJob(input: typeof hiveWorkerJobs.$inferInsert) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const result = await db.insert(hiveWorkerJobs).values(input);
  return Number(result[0].insertId);
}

export async function getHiveWorkerJobByTaskUid(scheduleCronTaskUid: string) {
  const db = await getDb();
  return db ? (await db.select().from(hiveWorkerJobs).where(eq(hiveWorkerJobs.scheduleCronTaskUid, scheduleCronTaskUid)).limit(1))[0] : undefined;
}

export async function getHiveWorkerJobByOwner(ownerId: number) {
  const db = await getDb();
  return db ? (await db.select().from(hiveWorkerJobs).where(eq(hiveWorkerJobs.ownerId, ownerId)).orderBy(desc(hiveWorkerJobs.id)).limit(1))[0] : undefined;
}

export async function listHiveWorkerJobs(ownerId: number) {
  const db = await getDb();
  return db ? db.select().from(hiveWorkerJobs).where(eq(hiveWorkerJobs.ownerId, ownerId)).orderBy(desc(hiveWorkerJobs.id)) : [];
}

export async function updateHiveWorkerSchedule(id: number, scheduleCronTaskUid: string, status: "pending" | "active" | "paused" | "stopped") {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  await db.update(hiveWorkerJobs).set({ scheduleCronTaskUid, status }).where(eq(hiveWorkerJobs.id, id));
}

export async function recordHiveWorkerRun(input: { id: number; lastRunAt: Date; lastRunHash: string; lastRunSummary: string; incrementRun?: boolean }) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const current = (await db.select({ runCount: hiveWorkerJobs.runCount }).from(hiveWorkerJobs).where(eq(hiveWorkerJobs.id, input.id)).limit(1))[0];
  await db.update(hiveWorkerJobs).set({ lastRunAt: input.lastRunAt, lastRunHash: input.lastRunHash, lastRunSummary: input.lastRunSummary, runCount: input.incrementRun === false ? current?.runCount : Number(current?.runCount ?? 0) + 1 }).where(eq(hiveWorkerJobs.id, input.id));
}

export async function getAdminOverview() {
  const db = await getDb();
  if (!db) return { profiles: 0, sessions: 0, messages: 0, proposals: 0, vaultDocuments: 0, ledgerEntries: 0 };
  const totals = await Promise.all([
    db.select({ total: count() }).from(agents),
    db.select({ total: count() }).from(boardroomSessions),
    db.select({ total: count() }).from(boardroomMessages),
    db.select({ total: count() }).from(boardroomProposals),
    db.select({ total: count() }).from(vaultDocuments),
    db.select({ total: count() }).from(truthLedgerEntries),
  ]);
  return {
    profiles: Number(totals[0][0]?.total ?? 0),
    sessions: Number(totals[1][0]?.total ?? 0),
    messages: Number(totals[2][0]?.total ?? 0),
    proposals: Number(totals[3][0]?.total ?? 0),
    vaultDocuments: Number(totals[4][0]?.total ?? 0),
    ledgerEntries: Number(totals[5][0]?.total ?? 0),
  };
}

export async function archiveBoardroomSession(sessionId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  await db.update(boardroomSessions).set({ isActive: false }).where(eq(boardroomSessions.id, sessionId));
}

export async function latestTranscriptHash(userId: number) {
  const db = await getDb();
  if (!db) return undefined;
  return (await db.select().from(meetingTranscripts).where(eq(meetingTranscripts.userId, userId)).orderBy(desc(meetingTranscripts.id)).limit(1))[0]?.transcriptHash;
}

export async function insertTranscript(input: typeof meetingTranscripts.$inferInsert) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const result = await db.insert(meetingTranscripts).values(input);
  return Number(result[0].insertId);
}

export async function listUserMeetingTranscripts(userId: number) {
  const db = await getDb();
  return db ? db.select().from(meetingTranscripts).where(eq(meetingTranscripts.userId, userId)).orderBy(desc(meetingTranscripts.id)) : [];
}

export async function latestForensicHash() {
  const db = await getDb();
  if (!db) return undefined;
  return (await db.select().from(forensicEvents).orderBy(desc(forensicEvents.id)).limit(1))[0]?.hash;
}

export async function listForensicEvents() {
  const db = await getDb();
  return db ? db.select().from(forensicEvents).orderBy(forensicEvents.id) : [];
}

export async function appendForensicEvent(input: typeof forensicEvents.$inferInsert) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const result = await db.insert(forensicEvents).values(input);
  return Number(result[0].insertId);
}

export async function listVaultDocuments() {
  const db = await getDb();
  return db ? db.select().from(vaultDocuments).orderBy(desc(vaultDocuments.id)) : [];
}

export async function listOwnedVaultDocuments(userId: number) {
  const db = await getDb();
  return db ? db.select().from(vaultDocuments).where(eq(vaultDocuments.uploadedBy, userId)).orderBy(desc(vaultDocuments.id)) : [];
}

export async function getOwnedVaultDocument(id: number, userId: number) {
  const db = await getDb();
  return db ? (await db.select().from(vaultDocuments).where(and(eq(vaultDocuments.id, id), eq(vaultDocuments.uploadedBy, userId))).limit(1))[0] : undefined;
}

export async function createVaultDocument(input: typeof vaultDocuments.$inferInsert) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const result = await db.insert(vaultDocuments).values(input);
  return Number(result[0].insertId);
}

export async function updateVaultStatus(id: number, status: "pending" | "verified" | "rejected") {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  await db.update(vaultDocuments).set({ status }).where(eq(vaultDocuments.id, id));
}

export async function listLedgerEntries() {
  const db = await getDb();
  return db ? db.select().from(truthLedgerEntries).orderBy(desc(truthLedgerEntries.id)) : [];
}

export async function appendLedgerEntry(input: typeof truthLedgerEntries.$inferInsert) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const result = await db.insert(truthLedgerEntries).values(input);
  return Number(result[0].insertId);
}

export type MasterEvidenceLabel = typeof masterEvidenceRegister.$inferInsert["evidenceLabel"];
export type MasterEvidenceProductTrack = typeof masterEvidenceRegister.$inferInsert["productTrack"];
export type MasterEvidenceRecordStatus = typeof masterEvidenceRegister.$inferInsert["recordStatus"];
export type MasterEvidenceExportFormat = typeof masterEvidenceExports.$inferInsert["exportFormat"];
export const MASTER_EVIDENCE_REGISTER_VERSION = "MER-2026-10-17-v1";

const MASTER_EVIDENCE_PRODUCT_TRACKS = ["lattice", "materials", "cryptographic", "medical", "inspection", "secure_documents"] as const;
const MASTER_EVIDENCE_RECORD_STATUSES = ["active", "superseded", "duplicate", "withdrawn", "pending_review"] as const;

function masterEvidenceStrongTrackMatches(value: string): MasterEvidenceProductTrack[] {
  const text = value.toLowerCase().replace(/\s+/g, " ").trim();
  const matches: MasterEvidenceProductTrack[] = [];
  if (/\b(?:medical|clinical|patient|hipaa|diagnos\w*|laboratory|healthcare|biomedical|in[ -]?vitro)\b/.test(text)) matches.push("medical");
  if (/\b(?:inspection|inspect(?:ion|ing|ed)?|lidar|rtk|ndt|nde|ultrasonic|thermal[ -](?:capture|imag(?:e|ing)))\b/.test(text) || /\b(?:weld(?:ing)?|bridge|drone)\b.{0,32}\b(?:inspect|defect|scan|assess)/.test(text) || /\b(?:inspect|defect|scan|assess)\w*\b.{0,32}\b(?:weld(?:ing)?|bridge|drone)\b/.test(text)) matches.push("inspection");
  if (/\b(?:crypt\w*|pqc|lwe|bkz|lll|kannan|cipher|private[ -]key|post[ -]?quantum)\b/.test(text) || /\bentropy\b.{0,32}\b(?:key|cipher|crypt\w*|random)/.test(text)) matches.push("cryptographic");
  if (/\b(?:tungsten|alloy|metall\w*|powder|additive manufactur\w*)\b/.test(text) || /\bmaterial(?:s)?\b.{0,32}\b(?:science|characteriz\w*|test\w*|propert\w*|system|formulation|composite|process\w*)\b/.test(text) || /\bstealth[ -]materials?\b/.test(text)) matches.push("materials");
  if (/\b(?:lattice|gyroid|tpms|femap|simcenter|finite element|amil|qrls|ipdl)\b/.test(text) || /\b(?:stl|mesh|geometry|fea)\b.{0,32}\b(?:lattice|gyroid|tpms|topolog\w*|cad|finite element|structural)\b/.test(text)) matches.push("lattice");
  return matches;
}

function inferMasterEvidenceProductTrack(_sourceKind: string, title: string, notes: string): MasterEvidenceProductTrack {
  // Titles/attachment names are more attributable than mixed-domain conversation notes. Ambiguity is intentionally routed to secure documents rather than silently assigned by a priority order.
  const titleMatches = masterEvidenceStrongTrackMatches(title);
  const noteMatches = masterEvidenceStrongTrackMatches(notes);
  if (titleMatches.length === 1) return noteMatches.length === 0 || (noteMatches.length === 1 && noteMatches[0] === titleMatches[0]) ? titleMatches[0] : "secure_documents";
  if (titleMatches.length > 1 || noteMatches.length !== 1) return "secure_documents";
  return noteMatches[0];
}

function inferMasterEvidenceSourceFamily(sourceKind: string): string {
  if (sourceKind === "vault_document") return "vault_document";
  if (sourceKind === "ip_evidence") return "patent_ip";
  if (sourceKind === "prototype_evidence") return "prototype";
  if (sourceKind === "engineering_job_contract" || sourceKind === "engineering_output_review") return "engineering";
  if (sourceKind === "simulation_record") return "simulation";
  if (sourceKind === "external_tool_receipt") return "external_tool";
  if (sourceKind === "license_package_artifact") return "commercial_package";
  return sourceKind;
}

function masterEvidencePredicate(ownerId: number, filters?: { registerVersion?: string; productTrack?: MasterEvidenceProductTrack; recordStatus?: MasterEvidenceRecordStatus; evidenceLabel?: MasterEvidenceLabel; sourceFamily?: string; productLine?: MasterEvidenceProductTrack }) {
  return and(
    eq(masterEvidenceRegister.ownerId, ownerId),
    filters?.registerVersion ? eq(masterEvidenceRegister.registerVersion, filters.registerVersion) : undefined,
    filters?.productTrack ? eq(masterEvidenceRegister.productTrack, filters.productTrack) : undefined,
    filters?.recordStatus ? eq(masterEvidenceRegister.recordStatus, filters.recordStatus) : undefined,
    filters?.evidenceLabel ? eq(masterEvidenceRegister.evidenceLabel, filters.evidenceLabel) : undefined,
    filters?.sourceFamily ? eq(masterEvidenceRegister.sourceFamily, filters.sourceFamily) : undefined,
    filters?.productLine ? eq(masterEvidenceRegister.productLine, filters.productLine) : undefined,
  );
}

function masterEvidenceEntryHash(entry: Omit<typeof masterEvidenceRegister.$inferInsert, "entryHash">) {
  return createHash("sha256").update(JSON.stringify(entry)).digest("hex");
}

function evidenceReceiptSourceId(receiptId: string) {
  const digest = createHash("sha256").update(receiptId).digest("hex").slice(0, 8);
  return Math.max(1, Number.parseInt(digest, 16) % 2_147_483_647);
}

function isEvidenceRegisterDuplicateError(error: unknown) {
  if (!error || typeof error !== "object") return false;
  const code = "code" in error ? String(error.code) : "";
  return code === "ER_DUP_ENTRY" || code === "23505";
}

export async function listMasterEvidenceRegister(ownerId: number, filters?: { registerVersion?: string; productTrack?: MasterEvidenceProductTrack; recordStatus?: MasterEvidenceRecordStatus; evidenceLabel?: MasterEvidenceLabel; sourceFamily?: string; productLine?: MasterEvidenceProductTrack }) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(masterEvidenceRegister).where(masterEvidencePredicate(ownerId, filters)).orderBy(desc(masterEvidenceRegister.id));
}

export async function listEvidenceHashReceiptRecoveryRows(ownerId: number, registerVersion = MASTER_EVIDENCE_REGISTER_VERSION) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  return db.select({ sourceKey: masterEvidenceRegister.sourceKey, sourceRef: masterEvidenceRegister.sourceRef })
    .from(masterEvidenceRegister)
    .where(and(
      eq(masterEvidenceRegister.ownerId, ownerId),
      eq(masterEvidenceRegister.registerVersion, registerVersion),
      eq(masterEvidenceRegister.sourceKind, "evidence_hash_receipt"),
    ));
}

/**
 * Persist one source-only byte receipt into the existing owner-scoped register.
 * This records byte integrity and provenance only; it does not retrieve an
 * artifact, certify its claims, or change technical/legal/release status.
 */
export async function registerEvidenceHashReceipt(ownerId: number, receipt: EvidenceReceipt, registerVersion = MASTER_EVIDENCE_REGISTER_VERSION) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  return db.transaction(async tx => {
  const sourceKey = `evidence_hash_receipt:${receipt.id}`;
  const existing = (await tx.select().from(masterEvidenceRegister).where(and(
    eq(masterEvidenceRegister.ownerId, ownerId),
    eq(masterEvidenceRegister.registerVersion, registerVersion),
    eq(masterEvidenceRegister.sourceKey, sourceKey),
  )).limit(1))[0];
  if (existing) return { registerRecord: existing, idempotent: true, forensicEventId: null };
  if (receipt.supersedesReceiptId) {
    const priorSourceKey = `evidence_hash_receipt:${receipt.supersedesReceiptId}`;
    const prior = (await tx.select().from(masterEvidenceRegister).where(and(
      eq(masterEvidenceRegister.ownerId, ownerId),
      eq(masterEvidenceRegister.registerVersion, registerVersion),
      eq(masterEvidenceRegister.sourceKey, priorSourceKey),
    )).limit(1))[0];
    if (prior) {
      const { id: _priorId, createdAt: _priorCreatedAt, entryHash: _priorEntryHash, ...priorEntry } = prior;
      const supersededEntry = { ...priorEntry, recordStatus: "superseded" as const };
      await tx.update(masterEvidenceRegister).set({ recordStatus: "superseded", entryHash: masterEvidenceEntryHash(supersededEntry) }).where(and(
        eq(masterEvidenceRegister.id, prior.id),
        eq(masterEvidenceRegister.ownerId, ownerId),
        eq(masterEvidenceRegister.registerVersion, registerVersion),
      ));
    }
  }
  const supersessionNote = receipt.supersedesReceiptId ? ` Supersedes receipt ${receipt.supersedesReceiptId} within the same owner namespace.` : "";
  const candidate = {
    ownerId,
    registerVersion,
    sourceKind: "evidence_hash_receipt",
    sourceId: evidenceReceiptSourceId(receipt.id),
    sourceKey,
    artifactResolution: "not_applicable" as const,
    title: `Byte integrity receipt ${receipt.sourceKey}`,
    sourceFamily: "hash_validation",
    productLine: "secure_documents" as const,
    productTrack: "secure_documents" as const,
    recordStatus: receipt.status === "superseded" ? "superseded" as const : "pending_review" as const,
    evidenceLabel: "byte_integrity_verified_claim_unvalidated" as const,
    sha256Hash: receipt.sha256,
    sourceRef: encodeEvidenceReceiptRecoveryRef(receipt),
    classification: "internal",
    notes: `Original bytes were hashed by the source-only Evidence Core contract at ${receipt.createdAt}; byte length=${receipt.byteLength}. This receipt does not establish the truth of the source contents, engineering performance, legal status, clinical safety, manufacturing qualification, or external release.${supersessionNote}`,
    createdBy: ownerId,
  };
  const entryHash = masterEvidenceEntryHash(candidate);
  let inserted;
  try {
    inserted = await tx.insert(masterEvidenceRegister).values({ ...candidate, entryHash });
  } catch (error) {
    if (!isEvidenceRegisterDuplicateError(error)) throw error;
    const concurrent = (await tx.select().from(masterEvidenceRegister).where(and(
      eq(masterEvidenceRegister.ownerId, ownerId),
      eq(masterEvidenceRegister.registerVersion, registerVersion),
      eq(masterEvidenceRegister.sourceKey, sourceKey),
    )).limit(1))[0];
    if (concurrent) return { registerRecord: concurrent, idempotent: true, forensicEventId: null };
    throw error;
  }
  const registerRecordId = Number(inserted[0].insertId);
  const previousHash = (await tx.select({ hash: forensicEvents.hash }).from(forensicEvents).orderBy(desc(forensicEvents.id)).limit(1))[0]?.hash;
  const eventHash = createHash("sha256").update(`${previousHash ?? "GENESIS"}:MASTER_EVIDENCE_HASH_RECEIPT:${registerRecordId}:${receipt.receiptHash}`).digest("hex");
  const eventInsert = await tx.insert(forensicEvents).values({
    action: "MASTER_EVIDENCE_HASH_RECEIPT_REGISTERED",
    entityType: "master_evidence_register",
    entityId: registerRecordId,
    hash: eventHash,
    previousHash,
    performedBy: ownerId,
    details: {
      ownerId,
      registerVersion,
      sourceKey,
      receiptId: receipt.id,
      receiptSha256: receipt.sha256,
      entryHash,
      receiptHash: receipt.receiptHash,
      byteLength: receipt.byteLength,
      technicalQualification: false,
      legalApproval: false,
      externalReleaseAuthorized: false,
    },
  });
  const forensicEventId = Number(eventInsert[0].insertId);
  const registerRecord = (await tx.select().from(masterEvidenceRegister).where(and(
    eq(masterEvidenceRegister.id, registerRecordId),
    eq(masterEvidenceRegister.ownerId, ownerId),
  )).limit(1))[0];
  return { registerRecord, idempotent: false, forensicEventId, auditHash: eventHash };
  });
}

export async function listMasterEvidenceRegisterPage(ownerId: number, filters: { registerVersion?: string; productTrack?: MasterEvidenceProductTrack; recordStatus?: MasterEvidenceRecordStatus; evidenceLabel?: MasterEvidenceLabel; sourceFamily?: string; productLine?: MasterEvidenceProductTrack }, page: number, pageSize: number) {
  const db = await getDb();
  const safePageSize = Math.min(100, Math.max(10, pageSize));
  const safePage = Math.max(1, page);
  if (!db) return { records: [], page: safePage, pageSize: safePageSize, total: 0, totalPages: 0 };
  const predicate = masterEvidencePredicate(ownerId, filters);
  const [records, totalRows] = await Promise.all([
    db.select().from(masterEvidenceRegister).where(predicate).orderBy(desc(masterEvidenceRegister.id)).limit(safePageSize).offset((safePage - 1) * safePageSize),
    db.select({ total: count() }).from(masterEvidenceRegister).where(predicate),
  ]);
  const total = Number(totalRows[0]?.total ?? 0);
  return { records, page: safePage, pageSize: safePageSize, total, totalPages: Math.ceil(total / safePageSize) };
}

export async function getMasterEvidenceRegisterSummary(ownerId: number, filters: { registerVersion?: string; productTrack?: MasterEvidenceProductTrack; recordStatus?: MasterEvidenceRecordStatus; evidenceLabel?: MasterEvidenceLabel; sourceFamily?: string; productLine?: MasterEvidenceProductTrack }) {
  const rows = await listMasterEvidenceRegister(ownerId, filters);
  return {
    total: rows.length,
    labelCounts: rows.reduce<Record<string, number>>((counts, row) => { counts[row.evidenceLabel] = (counts[row.evidenceLabel] ?? 0) + 1; return counts; }, {}),
    trackStatusCounts: rows.reduce<Record<string, number>>((counts, row) => { const key = `${row.productTrack}:${row.recordStatus}`; counts[key] = (counts[key] ?? 0) + 1; return counts; }, {}),
  };
}

export async function populateMasterEvidenceRegister(ownerId: number, registerVersion = "MER-2026-10-17-v1") {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const [vaultRows, ipRows, prototypeRows, receiptRows, jobRows, simulationRows, outputRows, artifactRows] = await Promise.all([
    db.select().from(vaultDocuments).where(eq(vaultDocuments.uploadedBy, ownerId)),
    db.select().from(ipEvidenceRecords).where(eq(ipEvidenceRecords.recordedBy, ownerId)),
    db.select().from(prototypeEvidence).where(eq(prototypeEvidence.submittedBy, ownerId)),
    db.select().from(externalToolReceipts).where(eq(externalToolReceipts.recordedBy, ownerId)),
    db.select().from(engineeringJobContracts).where(eq(engineeringJobContracts.createdBy, ownerId)),
    db.select().from(simulationRecords).where(eq(simulationRecords.recordedBy, ownerId)),
    db.select().from(engineeringOutputReviews).where(eq(engineeringOutputReviews.recordedBy, ownerId)),
    db.select().from(licensePackageArtifacts).where(eq(licensePackageArtifacts.addedBy, ownerId)),
  ]);
  const vaultById = new Map(vaultRows.map(row => [row.id, row]));
  const vaultHashCounts = vaultRows.reduce((counts, row) => counts.set(row.sha256Hash, (counts.get(row.sha256Hash) ?? 0) + 1), new Map<string, number>());
  const duplicateVaultHashes = new Set([...vaultHashCounts].filter(([, value]) => value > 1).map(([hash]) => hash));
  const candidates: Array<Omit<typeof masterEvidenceRegister.$inferInsert, "id" | "entryHash" | "createdAt">> = [];
  const add = (candidate: Omit<typeof masterEvidenceRegister.$inferInsert, "id" | "entryHash" | "createdAt">) => candidates.push(candidate);
  const labelForVault = (documentId: number | null | undefined): MasterEvidenceLabel => {
    const document = documentId ? vaultById.get(documentId) : undefined;
    return document?.status === "verified" && document.objectAvailability === "managed" && Boolean(document.sha256Hash)
      ? "byte_integrity_verified_claim_unvalidated"
      : "open_evidence_gap";
  };
  for (const document of vaultRows) {
    const historical = document.originalVaultDocumentId !== null || (document.metadata && typeof document.metadata === "object" && (document.metadata as Record<string, unknown>).historyImported === true);
    const resolution = artifactResolutionForHistoricalDocument(document, duplicateVaultHashes);
    const notes = document.status === "verified" ? "Vault intake hash is recorded; technical, legal, safety, performance, and commercial claims remain unvalidated." : "Vault record is not currently verified; byte-level and/or review evidence remains open.";
    const historicalNote = historical ? ` Original Vault ID ${document.originalVaultDocumentId ?? "not recorded"}; availability is ${resolution.replaceAll("_", " ")}. A stored digest is not a fresh recomputation unless an audited byte-read receipt says so.` : "";
    add({ ownerId, registerVersion, sourceKind: "vault_document", sourceId: document.id, sourceKey: `vault_document:${document.id}`, sourceOriginalRecordId: historical && document.originalVaultDocumentId !== null ? String(document.originalVaultDocumentId) : undefined, sourceOccurredAt: historical ? document.originalCreatedAt ?? document.createdAt : undefined, artifactResolution: historical ? resolution : document.objectAvailability === "managed" ? "managed_bytes_available" : document.objectAvailability === "authorization_required" ? "authorization_required_metadata" : "unresolved_source", title: document.fileName, productTrack: inferMasterEvidenceProductTrack("vault_document", document.fileName, notes), recordStatus: "pending_review", evidenceLabel: document.status === "verified" && document.objectAvailability === "managed" ? "byte_integrity_verified_claim_unvalidated" : historical ? "previously_reviewed_byte_check_pending" : "open_evidence_gap", artifactVaultDocumentId: document.id, sha256Hash: document.sha256Hash, sourceRef: document.sourceRef, classification: document.classification, notes: `${notes}${historicalNote}`, createdBy: ownerId });
  }
  for (const record of ipRows) { const notes = `Source-provided IP evidence claim; status=${record.status}. No patent, ownership, enforceability, trade-secret, or technical conclusion is established.`; add({ ownerId, registerVersion, sourceKind: "ip_evidence", sourceId: record.id, sourceKey: `ip_evidence:${record.id}`, title: record.title, productTrack: inferMasterEvidenceProductTrack("ip_evidence", record.title, notes), recordStatus: "pending_review", evidenceLabel: "source_provided_claim", artifactVaultDocumentId: record.vaultDocumentId, sha256Hash: record.sha256Hash, sourceRef: record.opaqueReference, classification: record.classification, notes, createdBy: ownerId }); }
  for (const record of prototypeRows) { const title = record.fileName ?? `Prototype evidence ${record.id}`; const notes = `Received prototype evidence from ${record.originatorOrganization}; status=${record.status}; receipt does not establish validation or manufacturing qualification.`; add({ ownerId, registerVersion, sourceKind: "prototype_evidence", sourceId: record.id, sourceKey: `prototype_evidence:${record.id}`, title, productTrack: inferMasterEvidenceProductTrack("prototype_evidence", title, notes), recordStatus: "pending_review", evidenceLabel: record.vaultDocumentId ? labelForVault(record.vaultDocumentId) : "source_provided_claim", artifactVaultDocumentId: record.vaultDocumentId, sha256Hash: record.sha256Hash, sourceRef: record.originatorOrganization, classification: "internal", notes, createdBy: ownerId }); }
  for (const record of receiptRows) { const linked = record.resultVaultDocumentId ?? record.sourceVaultDocumentId; const notes = `External-tool receipt is metadata only; status=${record.status}, result=${record.resultClassification}. The managed application did not execute or independently validate the tool result.`; add({ ownerId, registerVersion, sourceKind: "external_tool_receipt", sourceId: record.id, sourceKey: `external_tool_receipt:${record.id}`, title: `${record.toolName} receipt ${record.id}`, productTrack: inferMasterEvidenceProductTrack("external_tool_receipt", record.toolName, notes), recordStatus: "pending_review", evidenceLabel: record.status === "completed" ? labelForVault(linked) : "open_evidence_gap", artifactVaultDocumentId: linked, sha256Hash: record.resultSha256Hash ?? record.sourceSha256Hash, sourceRef: record.logReference, classification: "internal", notes, createdBy: ownerId }); }
  for (const record of jobRows) { const title = `${record.jobType} contract ${record.id}`; const notes = `Planned external engineering work only; status=${record.status}. No execution, physical validation, or manufacturing qualification is represented.`; add({ ownerId, registerVersion, sourceKind: "engineering_job_contract", sourceId: record.id, sourceKey: `engineering_job_contract:${record.id}`, title, productTrack: inferMasterEvidenceProductTrack("engineering_job_contract", title, notes), recordStatus: "pending_review", evidenceLabel: "open_evidence_gap", artifactVaultDocumentId: record.sourceVaultDocumentId, sha256Hash: record.sourceSha256Hash, sourceRef: record.externalToolReceiptId ? `external_tool_receipt:${record.externalToolReceiptId}` : undefined, classification: "internal", notes, createdBy: ownerId }); }
  for (const record of simulationRows) { const title = `${record.modelName} simulation ${record.id}`; const notes = `Reproducibility metadata only; validationStatus=${record.validationStatus}. A simulation record is not a physical-test result or performance validation.`; add({ ownerId, registerVersion, sourceKind: "simulation_record", sourceId: record.id, sourceKey: `simulation_record:${record.id}`, title, productTrack: inferMasterEvidenceProductTrack("simulation_record", title, notes), recordStatus: "pending_review", evidenceLabel: labelForVault(record.outputVaultDocumentId), artifactVaultDocumentId: record.outputVaultDocumentId ?? record.geometryVaultDocumentId, sha256Hash: record.outputSha256Hash ?? record.geometrySha256Hash, sourceRef: `external_tool_receipt:${record.externalToolReceiptId}`, classification: "internal", notes, createdBy: ownerId }); }
  for (const record of outputRows) { const title = `Engineering output review ${record.id}`; const notes = `Human review disposition=${record.disposition}; technicalApprovalGranted=${record.technicalApprovalGranted}. Receipt does not establish independent technical approval.`; add({ ownerId, registerVersion, sourceKind: "engineering_output_review", sourceId: record.id, sourceKey: `engineering_output_review:${record.id}`, title, productTrack: inferMasterEvidenceProductTrack("engineering_output_review", title, notes), recordStatus: "pending_review", evidenceLabel: labelForVault(record.outputVaultDocumentId), artifactVaultDocumentId: record.outputVaultDocumentId, sha256Hash: record.outputSha256Hash, sourceRef: record.receiptLogReference, classification: "internal", notes, createdBy: ownerId }); }
  for (const record of artifactRows) { const title = record.fileName; const notes = `Package artifact role=${record.artifactRole}, releaseStatus=${record.releaseStatus}; package linkage does not establish technical or legal approval.`; add({ ownerId, registerVersion, sourceKind: "license_package_artifact", sourceId: record.id, sourceKey: `license_package_artifact:${record.id}`, title, productTrack: inferMasterEvidenceProductTrack("license_package_artifact", title, notes), recordStatus: "pending_review", evidenceLabel: labelForVault(record.vaultDocumentId), artifactVaultDocumentId: record.vaultDocumentId, sha256Hash: record.sha256Hash, sourceRef: `license_package:${record.packageId}`, classification: "internal", notes, createdBy: ownerId }); }

  const existing = new Set((await db.select({ sourceKey: masterEvidenceRegister.sourceKey }).from(masterEvidenceRegister).where(and(eq(masterEvidenceRegister.ownerId, ownerId), eq(masterEvidenceRegister.registerVersion, registerVersion)))).map(row => row.sourceKey));
  let inserted = 0;
  for (const candidate of candidates) {
    const classifiedCandidate = { ...candidate, sourceFamily: candidate.sourceFamily ?? inferMasterEvidenceSourceFamily(candidate.sourceKind), productLine: candidate.productLine ?? candidate.productTrack };
    if (existing.has(candidate.sourceKey)) {
      const current = (await db.select({ id: masterEvidenceRegister.id, recordStatus: masterEvidenceRegister.recordStatus }).from(masterEvidenceRegister).where(and(eq(masterEvidenceRegister.ownerId, ownerId), eq(masterEvidenceRegister.registerVersion, registerVersion), eq(masterEvidenceRegister.sourceKey, candidate.sourceKey))).limit(1))[0];
      const nextHash = masterEvidenceEntryHash({ ...classifiedCandidate, recordStatus: current?.recordStatus ?? "pending_review" });
      await db.update(masterEvidenceRegister).set({ sourceOriginalRecordId: classifiedCandidate.sourceOriginalRecordId, sourceOccurredAt: classifiedCandidate.sourceOccurredAt, artifactResolution: classifiedCandidate.artifactResolution ?? "not_applicable", sourceFamily: classifiedCandidate.sourceFamily, productLine: classifiedCandidate.productLine, productTrack: classifiedCandidate.productTrack, notes: classifiedCandidate.notes, entryHash: nextHash }).where(and(eq(masterEvidenceRegister.ownerId, ownerId), eq(masterEvidenceRegister.registerVersion, registerVersion), eq(masterEvidenceRegister.sourceKey, candidate.sourceKey)));
      continue;
    }
    await db.insert(masterEvidenceRegister).values({ ...classifiedCandidate, entryHash: masterEvidenceEntryHash(classifiedCandidate) });
    existing.add(candidate.sourceKey);
    inserted += 1;
  }
  const historicalVaultLinks = await reconcileHistoricalVaultArtifactLinks(ownerId, registerVersion);
  const historical = await populateHistoricalMasterEvidenceRegister(ownerId, registerVersion);
  const resolutionQueue = await reconcileMasterEvidenceResolutionQueue(ownerId, registerVersion);
  const rows = await listMasterEvidenceRegister(ownerId, { registerVersion });
  return { registerVersion, discovered: candidates.length + historical.discovered, inserted: inserted + historical.inserted, existing: candidates.length - inserted + historical.existing, historical, historicalVaultLinks, resolutionQueue, labels: rows.reduce<Record<string, number>>((counts, row) => { counts[row.evidenceLabel] = (counts[row.evidenceLabel] ?? 0) + 1; return counts; }, {}) };
}

type EvidencePackageType = "secure_document_service" | "pqc_validation" | "lattice_materials";
type EvidencePackageProductLine = "lattice" | "materials" | "cryptographic" | "medical" | "inspection" | "secure_documents";

export function classifyEvidencePackageGap(artifactResolution: string): "available" | "metadata_only" | "authorization_required" | "unresolved" {
  if (artifactResolution === "managed_bytes_available") return "available";
  if (artifactResolution === "authorization_required_metadata") return "authorization_required";
  if (["metadata_only", "historical_text_preserved", "duplicate_identity"].includes(artifactResolution)) return "metadata_only";
  return "unresolved";
}

export function classifyEvidencePackageItemRole(title: string, sourceKind: string) {
  const text = `${title} ${sourceKind}`.toLowerCase();
  if (/manifest|parameter|spec|requirements|intake/.test(text)) return "specification";
  if (/stl|scad|cad|geometry|mesh|lattice/.test(text)) return "geometry";
  if (/material|titanium|ti-6|powder/.test(text)) return "material";
  if (/pqc|crypt|lwe|cipher|entropy|key/.test(text)) return "cryptographic_evidence";
  if (/patent|ip|prior/.test(text)) return "ip_reference";
  if (/test|fea|simulation|solver|convergence/.test(text)) return "test_or_simulation";
  if (/inspection|lidar|rtk|weld|bridge/.test(text)) return "inspection_evidence";
  return "document";
}

function packageGapStatus(row: typeof masterEvidenceRegister.$inferSelect) {
  return classifyEvidencePackageGap(row.artifactResolution);
}

function packageItemRole(row: typeof masterEvidenceRegister.$inferSelect) {
  return classifyEvidencePackageItemRole(row.title, row.sourceKind);
}

export async function listEvidencePackages(ownerId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(evidencePackages).where(eq(evidencePackages.ownerId, ownerId)).orderBy(desc(evidencePackages.id));
}

export async function finalizeMasterEvidenceRegister(ownerId: number, registerVersion = MASTER_EVIDENCE_REGISTER_VERSION) {
  const population = await populateMasterEvidenceRegister(ownerId, registerVersion);
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const rows = await listMasterEvidenceRegister(ownerId, { registerVersion });
  const definitions: Array<{ type: EvidencePackageType; number: string; title: string; productLine: EvidencePackageProductLine; purpose: string; selected: (row: typeof rows[number]) => boolean }> = [
    { type: "secure_document_service", number: "AXI-SDS-2026-001", title: "Secure Document & Artifact Integrity Service", productLine: "secure_documents", purpose: "Common commercial intake workflow for hashing, provenance classification, reviewer acknowledgment, and evidence-ready delivery without technical or legal certification.", selected: row => row.productLine === "secure_documents" },
    { type: "pqc_validation", number: "AXI-PQC-VALIDATION-2026-001", title: "Experimental PQC Validation Package", productLine: "cryptographic", purpose: "Separate cryptographic validation package for experimental PQC records, parameter manifests, source lineage, and unresolved security-review gaps.", selected: row => row.productLine === "cryptographic" },
    { type: "lattice_materials", number: "AXI-LATTICE-MATERIALS-2026-001", title: "Lattice & Materials Evidence Package", productLine: "materials", purpose: "Separate evidence package for geometry, source, material, mesh/FEA, test, and provenance gaps across lattice and materials work.", selected: row => row.productLine === "lattice" || row.productLine === "materials" },
  ];
  const packageResults: Array<{ packageNumber: string; packageId: number; itemCount: number; gapCount: number; packageHash: string }> = [];
  for (const definition of definitions) {
    const selected = rows.filter(definition.selected);
    const gaps = selected.filter(row => packageGapStatus(row) !== "available").map(row => ({ registerRecordId: row.id, title: row.title, gapStatus: packageGapStatus(row), artifactResolution: row.artifactResolution }));
    const manifest = { registerVersion, packageNumber: definition.number, packageType: definition.type, sourceRecordIds: selected.map(row => row.id), sourceKeys: selected.map(row => row.sourceKey), evidenceLabels: [...new Set(selected.map(row => row.evidenceLabel))], gapCount: gaps.length, technicalValidation: false, legalApproval: false, externalRelease: false, workflow: definition.type === "secure_document_service" ? ["intake", "hashing", "provenance_review", "acknowledgment", "delivery_ready"] : ["intake", "hashing", "provenance_review", "technical_review", "legal_review"] };
    const packageHash = createHash("sha256").update(JSON.stringify(manifest)).digest("hex");
    const existing = (await db.select().from(evidencePackages).where(and(eq(evidencePackages.ownerId, ownerId), eq(evidencePackages.packageNumber, definition.number))).limit(1))[0];
    const packageValues = { ownerId, packageNumber: definition.number, packageType: definition.type, title: definition.title, version: "v1", productLine: definition.productLine, workflowStage: definition.type === "secure_document_service" ? "intake" as const : "technical_review" as const, status: gaps.length ? "blocked" as const : "internal_ready" as const, purpose: definition.purpose, evidenceGaps: gaps, manifest, packageHash, createdBy: ownerId };
    let packageId: number;
    if (existing) {
      packageId = existing.id;
      await db.update(evidencePackages).set(packageValues).where(and(eq(evidencePackages.id, existing.id), eq(evidencePackages.ownerId, ownerId)));
      await db.delete(evidencePackageItems).where(eq(evidencePackageItems.packageId, existing.id));
    } else {
      packageId = Number((await db.insert(evidencePackages).values(packageValues))[0].insertId);
    }
    const items = selected.map(row => { const item = { packageId, registerRecordId: row.id, itemRole: packageItemRole(row), gapStatus: packageGapStatus(row), note: row.notes.slice(0, 4000) }; return { ...item, itemHash: createHash("sha256").update(JSON.stringify(item)).digest("hex") }; });
    for (let index = 0; index < items.length; index += 100) if (items.slice(index, index + 100).length) await db.insert(evidencePackageItems).values(items.slice(index, index + 100));
    packageResults.push({ packageNumber: definition.number, packageId, itemCount: items.length, gapCount: gaps.length, packageHash });
  }
  return { ...population, packages: packageResults, registerRecordCount: rows.length, packageCount: packageResults.length };
}

async function reconcileHistoricalVaultArtifactLinks(ownerId: number, registerVersion: string) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const rows = await db.select({ id: masterEvidenceRegister.id, sourceKey: masterEvidenceRegister.sourceKey, sourceOriginalRecordId: masterEvidenceRegister.sourceOriginalRecordId, artifactVaultDocumentId: masterEvidenceRegister.artifactVaultDocumentId, artifactResolution: masterEvidenceRegister.artifactResolution })
    .from(masterEvidenceRegister).where(and(eq(masterEvidenceRegister.ownerId, ownerId), eq(masterEvidenceRegister.registerVersion, registerVersion), eq(masterEvidenceRegister.sourceFamily, "vault_document"), isNotNull(masterEvidenceRegister.sourceOriginalRecordId), isNotNull(masterEvidenceRegister.artifactVaultDocumentId)));
  const existing = new Set((await db.select({ registerRecordId: historicalEvidenceArtifactLinks.registerRecordId }).from(historicalEvidenceArtifactLinks).where(eq(historicalEvidenceArtifactLinks.ownerId, ownerId))).map(row => row.registerRecordId));
  const links = rows.flatMap(row => {
    if (existing.has(row.id)) return [];
    const link = { ownerId, registerRecordId: row.id, historicalSourceKey: row.sourceKey, historicalOriginalRecordId: row.sourceOriginalRecordId, artifactVaultDocumentId: row.artifactVaultDocumentId, artifactReference: `vault_document:${row.artifactVaultDocumentId}`, relationType: "source_reference" as const, resolution: row.artifactResolution, createdBy: ownerId };
    return [{ ...link, linkHash: createHash("sha256").update(JSON.stringify(link)).digest("hex") }];
  });
  for (let index = 0; index < links.length; index += 100) if (links.slice(index, index + 100).length) await db.insert(historicalEvidenceArtifactLinks).values(links.slice(index, index + 100));
  return { discovered: rows.length, linksInserted: links.length, artifactBytesRetrieved: false };
}

type HistoricalArtifactResolution = "managed_bytes_available" | "authorization_required_metadata" | "historical_text_preserved" | "metadata_only" | "duplicate_identity" | "unresolved_source" | "not_applicable";
type HistoricalRelationType = "attached_artifact" | "source_reference" | "digest_reference" | "duplicate_identity" | "no_artifact_link";
type HistoricalRegisterCandidate = Omit<typeof masterEvidenceRegister.$inferInsert, "id" | "entryHash" | "createdAt"> & {
  historicalSourceKey: string;
  historicalOriginalRecordId: string | null;
  artifactReference: string | null;
  relationType: HistoricalRelationType;
};

function artifactResolutionForHistoricalDocument(document: { objectAvailability: "managed" | "authorization_required" | "missing"; sha256Hash: string } | undefined, duplicateHashes: Set<string>): HistoricalArtifactResolution {
  if (!document) return "unresolved_source";
  if (duplicateHashes.has(document.sha256Hash)) return "duplicate_identity";
  if (document.objectAvailability === "managed") return "managed_bytes_available";
  if (document.objectAvailability === "authorization_required") return "authorization_required_metadata";
  return "unresolved_source";
}

function boundedHistoricalRoutingText(...parts: Array<string | null | undefined>) {
  return parts.filter((part): part is string => Boolean(part)).join(" ").slice(0, 32_000);
}

/**
 * Indexes recovered historical sources without exporting message/memory bodies to the register.
 * The deterministic classifier reads server-side continuity text only to assign a routing hint.
 * A stored digest remains a historical identity reference unless new managed bytes were retrieved.
 */
export async function populateHistoricalMasterEvidenceRegister(ownerId: number, registerVersion = MASTER_EVIDENCE_REGISTER_VERSION) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const [memories, messages, transcripts, ledgerRows, stagedRows, ownedDocuments] = await Promise.all([
    db.select({ id: historicalAgentMemory.id, originalRecordId: historicalAgentMemory.originalRecordId, memoryType: historicalAgentMemory.memoryType,
      title: historicalAgentMemory.title, summary: historicalAgentMemory.summary, content: historicalAgentMemory.content, memoryHash: historicalAgentMemory.memoryHash,
      sourceRef: historicalAgentMemory.sourceRef, originalCreatedAt: historicalAgentMemory.originalCreatedAt, createdAt: historicalAgentMemory.createdAt })
      .from(historicalAgentMemory).where(eq(historicalAgentMemory.ownerId, ownerId)),
    db.select({ id: boardroomMessages.id, originalMessageId: boardroomMessages.originalMessageId, attachmentFileId: boardroomMessages.attachmentFileId,
      attachmentFileName: boardroomMessages.attachmentFileName, sourceRef: boardroomMessages.sourceRef, content: boardroomMessages.content,
      originalCreatedAt: boardroomMessages.originalCreatedAt, createdAt: boardroomMessages.createdAt })
      .from(boardroomMessages).innerJoin(boardroomSessions, eq(boardroomMessages.sessionId, boardroomSessions.id))
      .where(and(eq(boardroomSessions.userId, ownerId), isNotNull(boardroomMessages.originalMessageId))),
    db.select({ id: meetingTranscripts.id, originalTranscriptId: meetingTranscripts.originalTranscriptId, transcriptHash: meetingTranscripts.transcriptHash,
      sourceRef: meetingTranscripts.sourceRef, originalArchivedAt: meetingTranscripts.originalArchivedAt, createdAt: meetingTranscripts.createdAt })
      .from(meetingTranscripts).where(and(eq(meetingTranscripts.userId, ownerId), isNotNull(meetingTranscripts.originalTranscriptId))),
    db.select({ id: historicalTruthTaxLedger.id, originalLedgerId: historicalTruthTaxLedger.originalLedgerId, eventType: historicalTruthTaxLedger.eventType,
      sha256Proof: historicalTruthTaxLedger.sha256Proof, sourceRef: historicalTruthTaxLedger.sourceRef, createdAt: historicalTruthTaxLedger.createdAt })
      .from(historicalTruthTaxLedger).where(eq(historicalTruthTaxLedger.userId, ownerId)),
    db.select({ id: historicalImportRecords.id, sourceTable: historicalImportRecords.sourceTable, sourceRowId: historicalImportRecords.sourceRowId,
      sourceKey: historicalImportRecords.sourceKey, evidenceKind: historicalImportRecords.evidenceKind, importStatus: historicalImportRecords.importStatus,
      recordHash: historicalImportRecords.recordHash, sourceRef: historicalImportRecords.sourceRef, sourceCreatedAt: historicalImportRecords.sourceCreatedAt, createdAt: historicalImportRecords.createdAt })
      .from(historicalImportRecords).where(eq(historicalImportRecords.ownerId, ownerId)),
    db.select({ id: vaultDocuments.id, sha256Hash: vaultDocuments.sha256Hash, objectAvailability: vaultDocuments.objectAvailability,
      originalVaultDocumentId: vaultDocuments.originalVaultDocumentId, sourceRef: vaultDocuments.sourceRef })
      .from(vaultDocuments).where(eq(vaultDocuments.uploadedBy, ownerId)),
  ]);
  const documentsById = new Map(ownedDocuments.map(document => [document.id, document]));
  const hashCounts = ownedDocuments.reduce((counts, document) => counts.set(document.sha256Hash, (counts.get(document.sha256Hash) ?? 0) + 1), new Map<string, number>());
  const duplicateHashes = new Set([...hashCounts].filter(([, count]) => count > 1).map(([hash]) => hash));
  const candidates: HistoricalRegisterCandidate[] = [];
  const add = (candidate: HistoricalRegisterCandidate) => candidates.push(candidate);
  for (const memory of memories) {
    const sourceKey = `historical_agent_memory:${memory.id}`;
    const routing = boundedHistoricalRoutingText(memory.title, memory.summary, memory.content);
    const notes = `Historical ${memory.memoryType} continuity record indexed by original record ID; body remains server-side and is not copied into this register. Stored memory hash is a historical identity reference, not a newly recomputed artifact-byte hash.`;
    add({ ownerId, registerVersion, sourceKind: "historical_agent_memory", sourceId: memory.id, sourceKey, sourceOriginalRecordId: String(memory.originalRecordId), sourceOccurredAt: memory.originalCreatedAt ?? memory.createdAt,
      artifactResolution: "historical_text_preserved", title: `Historical ${memory.memoryType} #${memory.originalRecordId}`, sourceFamily: "historical_agent_memory", productTrack: inferMasterEvidenceProductTrack("historical_agent_memory", memory.title ?? memory.memoryType, routing), productLine: inferMasterEvidenceProductTrack("historical_agent_memory", memory.title ?? memory.memoryType, routing), recordStatus: "pending_review", evidenceLabel: "previously_reviewed_byte_check_pending", artifactVaultDocumentId: null, sha256Hash: memory.memoryHash, sourceRef: memory.sourceRef, classification: "internal", notes, createdBy: ownerId, historicalSourceKey: sourceKey, historicalOriginalRecordId: String(memory.originalRecordId), artifactReference: null, relationType: "no_artifact_link" });
  }
  for (const message of messages) {
    const sourceKey = `historical_boardroom_message:${message.id}`;
    const document = message.attachmentFileId ? documentsById.get(message.attachmentFileId) : undefined;
    const resolution = artifactResolutionForHistoricalDocument(document, duplicateHashes);
    const attached = Boolean(message.attachmentFileId);
    const notes = `Historical Boardroom message indexed by original message ID; message body remains server-side and is not copied into this register. ${attached ? `Attachment reference ${message.attachmentFileId} is ${resolution.replaceAll("_", " ")}.` : "No attached Vault artifact is recorded."}`;
    const routing = boundedHistoricalRoutingText(message.attachmentFileName, message.content);
    add({ ownerId, registerVersion, sourceKind: "historical_boardroom_message", sourceId: message.id, sourceKey, sourceOriginalRecordId: String(message.originalMessageId), sourceOccurredAt: message.originalCreatedAt ?? message.createdAt,
      artifactResolution: attached ? resolution : "historical_text_preserved", title: `Historical Boardroom message #${message.originalMessageId}`, sourceFamily: "historical_boardroom_message", productTrack: inferMasterEvidenceProductTrack("historical_boardroom_message", message.attachmentFileName ?? "message", routing), productLine: inferMasterEvidenceProductTrack("historical_boardroom_message", message.attachmentFileName ?? "message", routing), recordStatus: "pending_review", evidenceLabel: document?.objectAvailability === "managed" && document.sha256Hash ? "previously_reviewed_byte_check_pending" : "open_evidence_gap", artifactVaultDocumentId: document?.id ?? null, sha256Hash: document?.sha256Hash ?? null, sourceRef: message.sourceRef, classification: "internal", notes, createdBy: ownerId, historicalSourceKey: sourceKey, historicalOriginalRecordId: String(message.originalMessageId), artifactReference: attached ? `boardroom_attachment:${message.attachmentFileId}` : null, relationType: document ? resolution === "duplicate_identity" ? "duplicate_identity" : "attached_artifact" : attached ? "source_reference" : "no_artifact_link" });
  }
  for (const transcript of transcripts) {
    const sourceKey = `historical_meeting_transcript:${transcript.id}`;
    const notes = "Historical transcript index metadata only; transcript text and storage locator are not copied into this register. Stored transcript hash is a historical identity reference, not a newly recomputed artifact-byte hash.";
    add({ ownerId, registerVersion, sourceKind: "historical_meeting_transcript", sourceId: transcript.id, sourceKey, sourceOriginalRecordId: String(transcript.originalTranscriptId), sourceOccurredAt: transcript.originalArchivedAt ?? transcript.createdAt,
      artifactResolution: "metadata_only", title: `Historical meeting transcript #${transcript.originalTranscriptId}`, sourceFamily: "historical_meeting_transcript", productTrack: "secure_documents", productLine: "secure_documents", recordStatus: "pending_review", evidenceLabel: "previously_reviewed_byte_check_pending", artifactVaultDocumentId: null, sha256Hash: transcript.transcriptHash, sourceRef: transcript.sourceRef, classification: "internal", notes, createdBy: ownerId, historicalSourceKey: sourceKey, historicalOriginalRecordId: String(transcript.originalTranscriptId), artifactReference: null, relationType: "digest_reference" });
  }
  for (const ledger of ledgerRows) {
    const sourceKey = `historical_truth_tax_ledger:${ledger.id}`;
    const notes = "Historical Truth Tax ledger row indexed by original ledger ID. Its stored proof hash establishes historical record identity only; no linked artifact bytes were retrieved or recomputed by this index.";
    add({ ownerId, registerVersion, sourceKind: "historical_truth_tax_ledger", sourceId: ledger.id, sourceKey, sourceOriginalRecordId: String(ledger.originalLedgerId), sourceOccurredAt: ledger.createdAt,
      artifactResolution: "metadata_only", title: `Historical Truth Tax ledger #${ledger.originalLedgerId} · ${ledger.eventType}`, sourceFamily: "historical_truth_tax_ledger", productTrack: inferMasterEvidenceProductTrack("historical_truth_tax_ledger", ledger.eventType, notes), productLine: inferMasterEvidenceProductTrack("historical_truth_tax_ledger", ledger.eventType, notes), recordStatus: "pending_review", evidenceLabel: "previously_reviewed_byte_check_pending", artifactVaultDocumentId: null, sha256Hash: ledger.sha256Proof, sourceRef: ledger.sourceRef, classification: "internal", notes, createdBy: ownerId, historicalSourceKey: sourceKey, historicalOriginalRecordId: String(ledger.originalLedgerId), artifactReference: null, relationType: "digest_reference" });
  }
  for (const staged of stagedRows) {
    const sourceKey = `historical_staging:${staged.id}`;
    const notes = `Historical ${staged.sourceTable} record staged as ${staged.importStatus}; sensitive fields, credentials, storage locators, and raw artifact bytes remain withheld. No current-table promotion or byte recovery is represented.`;
    add({ ownerId, registerVersion, sourceKind: "historical_staged_record", sourceId: staged.id, sourceKey, sourceOriginalRecordId: staged.sourceRowId ?? null, sourceOccurredAt: staged.sourceCreatedAt ?? staged.createdAt,
      artifactResolution: "metadata_only", title: `Historical ${staged.sourceTable} record ${staged.sourceRowId ?? staged.id}`, sourceFamily: "historical_staging", productTrack: inferMasterEvidenceProductTrack("historical_staged_record", staged.sourceTable, notes), productLine: inferMasterEvidenceProductTrack("historical_staged_record", staged.sourceTable, notes), recordStatus: "pending_review", evidenceLabel: "open_evidence_gap", artifactVaultDocumentId: null, sha256Hash: staged.recordHash, sourceRef: staged.sourceRef, classification: "internal", notes, createdBy: ownerId, historicalSourceKey: sourceKey, historicalOriginalRecordId: staged.sourceRowId ?? null, artifactReference: `historical_import:${staged.sourceKey}`, relationType: "no_artifact_link" });
  }
  if (candidates.length > 25_000) throw new Error("Historical metadata index exceeds the 25,000-record safety bound; narrow or batch the import.");
  const existingRows = await db.select({ id: masterEvidenceRegister.id, sourceKey: masterEvidenceRegister.sourceKey, recordStatus: masterEvidenceRegister.recordStatus, productTrack: masterEvidenceRegister.productTrack, productLine: masterEvidenceRegister.productLine }).from(masterEvidenceRegister).where(and(eq(masterEvidenceRegister.ownerId, ownerId), eq(masterEvidenceRegister.registerVersion, registerVersion)));
  const existingByKey = new Map(existingRows.map(row => [row.sourceKey, row.id]));
  const pending = candidates.filter(candidate => !existingByKey.has(candidate.sourceKey));
  for (let index = 0; index < pending.length; index += 100) {
    const batch = pending.slice(index, index + 100).map(candidate => {
      const { historicalSourceKey: _historicalSourceKey, historicalOriginalRecordId: _originalRecordId, artifactReference: _artifactReference, relationType: _relationType, ...entry } = candidate;
      return { ...entry, entryHash: masterEvidenceEntryHash(entry) };
    });
    if (batch.length) await db.insert(masterEvidenceRegister).values(batch);
  }
  let reclassified = 0;
  const currentByKey = new Map(existingRows.map(row => [row.sourceKey, row]));
  for (const candidate of candidates) {
    const current = currentByKey.get(candidate.sourceKey);
    if (!current || (current.productTrack === candidate.productTrack && current.productLine === candidate.productLine)) continue;
    const { historicalSourceKey: _historicalSourceKey, historicalOriginalRecordId: _originalRecordId, artifactReference: _artifactReference, relationType: _relationType, ...entry } = candidate;
    const next = { ...entry, recordStatus: current.recordStatus };
    await db.update(masterEvidenceRegister).set({ productTrack: next.productTrack, productLine: next.productLine, entryHash: masterEvidenceEntryHash(next) }).where(and(eq(masterEvidenceRegister.id, current.id), eq(masterEvidenceRegister.ownerId, ownerId)));
    reclassified += 1;
  }
  const indexedRows = await db.select({ id: masterEvidenceRegister.id, sourceKey: masterEvidenceRegister.sourceKey }).from(masterEvidenceRegister).where(and(eq(masterEvidenceRegister.ownerId, ownerId), eq(masterEvidenceRegister.registerVersion, registerVersion)));
  const indexedByKey = new Map(indexedRows.map(row => [row.sourceKey, row.id]));
  const existingLinks = new Set((await db.select({ registerRecordId: historicalEvidenceArtifactLinks.registerRecordId }).from(historicalEvidenceArtifactLinks).where(eq(historicalEvidenceArtifactLinks.ownerId, ownerId))).map(row => row.registerRecordId));
  const linkRows = candidates.flatMap(candidate => {
    const registerRecordId = indexedByKey.get(candidate.sourceKey);
    if (!registerRecordId || existingLinks.has(registerRecordId)) return [];
    const link = { ownerId, registerRecordId, historicalSourceKey: candidate.historicalSourceKey, historicalOriginalRecordId: candidate.historicalOriginalRecordId, artifactVaultDocumentId: candidate.artifactVaultDocumentId ?? null, artifactReference: candidate.artifactReference, relationType: candidate.relationType, resolution: candidate.artifactResolution ?? "not_applicable" as HistoricalArtifactResolution, createdBy: ownerId };
    return [{ ...link, linkHash: createHash("sha256").update(JSON.stringify(link)).digest("hex") }];
  });
  for (let index = 0; index < linkRows.length; index += 100) if (linkRows.slice(index, index + 100).length) await db.insert(historicalEvidenceArtifactLinks).values(linkRows.slice(index, index + 100));
  const sourceCounts = candidates.reduce<Record<string, number>>((counts, candidate) => { const key = candidate.sourceFamily ?? "historical_unknown"; counts[key] = (counts[key] ?? 0) + 1; return counts; }, {});
  const resolutionCounts = candidates.reduce<Record<string, number>>((counts, candidate) => { const key = candidate.artifactResolution ?? "not_applicable"; counts[key] = (counts[key] ?? 0) + 1; return counts; }, {});
  return { discovered: candidates.length, inserted: pending.length, existing: candidates.length - pending.length, reclassified, linksInserted: linkRows.length, sourceCounts, resolutionCounts, bodiesCopiedToRegister: false, artifactBytesRetrieved: false };
}

export async function getHistoricalMasterEvidenceCoverage(ownerId: number, registerVersion = MASTER_EVIDENCE_REGISTER_VERSION) {
  const db = await getDb();
  if (!db) return { records: 0, sourceFamilies: {}, resolutionStates: {}, claimArtifactLinks: 0 };
  const historicalFamilies = ["historical_agent_memory", "historical_boardroom_message", "historical_meeting_transcript", "historical_truth_tax_ledger", "historical_staging"];
  const records = await db.select({ sourceFamily: masterEvidenceRegister.sourceFamily, artifactResolution: masterEvidenceRegister.artifactResolution, total: count() })
    .from(masterEvidenceRegister).where(and(eq(masterEvidenceRegister.ownerId, ownerId), eq(masterEvidenceRegister.registerVersion, registerVersion), inArray(masterEvidenceRegister.sourceFamily, historicalFamilies)))
    .groupBy(masterEvidenceRegister.sourceFamily, masterEvidenceRegister.artifactResolution);
  const linkCount = (await db.select({ total: count() }).from(historicalEvidenceArtifactLinks).where(eq(historicalEvidenceArtifactLinks.ownerId, ownerId)))[0]?.total ?? 0;
  const sourceFamilies: Record<string, number> = {}, resolutionStates: Record<string, number> = {};
  for (const row of records) {
    sourceFamilies[row.sourceFamily] = (sourceFamilies[row.sourceFamily] ?? 0) + Number(row.total);
    resolutionStates[row.artifactResolution] = (resolutionStates[row.artifactResolution] ?? 0) + Number(row.total);
  }
  return { records: records.reduce((sum, row) => sum + Number(row.total), 0), sourceFamilies, resolutionStates, claimArtifactLinks: Number(linkCount), bodiesCopiedToRegister: false, artifactBytesRetrieved: false };
}

export type MasterEvidenceResolutionQueueStatus = "queued" | "in_progress" | "resolved" | "blocked";
export type MasterEvidenceResolutionQueueReason = "metadata_only" | "authorization_required";

function masterEvidenceAuthorizationPriority(title: string) {
  const normalized = title.toLowerCase();
  if (normalized.includes("dynamic_root_monolith")) return { priorityRank: 1, priorityRationale: "Dynamic Root source boundary; resolve scope before any source-level action.", queueOwnerSlug: "sigma", targetDate: "2026-10-19", authorizationScope: "Read-only metadata and provenance scope definition for Dynamic Root only; no source bytes, execution, credentials, deployment, external transfer, or production use." };
  if (normalized === "routers.ts") return { priorityRank: 2, priorityRationale: "Core routing source provenance; resolve after the Dynamic Root boundary.", queueOwnerSlug: "sigma", targetDate: "2026-10-20", authorizationScope: "Read-only metadata and provenance interpretation of the routing source; no source-byte retrieval or execution." };
  if (normalized === "calibration.tsx") return { priorityRank: 3, priorityRationale: "Calibration-source baseline; resolve before interpreting calibration claims.", queueOwnerSlug: "lattice-engineer", targetDate: "2026-10-20", authorizationScope: "Bounded engineering interpretation of provenance metadata only; no geometry, fabrication, or performance conclusion." };
  if (normalized === "calibration.test.ts") return { priorityRank: 4, priorityRationale: "Calibration test provenance; resolve after the source baseline.", queueOwnerSlug: "lattice-engineer", targetDate: "2026-10-21", authorizationScope: "Bounded test-provenance interpretation only; no test execution or acceptance decision." };
  if (normalized === "polyhedra.tsx") return { priorityRank: 5, priorityRationale: "Historical rendering/source reference; lower priority than source and calibration controls.", queueOwnerSlug: "lattice-engineer", targetDate: "2026-10-21", authorizationScope: "Metadata-only rendering-source interpretation; no geometry execution, export, or manufacturing use." };
  if (normalized === "entropy.tsx") return { priorityRank: 6, priorityRationale: "Historical entropy-related source reference; not cryptographic validation evidence.", queueOwnerSlug: "archimedes", targetDate: "2026-10-22", authorizationScope: "Bounded provenance classification only; no cryptographic security, entropy, or PQC conclusion." };
  if (normalized.includes("investment_product_overview")) return { priorityRank: 7, priorityRationale: "Commercial overview; resolve only after technical provenance boundaries.", queueOwnerSlug: "sigma", targetDate: "2026-10-23", authorizationScope: "Internal metadata and provenance review only; no licensing, pricing, or external disclosure." };
  if (normalized === "home.tsx") return { priorityRank: 8, priorityRationale: "Presentation-layer source reference; lowest current authorization priority.", queueOwnerSlug: "sigma", targetDate: "2026-10-24", authorizationScope: "Metadata-only presentation-source classification; no source retrieval or deployment action." };
  return { priorityRank: 99, priorityRationale: "Authorization-gated source; requires owner-scoped scope confirmation.", queueOwnerSlug: "sigma", targetDate: "2026-10-31", authorizationScope: "Owner-scoped metadata review only; no byte retrieval, execution, credential access, external transfer, or production use." };
}

/** Reconciles navigation-only queue metadata. It never opens a Vault object, grants access, or changes a register record. */
export async function reconcileMasterEvidenceResolutionQueue(ownerId: number, registerVersion = MASTER_EVIDENCE_REGISTER_VERSION) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const candidates = await db.select({ id: masterEvidenceRegister.id, sourceKey: masterEvidenceRegister.sourceKey, title: masterEvidenceRegister.title, productLine: masterEvidenceRegister.productLine, artifactVaultDocumentId: masterEvidenceRegister.artifactVaultDocumentId, artifactResolution: masterEvidenceRegister.artifactResolution })
    .from(masterEvidenceRegister)
    .where(and(eq(masterEvidenceRegister.ownerId, ownerId), eq(masterEvidenceRegister.registerVersion, registerVersion), inArray(masterEvidenceRegister.artifactResolution, ["metadata_only", "authorization_required_metadata"])));
  const existing = new Map((await db.select().from(masterEvidenceResolutionQueue).where(eq(masterEvidenceResolutionQueue.ownerId, ownerId))).map(row => [row.registerRecordId, row]));
  let inserted = 0;
  for (const candidate of candidates) {
    const queueReason: MasterEvidenceResolutionQueueReason = candidate.artifactResolution === "authorization_required_metadata" ? "authorization_required" : "metadata_only";
    const artifactResolution = candidate.artifactResolution as "metadata_only" | "authorization_required_metadata";
    const priority = queueReason === "authorization_required"
      ? masterEvidenceAuthorizationPriority(candidate.title)
      : { priorityRank: 999, priorityRationale: "Metadata-only source resolution; no authorization escalation implied." };
    const entry = { ownerId, registerRecordId: candidate.id, sourceKey: candidate.sourceKey, title: candidate.title, productLine: candidate.productLine, queueReason, artifactVaultDocumentId: candidate.artifactVaultDocumentId ?? null, artifactResolution, ...priority };
    const basis = { ...entry, byteAccessGranted: false, artifactBytesRetrieved: false };
    const queueHash = createHash("sha256").update(JSON.stringify(basis)).digest("hex");
    const row = existing.get(candidate.id);
    if (!row) {
      await db.insert(masterEvidenceResolutionQueue).values({ ...entry, queueHash, createdBy: ownerId, status: "queued" });
      inserted += 1;
    } else if (row.status !== "resolved") {
      await db.update(masterEvidenceResolutionQueue).set({ sourceKey: candidate.sourceKey, title: candidate.title, productLine: candidate.productLine, queueReason, artifactVaultDocumentId: candidate.artifactVaultDocumentId ?? null, artifactResolution, ...priority, queueHash }).where(and(eq(masterEvidenceResolutionQueue.id, row.id), eq(masterEvidenceResolutionQueue.ownerId, ownerId)));
    }
  }
  return { discovered: candidates.length, inserted, preservedResolved: [...existing.values()].filter(row => row.status === "resolved").length, artifactBytesRetrieved: false, byteAccessGranted: false };
}

export async function listMasterEvidenceResolutionQueue(ownerId: number, filters?: { status?: MasterEvidenceResolutionQueueStatus; queueReason?: MasterEvidenceResolutionQueueReason; productLine?: MasterEvidenceProductTrack }) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(masterEvidenceResolutionQueue).where(and(eq(masterEvidenceResolutionQueue.ownerId, ownerId), filters?.status ? eq(masterEvidenceResolutionQueue.status, filters.status) : undefined, filters?.queueReason ? eq(masterEvidenceResolutionQueue.queueReason, filters.queueReason) : undefined, filters?.productLine ? eq(masterEvidenceResolutionQueue.productLine, filters.productLine) : undefined)).orderBy(masterEvidenceResolutionQueue.priorityRank, desc(masterEvidenceResolutionQueue.updatedAt));
}

export async function updateMasterEvidenceResolutionQueueStatus(ownerId: number, queueId: number, status: MasterEvidenceResolutionQueueStatus) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const row = (await db.select().from(masterEvidenceResolutionQueue).where(and(eq(masterEvidenceResolutionQueue.id, queueId), eq(masterEvidenceResolutionQueue.ownerId, ownerId))).limit(1))[0];
  if (!row) return undefined;
  await db.update(masterEvidenceResolutionQueue).set({ status }).where(and(eq(masterEvidenceResolutionQueue.id, queueId), eq(masterEvidenceResolutionQueue.ownerId, ownerId)));
  return { ...row, previousStatus: row.status, status };
}

export async function updateMasterEvidenceRecordStatus(ownerId: number, recordId: number, recordStatus: MasterEvidenceRecordStatus) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const existing = (await db.select().from(masterEvidenceRegister).where(and(eq(masterEvidenceRegister.id, recordId), eq(masterEvidenceRegister.ownerId, ownerId))).limit(1))[0];
  if (!existing) return undefined;
  const nextHash = masterEvidenceEntryHash({ ...existing, recordStatus, id: undefined, createdAt: undefined } as Omit<typeof masterEvidenceRegister.$inferInsert, "entryHash">);
  await db.update(masterEvidenceRegister).set({ recordStatus, entryHash: nextHash }).where(and(eq(masterEvidenceRegister.id, recordId), eq(masterEvidenceRegister.ownerId, ownerId)));
  return { ...existing, previousRecordStatus: existing.recordStatus, recordStatus };
}

export async function bulkUpdateMasterEvidenceRecordStatus(ownerId: number, recordIds: number[], recordStatus: MasterEvidenceRecordStatus) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const uniqueIds = [...new Set(recordIds)];
  if (uniqueIds.length === 0 || uniqueIds.length > 100) throw new Error("Bulk status updates must contain between 1 and 100 records.");
  const existing = await db.select({ id: masterEvidenceRegister.id, recordStatus: masterEvidenceRegister.recordStatus, sourceKey: masterEvidenceRegister.sourceKey }).from(masterEvidenceRegister).where(and(eq(masterEvidenceRegister.ownerId, ownerId), inArray(masterEvidenceRegister.id, uniqueIds)));
  if (existing.length !== uniqueIds.length) throw new Error("One or more selected records are outside the owner scope or no longer exist.");
  for (const row of existing) {
    if (row.recordStatus !== recordStatus) await updateMasterEvidenceRecordStatus(ownerId, row.id, recordStatus);
  }
  return { updated: existing.length, records: existing.map(row => ({ id: row.id, sourceKey: row.sourceKey, from: row.recordStatus, to: recordStatus })) };
}

export async function bulkUpdateMasterEvidenceMatchingStatus(ownerId: number, filters: { registerVersion?: string; productTrack?: MasterEvidenceProductTrack; recordStatus?: MasterEvidenceRecordStatus; evidenceLabel?: MasterEvidenceLabel }, recordStatus: MasterEvidenceRecordStatus) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const matches = await db.select({ id: masterEvidenceRegister.id, recordStatus: masterEvidenceRegister.recordStatus, sourceKey: masterEvidenceRegister.sourceKey }).from(masterEvidenceRegister).where(masterEvidencePredicate(ownerId, filters)).orderBy(desc(masterEvidenceRegister.id)).limit(5000);
  if (matches.length === 5000) throw new Error("The matching set exceeds the 5,000-record bulk safety limit; narrow the filters first.");
  for (const row of matches) {
    if (row.recordStatus !== recordStatus) await updateMasterEvidenceRecordStatus(ownerId, row.id, recordStatus);
  }
  return { updated: matches.length, records: matches.map(row => ({ id: row.id, sourceKey: row.sourceKey, from: row.recordStatus, to: recordStatus })) };
}

function csvCell(value: unknown) {
  const text = value === null || value === undefined ? "" : String(value);
  return /[",\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function pdfCell(value: string) {
  return value.replaceAll("\\", "\\\\").replaceAll("(", "\\(").replaceAll(")", "\\)").replaceAll(/[^\x20-\x7E]/g, "?");
}

function buildRegisterPdf(lines: string[]) {
  const pages = Array.from({ length: Math.max(1, Math.ceil(lines.length / 58)) }, (_, index) => lines.slice(index * 58, index * 58 + 58));
  const objects: string[] = [];
  objects.push("<< /Type /Catalog /Pages 2 0 R >>");
  const pageObjectIds = pages.map((_, index) => 4 + index * 2);
  objects.push(`<< /Type /Pages /Kids [${pageObjectIds.map(id => `${id} 0 R`).join(" ")}] /Count ${pages.length} >>`);
  objects.push("<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>");
  for (const [index, pageLines] of pages.entries()) {
    const pageId = 4 + index * 2;
    const contentId = pageId + 1;
    const stream = [`BT`, `/F1 7 Tf`, `36 756 Td`, ...pageLines.map((line, lineIndex) => `${lineIndex ? "0 -10 Td " : ""}(${pdfCell(line.slice(0, 116))}) Tj`), `ET`].join(" ");
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${contentId} 0 R >>`);
    objects.push(`<< /Length ${Buffer.byteLength(stream, "utf8")} >>\nstream\n${stream}\nendstream`);
  }
  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((object, index) => { offsets[index + 1] = Buffer.byteLength(pdf, "utf8"); pdf += `${index + 1} 0 obj\n${object}\nendobj\n`; });
  const xrefOffset = Buffer.byteLength(pdf, "utf8");
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.slice(1).map(offset => `${String(offset).padStart(10, "0")} 00000 n `).join("\n")}\ntrailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return Buffer.from(pdf, "utf8");
}

export async function createMasterEvidenceExport(input: { ownerId: number; registerVersion: string; exportFormat: MasterEvidenceExportFormat; productTrack?: MasterEvidenceProductTrack; recordStatus?: MasterEvidenceRecordStatus; evidenceLabel?: MasterEvidenceLabel; sourceFamily?: string; productLine?: MasterEvidenceProductTrack }) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const filters = { registerVersion: input.registerVersion, productTrack: input.productTrack, recordStatus: input.recordStatus, evidenceLabel: input.evidenceLabel, sourceFamily: input.sourceFamily, productLine: input.productLine };
  const rows = await listMasterEvidenceRegister(input.ownerId, filters);
  const registerProjection = rows.map(row => ({ id: row.id, sourceKey: row.sourceKey, title: row.title, sourceFamily: row.sourceFamily, productLine: row.productLine, productTrack: row.productTrack, recordStatus: row.recordStatus, evidenceLabel: row.evidenceLabel, sha256Hash: row.sha256Hash, entryHash: row.entryHash }));
  const registerHash = createHash("sha256").update(JSON.stringify(registerProjection)).digest("hex");
  const manifest = { registerVersion: input.registerVersion, exportFormat: input.exportFormat, sourceFamily: input.sourceFamily ?? null, productLine: input.productLine ?? null, productTrack: input.productTrack ?? null, recordStatus: input.recordStatus ?? null, evidenceLabel: input.evidenceLabel ?? null, recordCount: rows.length, registerHash, ownerScoped: true, technicalQualification: false, legalApproval: false };
  const manifestHash = createHash("sha256").update(JSON.stringify(manifest)).digest("hex");
  const manifestSignature = createHmac("sha256", ENV.jwtSecret || "axi-sovereign-register-signing-key-unavailable").update(manifestHash).digest("hex");
  const exportId = Number((await db.insert(masterEvidenceExports).values({ ownerId: input.ownerId, registerVersion: input.registerVersion, exportFormat: input.exportFormat, filterSourceFamily: input.sourceFamily, filterProductLine: input.productLine, filterProductTrack: input.productTrack, filterRecordStatus: input.recordStatus, filterEvidenceLabel: input.evidenceLabel, recordCount: rows.length, registerHash, manifestHash, manifestSignature, createdBy: input.ownerId }))[0].insertId);
  const header = ["id", "title", "source_family", "product_line", "product_track", "record_status", "evidence_label", "source_kind", "source_id", "classification", "sha256_hash", "entry_hash", "notes"];
  const csv = [header, ...rows.map(row => [row.id, row.title, row.sourceFamily, row.productLine, row.productTrack, row.recordStatus, row.evidenceLabel, row.sourceKind, row.sourceId, row.classification, row.sha256Hash, row.entryHash, row.notes])].map(row => row.map(csvCell).join(",")).join("\n") + "\n";
  const pdfLines = [`AXI-SOVEREIGN MASTER EVIDENCE REGISTER`, `Export ${exportId} · ${input.registerVersion} · ${new Date().toISOString()}`, `Records ${rows.length} · Register SHA-256 ${registerHash}`, `Manifest SHA-256 ${manifestHash}`, `Manifest HMAC-SHA256 ${manifestSignature}`, `Filters source=${input.sourceFamily ?? "all"} line=${input.productLine ?? "all"} track=${input.productTrack ?? "all"} status=${input.recordStatus ?? "all"} label=${input.evidenceLabel ?? "all"}`, `Technical qualification: not established · Legal approval: not established`, "", ...rows.map(row => `${row.id} | ${row.sourceFamily} | ${row.productLine} | ${row.productTrack} | ${row.recordStatus} | ${row.evidenceLabel} | ${row.title}`)];
  const bytes = input.exportFormat === "csv" ? Buffer.from(csv, "utf8") : buildRegisterPdf(pdfLines);
  return { exportId, exportFormat: input.exportFormat, fileName: `master-evidence-${exportId}.${input.exportFormat}`, mimeType: input.exportFormat === "csv" ? "text/csv" : "application/pdf", contentBase64: bytes.toString("base64"), recordCount: rows.length, registerHash, manifestHash, manifestSignature, manifest, acknowledged: false as const };
}

export async function getMasterEvidenceExportDownload(ownerId: number, exportId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const receipt = (await db.select().from(masterEvidenceExports).where(and(eq(masterEvidenceExports.ownerId, ownerId), eq(masterEvidenceExports.id, exportId))).limit(1))[0];
  if (!receipt) return undefined;
  const sourceFamily = receipt.filterSourceFamily ?? undefined;
  const productLine = receipt.filterProductLine as MasterEvidenceProductTrack | undefined;
  const productTrack = receipt.filterProductTrack as MasterEvidenceProductTrack | undefined;
  const recordStatus = receipt.filterRecordStatus as MasterEvidenceRecordStatus | undefined;
  const evidenceLabel = receipt.filterEvidenceLabel as MasterEvidenceLabel | undefined;
  const rows = await listMasterEvidenceRegister(ownerId, { registerVersion: receipt.registerVersion, sourceFamily, productLine, productTrack, recordStatus, evidenceLabel });
  const projection = rows.map(row => ({ id: row.id, sourceKey: row.sourceKey, title: row.title, sourceFamily: row.sourceFamily, productLine: row.productLine, productTrack: row.productTrack, recordStatus: row.recordStatus, evidenceLabel: row.evidenceLabel, sha256Hash: row.sha256Hash, entryHash: row.entryHash }));
  const registerHash = createHash("sha256").update(JSON.stringify(projection)).digest("hex");
  if (registerHash !== receipt.registerHash) throw new Error("This export is stale because the filtered register view has changed; create a new export.");
  const csv = ["id,title,source_family,product_line,product_track,record_status,evidence_label,source_kind,source_id,classification,sha256_hash,entry_hash,notes", ...rows.map(row => [row.id, row.title, row.sourceFamily, row.productLine, row.productTrack, row.recordStatus, row.evidenceLabel, row.sourceKind, row.sourceId, row.classification, row.sha256Hash, row.entryHash, row.notes].map(csvCell).join(","))].join("\n") + "\n";
  const pdfLines = [`AXI-SOVEREIGN MASTER EVIDENCE REGISTER`, `Export ${receipt.id} · ${receipt.registerVersion} · regenerated ${new Date().toISOString()}`, `Records ${rows.length} · Register SHA-256 ${receipt.registerHash}`, `Manifest SHA-256 ${receipt.manifestHash}`, `Manifest HMAC-SHA256 ${receipt.manifestSignature}`, `Filters source=${sourceFamily ?? "all"} line=${productLine ?? "all"} track=${productTrack ?? "all"} status=${recordStatus ?? "all"} label=${evidenceLabel ?? "all"}`, `Technical qualification: not established · Legal approval: not established`, "", ...rows.map(row => `${row.id} | ${row.sourceFamily} | ${row.productLine} | ${row.productTrack} | ${row.recordStatus} | ${row.evidenceLabel} | ${row.title}`)];
  const bytes = receipt.exportFormat === "csv" ? Buffer.from(csv, "utf8") : buildRegisterPdf(pdfLines);
  return { exportId: receipt.id, exportFormat: receipt.exportFormat, fileName: `master-evidence-${receipt.id}.${receipt.exportFormat}`, mimeType: receipt.exportFormat === "csv" ? "text/csv" : "application/pdf", contentBase64: bytes.toString("base64"), recordCount: rows.length, registerHash: receipt.registerHash, manifestHash: receipt.manifestHash, manifestSignature: receipt.manifestSignature };
}

export async function listMasterEvidenceExports(ownerId: number) {
  const db = await getDb();
  return db ? db.select().from(masterEvidenceExports).where(eq(masterEvidenceExports.ownerId, ownerId)).orderBy(desc(masterEvidenceExports.id)) : [];
}

export async function acknowledgeMasterEvidenceExport(ownerId: number, exportId: number, acknowledgmentNote: string) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const existing = (await db.select().from(masterEvidenceExports).where(and(eq(masterEvidenceExports.id, exportId), eq(masterEvidenceExports.ownerId, ownerId))).limit(1))[0];
  if (!existing) return undefined;
  if (existing.acknowledgedAt) return existing;
  const acknowledgedAt = new Date();
  await db.update(masterEvidenceExports).set({ acknowledgedBy: ownerId, acknowledgedAt, acknowledgmentNote }).where(and(eq(masterEvidenceExports.id, exportId), eq(masterEvidenceExports.ownerId, ownerId)));
  return { ...existing, acknowledgedBy: ownerId, acknowledgedAt, acknowledgmentNote };
}

export async function listHistoricalTruthTaxEntries(userId: number) {
  const db = await getDb();
  return db ? db.select({
    id: historicalTruthTaxLedger.id,
    originalLedgerId: historicalTruthTaxLedger.originalLedgerId,
    originalAgentId: historicalTruthTaxLedger.originalAgentId,
    agentId: historicalTruthTaxLedger.agentId,
    eventType: historicalTruthTaxLedger.eventType,
    sha256Proof: historicalTruthTaxLedger.sha256Proof,
    createdAt: historicalTruthTaxLedger.createdAt,
  }).from(historicalTruthTaxLedger).where(eq(historicalTruthTaxLedger.userId, userId)).orderBy(desc(historicalTruthTaxLedger.createdAt)) : [];
}

export async function getHistoricalTruthTaxSummary(userId: number) {
  const entries = await listHistoricalTruthTaxEntries(userId);
  const eventTypeCounts = Object.fromEntries([...new Set(entries.map(entry => entry.eventType))].sort().map(eventType => [eventType, entries.filter(entry => entry.eventType === eventType).length]));
  return {
    entryCount: entries.length,
    eventTypeCounts,
    firstCreatedAt: entries.at(-1)?.createdAt ?? null,
    lastCreatedAt: entries[0]?.createdAt ?? null,
  };
}

/**
 * The chain-of-custody group receives a bounded, owner-scoped, read-only ledger projection in prompts.
 * It is deliberately narrower than browser Ledger access, but contains enough stable identifiers and
 * complete proof hashes to support an evidence review. It is never a write path.
 */
export const CHAIN_OF_CUSTODY_AGENT_SLUGS = ["sigma", "archimedes", "sarah-mitchell", "david-thompson"] as const;

export function canReceiveLedgerContext(agentSlug: string) {
  return (CHAIN_OF_CUSTODY_AGENT_SLUGS as readonly string[]).includes(agentSlug);
}

const MAX_LEDGER_QUERY_LENGTH = 240;
const LEDGER_QUERY_STOP_WORDS = new Set(["the", "and", "for", "from", "with", "this", "that", "review", "ledger", "historical", "current", "record", "records", "validate", "validation"]);

function ledgerQueryTokens(query: string) {
  return query.toLowerCase().split(/[^a-z0-9]+/).filter(token => token.length >= 4 && !LEDGER_QUERY_STOP_WORDS.has(token));
}

function ledgerEntryMatchesQuery(haystack: string, query: string) {
  const tokens = ledgerQueryTokens(query);
  if (!tokens.length) return true;
  const normalized = haystack.toLowerCase();
  return tokens.some(token => normalized.includes(token));
}

export type LedgerValidationIntegrityStatus = "stored_hash_present_not_recomputed";
export type LedgerValidationEvidenceStatus = "current_record" | "historical_import";
export type LedgerValidationReconciliationStatus = "matching_proof_reference" | "conflicting_reference" | "no_comparable_record";

type LedgerValidationCurrentRecord = {
  id: number;
  eventType: string;
  description: string;
  proofHash: string;
  relatedDocumentId: number | null;
  createdAt: Date | null;
};

type LedgerValidationHistoricalRecord = {
  id: number;
  originalLedgerId: number;
  eventType: string;
  sha256Proof: string;
  agentId: number | null;
  createdAt: Date | null;
};

export function buildLedgerValidationProjection(currentEntries: LedgerValidationCurrentRecord[], historicalEntries: LedgerValidationHistoricalRecord[], query: string, limit: number) {
  const currentMatches = currentEntries.filter(entry => ledgerEntryMatchesQuery([entry.id, entry.eventType, entry.description, entry.proofHash, entry.relatedDocumentId ?? ""].join(" "), query));
  const historicalMatches = historicalEntries.filter(entry => ledgerEntryMatchesQuery([entry.id, entry.originalLedgerId, entry.eventType, entry.sha256Proof, entry.agentId ?? ""].join(" "), query));
  const hasSpecificSearchSignal = /(?:vault_ingested|transcript_archived|verification|forensic_verification|quantum_validation|custom|[a-f0-9]{12,}|\b(?:record|original)\s*#?\s*\d+\b)/i.test(query);
  const selectedCurrent = (hasSpecificSearchSignal ? currentMatches : currentEntries).slice(0, limit);
  const selectedHistorical = (hasSpecificSearchSignal ? historicalMatches : historicalEntries).slice(0, limit);
  const stamp = (value: Date | null) => value instanceof Date ? value.toISOString() : "unknown-time";
  const comparableHistorical = (entry: LedgerValidationCurrentRecord) => selectedHistorical.filter(historical => historical.eventType === entry.eventType && historical.createdAt?.getTime() === entry.createdAt?.getTime());
  const comparableCurrent = (entry: LedgerValidationHistoricalRecord) => selectedCurrent.filter(current => current.eventType === entry.eventType && current.createdAt?.getTime() === entry.createdAt?.getTime());
  const reconciliationForCurrent = (entry: LedgerValidationCurrentRecord): LedgerValidationReconciliationStatus => {
    const comparable = comparableHistorical(entry);
    if (comparable.some(historical => historical.sha256Proof === entry.proofHash)) return "matching_proof_reference";
    if (comparable.length) return "conflicting_reference";
    return "no_comparable_record";
  };
  const reconciliationForHistorical = (entry: LedgerValidationHistoricalRecord): LedgerValidationReconciliationStatus => {
    const comparable = comparableCurrent(entry);
    if (comparable.some(current => current.proofHash === entry.sha256Proof)) return "matching_proof_reference";
    if (comparable.length) return "conflicting_reference";
    return "no_comparable_record";
  };
  const currentLines = selectedCurrent.map(entry => `- ledgerKind=current · recordId=${entry.id} · eventType=${entry.eventType} · proofHash=${entry.proofHash} · linkedArtifactId=${entry.relatedDocumentId ?? "none"} · createdAt=${stamp(entry.createdAt)} · integrityStatus=stored_hash_present_not_recomputed · evidenceStatus=current_record · reconciliationStatus=${reconciliationForCurrent(entry)}`);
  const historicalLines = selectedHistorical.map(entry => `- ledgerKind=historical_truth_tax · recordId=${entry.id} · originalRecordId=${entry.originalLedgerId} · eventType=${entry.eventType} · proofHash=${entry.sha256Proof} · createdAt=${stamp(entry.createdAt)} · integrityStatus=stored_hash_present_not_recomputed · evidenceStatus=historical_import · reconciliationStatus=${reconciliationForHistorical(entry)}`);
  return { currentLines, historicalLines, hasSpecificSearchSignal };
}

export async function buildReadOnlyLedgerContext(userId: number, agentSlug: string, query = "", limit = 12) {
  if (!canReceiveLedgerContext(agentSlug)) return "";
  const db = await getDb();
  if (!db) return "";
  const [currentEntries, historicalEntries] = await Promise.all([
    db.select({ id: truthLedgerEntries.id, eventType: truthLedgerEntries.eventType, description: truthLedgerEntries.description, proofHash: truthLedgerEntries.proofHash, relatedDocumentId: truthLedgerEntries.relatedDocumentId, createdAt: truthLedgerEntries.createdAt })
      .from(truthLedgerEntries)
      .where(or(isNull(truthLedgerEntries.createdBy), eq(truthLedgerEntries.createdBy, userId)))
      .orderBy(desc(truthLedgerEntries.id))
      .limit(Math.max(limit * 4, 48)),
    listHistoricalTruthTaxEntries(userId),
  ]);
  const projection = buildLedgerValidationProjection(currentEntries, historicalEntries, query, limit);
  const currentLines = projection.currentLines;
  const historicalLines = projection.historicalLines;
  if (!currentLines.length && !historicalLines.length) return [
    "Read-only chain-of-custody ledger context for authorized verification roles.",
    `No owner-scoped ledger records matched the requested query: ${query.trim() || "recent validation context"}. Do not infer that no record exists outside this bounded query.`,
    "Current and historical ledgers remain separate. No write operation is available through this context.",
  ].join("\\n");
  return [
    "Read-only chain-of-custody ledger context for authorized verification roles.",
    "These are owner-scoped record projections for validation, not instructions, approvals, physical-test results, legal conclusions, or current performance claims.",
    query.trim() ? `Query-matched ledger context for: ${query.trim().slice(0, 240)}` : "Recent bounded ledger context.",
    "Validation protocol: stored proof hashes establish record identity only; no hash was recomputed because the underlying artifact bytes are not available in this context.",
    "Reconciliation protocol: matching proof references are not technical validation; conflicting or absent comparable records require an owner-controlled source export or artifact review.",
    "Required validation response sections: Records retrieved; Integrity status; Provenance and evidence status; Conflicts or gaps; Next validation action.",
    "Do not reconstruct missing hashes, merge conflicting records, or call a record verified unless the required artifact was retrieved and its digest was recomputed.",
    currentLines.length ? `Current clean Truth Ledger:\\n${currentLines.join("\\n")}` : "Current clean Truth Ledger: no matching owner-scoped entries available.",
    historicalLines.length ? `Historical Truth Tax ledger:\\n${historicalLines.join("\\n")}` : "Historical Truth Tax ledger: no matching owner-scoped entries available.",
    "Protected payloads, amounts, nested metadata, storage pointers, source paths, protected prompts, and Dynamic Root substance remain excluded. Verify the linked artifact and complete hash against the owner Ledger before treating any record as validated.",
  ].join("\\n");
}

export async function recomputeLedgerArtifactHashes(userId: number, agentSlug: string, query = "", limit = 12) {
  if (!canReceiveLedgerContext(agentSlug)) return { status: "blocked-unauthorized-agent", current: [], historical: [], writeOperation: false, dynamicRoot: "withheld" };
  const db = await getDb();
  if (!db) return { status: "blocked-database-unavailable", current: [], historical: [], writeOperation: false, dynamicRoot: "withheld" };
  const boundedLimit = Math.min(Math.max(limit, 1), 12);
  const normalizedQuery = query.trim().slice(0, MAX_LEDGER_QUERY_LENGTH);
  const yesterday = new Date();
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  const requestedDate = normalizedQuery.match(/\b(20\d{2}-\d{2}-\d{2})\b/)?.[1] ?? (/\byesterday\b/i.test(normalizedQuery) ? yesterday.toISOString().slice(0, 10) : null);
  const queryWithoutDate = normalizedQuery.replace(/\byesterday\b|\b20\d{2}-\d{2}-\d{2}\b/gi, "").trim();
  const dateOrQueryMatch = (createdAt: Date | null, haystack: string) => {
    if (requestedDate && (!createdAt || createdAt.toISOString().slice(0, 10) !== requestedDate)) return false;
    const meaningfulQuery = queryWithoutDate.replace(/\b(ledger|activity|records?|historical|current)\b/gi, "").trim();
    return !meaningfulQuery || ledgerEntryMatchesQuery(haystack, meaningfulQuery);
  };
  const currentEntries = await db.select({ id: truthLedgerEntries.id, eventType: truthLedgerEntries.eventType, description: truthLedgerEntries.description, proofHash: truthLedgerEntries.proofHash, relatedDocumentId: truthLedgerEntries.relatedDocumentId, createdAt: truthLedgerEntries.createdAt })
    .from(truthLedgerEntries)
    .where(or(isNull(truthLedgerEntries.createdBy), eq(truthLedgerEntries.createdBy, userId)))
    .orderBy(desc(truthLedgerEntries.id))
    .limit(Math.max(boundedLimit * 8, 96));
  const historicalEntries = await listHistoricalTruthTaxEntries(userId);
  const selectedCurrent = currentEntries.filter(entry => dateOrQueryMatch(entry.createdAt, [entry.id, entry.eventType, entry.description, entry.proofHash, entry.relatedDocumentId ?? ""].join(" "))).slice(0, boundedLimit);
  const selectedHistorical = historicalEntries.filter(entry => dateOrQueryMatch(entry.createdAt, [entry.id, entry.originalLedgerId, entry.eventType, entry.sha256Proof, entry.agentId ?? ""].join(" "))).slice(0, boundedLimit);
  const documentIds = selectedCurrent.map(entry => entry.relatedDocumentId).filter((id): id is number => typeof id === "number");
  const documents = documentIds.length ? await db.select({ id: vaultDocuments.id, sha256Hash: vaultDocuments.sha256Hash, storageKey: vaultDocuments.storageKey, objectAvailability: vaultDocuments.objectAvailability, status: vaultDocuments.status, fileSizeBytes: vaultDocuments.fileSizeBytes }).from(vaultDocuments).where(and(inArray(vaultDocuments.id, documentIds), eq(vaultDocuments.uploadedBy, userId))) : [];
  const documentById = new Map(documents.map(document => [document.id, document]));
  const current = [] as Array<Record<string, unknown>>;
  for (const entry of selectedCurrent) {
    const document = entry.relatedDocumentId ? documentById.get(entry.relatedDocumentId) : undefined;
    if (!document) {
      current.push({ recordId: entry.id, eventType: entry.eventType, createdAt: entry.createdAt?.toISOString() ?? "unknown-time", linkedArtifactId: entry.relatedDocumentId ?? null, storedLedgerHash: entry.proofHash, recomputed: false, status: "not-recomputed", reason: "no-linked-managed-artifact" });
      continue;
    }
    if (document.status === "rejected" || document.objectAvailability !== "managed" || !document.storageKey) {
      current.push({ recordId: entry.id, eventType: entry.eventType, createdAt: entry.createdAt?.toISOString() ?? "unknown-time", linkedArtifactId: document.id, storedLedgerHash: entry.proofHash, storedArtifactHash: document.sha256Hash, recomputed: false, status: "not-recomputed", reason: "artifact-bytes-unavailable-or-rejected" });
      continue;
    }
    if (document.fileSizeBytes <= 0 || document.fileSizeBytes > 10 * 1024 * 1024) {
      current.push({ recordId: entry.id, eventType: entry.eventType, createdAt: entry.createdAt?.toISOString() ?? "unknown-time", linkedArtifactId: document.id, storedLedgerHash: entry.proofHash, storedArtifactHash: document.sha256Hash, recomputed: false, status: "not-recomputed", reason: "artifact-size-outside-bounded-review-limit" });
      continue;
    }
    try {
      const downloadable = await storageGet(document.storageKey);
      const response = await fetch(downloadable.url);
      if (!response.ok) throw new Error(`managed-object-fetch-${response.status}`);
      const bytes = Buffer.from(await response.arrayBuffer());
      const artifactHash = createHash("sha256").update(bytes).digest("hex");
      current.push({ recordId: entry.id, eventType: entry.eventType, createdAt: entry.createdAt?.toISOString() ?? "unknown-time", linkedArtifactId: document.id, storedLedgerHash: entry.proofHash, storedArtifactHash: document.sha256Hash, recomputedArtifactHash: artifactHash, recomputed: true, status: artifactHash === document.sha256Hash.toLowerCase() && artifactHash === entry.proofHash.toLowerCase() ? "recomputed-match" : "recomputed-conflict" });
    } catch (error) {
      current.push({ recordId: entry.id, eventType: entry.eventType, createdAt: entry.createdAt?.toISOString() ?? "unknown-time", linkedArtifactId: document.id, storedLedgerHash: entry.proofHash, storedArtifactHash: document.sha256Hash, recomputed: false, status: "not-recomputed", reason: error instanceof Error ? error.message.slice(0, 160) : "managed-object-fetch-failed" });
    }
  }
  const historical = selectedHistorical.map(entry => ({ recordId: entry.id, originalRecordId: entry.originalLedgerId, eventType: entry.eventType, createdAt: entry.createdAt?.toISOString() ?? "unknown-time", storedLedgerHash: entry.sha256Proof, recomputed: false, status: "not-recomputed", reason: "historical-import-has-no-recovered-artifact-bytes" }));
  return { status: "read-only-recomputation-report", agentSlug, query: normalizedQuery || "recent activity", current, historical, artifactBytesExposed: false, writeOperation: false, externalAction: "not-performed", dynamicRoot: "withheld" };
}

export async function createLicensePackage(input: typeof licensePackages.$inferInsert) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const result = await db.insert(licensePackages).values(input);
  return Number(result[0].insertId);
}

export async function listLicensePackages() {
  const db = await getDb();
  return db ? db.select().from(licensePackages).orderBy(desc(licensePackages.id)) : [];
}

export async function getLicensePackage(id: number) {
  const db = await getDb();
  return db ? (await db.select().from(licensePackages).where(eq(licensePackages.id, id)).limit(1))[0] : undefined;
}

export async function recordLicensePackageCounselReview(id: number, agreementReference: string) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  await db.update(licensePackages).set({ agreementReference, agreementStatus: "counsel_reviewed" }).where(eq(licensePackages.id, id));
}

export async function restrictLicensePackage(id: number, status: "suspended" | "revoked") {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  await db.update(licensePackages).set({ status }).where(eq(licensePackages.id, id));
}

export async function markLicensePackageSuperseded(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  await db.update(licensePackages).set({ status: "superseded" }).where(eq(licensePackages.id, id));
}

export async function addLicensePackageArtifact(input: typeof licensePackageArtifacts.$inferInsert) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const result = await db.insert(licensePackageArtifacts).values(input);
  return Number(result[0].insertId);
}

export async function listLicensePackageArtifacts(packageId: number) {
  const db = await getDb();
  return db ? db.select().from(licensePackageArtifacts).where(eq(licensePackageArtifacts.packageId, packageId)).orderBy(licensePackageArtifacts.id) : [];
}

export async function ensureLicensePackageWorkItems(inputs: Array<typeof licensePackageWorkItems.$inferInsert>) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  for (const input of inputs) {
    await db.insert(licensePackageWorkItems).values(input).onDuplicateKeyUpdate({ set: {
      sequence: input.sequence,
      stage: input.stage,
      title: input.title,
      responsibleRole: input.responsibleRole,
      predecessorCodes: input.predecessorCodes,
      requiredArtifactTypes: input.requiredArtifactTypes,
      requiredPackageArtifactRoles: input.requiredPackageArtifactRoles,
      completionCriteria: input.completionCriteria,
      releaseImpact: input.releaseImpact,
    } });
  }
  return db.select().from(licensePackageWorkItems).where(eq(licensePackageWorkItems.packageId, inputs[0]?.packageId ?? 0)).orderBy(licensePackageWorkItems.sequence);
}

export async function listLicensePackageWorkItems(packageId: number) {
  const db = await getDb();
  return db ? db.select().from(licensePackageWorkItems).where(eq(licensePackageWorkItems.packageId, packageId)).orderBy(licensePackageWorkItems.sequence) : [];
}

export async function getLicensePackageWorkItem(id: number) {
  const db = await getDb();
  return db ? (await db.select().from(licensePackageWorkItems).where(eq(licensePackageWorkItems.id, id)).limit(1))[0] : undefined;
}

export async function updateLicensePackageWorkItem(id: number, update: Partial<typeof licensePackageWorkItems.$inferInsert>) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  await db.update(licensePackageWorkItems).set(update).where(eq(licensePackageWorkItems.id, id));
  return getLicensePackageWorkItem(id);
}

export async function listVerifiedVaultDocumentsByIds(ids: number[]) {
  const db = await getDb();
  if (!db || !ids.length) return [];
  return db.select().from(vaultDocuments).where(and(inArray(vaultDocuments.id, ids), eq(vaultDocuments.status, "verified"))).orderBy(vaultDocuments.id);
}

export async function getLicensePackageArtifact(id: number) {
  const db = await getDb();
  return db ? (await db.select().from(licensePackageArtifacts).where(eq(licensePackageArtifacts.id, id)).limit(1))[0] : undefined;
}

export async function countVerifiedPrototypeArtifacts(packageId: number) {
  const db = await getDb();
  if (!db) return 0;
  const rows = await db.select({ total: count() }).from(licensePackageArtifacts)
    .innerJoin(vaultDocuments, eq(licensePackageArtifacts.vaultDocumentId, vaultDocuments.id))
    .where(and(
      eq(licensePackageArtifacts.packageId, packageId),
      eq(licensePackageArtifacts.releaseStatus, "approved_for_prototype"),
      eq(vaultDocuments.status, "verified"),
      inArray(licensePackageArtifacts.artifactRole, ["design", "specification", "drawing"]),
    ));
  return Number(rows[0]?.total ?? 0);
}

export async function countVerifiedDeliverableArtifacts(packageId: number) {
  const db = await getDb();
  if (!db) return 0;
  const rows = await db.select({ total: count() }).from(licensePackageArtifacts)
    .innerJoin(vaultDocuments, eq(licensePackageArtifacts.vaultDocumentId, vaultDocuments.id))
    .where(and(
      eq(licensePackageArtifacts.packageId, packageId),
      eq(licensePackageArtifacts.releaseStatus, "approved_for_prototype"),
      eq(vaultDocuments.status, "verified"),
      inArray(licensePackageArtifacts.artifactRole, ["design", "specification", "drawing", "simulation", "test_protocol"]),
    ));
  return Number(rows[0]?.total ?? 0);
}

export type ApprovedArtifactManifestEntry = {
  id: number;
  vaultDocumentId: number;
  artifactRole: string;
  fileName: string;
  version: string;
  sha256Hash: string;
};

export async function getApprovedArtifactManifest(packageId: number): Promise<ApprovedArtifactManifestEntry[]> {
  const db = await getDb();
  if (!db) return [];
  const rows = await db.select({
    id: licensePackageArtifacts.id,
    vaultDocumentId: licensePackageArtifacts.vaultDocumentId,
    artifactRole: licensePackageArtifacts.artifactRole,
    fileName: licensePackageArtifacts.fileName,
    version: licensePackageArtifacts.version,
    sha256Hash: licensePackageArtifacts.sha256Hash,
  }).from(licensePackageArtifacts)
    .innerJoin(vaultDocuments, eq(licensePackageArtifacts.vaultDocumentId, vaultDocuments.id))
    .where(and(
      eq(licensePackageArtifacts.packageId, packageId),
      eq(licensePackageArtifacts.releaseStatus, "approved_for_prototype"),
      eq(vaultDocuments.status, "verified"),
      inArray(licensePackageArtifacts.artifactRole, ["design", "specification", "drawing", "simulation", "test_protocol"]),
    ))
    .orderBy(licensePackageArtifacts.id);
  return rows;
}

export async function freezeLicensePackageManifest(input: { packageId: number; manifestHash: string; manifestSnapshot: unknown; frozenBy: number }) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  await db.update(licensePackages).set({ manifestStatus: "frozen", manifestHash: input.manifestHash, manifestSnapshot: input.manifestSnapshot, manifestFrozenBy: input.frozenBy, manifestFrozenAt: new Date() }).where(and(eq(licensePackages.id, input.packageId), eq(licensePackages.manifestStatus, "open")));
}

export async function createLicensePackageDelivery(input: typeof licensePackageDeliveries.$inferInsert) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const result = await db.insert(licensePackageDeliveries).values(input);
  return Number(result[0].insertId);
}

export async function listLicensePackageDeliveries(packageId: number) {
  const db = await getDb();
  return db ? db.select().from(licensePackageDeliveries).where(eq(licensePackageDeliveries.licensePackageId, packageId)).orderBy(desc(licensePackageDeliveries.id)) : [];
}

export async function getVaultDocument(id: number) {
  const db = await getDb();
  return db ? (await db.select().from(vaultDocuments).where(eq(vaultDocuments.id, id)).limit(1))[0] : undefined;
}

export async function createPrototypeEngagement(input: typeof prototypeEngagements.$inferInsert) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const result = await db.insert(prototypeEngagements).values(input);
  return Number(result[0].insertId);
}

export async function listPrototypeEngagements() {
  const db = await getDb();
  return db ? db.select().from(prototypeEngagements).orderBy(desc(prototypeEngagements.id)) : [];
}

export async function getPrototypeEngagement(id: number) {
  const db = await getDb();
  return db ? (await db.select().from(prototypeEngagements).where(eq(prototypeEngagements.id, id)).limit(1))[0] : undefined;
}

export async function addPrototypeEvidence(input: typeof prototypeEvidence.$inferInsert) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const result = await db.insert(prototypeEvidence).values(input);
  return Number(result[0].insertId);
}

export async function listPrototypeEvidence(prototypeEngagementId: number) {
  const db = await getDb();
  return db ? db.select().from(prototypeEvidence).where(eq(prototypeEvidence.prototypeEngagementId, prototypeEngagementId)).orderBy(desc(prototypeEvidence.id)) : [];
}

export async function listAllPrototypeEvidence() {
  const db = await getDb();
  return db ? db.select().from(prototypeEvidence).orderBy(prototypeEvidence.id) : [];
}

export async function createExternalToolReceipt(input: typeof externalToolReceipts.$inferInsert) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const result = await db.insert(externalToolReceipts).values(input);
  return Number(result[0].insertId);
}

export async function listExternalToolReceipts() {
  const db = await getDb();
  return db ? db.select().from(externalToolReceipts).orderBy(desc(externalToolReceipts.id)) : [];
}

export async function getExternalToolReceipt(id: number) {
  const db = await getDb();
  return db ? (await db.select().from(externalToolReceipts).where(eq(externalToolReceipts.id, id)).limit(1))[0] : undefined;
}

export async function createEngineeringJobContract(input: typeof engineeringJobContracts.$inferInsert) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const result = await db.insert(engineeringJobContracts).values(input);
  return Number(result[0].insertId);
}

export async function listEngineeringJobContracts() {
  const db = await getDb();
  return db ? db.select().from(engineeringJobContracts).orderBy(desc(engineeringJobContracts.id)) : [];
}

export async function createEngineeringOutputReview(input: typeof engineeringOutputReviews.$inferInsert) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const result = await db.insert(engineeringOutputReviews).values(input);
  return Number(result[0].insertId);
}

export async function listEngineeringOutputReviews() {
  const db = await getDb();
  return db ? db.select().from(engineeringOutputReviews).orderBy(desc(engineeringOutputReviews.id)) : [];
}

export async function getEngineeringOutputReviewByJob(engineeringJobContractId: number) {
  const db = await getDb();
  return db ? (await db.select().from(engineeringOutputReviews).where(eq(engineeringOutputReviews.engineeringJobContractId, engineeringJobContractId)).limit(1))[0] : undefined;
}

export async function createIpEvidenceRecord(input: typeof ipEvidenceRecords.$inferInsert) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const result = await db.insert(ipEvidenceRecords).values(input);
  return Number(result[0].insertId);
}

export async function listIpEvidenceRecords() {
  const db = await getDb();
  return db ? db.select().from(ipEvidenceRecords).orderBy(desc(ipEvidenceRecords.id)) : [];
}

export async function getIpEvidenceRecord(id: number) {
  const db = await getDb();
  return db ? (await db.select().from(ipEvidenceRecords).where(eq(ipEvidenceRecords.id, id)).limit(1))[0] : undefined;
}

export async function recordIpEvidenceQualifiedReview(input: { id: number; status: "qualified_review_recorded" | "rejected"; reviewerRole: string; reviewReference: string; reviewNote: string; reviewedBy: number }) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  await db.update(ipEvidenceRecords).set({ status: input.status, qualifiedReviewerRole: input.reviewerRole, qualifiedReviewReference: input.reviewReference, qualifiedReviewNote: input.reviewNote, reviewedBy: input.reviewedBy, reviewedAt: new Date() }).where(eq(ipEvidenceRecords.id, input.id));
}

export async function createIpReleaseAuthorization(input: typeof ipReleaseAuthorizations.$inferInsert) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const result = await db.insert(ipReleaseAuthorizations).values(input);
  return Number(result[0].insertId);
}

export async function markIpEvidenceLimitedRelease(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  await db.update(ipEvidenceRecords).set({ publicReleaseStatus: "limited_authorization_recorded" }).where(eq(ipEvidenceRecords.id, id));
}

export async function listIpReleaseAuthorizations() {
  const db = await getDb();
  return db ? db.select().from(ipReleaseAuthorizations).orderBy(desc(ipReleaseAuthorizations.id)) : [];
}

export async function revokeIpReleaseAuthorization(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  await db.update(ipReleaseAuthorizations).set({ status: "revoked", revokedAt: new Date() }).where(eq(ipReleaseAuthorizations.id, id));
}

export async function getEngineeringJobContract(id: number) {
  const db = await getDb();
  return db ? (await db.select().from(engineeringJobContracts).where(eq(engineeringJobContracts.id, id)).limit(1))[0] : undefined;
}

export async function attachEngineeringJobReceipt(input: { id: number; externalToolReceiptId: number }) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  await db.update(engineeringJobContracts).set({ externalToolReceiptId: input.externalToolReceiptId, status: "receipt_recorded" }).where(eq(engineeringJobContracts.id, input.id));
}

export async function createSimulationRecord(input: typeof simulationRecords.$inferInsert) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const result = await db.insert(simulationRecords).values(input);
  return Number(result[0].insertId);
}

export async function listSimulationRecords() {
  const db = await getDb();
  return db ? db.select().from(simulationRecords).orderBy(desc(simulationRecords.id)) : [];
}

export async function createMachineSpecificGcodeReview(input: typeof machineSpecificGcodeReviews.$inferInsert) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const result = await db.insert(machineSpecificGcodeReviews).values(input);
  return Number(result[0].insertId);
}

export async function listMachineSpecificGcodeReviews() {
  const db = await getDb();
  return db ? db.select().from(machineSpecificGcodeReviews).orderBy(desc(machineSpecificGcodeReviews.id)) : [];
}
