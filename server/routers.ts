import { TRPCError } from "@trpc/server";
import { createHash } from "crypto";
import { z } from "zod";
import { RECOVERY_STATUS } from "../shared/recovery";
import { RECOVERED_AGENT_PROFILE_LOOKUP, suggestRecoveredAgentProfiles } from "../shared/axi";
import {
  appendForensicEvent,
  appendLedgerEntry,
  appendMessage,
  addLicensePackageArtifact,
  addPrototypeEvidence,
  archiveBoardroomSession,
  createBoardroomProposal,
  createExternalToolReceipt,
  createLicensePackage,
  createLicensePackageDelivery,
  createPrototypeEngagement,
  createVaultDocument,
  ensureRecoveredAgents,
  getAgentBySlug,
  getAdminOverview,
  getLicensePackage,
  getApprovedArtifactManifest,
  getOrCreateBoardroomSession,
  getOwnedSession,
  getPrototypeEngagement,
  getRecoveredAgents,
  getSessionMessages,
  getVaultDocument,
  insertTranscript,
  latestForensicHash,
  latestTranscriptHash,
  listLedgerEntries,
  listLicensePackageArtifacts,
  listLicensePackages,
  listLicensePackageDeliveries,
  listBoardroomProposals,
  listExternalToolReceipts,
  listPrototypeEngagements,
  listPrototypeEvidence,
  listVaultDocuments,
  countVerifiedPrototypeArtifacts,
  countVerifiedDeliverableArtifacts,
  freezeLicensePackageManifest,
  recordLicensePackageCounselReview,
  restrictLicensePackage,
  markLicensePackageSuperseded,
  updateVaultStatus,
} from "./db";
import { getSessionCookieOptions } from "./_core/cookies";
import { invokeLLM } from "./_core/llm";
import { systemRouter } from "./_core/systemRouter";
import { adminProcedure, protectedProcedure, publicProcedure, router } from "./_core/trpc";
import { storagePut } from "./storage";
import { COOKIE_NAME } from "../shared/const";
import { artifactEligibilityError, deliveryRecordEligibilityError, frozenManifestError, manifestFreezeEligibilityError, packageManifestMutationError, packageRestrictionError, prototypePackageEligibilityError } from "./licensingGuards";
import { provenanceClassificationError, provenanceDocumentEligibilityError } from "./provenanceGuards";

const sha256 = (value: string | Buffer) => createHash("sha256").update(value).digest("hex");
const canonicalJson = (value: unknown): string => {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  return `{${Object.entries(value as Record<string, unknown>).sort(([left], [right]) => left.localeCompare(right)).map(([key, entry]) => `${JSON.stringify(key)}:${canonicalJson(entry)}`).join(",")}}`;
};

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
    return profiles.map(({ systemPrompt: _systemPrompt, ...safeProfile }) => {
      const evidence = RECOVERED_AGENT_PROFILE_LOOKUP[safeProfile.slug];
      return {
        ...safeProfile,
        sourceEvidence: evidence?.sourceEvidence,
        operationalBoundary: evidence?.operationalBoundary,
        domains: evidence?.domains ?? [],
        routingKeywords: evidence?.routingKeywords ?? [],
      };
    });
  }),
  suggest: protectedProcedure.input(z.object({ query: z.string().trim().min(2).max(6000), excludeSlugs: z.array(z.string().max(64)).max(20).default([]) })).query(({ input }) =>
    suggestRecoveredAgentProfiles(input.query, input.excludeSlugs).map(profile => ({
      slug: profile.slug,
      name: profile.name,
      title: profile.title,
      division: profile.division,
      domains: profile.domains,
      operationalBoundary: profile.operationalBoundary,
    }))
  ),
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
  list: adminProcedure.query(async () => listVaultDocuments()),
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
  updateStatus: adminProcedure.input(z.object({
    id: z.number().int().positive(),
    status: z.enum(["verified", "rejected"]),
    reviewNote: z.string().trim().min(3).max(2000),
  })).mutation(async ({ ctx, input }) => {
    const document = await getVaultDocument(input.id);
    if (!document) throw new TRPCError({ code: "NOT_FOUND", message: "Vault document not found." });
    const previousStatus = document.status;
    await updateVaultStatus(input.id, input.status);
    const previousHash = await latestForensicHash();
    const reviewHash = sha256(`${previousHash ?? "GENESIS"}:VAULT_DOCUMENT_${input.status.toUpperCase()}:${document.id}:${document.sha256Hash}:${input.reviewNote}`);
    await appendForensicEvent({ action: `VAULT_DOCUMENT_${input.status.toUpperCase()}`, entityType: "vault_document", entityId: document.id, hash: reviewHash, previousHash, performedBy: ctx.user.id, details: { previousStatus, status: input.status, documentSha256: document.sha256Hash, reviewNote: input.reviewNote, technicalValidation: false, legalApproval: false } });
    await appendLedgerEntry({ eventType: "verification", description: `Vault document ${document.fileName} was marked ${input.status} by an administrator. The record concerns document intake status only; it does not establish technical validity, legal sufficiency, safety, performance, or release authorization.`, proofHash: reviewHash, relatedDocumentId: document.id, createdBy: ctx.user.id });
    return { success: true, reviewHash, status: input.status };
  }),
});

