import { TRPCError } from "@trpc/server";
import * as baseline from "./db";
import type { DurableMatterStore, VaultStatusReview } from "./durableMatterStore";
import { MatterScopedLegacyStore, type LegacyVaultStatus } from "./matterScopedLegacyStore";
import { requireMatterScope, type PrincipalContext } from "./_core/principalContext";

export interface MatterRequestContext {
  user: { id: number; role?: string } | null;
  principalContext?: PrincipalContext | null;
  durableMatterStore?: DurableMatterStore;
  req: { headers: Record<string, unknown> };
}

export function resolveMatterAccess(ctx: MatterRequestContext) {
  if (!ctx.user) throw new TRPCError({ code: "UNAUTHORIZED", message: "Authentication required." });
  if (!ctx.durableMatterStore) {
    if (ctx.principalContext?.matterId || ctx.req.headers["x-atdai-matter-id"] !== undefined) {
      throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Matter runtime is not attached. No legacy database fallback is permitted for a matter request." });
    }
    // Explicit unchanged deployment baseline: not a canonical-matter operation.
    return null;
  }
  let principal: ReturnType<typeof requireMatterScope>;
  try { principal = requireMatterScope(ctx.principalContext); }
  catch { throw new TRPCError({ code: "BAD_REQUEST", message: "Valid authenticated principal and matter scope is required." }); }
  if (principal.userId !== ctx.user.id) throw new TRPCError({ code: "FORBIDDEN", message: "Principal context belongs to another user." });
  return { bridge: new MatterScopedLegacyStore(ctx.durableMatterStore), scope: { principalId: principal.principalId, matterId: principal.matterId } };
}

/** Mixed legacy write handlers are not silently enabled by a read-path cutover. */
export function assertLegacyOnly(ctx: MatterRequestContext): void {
  if (resolveMatterAccess(ctx)) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "This broader workflow still has unmigrated writes and is disabled in matter mode." });
}

export async function requireLegacySessionAccess(ctx: MatterRequestContext, sessionId: number): Promise<void> {
  const access = resolveMatterAccess(ctx);
  if (access) {
    if (!await ctx.durableMatterStore!.getMatter(access.scope)) throw new TRPCError({ code: "NOT_FOUND", message: "Matter access denied." });
    return;
  }
  if (!await baseline.getOwnedSession(sessionId, ctx.user!.id)) throw new TRPCError({ code: "NOT_FOUND", message: "Boardroom session not found." });
}

export async function getSessionMessages(ctx: MatterRequestContext, sessionId: number) {
  const access = resolveMatterAccess(ctx);
  return access ? access.bridge.getSessionMessages(access.scope, sessionId) : baseline.getSessionMessages(sessionId);
}
export async function listBoardroomProposals(ctx: MatterRequestContext, sessionId: number) {
  const access = resolveMatterAccess(ctx);
  return access ? access.bridge.listBoardroomProposals(access.scope, sessionId) : baseline.listBoardroomProposals(sessionId);
}
export async function listResearchSprints(ctx: MatterRequestContext) {
  const access = resolveMatterAccess(ctx);
  return access ? access.bridge.listResearchSprints(access.scope) : baseline.listResearchSprints();
}
export async function listForensicEvents(ctx: MatterRequestContext) {
  const access = resolveMatterAccess(ctx);
  return access ? access.bridge.listForensicEvents(access.scope) : baseline.listForensicEvents();
}
export async function listVaultDocuments(ctx: MatterRequestContext) {
  const access = resolveMatterAccess(ctx);
  return access ? access.bridge.listVaultDocuments(access.scope) : baseline.listVaultDocuments();
}
export async function listLedgerEntries(ctx: MatterRequestContext) {
  const access = resolveMatterAccess(ctx);
  return access ? access.bridge.listLedgerEntries(access.scope) : baseline.listLedgerEntries();
}
export async function updateVaultStatus(ctx: MatterRequestContext, id: number, status: LegacyVaultStatus, review?: VaultStatusReview) {
  const access = resolveMatterAccess(ctx);
  return access ? access.bridge.updateVaultStatus(access.scope, id, status, review) : baseline.updateVaultStatus(id, status);
}
