import { createHash } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { agents, agentCollaborationHandoffs } from "../drizzle/schema";
import { AXI_SYSTEM_GUARDRAILS, RECOVERED_AGENT_PROFILES, RECOVERED_AGENT_PROFILE_LOOKUP } from "../shared/axi";
import { getDb, getOwnedSession, getUserByOpenId, createAgentCollaborationHandoff } from "./db";
import { ENV } from "./_core/env";
import { renderPatentVectorDraft } from "./patentVectorRenderer";

export const PATENT_ILLUSTRATOR_SLUG = "patent-illustrator";
export const PATENT_DRAFT_REF_PREFIX = "axi-patent-vector:v1:";
export const PATENT_ILLUSTRATOR_TOOL_NAMES = new Set([
  "render_patent_vector_draft", "request_agent_collaboration_handoff",
  "request_rocky_file_search", "request_rocky_artifact_review",
]);
const sha = (s: string) => createHash("sha256").update(s).digest("hex");

export async function requirePatentOwnerSession(userId: number, sessionId?: number) {
  const owner = await getUserByOpenId(ENV.ownerOpenId);
  if (!owner || owner.id !== userId || owner.role !== "admin") throw new Error("Patent drafting requires the authorized owner-admin.");
  if (!sessionId || !(await getOwnedSession(sessionId, userId))?.isActive) throw new Error("Patent drafting requires an active owner-scoped Boardroom session.");
  return owner;
}

/** Explicit single-profile registration: never invokes global recovery/bootstrap or updates other agents. */
export async function registerOwnerPatentIllustrator(userId: number, sessionId: number, briefSha256: string) {
  await requirePatentOwnerSession(userId, sessionId);
  if (!/^[a-f0-9]{64}$/.test(briefSha256)) throw new Error("Exact source brief SHA-256 required.");
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const profile = RECOVERED_AGENT_PROFILE_LOOKUP[PATENT_ILLUSTRATOR_SLUG];
  const systemPrompt = `${AXI_SYSTEM_GUARDRAILS}\n\n${profile.instruction}`;
  const sourceRef = `owner-patent-illustrator:20261202:sha256:${briefSha256}`;
  const existing = (await db.select().from(agents).where(eq(agents.slug, profile.slug)).limit(1))[0];
  if (existing) {
    if (existing.name !== profile.name || existing.systemPrompt !== systemPrompt || existing.status !== "active") throw new Error("Existing specialist differs; refusing an unapproved profile overwrite.");
    return existing;
  }
  const syntheticProfiles = RECOVERED_AGENT_PROFILES.filter(p => p.sourceEvidence.revision === "current");
  await db.insert(agents).values({ slug: profile.slug, name: profile.name, title: profile.title, division: profile.division,
    specialty: profile.specialty, systemPrompt, accent: profile.accent, sortOrder: 1000 + syntheticProfiles.findIndex(p => p.slug === profile.slug),
    status: "active", sourceRef, cryptoHash: sha(systemPrompt) });
  const registered = (await db.select().from(agents).where(eq(agents.slug, profile.slug)).limit(1))[0];
  if (!registered || registered.systemPrompt !== systemPrompt || registered.sourceRef !== sourceRef) throw new Error("Specialist registration could not be independently read back.");
  return registered;
}

export async function createOwnedPatentDraft(agentSlug: string, userId: number, sessionId: number | undefined, input: unknown) {
  if (agentSlug !== PATENT_ILLUSTRATOR_SLUG) throw new Error("Vector drafting is restricted to the registered patent illustrator.");
  await requirePatentOwnerSession(userId, sessionId);
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const active = (await db.select({ id: agents.id }).from(agents).where(and(eq(agents.slug, agentSlug), eq(agents.status, "active"))).limit(1))[0];
  if (!active) throw new Error("Patent illustrator is not registered and active.");
  const rendered = renderPatentVectorDraft(input);
  // Store the small typed source and receipts, not SVG/PDF blobs or public storage URLs.
  const packet = JSON.stringify({ kind: "patent-vector-draft-v1", scene: rendered.scene, sceneSha256: rendered.sceneSha256,
    svgSha256: rendered.svgSha256, pdfSha256: rendered.pdfSha256, preflight: rendered.preflight });
  const sourceRef = `${PATENT_DRAFT_REF_PREFIX}${rendered.sceneSha256}`;
  const handoffId = await createAgentCollaborationHandoff({ ownerId: userId, sessionId, fromAgentSlug: agentSlug, toAgentSlug: agentSlug,
    collaborationType: "synthesis", objective: `Figure ${rendered.scene.figureNumber}: ${rendered.scene.title} — vector draft ${rendered.scene.revision}; independent meaning review required.`,
    packet, handoffHash: sha(packet), sourceRef, status: "completed" });
  return { handoffId, sourceRef, figureNumber: rendered.scene.figureNumber, revision: rendered.scene.revision,
    sceneSha256: rendered.sceneSha256, svgSha256: rendered.svgSha256, pdfSha256: rendered.pdfSha256,
    preflight: rendered.preflight, filesAvailable: ["svg", "pdf"], exportLocation: "Owned Boardroom handoff detail drawer",
    independentMeaningReviewComplete: false, usptoAcceptance: false, externalReleaseAuthorized: false };
}

