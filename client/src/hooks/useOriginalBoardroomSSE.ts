/**
 * useBoardroomSSE — React hook for real-time boardroom streaming via SSE
 *
 * Replaces useWebSocket. Uses POST /api/boardroom/stream which returns
 * an SSE response. The client reads events as they arrive for real-time
 * token-by-token agent responses.
 *
 * Connection state is derived from:
 *   - "connected" when the ping endpoint responds
 *   - "connecting" during initial health check
 *   - "disconnected" when ping fails
 *   - "streaming" when an active SSE stream is open
 *
 * Interrupt support:
 *   - abort() immediately kills all in-flight agent streams
 *   - interrupt_halt event from server = Chairman said "stop" (no agent responses)
 */
import { useRef, useCallback, useEffect, useState } from "react";

export type SSEMessage =
  | { type: "connected"; timestamp: number }
  | { type: "pong" }
  | { type: "agents_responding"; agents: { slug: string; name: string; color: string | null }[] }
  | { type: "agent_stream_start"; agentSlug: string; agentName: string; agentColor: string | null }
  | { type: "agent_stream_chunk"; agentSlug: string; chunk: string }
  | { type: "agent_stream_end"; agentSlug: string; agentName: string; failed?: boolean }
  | { type: "agent_referral"; fromAgentSlug: string; fromAgentName: string; referrals: { slug: string; name: string; division: string }[] }
  | { type: "smart_routing"; suggestedAgents: { slug: string; name: string; domains: string[] }[] }
  | { type: "boardroom_message_persisted"; messageId: number; sessionId: number; role: "user" }
  | { type: "interrupt_halt"; message: string; timestamp: number }
  | { type: "all_agents_complete" }
  | { type: "error"; message: string };

type ConnectionState = "connecting" | "connected" | "disconnected" | "error" | "streaming";

export function useBoardroomSSE() {
  const [connectionState, setConnectionState] = useState<ConnectionState>("connecting");
  const [pageVisible, setPageVisible] = useState(() =>
    typeof document === "undefined" || document.visibilityState !== "hidden"
  );
  const listenersRef = useRef<Set<(msg: SSEMessage) => void>>(new Set());
  const abortRef = useRef<AbortController | null>(null);
  const pingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // --- Ping to check server health ---
  const checkHealth = useCallback(async () => {
    try {
      const resp = await fetch("/api/boardroom/ping", { method: "GET" });
      if (resp.ok) {
        setConnectionState((prev) => (prev === "streaming" ? "streaming" : "connected"));
        return true;
      }
    } catch {
      // fall through
    }
    setConnectionState("disconnected");
    return false;
  }, []);

  // --- Pause background health checks while the Boardroom is hidden ---
  useEffect(() => {
    if (typeof document === "undefined") return;
    const handleVisibilityChange = () => {
      const visible = document.visibilityState !== "hidden";
      setPageVisible(visible);
      if (visible) void checkHealth();
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [checkHealth]);

  useEffect(() => {
    if (!pageVisible) {
      if (pingTimerRef.current) {
        clearInterval(pingTimerRef.current);
        pingTimerRef.current = null;
      }
      return;
    }

    void checkHealth();
    pingTimerRef.current = setInterval(() => void checkHealth(), 30000);
    return () => {
      if (pingTimerRef.current) {
        clearInterval(pingTimerRef.current);
        pingTimerRef.current = null;
      }
    };
  }, [checkHealth, pageVisible]);

  // --- Emit to listeners ---
  const emit = useCallback((msg: SSEMessage) => {
    listenersRef.current.forEach((fn) => fn(msg));
  }, []);

  // --- Abort / Interrupt: kill all in-flight streams immediately ---
  const abort = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setConnectionState("connected");
  }, []);

  // --- Send a boardroom message and stream the SSE response ---
  const send = useCallback(
    async (data: {
      type: string;
      sessionId: number;
      content: string;
      targetAgentSlugs?: string[];
      meetingMode?: "standard" | "roundtable";
      attachmentFileId?: number;
      attachmentFileName?: string;
      userId?: number;
    }): Promise<boolean> => {
      if (data.type === "ping") {
        // Just do a health check
        return checkHealth();
      }

      if (data.type !== "boardroom_message") return false;

      // Abort any existing stream
      if (abortRef.current) {
        abortRef.current.abort();
      }

      const controller = new AbortController();
      abortRef.current = controller;

      setConnectionState("streaming");

      try {
        const response = await fetch("/api/boardroom/stream", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sessionId: data.sessionId,
            content: data.content,
            targetAgentSlugs: data.targetAgentSlugs,
            meetingMode: data.meetingMode,
            attachmentFileId: data.attachmentFileId,
            attachmentFileName: data.attachmentFileName,
          }),
          signal: controller.signal,
          credentials: "include", // Send cookies for auth
        });

        if (!response.ok) {
          const errText = await response.text();
          emit({ type: "error", message: `Server error: ${response.status} ${errText}` });
          setConnectionState("connected");
          return false;
        }

        const reader = response.body?.getReader();
        if (!reader) {
          emit({ type: "error", message: "No response body" });
          setConnectionState("connected");
          return false;
        }

        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });

          // Parse SSE events from buffer
          const parts = buffer.split("\n\n");
          buffer = parts.pop() ?? "";

          for (const part of parts) {
            const lines = part.split("\n");
            let eventType = "";
            let eventData = "";

            for (const line of lines) {
              if (line.startsWith("event: ")) {
                eventType = line.slice(7).trim();
              } else if (line.startsWith("data: ")) {
                eventData = line.slice(6);
              }
            }

            if (eventType && eventData) {
              try {
                const parsed = JSON.parse(eventData);
                emit({ type: eventType, ...parsed } as SSEMessage);
              } catch {
                // Skip malformed events
              }
            }
          }
        }
      } catch (err: unknown) {
        if (err instanceof Error && err.name === "AbortError") {
          // User cancelled or interrupt — that's fine
        } else {
          console.error("[SSE] Stream error:", err);
          emit({ type: "error", message: "Connection lost during streaming" });
        }
        abortRef.current = null;
        setConnectionState("connected");
        return false;
      }

      abortRef.current = null;
      setConnectionState("connected");
      return true;
    },
    [checkHealth, emit]
  );

  // --- Subscribe to events ---
  const subscribe = useCallback((fn: (msg: SSEMessage) => void) => {
    listenersRef.current.add(fn);
    return () => {
      listenersRef.current.delete(fn);
    };
  }, []);

  // --- Cleanup on unmount ---
  useEffect(() => {
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, []);

  return {
    connectionState: connectionState as ConnectionState,
    send,
    subscribe,
    abort,
  };
}
