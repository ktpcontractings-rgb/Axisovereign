import { useCallback, useEffect, useRef, useState } from "react";

export type SSEMessage =
  | { type: "agents_responding"; agents: { slug: string; name: string; color: string | null }[] }
  | { type: "agent_stream_start"; agentSlug: string; agentName: string; agentColor: string | null }
  | { type: "agent_stream_chunk"; agentSlug: string; chunk: string }
  | { type: "agent_stream_end"; agentSlug: string; agentName: string }
  | { type: "agent_referral"; fromAgentSlug: string; fromAgentName: string; referrals: { referredSlug: string; referredName: string; referredDivision: string }[] }
  | { type: "smart_routing"; suggestedAgents: { slug: string; name: string; domains: string[] }[] }
  | { type: "all_agents_complete" }
  | { type: "error"; message: string };

type ConnectionState = "connecting" | "connected" | "disconnected" | "streaming" | "error";

export function useBoardroomSSE() {
  const [connectionState, setConnectionState] = useState<ConnectionState>("connecting");
  const listenersRef = useRef(new Set<(message: SSEMessage) => void>());
  const abortRef = useRef<AbortController | null>(null);

  const emit = useCallback((message: SSEMessage) => {
    listenersRef.current.forEach(listener => listener(message));
  }, []);

  const checkHealth = useCallback(async () => {
    try {
      const response = await fetch("/api/boardroom/ping");
      setConnectionState(response.ok ? "connected" : "disconnected");
    } catch {
      setConnectionState("disconnected");
    }
  }, []);

  useEffect(() => {
    void checkHealth();
    const timer = window.setInterval(() => void checkHealth(), 30_000);
    return () => window.clearInterval(timer);
  }, [checkHealth]);

  const abort = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setConnectionState("connected");
  }, []);

  const send = useCallback(async (input: { sessionId: number; content: string; targetAgentSlugs?: string[] }) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setConnectionState("streaming");
    try {
      const response = await fetch("/api/boardroom/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(input),
        signal: controller.signal,
      });
      if (!response.ok || !response.body) {
        emit({ type: "error", message: `Boardroom stream unavailable (${response.status}).` });
        return;
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split("\n\n");
        buffer = parts.pop() ?? "";
        for (const part of parts) {
          let eventType = "";
          let eventData = "";
          for (const line of part.split("\n")) {
            if (line.startsWith("event: ")) eventType = line.slice(7).trim();
            if (line.startsWith("data: ")) eventData = line.slice(6);
          }
          if (!eventType || !eventData) continue;
          try { emit({ type: eventType, ...JSON.parse(eventData) } as SSEMessage); } catch { /* ignore malformed event */ }
        }
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) emit({ type: "error", message: "Boardroom stream connection lost." });
    } finally {
      abortRef.current = null;
      setConnectionState("connected");
    }
  }, [emit]);

  const subscribe = useCallback((listener: (message: SSEMessage) => void) => {
    listenersRef.current.add(listener);
    return () => listenersRef.current.delete(listener);
  }, []);

  useEffect(() => () => abortRef.current?.abort(), []);
  return { connectionState, send, subscribe, abort };
}