const licensingRouter = router({
  packages: adminProcedure.query(async () => listLicensePackages()),
  packageArtifacts: adminProcedure.input(z.object({ packageId: z.number().int().positive() })).query(async ({ input }) => listLicensePackageArtifacts(input.packageId)),
  packageDeliveries: adminProcedure.input(z.object({ packageId: z.number().int().positive() })).query(async ({ input }) => listLicensePackageDeliveries(input.packageId)),
  prototypeEngagements: adminProcedure.query(async () => listPrototypeEngagements()),
  prototypeEvidence: adminProcedure.input(z.object({ prototypeEngagementId: z.number().int().positive() })).query(async ({ input }) => listPrototypeEvidence(input.prototypeEngagementId)),
  createPackage: adminProcedure.input(z.object({
    title: z.string().trim().min(3).max(256),
    purpose: z.enum(["evaluation", "prototype_proof", "research", "commercial_license"]),
    version: z.string().trim().min(1).max(32),
    licenseeName: z.string().trim().min(2).max(256),
    licenseeOrganization: z.string().trim().min(2).max(256),
    licenseeEmail: z.string().trim().email().max(320).optional(),
    permittedUse: z.string().trim().min(10).max(6000),
    agreementReference: z.string().trim().max(256).optional(),
    agreementStatus: z.enum(["unreviewed", "counsel_reviewed", "executed"]).default("unreviewed"),
    expiresAt: z.coerce.date().optional(),
    supersedesPackageId: z.number().int().positive().optional(),
  })).mutation(async ({ ctx, input }) => {
    if (input.supersedesPackageId) {
      const predecessor = await getLicensePackage(input.supersedesPackageId);
      if (!predecessor) throw new TRPCError({ code: "NOT_FOUND", message: "Predecessor license package not found." });
      if (predecessor.status === "revoked" || predecessor.status === "superseded") throw new TRPCError({ code: "PRECONDITION_FAILED", message: "The selected predecessor package is already restricted or superseded." });
    }
    const packageNumber = `AXS-LIC-${new Date().getUTCFullYear()}-${Date.now().toString(36).toUpperCase()}`;
    const packageHash = sha256(JSON.stringify({ packageNumber, ...input, preparedBy: ctx.user.id }));
    const packageId = await createLicensePackage({ ...input, packageNumber, packageHash, preparedBy: ctx.user.id });
    if (input.supersedesPackageId) await markLicensePackageSuperseded(input.supersedesPackageId);
    const previousHash = await latestForensicHash();
    const eventHash = sha256(`${previousHash ?? "GENESIS"}:LICENSE_PACKAGE_CREATED:${packageId}:${packageHash}`);
    await appendForensicEvent({ action: "LICENSE_PACKAGE_CREATED", entityType: "license_package", entityId: packageId, hash: eventHash, previousHash, performedBy: ctx.user.id, details: { packageNumber, purpose: input.purpose, status: "draft", supersedesPackageId: input.supersedesPackageId ?? null, expiresAt: input.expiresAt?.toISOString() ?? null, manufacturingByAxiSovereign: false } });
    await appendLedgerEntry({ eventType: "custom", description: `Draft license package ${packageNumber} created for controlled technical delivery; no manufacturing or test result recorded.${input.supersedesPackageId ? ` It replaces the application record for package ${input.supersedesPackageId}; legal or contractual effect is not determined here.` : ""}`, proofHash: packageHash, createdBy: ctx.user.id });
    return { packageId, packageNumber, packageHash, status: "draft" as const, supersedesPackageId: input.supersedesPackageId ?? null, expiresAt: input.expiresAt ?? null };
  }),
  recordCounselReview: adminProcedure.input(z.object({
    packageId: z.number().int().positive(),
    agreementReference: z.string().trim().min(3).max(256),
    reviewNote: z.string().trim().min(10).max(2000),
  })).mutation(async ({ ctx, input }) => {
    const licensePackage = await getLicensePackage(input.packageId);
    if (!licensePackage) throw new TRPCError({ code: "NOT_FOUND", message: "License package not found." });
    const manifestMutationError = packageManifestMutationError(licensePackage.manifestStatus);
    if (manifestMutationError) throw new TRPCError({ code: "PRECONDITION_FAILED", message: manifestMutationError });
    await recordLicensePackageCounselReview(input.packageId, input.agreementReference);
    const previousHash = await latestForensicHash();
    const reviewHash = sha256(`${previousHash ?? "GENESIS"}:LICENSE_COUNSEL_REVIEW_RECORDED:${licensePackage.id}:${licensePackage.packageHash}:${input.agreementReference}:${input.reviewNote}`);
    await appendForensicEvent({ action: "LICENSE_COUNSEL_REVIEW_RECORDED", entityType: "license_package", entityId: licensePackage.id, hash: reviewHash, previousHash, performedBy: ctx.user.id, details: { packageNumber: licensePackage.packageNumber, agreementReference: input.agreementReference, reviewNote: input.reviewNote, legalSufficiencyDeterminedByApplication: false, executedAgreementDeterminedByApplication: false } });
    await appendLedgerEntry({ eventType: "verification", description: `A human-recorded counsel-review reference was added for license package ${licensePackage.packageNumber}. The application does not determine agreement sufficiency, execution, enforceability, or permitted-use validity.`, proofHash: reviewHash, createdBy: ctx.user.id });
    return { packageId: licensePackage.id, agreementStatus: "counsel_reviewed" as const, reviewHash };
  }),
  freezeManifest: adminProcedure.input(z.object({
    packageId: z.number().int().positive(),
    reviewNote: z.string().trim().min(10).max(2000),
  })).mutation(async ({ ctx, input }) => {
    const licensePackage = await getLicensePackage(input.packageId);
    if (!licensePackage) throw new TRPCError({ code: "NOT_FOUND", message: "License package not found." });
    if (licensePackage.manifestStatus === "frozen") throw new TRPCError({ code: "PRECONDITION_FAILED", message: "This package manifest is already frozen. Create a superseding package record for a changed file set." });
    const approvedArtifactManifest = await getApprovedArtifactManifest(licensePackage.id);
    const eligibilityError = manifestFreezeEligibilityError({ agreementStatus: licensePackage.agreementStatus, approvedArtifactCount: approvedArtifactManifest.length, packageStatus: licensePackage.status, expiresAt: licensePackage.expiresAt });
    if (eligibilityError) throw new TRPCError({ code: "PRECONDITION_FAILED", message: eligibilityError });
    const manifestSnapshot = { packageNumber: licensePackage.packageNumber, packageVersion: licensePackage.version, packageMetadataHash: licensePackage.packageHash, permittedUse: licensePackage.permittedUse, agreementReference: licensePackage.agreementReference, expiresAt: licensePackage.expiresAt?.toISOString() ?? null, approvedArtifacts: approvedArtifactManifest };
    const manifestHash = sha256(JSON.stringify(manifestSnapshot));
    await freezeLicensePackageManifest({ packageId: licensePackage.id, manifestHash, manifestSnapshot, frozenBy: ctx.user.id });
    const previousHash = await latestForensicHash();
    const eventHash = sha256(`${previousHash ?? "GENESIS"}:LICENSE_PACKAGE_MANIFEST_FROZEN:${licensePackage.id}:${manifestHash}:${input.reviewNote}`);
    await appendForensicEvent({ action: "LICENSE_PACKAGE_MANIFEST_FROZEN", entityType: "license_package", entityId: licensePackage.id, hash: eventHash, previousHash, performedBy: ctx.user.id, details: { packageNumber: licensePackage.packageNumber, packageVersion: licensePackage.version, manifestHash, approvedArtifactCount: approvedArtifactManifest.length, reviewNote: input.reviewNote, technicalValidation: false, legalApproval: false } });
    await appendLedgerEntry({ eventType: "verification", description: `Immutable approved-artifact manifest frozen for license package ${licensePackage.packageNumber}. The manifest records file identity and does not independently authorize delivery, certify technical performance, or determine contract effect.`, proofHash: manifestHash, createdBy: ctx.user.id });
    return { packageId: licensePackage.id, manifestHash, approvedArtifactCount: approvedArtifactManifest.length, manifestStatus: "frozen" as const };
  }),
  restrictPackage: adminProcedure.input(z.object({
    packageId: z.number().int().positive(),
    status: z.enum(["suspended", "revoked"]),
    reason: z.string().trim().min(10).max(2000),
  })).mutation(async ({ ctx, input }) => {
    const licensePackage = await getLicensePackage(input.packageId);
    if (!licensePackage) throw new TRPCError({ code: "NOT_FOUND", message: "License package not found." });
    await restrictLicensePackage(licensePackage.id, input.status);
    const previousHash = await latestForensicHash();
    const restrictionHash = sha256(`${previousHash ?? "GENESIS"}:LICENSE_PACKAGE_${input.status.toUpperCase()}:${licensePackage.id}:${licensePackage.packageHash}:${input.reason}`);
    await appendForensicEvent({ action: `LICENSE_PACKAGE_${input.status.toUpperCase()}`, entityType: "license_package", entityId: licensePackage.id, hash: restrictionHash, previousHash, performedBy: ctx.user.id, details: { packageNumber: licensePackage.packageNumber, previousStatus: licensePackage.status, status: input.status, reason: input.reason, legalEffectDeterminedByApplication: false } });
    await appendLedgerEntry({ eventType: "verification", description: `License package ${licensePackage.packageNumber} was marked ${input.status} by an administrator. This record does not determine contractual, legal, or intellectual-property effect.`, proofHash: restrictionHash, createdBy: ctx.user.id });
    return { packageId: licensePackage.id, status: input.status, restrictionHash };
  }),
  addArtifact: adminProcedure.input(z.object({
    packageId: z.number().int().positive(),
    vaultDocumentId: z.number().int().positive(),
    artifactRole: z.enum(["design", "specification", "drawing", "gcode", "simulation", "license_agreement", "test_protocol", "other"]),
    version: z.string().trim().min(1).max(32),
    releaseStatus: z.enum(["reference_only", "engineering_draft", "approved_for_prototype"]).default("reference_only"),
  })).mutation(async ({ ctx, input }) => {
    const [licensePackage, document] = await Promise.all([getLicensePackage(input.packageId), getVaultDocument(input.vaultDocumentId)]);
    if (!licensePackage) throw new TRPCError({ code: "NOT_FOUND", message: "License package not found." });
    if (!document) throw new TRPCError({ code: "NOT_FOUND", message: "Vault document not found." });
    const eligibilityError = artifactEligibilityError({ documentStatus: document.status, artifactRole: input.artifactRole, releaseStatus: input.releaseStatus });
    if (eligibilityError) throw new TRPCError({ code: "PRECONDITION_FAILED", message: eligibilityError });
    const restrictionError = packageRestrictionError({ packageStatus: licensePackage.status, expiresAt: licensePackage.expiresAt });
    if (restrictionError) throw new TRPCError({ code: "PRECONDITION_FAILED", message: restrictionError });
    const manifestMutationError = packageManifestMutationError(licensePackage.manifestStatus);
    if (manifestMutationError) throw new TRPCError({ code: "PRECONDITION_FAILED", message: manifestMutationError });
    const artifactId = await addLicensePackageArtifact({ packageId: input.packageId, vaultDocumentId: input.vaultDocumentId, artifactRole: input.artifactRole, fileName: document.fileName, sha256Hash: document.sha256Hash, version: input.version, releaseStatus: input.releaseStatus, machineProfileRequired: input.artifactRole === "gcode", addedBy: ctx.user.id });
    await appendLedgerEntry({ eventType: "custom", description: `Verified Vault artifact ${artifactId} linked to license package ${licensePackage.packageNumber} as ${input.artifactRole}.`, proofHash: document.sha256Hash, relatedDocumentId: document.id, createdBy: ctx.user.id });
    return { artifactId, sha256Hash: document.sha256Hash, releaseStatus: input.releaseStatus };
  }),
  createPrototypeEngagement: adminProcedure.input(z.object({
    licensePackageId: z.number().int().positive(),
    fabricatorOrganization: z.string().trim().min(2).max(256),
    fabricatorContact: z.string().trim().max(256).optional(),
    fabricatorEmail: z.string().trim().email().max(320).optional(),
    purpose: z.string().trim().min(10).max(3000),
  })).mutation(async ({ ctx, input }) => {
    const licensePackage = await getLicensePackage(input.licensePackageId);
    if (!licensePackage) throw new TRPCError({ code: "NOT_FOUND", message: "License package not found." });
    const restrictionError = packageRestrictionError({ packageStatus: licensePackage.status, expiresAt: licensePackage.expiresAt });
    if (restrictionError) throw new TRPCError({ code: "PRECONDITION_FAILED", message: restrictionError });
    const verifiedPrototypeArtifactCount = await countVerifiedPrototypeArtifacts(licensePackage.id);
    const purposeError = prototypePackageEligibilityError({ packagePurpose: licensePackage.purpose, agreementStatus: licensePackage.agreementStatus, verifiedPrototypeArtifactCount });
    if (purposeError) throw new TRPCError({ code: "PRECONDITION_FAILED", message: purposeError });
    const manifestError = frozenManifestError({ manifestStatus: licensePackage.manifestStatus, manifestHash: licensePackage.manifestHash });
    if (manifestError) throw new TRPCError({ code: "PRECONDITION_FAILED", message: manifestError });
    const prototypeEngagementId = await createPrototypeEngagement({ ...input, licensedPackageNumber: licensePackage.packageNumber, licensedPackageVersion: licensePackage.version, licensedPackageHash: licensePackage.packageHash, packageManifestHash: licensePackage.manifestHash!, approvedArtifactManifest: licensePackage.manifestSnapshot, independentFabricator: true, productionScale: false, createdBy: ctx.user.id });
    const evidenceHash = sha256(`${licensePackage.manifestHash}:${prototypeEngagementId}:${input.fabricatorOrganization}:${input.purpose}`);
    await appendLedgerEntry({ eventType: "custom", description: `Independent proof-of-concept engagement ${prototypeEngagementId} recorded for ${input.fabricatorOrganization}; scale manufacturing is not represented.`, proofHash: evidenceHash, createdBy: ctx.user.id });
    return { prototypeEngagementId, status: "draft" as const, independentFabricator: true, productionScale: false };
  }),
  recordDelivery: adminProcedure.input(z.object({
    licensePackageId: z.number().int().positive(),
    recipientName: z.string().trim().min(2).max(256),
    recipientOrganization: z.string().trim().min(2).max(256),
    recipientEmail: z.string().trim().email().max(320).optional(),
    deliveryMethod: z.enum(["external_secure_transfer", "encrypted_storage_link", "physical_media", "other"]),
    receiptReference: z.string().trim().min(3).max(256),
    deliveryNote: z.string().trim().min(10).max(3000),
    deliveredAt: z.coerce.date(),
  })).mutation(async ({ ctx, input }) => {
    const licensePackage = await getLicensePackage(input.licensePackageId);
    if (!licensePackage) throw new TRPCError({ code: "NOT_FOUND", message: "License package not found." });
    const verifiedDeliverableArtifactCount = await countVerifiedDeliverableArtifacts(licensePackage.id);
    const eligibilityError = deliveryRecordEligibilityError({ agreementStatus: licensePackage.agreementStatus, verifiedDeliverableArtifactCount, packageStatus: licensePackage.status, expiresAt: licensePackage.expiresAt });
    if (eligibilityError) throw new TRPCError({ code: "PRECONDITION_FAILED", message: eligibilityError });
    const manifestError = frozenManifestError({ manifestStatus: licensePackage.manifestStatus, manifestHash: licensePackage.manifestHash });
    if (manifestError) throw new TRPCError({ code: "PRECONDITION_FAILED", message: manifestError });
    const deliveryId = await createLicensePackageDelivery({ ...input, licensePackageId: licensePackage.id, licensedPackageNumber: licensePackage.packageNumber, licensedPackageVersion: licensePackage.version, licensedPackageHash: licensePackage.packageHash, packageManifestHash: licensePackage.manifestHash!, recipientEmail: input.recipientEmail || null, status: "recorded", recordedBy: ctx.user.id });
    const deliveryHash = sha256(`${licensePackage.manifestHash}:${deliveryId}:${input.recipientOrganization}:${input.deliveryMethod}:${input.receiptReference}:${input.deliveredAt.toISOString()}`);
    await appendForensicEvent({ action: "LICENSE_PACKAGE_DELIVERY_RECORDED", entityType: "license_package_delivery", entityId: deliveryId, hash: deliveryHash, previousHash: await latestForensicHash(), performedBy: ctx.user.id, details: { packageNumber: licensePackage.packageNumber, packageVersion: licensePackage.version, recipientOrganization: input.recipientOrganization, deliveryMethod: input.deliveryMethod, receiptReference: input.receiptReference, fileTransferPerformedByApplication: false } });
    await appendLedgerEntry({ eventType: "custom", description: `Human-recorded controlled-delivery metadata ${deliveryId} was added for package ${licensePackage.packageNumber}. The application did not transfer a file or determine license grant, recipient acceptance, agreement execution, or enforceability.`, proofHash: deliveryHash, createdBy: ctx.user.id });
    return { deliveryId, packageNumber: licensePackage.packageNumber, packageVersion: licensePackage.version, packageHash: licensePackage.packageHash, status: "recorded" as const };
  }),
  submitPrototypeEvidence: adminProcedure.input(z.object({
    prototypeEngagementId: z.number().int().positive(),
    vaultDocumentId: z.number().int().positive().optional(),
    evidenceType: z.enum(["machine_profile", "material_profile", "slicer_profile", "gcode", "build_report", "deviation_report", "photograph", "inspection", "physical_test", "simulation", "qualification", "regulatory", "other"]),
    originatorOrganization: z.string().trim().min(2).max(256),
    summary: z.string().trim().min(10).max(6000),
  })).mutation(async ({ ctx, input }) => {
    const engagement = await getPrototypeEngagement(input.prototypeEngagementId);
    if (!engagement) throw new TRPCError({ code: "NOT_FOUND", message: "Prototype engagement not found." });
    const licensePackage = await getLicensePackage(engagement.licensePackageId);
    if (!licensePackage) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Prototype engagement package record is unavailable." });
    const document = input.vaultDocumentId ? await getVaultDocument(input.vaultDocumentId) : undefined;
    if (input.vaultDocumentId && !document) throw new TRPCError({ code: "NOT_FOUND", message: "Vault evidence document not found." });
    const evidenceId = await addPrototypeEvidence({ prototypeEngagementId: input.prototypeEngagementId, licensedPackageNumber: engagement.licensedPackageNumber, licensedPackageVersion: engagement.licensedPackageVersion, licensedPackageHash: engagement.licensedPackageHash, packageManifestHash: engagement.packageManifestHash, approvedArtifactManifest: engagement.approvedArtifactManifest, vaultDocumentId: document?.id, evidenceType: input.evidenceType, originatorOrganization: input.originatorOrganization, fileName: document?.fileName, sha256Hash: document?.sha256Hash, summary: input.summary, status: "submitted", submittedBy: ctx.user.id });
    const evidenceHash = sha256(`${engagement.licensePackageId}:${evidenceId}:${input.evidenceType}:${input.originatorOrganization}:${input.summary}:${document?.sha256Hash ?? "NO_FILE"}`);
    await appendLedgerEntry({ eventType: "custom", description: `Third-party prototype evidence ${evidenceId} submitted as ${input.evidenceType}; receipt does not establish validation or Axi Sovereign manufacturing.`, proofHash: evidenceHash, relatedDocumentId: document?.id, createdBy: ctx.user.id });
    return { evidenceId, status: "submitted" as const, attribution: input.originatorOrganization, validated: false };
  }),
});

