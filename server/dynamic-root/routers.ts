export interface EngineOutputPayload {
  timestamp: string;
  sequenceLength: number;
  primeDensity: number;
  maxPersistenceHeight: number;
  clearanceLevel: "CONFIDENTIAL" | "SECRET" | "TOP_SECRET";
  physicalValidation: "not-performed";
}

export type InternalPayloadReceipt = { accepted: true; route: "restricted-internal-baseline"; receivedAt: string };

export class DynamicRootRouter {
  private readonly activeAgents = new Set(["Axi-Sovereign-AI", "Archimedes-Hash-Node", "molecular-engineer", "lattice-engineer"]);

  routeInternal(agentId: string, payload: EngineOutputPayload): InternalPayloadReceipt {
    if (!this.activeAgents.has(agentId)) throw new Error(`Unauthorized Dynamic Root agent: ${agentId}`);
    if (payload.clearanceLevel !== "TOP_SECRET") throw new Error("Dynamic Root baseline payloads must remain TOP_SECRET.");
    return { accepted: true, route: "restricted-internal-baseline", receivedAt: new Date().toISOString() };
  }
}