export async function exportOwnedPatentDraft(userId: number, sessionId: number, handoffId: number, format: "svg" | "pdf" | "log") {
  await requirePatentOwnerSession(userId, sessionId);
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const row = (await db.select().from(agentCollaborationHandoffs).where(and(eq(agentCollaborationHandoffs.id, handoffId),
    eq(agentCollaborationHandoffs.ownerId, userId), eq(agentCollaborationHandoffs.sessionId, sessionId),
    eq(agentCollaborationHandoffs.fromAgentSlug, PATENT_ILLUSTRATOR_SLUG))).limit(1))[0];
  if (!row || !row.sourceRef?.startsWith(PATENT_DRAFT_REF_PREFIX)) throw new Error("Owned patent vector draft not found.");
  if (sha(row.packet) !== row.handoffHash) throw new Error("Stored drafting packet integrity mismatch.");
  const packet = JSON.parse(row.packet);
  if (packet.kind !== "patent-vector-draft-v1") throw new Error("Unsupported drafting packet.");
  const rendered = renderPatentVectorDraft(packet.scene);
  if (rendered.sceneSha256 !== packet.sceneSha256 || rendered.svgSha256 !== packet.svgSha256 || rendered.pdfSha256 !== packet.pdfSha256 || row.sourceRef !== `${PATENT_DRAFT_REF_PREFIX}${rendered.sceneSha256}`) throw new Error("Re-rendered vector draft does not match its recorded hashes.");
  if (format === "log") {
    const reviewRef = `axi-patent-discrepancy:v1:${handoffId}:${rendered.sceneSha256}:sarah-mitchell`;
    const reviewRow = (await db.select().from(agentCollaborationHandoffs).where(and(
      eq(agentCollaborationHandoffs.ownerId, userId), eq(agentCollaborationHandoffs.sessionId, sessionId),
      eq(agentCollaborationHandoffs.sourceRef, reviewRef), eq(agentCollaborationHandoffs.fromAgentSlug, "sarah-mitchell"),
      eq(agentCollaborationHandoffs.toAgentSlug, PATENT_ILLUSTRATOR_SLUG), eq(agentCollaborationHandoffs.status, "completed"),
    )).limit(1))[0];
    if (!reviewRow || sha(reviewRow.packet) !== reviewRow.handoffHash) throw new Error("Independent discrepancy log unavailable or its integrity did not match.");
    const reviewPacket = JSON.parse(reviewRow.packet);
    if (reviewPacket.kind !== "patent-discrepancy-log-v1" || reviewPacket.draftHandoffId !== handoffId || reviewPacket.sceneSha256 !== rendered.sceneSha256 || typeof reviewPacket.writtenLog !== "string" || !reviewPacket.writtenLog.trim()) throw new Error("Independent discrepancy log does not match this exact draft.");
    return { filename: `FIG-${rendered.scene.figureNumber}-${rendered.scene.revision}-DISCREPANCY-LOG.md`, mimeType: "text/markdown",
      base64: Buffer.from(reviewPacket.writtenLog).toString("base64"), sha256: sha(reviewPacket.writtenLog), draftOnly: true, independentMeaningReviewRequired: true };
  }
  return { filename: `FIG-${rendered.scene.figureNumber}-${rendered.scene.revision}.${format}`,
    mimeType: format === "svg" ? "image/svg+xml" : "application/pdf",
    base64: format === "svg" ? Buffer.from(rendered.svg).toString("base64") : rendered.pdfBase64,
    sha256: format === "svg" ? rendered.svgSha256 : rendered.pdfSha256,
    draftOnly: true, independentMeaningReviewRequired: true };
}
