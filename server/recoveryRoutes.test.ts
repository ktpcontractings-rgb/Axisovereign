import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";
import * as schema from "../drizzle/schema";

function anonymousContext(): TrpcContext {
  return {
    user: null,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: () => undefined } as TrpcContext["res"],
  };
}

describe("Axi Sovereign recovery routes", () => {
  it("keeps the public recovery statement explicit about the empty data store", async () => {
    const caller = appRouter.createCaller(anonymousContext());
    await expect(caller.recovery.status()).resolves.toMatchObject({
      dataStore: expect.stringMatching(/Fresh empty database/),
    });
  });

  it("rejects anonymous access to recovered Boardroom, Vault, and Ledger procedures", async () => {
    const caller = appRouter.createCaller(anonymousContext());
    await expect(caller.boardroom.getOrCreateSession()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(caller.vault.list()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    await expect(caller.ledger.list()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("recreates every recovered table family alongside the clean recovery records", () => {
    const requiredTables = [
      "agents", "boardroomSessions", "boardroomMessages", "vaultDocuments", "truthTaxLedger", "forensicLog", "meetingTranscripts",
      "invitedUsers", "contactRequests", "invoices", "externalApiKeys", "externalApiAuditLog", "userFiles", "agentDocuments",
      "documentTemplates", "sessionContext", "fileDeliveries", "deliveryEvents", "agentSelectionPreferences", "incompleteMessages",
      "quantumSimulations", "algorithmVerifications", "agentTaskAssignments", "taskProgressUpdates", "agentPerformanceMetrics",
      "agentPerformanceTrends", "agentCollaborationMetrics", "forensicEvents", "truthLedgerEntries",
    ];
    for (const tableName of requiredTables) expect(schema).toHaveProperty(tableName);
  });
});
