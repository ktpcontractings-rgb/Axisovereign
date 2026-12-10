import { useCallback, useEffect, useRef, useState } from "react";

export type BoardroomSocketEvent = {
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
  createdAt: string | Date;
};

type BoardroomSocketMessage =
  | { type: "connected"; sessionId: number; replayed: number; replayTruncated: boolean }
  | { type: "room_event"; event: BoardroomSocketEvent }
  | { type: "error"; message: string };

export type BoardroomSocketConnectionState = "connecting" | "connected" | "disconnected" | "error";

function socketUrl(sessionId: number, afterEventId: number) {
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${protocol}//${window.location.host}/api/boardroom/socket?sessionId=${encodeURIComponent(sessionId)}&afterEventId=${encodeURIComponent(afterEventId)}`;
}

export function shouldAcceptBoardroomSocketEvent(input: {
  lastEventId: number;
  sessionId: number;
  event: Pick<BoardroomSocketEvent, "id" | "sessionId">;
}) {
  return input.event.sessionId === input.sessionId && input.event.id > input.lastEventId;
}

export function useBoardroomSocket(sessionId: number | null, enabled = true) {
  const [connectionState, setConnectionState] = useState<BoardroomSocketConnectionState>("disconnected");
  const listenersRef = useRef<Set<(message: BoardroomSocketMessage) => void>>(new Set());
  const socketRef = useRef<WebSocket | null>(null);
  const lastEventIdRef = useRef(0);
  const sessionKeyRef = useRef<number | null>(null);

  const subscribe = useCallback((listener: (message: BoardroomSocketMessage) => void) => {
    listenersRef.current.add(listener);
    return () => {
      listenersRef.current.delete(listener);
    };
  }, []);

  useEffect(() => {
    if (sessionKeyRef.current !== sessionId) {
      sessionKeyRef.current = sessionId;
      lastEventIdRef.current = 0;
    }

    if (!enabled || !sessionId || typeof window === "undefined" || typeof WebSocket === "undefined") {
      socketRef.current?.close(1000, "Boardroom hidden or session unavailable");
      socketRef.current = null;
      setConnectionState("disconnected");
      return;
    }

    let stopped = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let reconnectAttempt = 0;

    const connect = () => {
      if (stopped) return;
      setConnectionState(reconnectAttempt === 0 ? "connecting" : "disconnected");
      const socket = new WebSocket(socketUrl(sessionId, lastEventIdRef.current));
      socketRef.current = socket;

      socket.onopen = () => {
        reconnectAttempt = 0;
        setConnectionState("connected");
      };
      socket.onmessage = (message) => {
        try {
          const parsed = JSON.parse(String(message.data)) as BoardroomSocketMessage;
          if (parsed.type === "room_event") {
            if (!parsed.event || !shouldAcceptBoardroomSocketEvent({ lastEventId: lastEventIdRef.current, sessionId, event: parsed.event })) return;
            lastEventIdRef.current = parsed.event.id;
          }
          listenersRef.current.forEach((listener) => listener(parsed));
        } catch {
          // Ignore malformed frames; the durable history remains the recovery path.
        }
      };
      socket.onerror = () => setConnectionState("error");
      socket.onclose = () => {
        if (socketRef.current === socket) socketRef.current = null;
        if (stopped) return;
        setConnectionState("disconnected");
        const delay = Math.min(1000 * 2 ** reconnectAttempt, 5000);
        reconnectAttempt += 1;
        reconnectTimer = setTimeout(connect, delay);
      };
    };

    connect();
    return () => {
      stopped = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (socketRef.current) socketRef.current.close(1000, "Boardroom transport replaced");
      socketRef.current = null;
    };
  }, [enabled, sessionId]);

  return { connectionState, subscribe };
}