const provenanceRouter = router({
  receipts: adminProcedure.query(async () => listExternalToolReceipts()),
  recordReceipt: adminProcedure.input(z.object({
    receiptType: z.enum(["artifact_review", "cad", "mesh", "simulation", "slicing", "machine_review", "physical_test"]),
    resultClassification: z.enum(["not_applicable", "simulation", "physical_test", "machine_review"]),
    sourceVaultDocumentId: z.number().int().positive(),
    additionalInputVaultDocumentIds: z.array(z.number().int().positive()).max(20).default([]),
    resultVaultDocumentId: z.number().int().positive().optional(),
    parameterManifest: z.record(z.string().min(1).max(128), z.unknown()),
    toolName: z.string().trim().min(2).max(256),
    toolVendor: z.string().trim().min(2).max(256),
    toolVersion: z.string().trim().min(1).max(128),
    executionEnvironment: z.string().trim().min(2).max(256),
    executorOrganization: z.string().trim().min(2).max(256),
    executorReference: z.string().trim().min(2).max(256),
    logReference: z.string().trim().min(2).max(512),
    status: z.enum(["declared", "submitted", "completed", "failed", "cancelled"]),
    completedAt: z.coerce.date().optional(),
  })).mutation(async ({ ctx, input }) => {
    const classificationError = provenanceClassificationError({ receiptType: input.receiptType, resultClassification: input.resultClassification });
    if (classificationError) throw new TRPCError({ code: "PRECONDITION_FAILED", message: classificationError });
    if (input.status === "completed" && !input.completedAt) throw new TRPCError({ code: "BAD_REQUEST", message: "A completed external-tool receipt requires the human-recorded completion timestamp." });
    const sourceIds = Array.from(new Set([input.sourceVaultDocumentId, ...input.additionalInputVaultDocumentIds]));
    const inputDocuments = await Promise.all(sourceIds.map(getVaultDocument));
    if (inputDocuments.some(document => !document)) throw new TRPCError({ code: "NOT_FOUND", message: "A referenced Vault input document was not found." });
    const sourceDocuments = inputDocuments as Exclude<(typeof inputDocuments)[number], undefined>[];
    const sourceEligibility = sourceDocuments.map(document => provenanceDocumentEligibilityError({ sourceStatus: document.status })).find(Boolean);
    if (sourceEligibility) throw new TRPCError({ code: "PRECONDITION_FAILED", message: sourceEligibility });
    const result = input.resultVaultDocumentId ? await getVaultDocument(input.resultVaultDocumentId) : undefined;
    if (input.resultVaultDocumentId && !result) throw new TRPCError({ code: "NOT_FOUND", message: "Returned-output Vault document not found." });
    const resultEligibility = provenanceDocumentEligibilityError({ sourceStatus: "verified", resultStatus: result?.status });
    if (resultEligibility) throw new TRPCError({ code: "PRECONDITION_FAILED", message: resultEligibility });
    const inputManifest = sourceDocuments.map(document => ({ vaultDocumentId: document.id, fileName: document.fileName, sha256Hash: document.sha256Hash })).sort((left, right) => left.vaultDocumentId - right.vaultDocumentId);
    const receiptBasis = { receiptType: input.receiptType, resultClassification: input.resultClassification, inputManifest, parameterManifest: input.parameterManifest, toolName: input.toolName, toolVendor: input.toolVendor, toolVersion: input.toolVersion, executionEnvironment: input.executionEnvironment, executorOrganization: input.executorOrganization, executorReference: input.executorReference, logReference: input.logReference, resultSha256Hash: result?.sha256Hash ?? null, status: input.status, completedAt: input.completedAt?.toISOString() ?? null };
    const receiptHash = sha256(canonicalJson(receiptBasis));
    const receiptId = await createExternalToolReceipt({ receiptType: input.receiptType, resultClassification: input.resultClassification, sourceVaultDocumentId: input.sourceVaultDocumentId, sourceSha256Hash: sourceDocuments[0]!.sha256Hash, resultVaultDocumentId: result?.id, resultSha256Hash: result?.sha256Hash, inputManifest, parameterManifest: input.parameterManifest, toolName: input.toolName, toolVendor: input.toolVendor, toolVersion: input.toolVersion, executionEnvironment: input.executionEnvironment, executorOrganization: input.executorOrganization, executorReference: input.executorReference, logReference: input.logReference, receiptHash, status: input.status, recordedBy: ctx.user.id, completedAt: input.completedAt });
    const previousHash = await latestForensicHash();
    const eventHash = sha256(`${previousHash ?? "GENESIS"}:EXTERNAL_TOOL_RECEIPT_RECORDED:${receiptId}:${receiptHash}`);
    await appendForensicEvent({ action: "EXTERNAL_TOOL_RECEIPT_RECORDED", entityType: "external_tool_receipt", entityId: receiptId, hash: eventHash, previousHash, performedBy: ctx.user.id, details: { receiptType: input.receiptType, resultClassification: input.resultClassification, inputCount: inputManifest.length, executorOrganization: input.executorOrganization, status: input.status, externalExecution: true, managedApplicationExecutedTool: false, performanceValidatedByApplication: false } });
    await appendLedgerEntry({ eventType: "custom", description: `External-tool provenance receipt ${receiptId} was recorded as ${input.receiptType}. This preserves supplied metadata only and does not establish tool execution, output validity, simulation result, physical-test result, certification, performance, or machine-ready G-code.`, proofHash: receiptHash, relatedDocumentId: sourceDocuments[0]!.id, createdBy: ctx.user.id });
    return { receiptId, receiptHash, inputCount: inputManifest.length, status: input.status, externalExecution: true, managedApplicationExecutedTool: false };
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
  licensing: licensingRouter,
  provenance: provenanceRouter,
  ledger: router({ list: adminProcedure.query(async () => listLedgerEntries()) }),
});

export type AppRouter = typeof appRouter;
