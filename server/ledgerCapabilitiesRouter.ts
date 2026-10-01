import { randomUUID } from "node:crypto";
import { z } from "zod";
import { protectedProcedure, router } from "./_core/trpc";
import {
  LEDGER_FIELDS,
  LEDGER_READ_OPERATIONS,
  appendLedgerAccessAudit,
  asTRPCError,
  authorizeLedgerRead,
  executeLedgerRead,
  type LedgerCapabilityInput,
  type LedgerReadOperation,
} from "./ledgerCapabilities";
import { LedgerCapabilityError } from "./ledgerCapabilities";

const eventTypes = ["vault_ingested", "transcript_archived", "verification", "custom"] as const;
const evidenceClassifications = ["current_record", "historical_import"] as const;

export const ledgerCapabilityInput = z.object({
  conversationId: z.number().int().positive(),
  agentSlug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(64),
  operation: z.enum(LEDGER_READ_OPERATIONS),
  requestedFields: z.array(z.enum(LEDGER_FIELDS)).min(1).max(LEDGER_FIELDS.length).optional(),
  recordId: z.number().int().positive().optional(),
  linkedArtifactId: z.number().int().positive().optional(),
  eventType: z.enum(eventTypes).optional(),
  evidenceClassification: z.enum(evidenceClassifications).optional(),
  createdFrom: z.coerce.date().optional(),
  createdTo: z.coerce.date().optional(),
  cursor: z.number().int().positive().optional(),
  limit: z.number().int().min(1).max(50).optional(),
}).superRefine((value, context) => {
  if (value.createdFrom && value.createdTo && value.createdFrom > value.createdTo) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["createdFrom"], message: "createdFrom must be before createdTo." });
  }
  if (value.operation === "ledger.record.get" || value.operation === "ledger.record.history") {
    if (!value.recordId) context.addIssue({ code: z.ZodIssueCode.custom, path: ["recordId"], message: "recordId is required for this operation." });
  }
  if (value.operation === "ledger.artifact.get_metadata") {
    if (!value.linkedArtifactId) context.addIssue({ code: z.ZodIssueCode.custom, path: ["linkedArtifactId"], message: "linkedArtifactId is required for this operation." });
  }
  if (value.operation === "ledger.proof.get" && Boolean(value.recordId) === Boolean(value.linkedArtifactId)) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["recordId"], message: "Provide exactly one of recordId or linkedArtifactId." });
  }
  if (value.operation !== "ledger.record.search" && (value.cursor || value.eventType || value.createdFrom || value.createdTo)) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["operation"], message: "Search filters are only valid for ledger.record.search." });
  }
});

function auditTarget(input: LedgerCapabilityInput) {
  return {
    targetRecordId: input.recordId ?? null,
    targetArtifactId: input.linkedArtifactId ?? null,
  };
}

function resultCount(result: Awaited<ReturnType<typeof executeLedgerRead>>) {
  if ("records" in result) return result.records.length;
  if ("proof" in result) return result.proof ? 1 : 0;
  if ("artifact" in result) return result.artifact ? 1 : 0;
  if ("record" in result) {
    if (!result.record) return 0;
    return "events" in result.record ? result.record.events.length : 1;
  }
  return 0;
}

export const ledgerCapabilitiesRouter = router({
  read: protectedProcedure.input(ledgerCapabilityInput).mutation(async ({ ctx, input }) => {
    const requestId = randomUUID();
    const startedAt = Date.now();
    const typedInput = input as LedgerCapabilityInput & { operation: LedgerReadOperation };
    try {
      await authorizeLedgerRead(ctx.user.id, typedInput);
      const result = await executeLedgerRead(ctx.user.id, typedInput, requestId);
      await appendLedgerAccessAudit({
        requestId,
        userId: ctx.user.id,
        conversationId: input.conversationId,
        agentSlug: input.agentSlug,
        operation: input.operation,
        ...auditTarget(typedInput),
        decision: "allowed",
        reasonCode: "owner_scope_allowed",
        retrievedCount: resultCount(result),
        latencyMs: Date.now() - startedAt,
      });
      return result;
    } catch (error) {
      const denied = error instanceof LedgerCapabilityError;
      await appendLedgerAccessAudit({
        requestId,
        userId: ctx.user.id,
        conversationId: input.conversationId,
        agentSlug: input.agentSlug,
        operation: input.operation,
        ...auditTarget(typedInput),
        decision: denied && error.code === "FORBIDDEN" ? "denied" : "error",
        reasonCode: denied ? error.code.toLowerCase() : "internal_error",
        retrievedCount: 0,
        latencyMs: Date.now() - startedAt,
      });
      throw asTRPCError(error);
    }
  }),
});
