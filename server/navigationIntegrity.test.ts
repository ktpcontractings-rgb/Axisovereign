import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const appSource = readFileSync(
  new URL("../client/src/App.tsx", import.meta.url),
  "utf8",
);
const dashboardSource = readFileSync(
  new URL(
    "../client/src/components/OriginalDashboardLayout.tsx",
    import.meta.url,
  ),
  "utf8",
);

describe("authenticated navigation integrity", () => {
  it("keeps every legacy dashboard destination registered in the application router", () => {
    const registeredRoutes = new Set(
      [...appSource.matchAll(/<Route path="([^"]+)"/g)].map(
        (match) => match[1],
      ),
    );
    const sidebarRoutes = [...dashboardSource.matchAll(/path: "([^"]+)"/g)].map(
      (match) => match[1],
    );

    expect(sidebarRoutes.length).toBeGreaterThan(0);
    expect(sidebarRoutes.every((route) => registeredRoutes.has(route))).toBe(
      true,
    );
  });

  it("does not retain the removed continuity-only sidebar destinations", () => {
    for (const staleRoute of [
      "/axi-meta",
      "/axi-energy",
      "/white-papers",
      "/invoices",
      "/external-api",
      "/quantum-materials",
      "/task-assignment",
      "/verification",
      "/task-progress",
      "/ledger-filtered",
    ]) {
      expect(dashboardSource).not.toContain(`path: "${staleRoute}"`);
    }
  });
});
