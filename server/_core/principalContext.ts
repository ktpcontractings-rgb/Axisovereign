import { createHash } from "node:crypto";
import type { User } from "../../drizzle/schema";
import type { UUID } from "../../shared/matter_schema";

export interface PrincipalContext {
  userId: number;
  principalId: UUID;
  principal_id: UUID;
  matterId: UUID | null;
  matter_id: UUID | null;
}
export interface PrincipalMappingProvider { resolve(userId: number): Promise<UUID | null> }
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Stable source identity; database materialization is required in injected matter mode. */
export function deterministicPrincipalId(userId: number): UUID {
  if (!Number.isSafeInteger(userId) || userId <= 0) throw new Error("userId must be a positive integer");
  const digest = createHash("sha256").update(`atdai:principal:${userId}`).digest("hex");
  return `${digest.slice(0, 8)}-${digest.slice(8, 12)}-4${digest.slice(13, 16)}-8${digest.slice(17, 20)}-${digest.slice(20, 32)}`;
}
export function validateMatterId(matterId: string | null | undefined): UUID | null {
  if (matterId === undefined || matterId === null || matterId === "") return null;
  if (!UUID_RE.test(matterId)) throw new Error("matterId must be a valid UUID");
  return matterId.toLowerCase();
}
export async function resolvePrincipalContext(user: Pick<User, "id">, matterId: string | null | undefined, provider?: PrincipalMappingProvider): Promise<PrincipalContext> {
  deterministicPrincipalId(user.id); // validates integer identity even with a provider
  const mapped = provider ? await provider.resolve(user.id) : deterministicPrincipalId(user.id);
  if (!mapped || !UUID_RE.test(mapped)) throw new Error("No valid principal mapping exists for the authenticated user");
  const principalId = mapped.toLowerCase();
  const validatedMatterId = validateMatterId(matterId);
  return { userId: user.id, principalId, principal_id: principalId, matterId: validatedMatterId, matter_id: validatedMatterId };
}
export function requireMatterScope(context: PrincipalContext | null | undefined): PrincipalContext & { matterId: UUID; matter_id: UUID } {
  if (!context) throw new Error("Authenticated principal context is required");
  if (!context.matterId || !context.matter_id) throw new Error("Matter scope is required for this operation");
  if (!Number.isSafeInteger(context.userId) || context.userId <= 0 || !UUID_RE.test(context.principalId) || !UUID_RE.test(context.matterId)
    || context.principalId !== context.principal_id || context.matterId !== context.matter_id) throw new Error("Invalid or inconsistent principal/matter context");
  return context as PrincipalContext & { matterId: UUID; matter_id: UUID };
}
