import type { CreateExpressContextOptions } from "@trpc/server/adapters/express";
import type { User } from "../../drizzle/schema";
import { sdk } from "./sdk";
export type TrpcRequest = { headers: CreateExpressContextOptions["req"]["headers"]; protocol: string };
export type TrpcResponse = { clearCookie: (name: string, options?: Record<string, unknown>) => unknown };
export type TrpcContext = { req: TrpcRequest; res: TrpcResponse; user: User | null };
export async function createContext(opts: CreateExpressContextOptions): Promise<TrpcContext> {
  let user: User | null = null;
  try { user = await sdk.authenticateRequest(opts.req); } catch { user = null; }
  return { req: opts.req, res: opts.res, user };
}
