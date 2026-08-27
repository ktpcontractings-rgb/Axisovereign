import { TRPCError } from "@trpc/server";
import { createHash } from "crypto";
import { z } from "zod";
import { RECOVERY_STATUS } from "../shared/recovery";
import {
  appendForensicEvent,
  appendLedgerEntry,
  appendMessage,
  archiveBoardroomSession,
  createBoardroomProposal,
  createVaultDocument,
  ensureRecoveredAgents,
  getAgentBySlug,
  getAdminOverview,
  getOrCreateBoardroomSession,
  getOwnedSession,
  getRecoveredAgents,
  getSessionMessages,
  insertTranscript,
  latestForensicHash,
  latestTranscriptHash,
  listLedgerEntries,
  listBoardroomProposals,
  listVaultDocuments,
  updateVaultStatus,
} from "./db";
import { getSessionCookieOptions } from "./_core/cookies";
import { invokeLLM } from "./_core/llm";
import { systemRouter } from "./_core/systemRouter";
import { adminProcedure, protectedProcedure, publicProcedure, router } from "./_core/trpc";
import { storagePut } from "./storage";
import { COOKIE_NAME } from "../shared/const";

const sha256 = (value: string | Buffer) => createHash("sha256").update(value).digest("hex");

const continuityResponse = (agentName: string, agentRole: string, directive: string) => {
  const excerpt = directive.replace(/\s+/g, " ").trim().slice(0, 280);
  return `Continuity protocol — managed agent generation is unavailable. No generated analysis has been substituted.\n\n${agentName}, ${agentRole}, has recorded this fresh directive: “${excerpt}${directive.length > 280 ? "…" : ""}”\n\n1. Confirm the decision scope, evidence source, and accountable owner.\n2. Record constraints, assumptions, and any item requiring independent human or licensed-professional review.\n3. Re-run this consultation when the managed response service is available; this continuity note is a structured holding record, not agent advice.`;
};

function requireOwnedSession(session: Awaited<ReturnType<typeof getOwnedSession>>) {
  if (!session) throw new TRPCError({ code: "NOT_FOUND", message: "Boardroom session not found." });
  return session;
}

const agentsRouter = router({
  list: publicProcedure.query(async () => {
    const profiles = await getRecoveredAgents();
    return profiles.map(({ systemPrompt: _systemPrompt, ...safeProfile }) => safeProfile);
  }),
});

const boardroomRouter = router({
  getOrCreateSession: protectedProcedure.mutation(async ({ ctx }) => getOrCreateBoardroomSession(ctx.user.id)),
  messages: protectedProcedure.input(z.object({ sessionId: z.number().int().positive() })).query(async ({ ctx, input }) => {
    requireOwnedSession(await getOwnedSession(input.sessionId, ctx.user.id));
    return getSessionMessages(input.sessionId);
  }),
  proposals: protectedProcedure.input(z.object({ sessionId: z.number().int().positive() })).query(async ({ ctx, input }) => {
    requireOwnedSession(await getOwnedSession(input.sessionId, ctx.user.id));
    return listBoardroomProposals(input.sessionId);
  }),
  recordProposal: adminProcedure.input(z.object({
    sessionId: z.number().int().positive(),
    statement: z.string().trim().min(1).max(2000),
    context: z.string().trim().max(6000).optional(),
  })).mutation(async ({ ctx, input }) => {
    requireOwnedSession(await getOwnedSession(input.sessionId, ctx.user.id));
    const statementHash = sha256(`${input.sessionId}:${ctx.user.id}:${input.statement}:${input.context ?? ""}`);
    const proposalId = await createBoardroomProposal({
      sessionId: input.sessionId,
      authorId: ctx.user.id,
      statement: input.statement,
      context: input.context || null,
      statementHash,
      status: "recorded",
    });
    const previousHash = await latestForensicHash();
    const eventHash = sha256(`${previousHash ?? "GENESIS"}:BOARDROOM_PROPOSAL_RECORDED:${proposalId}:${statementHash}`);
    await appendForensicEvent({
      action: "BOARDROOM_PROPOSAL_RECORDED",
      entityType: "boardroom_proposal",
      entityId: proposalId,
      hash: eventHash,
      previousHash,
      performedBy: ctx.user.id,
      details: { sessionId: input.sessionId, statementHash, status: "recorded", authoritativeDecision: false },
    });
    await appendLedgerEntry({
      eventType: "custom",
      description: `Human-authored Boardroom proposal ${proposalId} recorded; no vote or decision outcome was generated.`,
      proofHash: statementHash,
      createdBy: ctx.user.id,
    });
    return { proposalId, statementHash, status: "recorded" as const };
  }),
  sendMessage: protectedProcedure.input(z.object({
    sessionId: z.number().int().positive(),
    content: z.string().trim().min(1).max(6000),
    targetAgentSlug: z.string().min(1).max(64).optional(),
  })).mutation(async ({ ctx, input }) => {
    requireOwnedSession(await getOwnedSession(input.sessionId, ctx.user.id));
    await ensureRecoveredAgents();
    const selectedAgent = await getAgentBySlug(input.targetAgentSlug ?? "sigma");
    if (!selectedAgent || selectedAgent.status !== "active") throw new TRPCError({ code: "BAD_REQUEST", message: "Selected Boardroom profile is unavailable." });

    await appendMessage({ sessionId: input.sessionId, userId: ctx.user.id, role: "user", content: input.content });
    const history = (await getSessionMessages(input.sessionId)).slice(-16).map(message => ({
      role: message.role === "assistant" ? "assistant" as const : "user" as const,
      content: message.content,
    }));
    let response = continuityResponse(selectedAgent.name, selectedAgent.title, input.content);
    try {
      const result = await invokeLLM({
        model: "claude-haiku-4-5",
        maxTokens: 500,
        messages: [
          { role: "system", content: selectedAgent.systemPrompt },
          ...history,
          { role: "user", content: input.content },
        ],
      });
      const content = result.choices[0]?.message?.content;
      if (typeof content === "string" && content.trim()) response = content.trim();
    } catch (error) {
      // Preserve the user message and provide an explicit non-generative continuity record
      // without exposing provider details in the user-facing workspace.
      console.error("[Boardroom] managed response unavailable", error);
    }
    await appendMessage({ sessionId: input.sessionId, agentId: selectedAgent.id, role: "assistant", content: response });
    return { agent: { slug: selectedAgent.slug, name: selectedAgent.name, accent: selectedAgent.accent }, content: response };
  }),
  archiveSession: protectedProcedure.input(z.object({ sessionId: z.number().int().positive() })).mutation(async ({ ctx, input }) => {
    requireOwnedSession(await getOwnedSession(input.sessionId, ctx.user.id));
    const messages = await getSessionMessages(input.sessionId);
    if (!messages.length) throw new TRPCError({ code: "BAD_REQUEST", message: "A session needs at least one message before it can be archived." });
    const transcript = messages.map(message => `[${message.createdAt.toISOString()}] ${message.role.toUpperCase()}: ${message.content}`).join("\n");
    const transcriptHash = sha256(transcript);
    const previousTranscriptHash = await latestTranscriptHash(ctx.user.id);
    const stored = await storagePut(`axi-sovereign/transcripts/${ctx.user.id}/${input.sessionId}-${Date.now()}.txt`, Buffer.from(transcript), "text/plain");
    const transcriptId = await insertTranscript({
      sessionId: input.sessionId,
      userId: ctx.user.id,
      title: `Boardroom session ${input.sessionId}`,
      messageCount: messages.length,
      transcriptHash,
      previousTranscriptHash,
      storageKey: stored.key,
      storageUrl: stored.url,
    });
    const previousHash = await latestForensicHash();
    const eventHash = sha256(`${previousHash ?? "GENESIS"}:${transcriptHash}:${transcriptId}`);
    await appendForensicEvent({ action: "SESSION_ARCHIVED", entityType: "meeting_transcript", entityId: transcriptId, hash: eventHash, previousHash, performedBy: ctx.user.id, details: { sessionId: input.sessionId, transcriptHash } });
    await appendLedgerEntry({ eventType: "transcript_archived", description: `Boardroom transcript ${transcriptId} archived from clean recovery environment.`, proofHash: transcriptHash, createdBy: ctx.user.id });
    await archiveBoardroomSession(input.sessionId);
    return { transcriptId, transcriptHash, storageUrl: stored.url };
  }),
});

