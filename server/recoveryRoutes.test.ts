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
      await expect(caller.boardroom.roundtable({ sessionId: 1, content: "Research lattice licensing opportunities", agentSlugs: ["sigma"] })).rejects.toMatchObject({ code: "UNAUTHORIZED" });

    await expect(caller.vault.list()).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller.ledger.list()).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("keeps only active, evidence-governed records in the deployable schema", () => {
    const requiredTables = [
      "users", "agents", "boardroomSessions", "boardroomMessages", "boardroomProposals", "vaultDocuments", "meetingTranscripts",
      "forensicEvents", "truthLedgerEntries", "licensePackages", "licensePackageArtifacts", "prototypeEngagements", "prototypeEvidence",
    ];
    for (const tableName of requiredTables) expect(schema).toHaveProperty(tableName);
    for (const retiredTableName of ["truthTaxLedger", "forensicLog", "invitedUsers", "invoices", "externalApiKeys", "fileDeliveries", "quantumSimulations", "agentTaskAssignments", "agentPerformanceMetrics"]) {
      expect(schema).not.toHaveProperty(retiredTableName);
    }
  });
});
