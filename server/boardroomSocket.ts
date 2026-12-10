import type { Request } from "express";
import type { IncomingMessage, Server as HttpServer } from "node:http";
import { WebSocket, WebSocketServer } from "ws";
import type { boardroomSocketEvents } from "../drizzle/schema";
import { getOwnedSession, listBoardroomSocketEvents } from "./db";
import { sdk, type AuthenticatedUser } from "./_core/sdk";

const SOCKET_PATH = "/api/boardroom/socket";
const MAX_REPLAY_EVENTS = 500;
const MAX_AFTER_EVENT_ID = Number.MAX_SAFE_INTEGER;

type BoardroomSocketEventRecord = typeof boardroomSocketEvents.$inferSelect;

type BoardroomSocketClient = {
  ws: WebSocket;
  ownerId: number;
  sessionId: number;
  lastEventId: number;
};

export type BoardroomSocketConnectionState = "connecting" | "connected" | "disconnected" | "error";

export type BoardroomSocketMessage =
  | { type: "connected"; sessionId: number; replayed: number; replayTruncated: boolean }
  | { type: "room_event"; event: BoardroomSocketEventRecord }
  | { type: "error"; message: string };

export type BoardroomSocketRequest = {
  sessionId: number;
  afterEventId: number;
};

export type BoardroomSocketAuthDependencies = {
  authenticateRequest: (req: Request) => Promise<Pick<AuthenticatedUser, "id">>;
  getOwnedSession: (sessionId: number, userId: number) => Promise<unknown>;
};

type BoardroomSocketEventList = (ownerId: number, sessionId: number, input: { limit?: number; afterId?: number }) => Promise<BoardroomSocketEventRecord[]>;

export type BoardroomSocketRuntimeDependencies = BoardroomSocketAuthDependencies & {
  listEvents: BoardroomSocketEventList;
};

const defaultRuntimeDependencies: BoardroomSocketRuntimeDependencies = {
  authenticateRequest: (req) => sdk.authenticateRequest(req),
  getOwnedSession,
  listEvents: listBoardroomSocketEvents,
};

const clients = new Set<BoardroomSocketClient>();

export function parseBoardroomSocketRequest(requestUrl: string | undefined): BoardroomSocketRequest | null {
  if (!requestUrl) return null;
  let url: URL;
  try {
    url = new URL(requestUrl, "http://boardroom.local");
  } catch {
    return null;
  }
  if (url.pathname !== SOCKET_PATH) return null;

  const sessionId = Number(url.searchParams.get("sessionId"));
  const afterEventIdParam = url.searchParams.get("afterEventId");
  const afterEventId = afterEventIdParam === null ? 0 : Number(afterEventIdParam);
  if (!Number.isSafeInteger(sessionId) || sessionId <= 0) return null;
  if (!Number.isSafeInteger(afterEventId) || afterEventId < 0 || afterEventId > MAX_AFTER_EVENT_ID) return null;
  return { sessionId, afterEventId };
}

export async function authorizeBoardroomSocket(
  req: Request,
  sessionId: number,
  dependencies: BoardroomSocketAuthDependencies = defaultRuntimeDependencies,
): Promise<{ ownerId: number } | null> {
  try {
    const user = await dependencies.authenticateRequest(req);
    if (!user?.id || !(await dependencies.getOwnedSession(sessionId, user.id))) return null;
    return { ownerId: user.id };
  } catch {
    return null;
  }
}

export function shouldDeliverBoardroomSocketEvent(
  client: Pick<BoardroomSocketClient, "ownerId" | "sessionId" | "lastEventId">,
  event: Pick<BoardroomSocketEventRecord, "ownerId" | "sessionId" | "id">,
): boolean {
  return event.ownerId === client.ownerId && event.sessionId === client.sessionId && event.id > client.lastEventId;
}

function sendMessage(ws: WebSocket, message: BoardroomSocketMessage) {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(message));
}

async function sendReplay(client: BoardroomSocketClient, listEvents: BoardroomSocketEventList) {
  const replay = await listEvents(client.ownerId, client.sessionId, {
    afterId: client.lastEventId,
    limit: MAX_REPLAY_EVENTS,
  });
  const ordered = [...replay].reverse();
  for (const event of ordered) {
    if (!shouldDeliverBoardroomSocketEvent(client, event)) continue;
    sendMessage(client.ws, { type: "room_event", event });
    client.lastEventId = event.id;
  }
  return { replayed: ordered.length, replayTruncated: ordered.length === MAX_REPLAY_EVENTS };
}

function rejectUpgrade(socket: import("node:net").Socket, status: number, message: string) {
  socket.write(`HTTP/1.1 ${status} ${message}\r\nConnection: close\r\n\r\n`);
  socket.destroy();
}

export function publishBoardroomSocketEvent(event: BoardroomSocketEventRecord) {
  for (const client of clients) {
    if (!shouldDeliverBoardroomSocketEvent(client, event)) continue;
    sendMessage(client.ws, { type: "room_event", event });
    client.lastEventId = event.id;
  }
}

export function installBoardroomSocket(server: HttpServer, dependencies: BoardroomSocketRuntimeDependencies = defaultRuntimeDependencies) {
  const wss = new WebSocketServer({ noServer: true });
  const handleUpgrade = async (req: IncomingMessage, socket: import("node:net").Socket, head: Buffer) => {
    let pathname = "";
    try {
      pathname = new URL(req.url ?? "", "http://boardroom.local").pathname;
    } catch {
      return;
    }
    // Leave Vite HMR and any other future upgrade paths to their own listeners.
    if (pathname !== SOCKET_PATH) return;

    const parsed = parseBoardroomSocketRequest(req.url);
    if (!parsed) {
      rejectUpgrade(socket, 400, "Bad Request");
      return;
    }

    const authorization = await authorizeBoardroomSocket(req as Request, parsed.sessionId, dependencies);
    if (!authorization) {
      rejectUpgrade(socket, 401, "Unauthorized");
      return;
    }

    wss.handleUpgrade(req, socket, head, (ws) => {
      const client: BoardroomSocketClient = {
        ws,
        ownerId: authorization.ownerId,
        sessionId: parsed.sessionId,
        lastEventId: parsed.afterEventId,
      };
      clients.add(client);
      ws.on("close", () => clients.delete(client));
      ws.on("error", () => clients.delete(client));
      void sendReplay(client, dependencies.listEvents)
        .then(({ replayed, replayTruncated }) => {
          sendMessage(ws, { type: "connected", sessionId: client.sessionId, replayed, replayTruncated });
        })
        .catch(() => {
          sendMessage(ws, { type: "error", message: "Boardroom event replay failed." });
          ws.close(1011, "Replay failed");
        });
    });
  };

  server.on("upgrade", handleUpgrade);
  return {
    close: () => {
      server.off("upgrade", handleUpgrade);
      for (const client of clients) client.ws.close(1001, "Server stopping");
      wss.close();
    },
  };
}

export const boardroomSocketTestables = {
  getClientCount: () => clients.size,
  maxReplayEvents: MAX_REPLAY_EVENTS,
  socketPath: SOCKET_PATH,
};
