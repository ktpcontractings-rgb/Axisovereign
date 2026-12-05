import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import type { TrpcContext } from "./context";
import { requireMatterScope } from "./principalContext";
const t = initTRPC.context<TrpcContext>().create({ transformer: superjson });
export const router = t.router;
export const publicProcedure = t.procedure;

export const MATTER_ENABLED_RPC_PATHS = new Set([
  "boardroom.messages", "boardroom.proposals", "session.getSessionMessages", "session.getContextForPrompt",
  "vault.list", "vault.updateStatus", "files.deleteFile", "ledger.list", "researchSprints.list",
]);
function enforceInjectedMatterMode(ctx: TrpcContext, path: string) {
  if (!ctx.durableMatterStore && !ctx.principalContext?.matterId && ctx.req.headers["x-atdai-matter-id"] === undefined) return;
  if (!ctx.durableMatterStore) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Matter runtime is not attached; no legacy fallback permitted." });
  if (!MATTER_ENABLED_RPC_PATHS.has(path)) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "This broader workflow is not migrated and is disabled in matter mode." });
  let principal: ReturnType<typeof requireMatterScope>;
  try { principal = requireMatterScope(ctx.principalContext); }
  catch { throw new TRPCError({ code: "BAD_REQUEST", message: "Valid authenticated principal and matter scope is required." }); }
  if (principal.userId !== ctx.user?.id) throw new TRPCError({ code: "FORBIDDEN", message: "Principal context belongs to another user." });
}
export const protectedProcedure = t.procedure.use(async ({ ctx, next, path }) => {
  if (!ctx.user) throw new TRPCError({ code: "UNAUTHORIZED", message: "Authentication required." });
  enforceInjectedMatterMode(ctx, path);
  return next({ ctx: { ...ctx, user: ctx.user } });
});
export const adminProcedure = t.procedure.use(async ({ ctx, next, path }) => {
  if (!ctx.user || ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN", message: "Administrator access required." });
  enforceInjectedMatterMode(ctx, path);
  return next({ ctx: { ...ctx, user: ctx.user } });
});
export const matterProcedure = protectedProcedure.use(async ({ ctx, next }) => {
  let principalContext: ReturnType<typeof requireMatterScope>;
  try { principalContext = requireMatterScope(ctx.principalContext); }
  catch (error) { throw new TRPCError({ code: "BAD_REQUEST", message: error instanceof Error ? error.message : "Valid matter scope is required." }); }
  return next({ ctx: { ...ctx, user: ctx.user, principalContext } });
});
