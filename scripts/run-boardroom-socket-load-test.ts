import { createServer } from "node:http";
import { performance } from "node:perf_hooks";
import { WebSocket } from "ws";
import { installBoardroomSocket, publishBoardroomSocketEvent } from "../server/boardroomSocket";

type LoadEvent = {
  id: number;
  ownerId: number;
  sessionId: number;
  eventType: string;
  label: string;
  detail: string;
  agentSlug: string | null;
  relatedHandoffId: number | null;
  evidenceRef: string | null;
  eventHash: string;
  createdAt: Date;
};

type RefreshMode = "per-event" | "coalesced-150ms";

type ScenarioResult = {
  mode: RefreshMode;
  clients: number;
  eventsPublished: number;
  framesReceived: number;
  expectedFrames: number;
  initialReplayQueries: number;
  historyQueries: number;
  wallMs: number;
  cpuUserMs: number;
  cpuSystemMs: number;
  cpuTotalMs: number;
  cpuUtilizationPercent: number;
  deliveryComplete: boolean;
};

const CLIENTS = boundedInteger(process.env.BOARDROOM_LOAD_CLIENTS, 96, 4, 500);
const EVENTS = boundedInteger(process.env.BOARDROOM_LOAD_EVENTS, 200, 10, 2000);
const HISTORY_ROWS = boundedInteger(process.env.BOARDROOM_LOAD_HISTORY_ROWS, 500, 50, 500);
const COALESCE_MS = 150;
const OWNER_ID = 410001;
const SESSION_ID = 910001;

function boundedInteger(raw: string | undefined, fallback: number, min: number, max: number) {
  const parsed = raw === undefined ? fallback : Number(raw);
  return Number.isSafeInteger(parsed) ? Math.max(min, Math.min(max, parsed)) : fallback;
}

function sleep(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

function waitForServer(server: ReturnType<typeof createServer>) {
  return new Promise<number>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (!address || typeof address === "string") return reject(new Error("Load server did not bind"));
      resolve(address.port);
    });
  });
}

function closeServer(server: ReturnType<typeof createServer>) {
  return new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
}

function makeHistory() {
  return Array.from({ length: HISTORY_ROWS }, (_, index) => ({
    id: index + 1,
    ownerId: OWNER_ID,
    sessionId: SESSION_ID,
    eventType: "historical_event",
    label: `HISTORY_${index + 1}`,
    detail: `Deterministic history row ${index + 1} for the disposable load benchmark.`,
    agentSlug: index % 2 === 0 ? "sigma" : "archimedes",
    relatedHandoffId: null,
    evidenceRef: null,
    eventHash: `history-${index + 1}`,
    createdAt: new Date("2026-12-10T19:00:00.000Z"),
  } satisfies LoadEvent));
}

function makeEvent(id: number): LoadEvent {
  return {
    id,
    ownerId: OWNER_ID,
    sessionId: SESSION_ID,
    eventType: "agent_stream_end",
    label: "AGENT COMPLETE",
    detail: `Deterministic high-concurrency event ${id}.`,
    agentSlug: id % 2 === 0 ? "sigma" : "archimedes",
    relatedHandoffId: null,
    evidenceRef: null,
    eventHash: `load-${id}`,
    createdAt: new Date("2026-12-10T19:01:00.000Z"),
  };
}

function readHistory(history: LoadEvent[]) {
  // Represents the existing owner/session history query boundary: filter, bound,
  // order, and serialize a durable page. It does not touch production or a DB.
  let checksum = 0;
  for (const row of history) {
    checksum = (checksum + row.id + row.detail.length + (row.agentSlug?.length ?? 0)) % 1_000_000_007;
  }
  JSON.stringify(history);
  return checksum;
}

