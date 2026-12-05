import type { CreateExpressContextOptions } from "@trpc/server/adapters/express";
import type { User } from "../../drizzle/schema";
import type { DurableMatterStore } from "../durableMatterStore";
import { resolvePrincipalContext, type PrincipalContext, type PrincipalMappingProvider } from "./principalContext";
import { sdk } from "./sdk";
export type TrpcRequest = { headers: CreateExpressContextOptions["req"]["headers"]; protocol: string };
export type TrpcResponse = { clearCookie: (name: string, options?: Record<string, unknown>) => unknown };
export type TrpcContext = { req: TrpcRequest; res: TrpcResponse; user: User | null; principalContext?: PrincipalContext | null; durableMatterStore?: DurableMatterStore };
export interface MatterContextDependencies { durableMatterStore: DurableMatterStore; principalMapping: PrincipalMappingProvider }

/** No default PostgreSQL client or environment-variable connection fallback. */
export async function createContext(opts: CreateExpressContextOptions, matter?: MatterContextDependencies): Promise<TrpcContext> {
  let user: User | null = null;
  try { user = await sdk.authenticateRequest(opts.req); } catch { user = null; }
  const header = opts.req.headers["x-atdai-matter-id"];
  let principalContext: PrincipalContext | null = null;
  if (user && (!header || typeof header === "string")) {
    try { principalContext = await resolvePrincipalContext(user, header as string | undefined, matter?.principalMapping); }
    catch { principalContext = null; }
  }
  return { req: opts.req, res: opts.res, user, principalContext, ...(matter ? { durableMatterStore: matter.durableMatterStore } : {}) };
}
