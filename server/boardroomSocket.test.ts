import { createServer } from "node:http";
import { WebSocket } from "ws";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  authorizeBoardroomSocket,
  boardroomSocketTestables,
  parseBoardroomSocketRequest,
  installBoardroomSocket,
  publishBoardroomSocketEvent,
  shouldDeliverBoardroomSocketEvent,
} from "./boardroomSocket";
import { shouldAcceptBoardroomSocketEvent } from "../client/src/hooks/useBoardroomSocket";

describe("Boardroom socket boundary", () => {
  const servers: Array<{ close: () => void }> = [];

  afterEach(() => {
    for (const server of servers.splice(0)) server.close();
  });

  it("accepts only the bound socket path and positive session/replay cursors", () => {
    expect(parseBoardroomSocketRequest("/api/boardroom/socket?sessionId=17")).toEqual({ sessionId: 17, afterEventId: 0 });
    expect(parseBoardroomSocketRequest("/api/boardroom/socket?sessionId=17&afterEventId=42")).toEqual({ sessionId: 17, afterEventId: 42 });
    expect(parseBoardroomSocketRequest("/api/trpc?sessionId=17")).toBeNull();
    expect(parseBoardroomSocketRequest("/api/boardroom/socket?sessionId=0")).toBeNull();
    expect(parseBoardroomSocketRequest("/api/boardroom/socket?sessionId=17&afterEventId=-1")).toBeNull();
    expect(boardroomSocketTestables.maxReplayEvents).toBe(500);
  });

  it("requires authenticated ownership of the requested session", async () => {
    const authenticateRequest = vi.fn(async () => ({ id: 41 }));
    const getOwnedSession = vi.fn(async (sessionId: number, userId: number) => sessionId === 9 && userId === 41 ? { id: 9 } : undefined);
    const dependencies = { authenticateRequest, getOwnedSession };

    await expect(authorizeBoardroomSocket({} as never, 9, dependencies)).resolves.toEqual({ ownerId: 41 });
    await expect(authorizeBoardroomSocket({} as never, 10, dependencies)).resolves.toBeNull();
    expect(getOwnedSession).toHaveBeenCalledWith(10, 41);
  });

  it("fails closed when authentication fails", async () => {
    const dependencies = {
      authenticateRequest: vi.fn(async () => { throw new Error("no session"); }),
      getOwnedSession: vi.fn(async () => ({ id: 9 })),
    };
    await expect(authorizeBoardroomSocket({} as never, 9, dependencies)).resolves.toBeNull();
    expect(dependencies.getOwnedSession).not.toHaveBeenCalled();
  });

  it("delivers only newer events from the exact owner/session scope", () => {
    const client = { ownerId: 41, sessionId: 9, lastEventId: 12 };
    expect(shouldDeliverBoardroomSocketEvent(client, { ownerId: 41, sessionId: 9, id: 13 })).toBe(true);
    expect(shouldDeliverBoardroomSocketEvent(client, { ownerId: 41, sessionId: 9, id: 12 })).toBe(false);
    expect(shouldDeliverBoardroomSocketEvent(client, { ownerId: 99, sessionId: 9, id: 13 })).toBe(false);
    expect(shouldDeliverBoardroomSocketEvent(client, { ownerId: 41, sessionId: 10, id: 13 })).toBe(false);
  });

  it("rejects duplicate, stale, and cross-session client frames while accepting the next replay event", () => {
    const event = { id: 13, sessionId: 9 };
    expect(shouldAcceptBoardroomSocketEvent({ lastEventId: 12, sessionId: 9, event })).toBe(true);
    expect(shouldAcceptBoardroomSocketEvent({ lastEventId: 13, sessionId: 9, event })).toBe(false);
    expect(shouldAcceptBoardroomSocketEvent({ lastEventId: 14, sessionId: 9, event })).toBe(false);
    expect(shouldAcceptBoardroomSocketEvent({ lastEventId: 12, sessionId: 10, event })).toBe(false);
  });

  it("replays durable events in order and delivers a newer event to the authenticated room", async () => {
    const records = [
      { id: 1, ownerId: 41, sessionId: 9, eventType: "first", label: "FIRST", detail: "one", agentSlug: null, relatedHandoffId: null, evidenceRef: null, eventHash: "a", createdAt: new Date("2026-01-01T00:00:00Z") },
      { id: 2, ownerId: 41, sessionId: 9, eventType: "second", label: "SECOND", detail: "two", agentSlug: null, relatedHandoffId: null, evidenceRef: null, eventHash: "b", createdAt: new Date("2026-01-01T00:00:01Z") },
    ];
    const server = createServer();
    const lifecycle = installBoardroomSocket(server, {
      authenticateRequest: vi.fn(async () => ({ id: 41 })),
      getOwnedSession: vi.fn(async (sessionId: number, userId: number) => sessionId === 9 && userId === 41 ? { id: 9 } : undefined),
      listEvents: vi.fn(async () => [...records].reverse()),
    });
    servers.push({ close: () => { lifecycle.close(); server.close(); } });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("Test server did not bind");

    const client = new WebSocket(`ws://127.0.0.1:${address.port}/api/boardroom/socket?sessionId=9&afterEventId=0`);
    const messages: Array<Record<string, unknown>> = [];
    await new Promise<void>((resolve, reject) => {
      client.on("message", (data) => {
        const message = JSON.parse(String(data)) as Record<string, unknown>;
        messages.push(message);
        if (message.type === "connected") resolve();
      });
      client.on("error", reject);
    });
    expect(messages.slice(0, 2).map((message) => (message.event as { id: number }).id)).toEqual([1, 2]);
    expect(messages[2]).toMatchObject({ type: "connected", sessionId: 9, replayed: 2 });

    const third = { ...records[1], id: 3, eventType: "third", label: "THIRD", detail: "three", eventHash: "c" };
    const liveEvent = new Promise<Record<string, unknown>>((resolve) => {
      client.on("message", (data) => {
        const message = JSON.parse(String(data)) as Record<string, unknown>;
        if (message.type === "room_event" && (message.event as { id: number }).id === 3) resolve(message);
      });
    });
    publishBoardroomSocketEvent(third);
    await expect(liveEvent).resolves.toMatchObject({ type: "room_event", event: { id: 3, sessionId: 9, ownerId: 41 } });
    client.close();
    await new Promise((resolve) => client.once("close", resolve));
  });
});
