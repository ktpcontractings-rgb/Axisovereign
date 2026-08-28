import { readdirSync, readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";

const serverDirectory = new URL(".", import.meta.url).pathname;
const projectRoot = new URL("..", import.meta.url).pathname;

function collectDeployableSource(directory: string): string[] {
  return readdirSync(directory).flatMap(entry => {
    const path = `${directory}/${entry}`;
    if (statSync(path).isDirectory()) return collectDeployableSource(path);
    if (!/\.(ts|tsx)$/.test(entry) || /\.test\.ts$/.test(entry)) return [];
    return [path];
  });
}

describe("clean recovery security boundaries", () => {
  it("does not expose managed credentials or restore standalone password tooling in the active server router", () => {
    const router = readFileSync(`${serverDirectory}routers.ts`, "utf8");
    expect(router).not.toMatch(/BUILT_IN_FORGE_API_KEY|VITE_FRONTEND_FORGE_API_KEY|passwordHash|standaloneAuth/i);
    expect(router).toMatch(/adminProcedure[\s\S]*vault/);
  });

  it("keeps the raw public repository out of the application workspace", () => {
    const baseline = readFileSync(`${projectRoot}RECOVERY_BASELINE.md`, "utf8");
    expect(baseline).toMatch(/must not be copied/i);
    expect(baseline).toMatch(/fresh empty database/i);
  });

  it("does not reactivate unsupported historical billing, key, delivery, simulation, or performance surfaces", () => {
    const activeRuntime = [
      readFileSync(`${serverDirectory}routers.ts`, "utf8"),
      readFileSync(`${projectRoot}client/src/App.tsx`, "utf8"),
      readFileSync(`${projectRoot}client/src/pages/AxiWorkspace.tsx`, "utf8"),
      readFileSync(`${projectRoot}client/src/pages/LicensingWorkspace.tsx`, "utf8"),
    ].join("\n");
    expect(activeRuntime).not.toMatch(/invoices|externalApiKeys|fileDeliveries|quantumSimulations|agentTaskAssignments|agentPerformanceMetrics/i);
  });

  it("keeps residual template and mock-style artifacts out of the complete deployable source tree", () => {
    const files = [
      ...collectDeployableSource(`${projectRoot}client/src`),
      ...collectDeployableSource(`${projectRoot}server`),
      ...collectDeployableSource(`${projectRoot}shared`),
    ];
    const productionSource = files.map(path => readFileSync(path, "utf8")).join("\n");
    expect(productionSource).not.toMatch(/\b(mock|sample|fictional|demo|invoice)\b/i);
    expect(productionSource).not.toMatch(/simulated[ _-]?(business|agent|work|approval|metric|engineering)|synthetic[ _-]?(approval|metric|result|business)|fake[ _-]?(metric|result|approval)|production[ _-]?ready\s*[:=]\s*true/i);
    expect(productionSource).toMatch(/productionReady:\s*false/);
    expect(productionSource).not.toMatch(/quantumSimulations|algorithmVerifications|agentTaskAssignments|taskProgressUpdates|agentPerformanceMetrics|agentPerformanceTrends|agentCollaborationMetrics|fileDeliveries|deliveryEvents|externalApiKeys|externalApiAuditLog/i);
  });
});