const vaultRouter = router({
  list: protectedProcedure.query(async () => listVaultDocuments()),
  upload: adminProcedure.input(z.object({
    fileName: z.string().min(1).max(256),
    fileType: z.string().min(1).max(128),
    base64: z.string().min(1),
    classification: z.enum(["internal", "confidential", "restricted"]).default("internal"),
  })).mutation(async ({ ctx, input }) => {
    const buffer = Buffer.from(input.base64, "base64");
    if (!buffer.length || buffer.length > 5 * 1024 * 1024) throw new TRPCError({ code: "PAYLOAD_TOO_LARGE", message: "Vault uploads must be between 1 byte and 5 MB." });
    const contentHash = sha256(buffer);
    const safeName = input.fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
    const stored = await storagePut(`axi-sovereign/vault/${ctx.user.id}/${Date.now()}-${safeName}`, buffer, input.fileType);
    const documentId = await createVaultDocument({
      fileName: safeName,
      fileType: input.fileType,
      fileSizeBytes: buffer.length,
      sha256Hash: contentHash,
      storageKey: stored.key,
      storageUrl: stored.url,
      classification: input.classification,
      uploadedBy: ctx.user.id,
      metadata: { recoveryEnvironment: "clean", historyImported: false },
    });
    const previousHash = await latestForensicHash();
    const eventHash = sha256(`${previousHash ?? "GENESIS"}:${contentHash}:${documentId}`);
    await appendForensicEvent({ action: "VAULT_DOCUMENT_INGESTED", entityType: "vault_document", entityId: documentId, hash: eventHash, previousHash, performedBy: ctx.user.id, details: { contentHash, fileName: safeName } });
    await appendLedgerEntry({ eventType: "vault_ingested", description: `Vault document ${safeName} ingested into the clean recovery environment.`, proofHash: contentHash, relatedDocumentId: documentId, createdBy: ctx.user.id });
    return { documentId, sha256Hash: contentHash, storageUrl: stored.url };
  }),
  updateStatus: adminProcedure.input(z.object({ id: z.number().int().positive(), status: z.enum(["pending", "verified", "rejected"]) })).mutation(async ({ input }) => {
    await updateVaultStatus(input.id, input.status);
    return { success: true };
  }),
});

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      ctx.res.clearCookie(COOKIE_NAME, { ...getSessionCookieOptions(ctx.req), maxAge: -1 });
      return { success: true } as const;
    }),
  }),
  recovery: router({ status: publicProcedure.query(() => RECOVERY_STATUS) }),
  admin: router({ overview: adminProcedure.query(async () => getAdminOverview()) }),
  agents: agentsRouter,
  boardroom: boardroomRouter,
  vault: vaultRouter,
  ledger: router({ list: protectedProcedure.query(async () => listLedgerEntries()) }),
});

export type AppRouter = typeof appRouter;