async function runScenario(mode: RefreshMode): Promise<ScenarioResult> {
  const history = makeHistory();
  let initialReplayQueries = 0;
  let historyQueries = 0;
  let framesReceived = 0;
  let connectedClients = 0;
  let resolveDelivery = () => {};
  let rejectDelivery = (_error: Error) => {};
  const deliveryComplete = new Promise<void>((resolve, reject) => {
    resolveDelivery = resolve;
    rejectDelivery = reject;
  });
  const refreshTimers = new Map<WebSocket, ReturnType<typeof setTimeout>>();
  const server = createServer();
  const lifecycle = installBoardroomSocket(server, {
    authenticateRequest: async () => ({ id: OWNER_ID }),
    getOwnedSession: async (sessionId, userId) => sessionId === SESSION_ID && userId === OWNER_ID ? { id: SESSION_ID } : undefined,
    listEvents: async (_ownerId, _sessionId, input) => {
      initialReplayQueries += 1;
      return history.filter((event) => event.id > (input.afterId ?? 0)).slice(-500).reverse();
    },
  });
  const port = await waitForServer(server);
  const clients: WebSocket[] = [];
  const expectedFrames = CLIENTS * EVENTS;
  const startedAt = performance.now();
  const cpuStarted = process.cpuUsage();

  const runHistoryRefresh = () => {
    historyQueries += 1;
    readHistory(history);
  };

  const maybeComplete = () => {
    if (framesReceived >= expectedFrames) resolveDelivery();
  };

  for (let index = 0; index < CLIENTS; index += 1) {
    const client = new WebSocket(`ws://127.0.0.1:${port}/api/boardroom/socket?sessionId=${SESSION_ID}&afterEventId=500`);
    clients.push(client);
    client.on("message", (data) => {
      const message = JSON.parse(String(data)) as { type?: string };
      if (message.type !== "room_event") return;
      framesReceived += 1;
      if (mode === "per-event") {
        runHistoryRefresh();
      } else if (!refreshTimers.has(client)) {
        const timer = setTimeout(() => {
          refreshTimers.delete(client);
          runHistoryRefresh();
        }, COALESCE_MS);
        refreshTimers.set(client, timer);
      }
      maybeComplete();
    });
    client.on("open", () => {
      connectedClients += 1;
    });
    client.on("error", (error) => rejectDelivery(error));
  }

  const connectionDeadline = Date.now() + 15000;
  while (connectedClients < CLIENTS && Date.now() < connectionDeadline) await sleep(10);
  if (connectedClients !== CLIENTS) throw new Error(`Only ${connectedClients}/${CLIENTS} clients connected`);

  for (let eventId = 1; eventId <= EVENTS; eventId += 1) {
    publishBoardroomSocketEvent(makeEvent(500 + eventId));
    if (eventId % 25 === 0) await new Promise<void>((resolve) => setImmediate(resolve));
  }

  const deliveryDeadline = Date.now() + 30000;
  while (framesReceived < expectedFrames && Date.now() < deliveryDeadline) await sleep(10);
  if (framesReceived < expectedFrames) rejectDelivery(new Error(`Only ${framesReceived}/${expectedFrames} event frames received`));
  await deliveryComplete;
  await sleep(mode === "coalesced-150ms" ? COALESCE_MS + 25 : 0);

  const cpu = process.cpuUsage(cpuStarted);
  const wallMs = performance.now() - startedAt;
  for (const timer of refreshTimers.values()) clearTimeout(timer);
  for (const client of clients) client.close();
  await sleep(25);
  lifecycle.close();
  await closeServer(server);

  const cpuUserMs = cpu.user / 1000;
  const cpuSystemMs = cpu.system / 1000;
  const cpuTotalMs = cpuUserMs + cpuSystemMs;
  return {
    mode,
    clients: CLIENTS,
    eventsPublished: EVENTS,
    framesReceived,
    expectedFrames,
    initialReplayQueries,
    historyQueries,
    wallMs,
    cpuUserMs,
    cpuSystemMs,
    cpuTotalMs,
    cpuUtilizationPercent: wallMs > 0 ? (cpuTotalMs / wallMs) * 100 : 0,
    deliveryComplete: framesReceived === expectedFrames,
  };
}

function percentReduction(before: number, after: number) {
  return before === 0 ? 0 : ((before - after) / before) * 100;
}

const baseline = await runScenario("per-event");
const coalesced = await runScenario("coalesced-150ms");
const report = {
  generatedAt: new Date().toISOString(),
  scope: "Disposable in-process benchmark; no production server, database, secrets, or external services touched.",
  parameters: { clients: CLIENTS, events: EVENTS, historyRows: HISTORY_ROWS, coalesceMs: COALESCE_MS },
  baseline,
  coalesced,
  reductions: {
    historyQueryPercent: percentReduction(baseline.historyQueries, coalesced.historyQueries),
    cpuTotalPercent: percentReduction(baseline.cpuTotalMs, coalesced.cpuTotalMs),
    wallTimePercent: percentReduction(baseline.wallMs, coalesced.wallMs),
  },
};
console.log(JSON.stringify(report, null, 2));
