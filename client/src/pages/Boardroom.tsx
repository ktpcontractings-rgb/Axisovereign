import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { stripReferralTags } from "@shared/originalCrossReferral";
import { extractMentionedSlugs } from "@shared/originalMentions";
import { MentionAutocomplete } from "@/components/MentionAutocomplete";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Shield, Send, Crown, Loader2, Users, Wifi, WifiOff,
  Zap, UserPlus, ArrowRight, Sparkles, GitBranch, Globe,
  Volume2, VolumeX, Mic, MicOff, Keyboard, Archive, Plus, Hash, RotateCw,
  Clock, ChevronDown, ChevronUp, FileText, Lock, Paperclip, X,
  Microscope, Scale, AlertTriangle, Lightbulb, Settings2, MessageSquare, Radio, Copy, Check,
} from "lucide-react";
import { FileManager } from "@/components/FileManager";
import { useState, useRef, useEffect, useMemo, useCallback } from "react";
import { Streamdown } from "streamdown";
import { useBoardroomSSE, type SSEMessage } from "@/hooks/useOriginalBoardroomSSE";
import { useBoardroomSocket } from "@/hooks/useBoardroomSocket";
import { useLiveMeeting } from "@/hooks/useLiveMeeting";
import { isInterruptCommand } from "@shared/originalInterruptDetection";
import { useElevenLabsVoice } from "@/hooks/useElevenLabsVoice";
import { AGENT_VOICE_PROFILES } from "@/hooks/useVoiceSynthesis";
import { useVoiceInput } from "@/hooks/useVoiceInput";
import { compactAgentLabel } from "@shared/agentPresentation";

const BOARDROOM_LEADER_SLUGS = ["sigma", "archimedes", "cassandra-voss", "elena-vasquez", "sarah-mitchell"];

/* --- Types ---------------------------------------------------------------- */
type MessageItem = {
  id: number;
  role: string;
  content: string;
  agentId?: number | null;
  attachmentFileId?: number | null;
  attachmentFileName?: string | null;
  createdAt: Date;
};

type StreamingAgent = {
  slug: string;
  name: string;
  color: string | null;
  content: string;
  isStreaming: boolean;
  isComplete: boolean;
};

type LiveTranscriptEntry = {
  id: string;
  slug: string;
  name: string;
  color: string | null;
  content: string;
  isComplete: boolean;
  timestamp: number;
};

function formatPreciseTimestamp(timestamp: number) {
  const date = new Date(timestamp);
  const pad = (value: number, width = 2) => String(value).padStart(width, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}.${pad(date.getMilliseconds(), 3)}`;
}

type ReferralBanner = {
  id: string;
  fromAgentSlug: string;
  fromAgentName: string;
  referrals: { slug: string; name: string; division: string }[];
  timestamp: number;
  dismissed: boolean;
  summoned: boolean;
};

type SmartRoutingInfo = {
  suggestedAgents: { slug: string; name: string; domains: string[] }[];
  timestamp: number;
};

type LiveRoomEvent = {
  id: string;
  timestamp: number;
  kind: "turn" | "agent" | "handoff" | "system" | "error";
  label: string;
  detail: string;
  agentSlug?: string;
  agentName?: string;
  color?: string | null;
};

type HandoffSummary = {
  id: number;
  fromAgentSlug: string;
  toAgentSlug: string;
  collaborationType: string;
  objective: string;
  status: string;
  handoffHash: string;
  createdAt: Date;
  updatedAt: Date;
  retry?: { attempts: number; maxAttempts: number; nextRetryAt: Date | string | null } | null;
};

type TranscriptRecord = {
  id: number;
  sessionId: number;
  title: string;
  messageCount: number;
  agentsSummoned: unknown;
  transcriptHash: string;
  previousTranscriptHash: string | null;
  storageUrl: string | null;
  objectAvailability: "managed" | "authorization_required" | "unavailable";
  duration: number | null;
  archivedAt: Date;
};

type SocketEventRecord = {
  id: number;
  eventType: string;
  label: string;
  detail: string;
  agentSlug: string | null;
  relatedHandoffId: number | null;
  evidenceRef: string | null;
  createdAt: Date;
};

type GateProgress = {
  id: "G0" | "G1" | "G2" | "G3" | "G4";
  name: string;
  status: "recorded" | "active" | "blocked" | "failed";
  detail: string;
};

const CONTROLLED_LATTICE_GATES: GateProgress[] = [
  { id: "G0", name: "Review decision", status: "recorded", detail: "Kael’s bounded decision is recorded; this is not professional sign-off." },
  { id: "G1", name: "Authoritative source / v0.2", status: "active", detail: "Repair study required; no authoritative parametric source recovered." },
  { id: "G2", name: "Independent topology QA", status: "failed", detail: "Okafor: FAIL — open, non-watertight surface; Tensor is not authorized to start FEA." },
  { id: "G3", name: "Materials and solver inputs", status: "blocked", detail: "Blocked until G2 passes and the volume mesh is accepted." },
  { id: "G4", name: "Three-level convergence", status: "blocked", detail: "Blocked until G3 produces a solver-ready deck and controlled outputs." },
];

type HandoffDetail = {
  handoff: Omit<HandoffSummary, "retry"> & { sourceRef: string | null };
  relatedEvents: SocketEventRecord[];
  reviewHistory: Array<{ id: number; fromAgentSlug: string; toAgentSlug: string; status: string; handoffHash: string; sourceRef: string | null; createdAt: Date; updatedAt: Date }>;
};

type AgentDirectoryEntry = {
  slug: string;
  name: string;
  title: string;
  division: string;
  specialty: string;
  avatarColor: string;
  sortOrder: number;
};

/* --- Agent Avatar --------------------------------------------------------- */
function AgentAvatar({ slug, color, isSpeaking }: { slug?: string; color?: string; isSpeaking?: boolean }) {
  const bg = color ?? "#666";
  return (
    <div
      className={`h-7 w-7 rounded-md flex items-center justify-center text-[10px] font-bold shrink-0 relative transition-all duration-200 ${isSpeaking ? "ring-2 ring-primary ring-offset-2 ring-offset-background scale-110 animate-pulse" : ""}`}
      style={{
        backgroundColor: `${bg}15`,
        color: bg,
        border: `1px solid ${bg}30`,
        boxShadow: isSpeaking ? `0 0 18px ${bg}80` : undefined,
      }}
    >
      {slug === "sigma" ? (
        <Crown className="h-3.5 w-3.5" />
      ) : slug === "archimedes" ? (
        <Shield className="h-3.5 w-3.5" />
      ) : slug === "cassandra-voss" ? (
        <Globe className="h-3.5 w-3.5" />
      ) : slug === "dr-elena-vasquez" ? (
        <Microscope className="h-3.5 w-3.5" />
      ) : slug === "adaeze-okonkwo" ? (
        <Scale className="h-3.5 w-3.5" />
      ) : slug === "lattice-engineer" ? (
        <GitBranch className="h-3.5 w-3.5" />
      ) : (
        (slug ?? "U").charAt(0).toUpperCase()
      )}
      {isSpeaking && (
        <div className="absolute -bottom-1 -right-1 h-3.5 w-3.5 rounded-full bg-primary flex items-center justify-center">
          <Volume2 className="h-2 w-2 text-primary-foreground animate-pulse" />
        </div>
      )}
    </div>
  );
}

/* --- Parse Agent Name ----------------------------------------------------- */
function parseAgentFromContent(content: string): { agentName: string | null; cleanContent: string } {
  const match = content.match(/^\[([^\]]+)\]:\s*/);
  if (match) {
    return { agentName: match[1], cleanContent: stripReferralTags(content.replace(match[0], "")) };
  }
  return { agentName: null, cleanContent: stripReferralTags(content) };
}

/* --- Referral Banner Component ------------------------------------------- */
function ReferralBannerCard({
  banner,
  agentDefinitions,
  onSummon,
  onDismiss,
}: {
  banner: ReferralBanner;
  agentDefinitions: AgentDirectoryEntry[];
  onSummon: (slugs: string[]) => void;
  onDismiss: (id: string) => void;
}) {
  if (banner.dismissed) return null;

  const fromDef = agentDefinitions.find((d) => d.slug === banner.fromAgentSlug);

  return (
    <div className="mx-2 rounded-lg border border-amber-500/30 bg-amber-500/5 px-4 py-3 animate-in fade-in slide-in-from-top-2 duration-300">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <Sparkles className="h-4 w-4 text-amber-400 shrink-0" />
          <div className="min-w-0">
            <p className="text-xs font-mono text-amber-300">
              <span style={{ color: fromDef?.avatarColor ?? "#888" }} className="font-bold">
                {banner.fromAgentName}
              </span>{" "}
              recommends summoning:
            </p>
            <div className="flex items-center gap-1.5 mt-1 flex-wrap">
              {banner.referrals.map((ref) => {
                const refDef = agentDefinitions.find((d) => d.slug === ref.slug);
                return (
                  <Badge
                    key={ref.slug}
                    variant="outline"
                    className="text-[10px] font-mono py-0.5 px-2"
                    style={{
                      borderColor: `${refDef?.avatarColor ?? "#888"}50`,
                      color: refDef?.avatarColor ?? "#888",
                      backgroundColor: `${refDef?.avatarColor ?? "#888"}10`,
                    }}
                  >
                    {ref.name}
                    <span className="ml-1 opacity-50 text-[8px]">{(ref.division || "unknown").toUpperCase()}</span>
                  </Badge>
                );
              })}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {!banner.summoned ? (
            <Button
              size="sm"
              onClick={() => onSummon(banner.referrals.map((r) => r.slug))}
              className="h-7 text-[10px] font-mono bg-amber-500/20 text-amber-300 border border-amber-500/30 hover:bg-amber-500/30"
              variant="outline"
            >
              <UserPlus className="h-3 w-3 mr-1" />
              SUMMON
            </Button>
          ) : (
            <Badge className="text-[10px] font-mono bg-green-500/20 text-green-400 border-green-500/30">
              SUMMONED
            </Badge>
          )}
          <button
            onClick={() => onDismiss(banner.id)}
            className="text-muted-foreground/40 hover:text-muted-foreground text-xs"
          >
            ✕
          </button>
        </div>
      </div>
    </div>
  );
}

/* --- Smart Routing Indicator --------------------------------------------- */
function SmartRoutingIndicator({ info }: { info: SmartRoutingInfo }) {
  return (
    <div className="mx-2 rounded-lg border border-primary/20 bg-primary/5 px-4 py-2 animate-in fade-in duration-200">
      <div className="flex items-center gap-2">
        <ArrowRight className="h-3.5 w-3.5 text-primary shrink-0" />
        <p className="text-[10px] font-mono text-primary/80">
          SMART ROUTING — Auto-detected relevant agents:{" "}
          {info.suggestedAgents.map((a, i) => (
            <span key={a.slug}>
              {i > 0 && ", "}
              <span className="font-bold text-primary">{a.name}</span>
              <span className="opacity-50"> ({a.domains.join(", ")})</span>
            </span>
          ))}
        </p>
      </div>
    </div>
  );
}

function CollaborationHandoffPanel({ handoffs, isLoading, onRetry, onSelect, retryingId, retryError }: { handoffs: HandoffSummary[]; isLoading: boolean; onRetry: (handoffId: number) => void; onSelect: (handoffId: number) => void; retryingId: number | null; retryError: string | null }) {
  const [, setClock] = useState(() => Date.now());
  useEffect(() => {
    if (!handoffs.some((handoff) => handoff.retry?.nextRetryAt)) return;
    const timer = window.setInterval(() => setClock(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [handoffs]);
  if (isLoading || handoffs.length === 0) return null;
  return (
    <div className="mx-2 rounded-lg border border-cyan-500/20 bg-cyan-500/[0.04] px-4 py-3 animate-in fade-in duration-200">
      <div className="flex items-center gap-2 mb-2">
        <GitBranch className="h-3.5 w-3.5 text-cyan-300" />
        <p className="text-[10px] font-mono font-bold tracking-wider text-cyan-200">COLLABORATION HANDOFFS</p>
        <span className="text-[9px] font-mono text-muted-foreground/50">owner-scoped metadata only</span>
      </div>
      <div className="space-y-1.5">
        {handoffs.slice(0, 4).map((handoff) => (
          <div id={`handoff-${handoff.id}`} key={handoff.id} className="flex items-start gap-2 text-[10px] font-mono text-muted-foreground/80">
            <span className="text-cyan-300 shrink-0">{handoff.fromAgentSlug || "unknown"} → {handoff.toAgentSlug || "unknown"}</span>
            <span className="text-muted-foreground/50">[{handoff.collaborationType || "handoff"}/{handoff.status || "unknown"}]</span>
            <span className="min-w-0 flex-1 truncate">{handoff.objective || "No objective recorded"}</span>
            <button type="button" onClick={() => onSelect(handoff.id)} className="shrink-0 text-cyan-300/70 hover:text-cyan-200" title="Open handoff detail">details</button>
            <a href={`#evidence-${handoff.id}`} className="shrink-0 text-cyan-300/70 hover:text-cyan-200" title="Open linked evidence reference">evidence</a>
            {handoff.status === "blocked" && handoff.retry ? (() => {
              const retryAt = handoff.retry.nextRetryAt ? new Date(handoff.retry.nextRetryAt).getTime() : 0;
              const remainingSeconds = Math.max(0, Math.ceil((retryAt - Date.now()) / 1000));
              const exhausted = handoff.retry.attempts >= handoff.retry.maxAttempts;
              return <button type="button" className="inline-flex shrink-0 items-center gap-1 rounded border border-cyan-400/30 px-1.5 py-0.5 text-[9px] text-cyan-200 transition-colors hover:bg-cyan-400/10 disabled:cursor-not-allowed disabled:opacity-40" disabled={retryingId === handoff.id || remainingSeconds > 0 || exhausted} onClick={() => onRetry(handoff.id)} title={exhausted ? "Retry limit reached" : remainingSeconds > 0 ? `Retry available in ${remainingSeconds}s` : "Retry this blocked handoff"}>
                <RotateCw className={`h-2.5 w-2.5 ${retryingId === handoff.id ? "animate-spin" : ""}`} />
                {retryingId === handoff.id ? "Retrying" : exhausted ? "Limit" : remainingSeconds > 0 ? `${remainingSeconds}s` : `Retry ${handoff.retry.attempts}/3`}
              </button>;
            })() : null}
          </div>
        ))}
      </div>
      {retryError ? <p role="alert" className="mt-2 text-[9px] font-mono text-rose-300">{retryError}</p> : null}
      {handoffs.some((handoff) => handoff.status === "blocked") ? <p className="mt-2 text-[9px] font-mono text-muted-foreground/50">Retries create a new immutable attempt, use exponential backoff, and never rewrite completed handoffs.</p> : null}
      <p className="mt-2 text-[9px] font-mono text-muted-foreground/40">Packet contents and Dynamic Root material remain withheld.</p>
    </div>
  );
}

function HandoffDetailDrawer({ detail, isLoading, error, onClose }: { detail?: HandoffDetail; isLoading: boolean; error?: string; onClose: () => void }) {
  return <div className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-cyan-500/30 bg-background/95 shadow-2xl backdrop-blur-md" role="dialog" aria-label="Handoff detail" aria-modal="true">
    <div className="flex items-center justify-between border-b border-border/40 px-4 py-3"><div><p className="text-[10px] font-mono font-bold tracking-wider text-cyan-200">HANDOFF DETAIL</p><p className="text-[9px] font-mono text-muted-foreground/60">Evidence metadata and review history</p></div><button type="button" onClick={onClose} className="rounded px-2 py-1 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Close handoff detail">✕</button></div>
    {isLoading ? <div className="p-4 text-xs font-mono text-muted-foreground">Loading handoff record…</div> : error ? <div className="p-4 text-xs font-mono text-rose-300">{error}</div> : detail ? <div className="flex-1 space-y-4 overflow-y-auto p-4">
      <div className="rounded border border-border/40 bg-card/30 p-3"><div className="flex items-center justify-between gap-2"><span className="text-sm font-semibold text-foreground">{detail.handoff.fromAgentSlug} → {detail.handoff.toAgentSlug}</span><Badge variant="outline" className="text-[9px]">{detail.handoff.status}</Badge></div><p className="mt-2 text-xs text-muted-foreground">{detail.handoff.objective}</p><dl className="mt-3 grid grid-cols-2 gap-2 text-[9px] font-mono"><div><dt className="text-muted-foreground/50">HANDOFF HASH</dt><dd className="break-all text-cyan-200">{detail.handoff.handoffHash}</dd></div><div><dt className="text-muted-foreground/50">TYPE</dt><dd>{detail.handoff.collaborationType}</dd></div><div><dt className="text-muted-foreground/50">CREATED</dt><dd>{new Date(detail.handoff.createdAt).toLocaleString()}</dd></div><div><dt className="text-muted-foreground/50">SOURCE REF</dt><dd className="break-all">{detail.handoff.sourceRef ?? "none"}</dd></div></dl></div>
      <section><h3 className="mb-2 text-[10px] font-mono font-bold tracking-wider text-violet-200">LINKED EVIDENCE EVENTS</h3><div className="space-y-1">{detail.relatedEvents.length ? detail.relatedEvents.map(event => <div key={event.id} className="rounded border border-border/30 p-2 text-[10px] font-mono"><div className="flex justify-between gap-2"><span className="text-violet-200">{event.label}</span><span className="text-muted-foreground/50">{new Date(event.createdAt).toLocaleString()}</span></div><p className="mt-1 text-muted-foreground">{event.detail}</p>{event.evidenceRef ? <p className="mt-1 break-all text-cyan-300/70">ref: {event.evidenceRef}</p> : null}</div>) : <p className="text-xs text-muted-foreground/60">No linked lifecycle events recorded.</p>}</div></section>
      <section><h3 className="mb-2 text-[10px] font-mono font-bold tracking-wider text-amber-200">REVIEW HISTORY</h3><div className="space-y-1">{detail.reviewHistory.map(review => <div key={review.id} className="flex items-center justify-between gap-2 rounded border border-border/30 p-2 text-[10px] font-mono"><span>{review.fromAgentSlug} → {review.toAgentSlug}</span><Badge variant="outline" className="text-[9px]">{review.status}</Badge><span className="text-muted-foreground/50">{new Date(review.updatedAt).toLocaleString()}</span></div>)}</div></section>
    </div> : null}
  </div>;
}

function AgentPresencePanel({ agents, presence, selectedAgents, streamingAgents, connected }: { agents: AgentDirectoryEntry[]; presence: Array<{ agentSlug: string; status: string; lastSeenAt: Date }>; selectedAgents: string[]; streamingAgents: Map<string, StreamingAgent>; connected: boolean }) {
  if (agents.length === 0) return null;
  return <section className="mx-2 rounded-lg border border-border/30 bg-card/20 px-3 py-2" aria-label="Agent presence">
    <div className="mb-2 flex items-center gap-2 text-[10px] font-mono font-bold tracking-wider text-muted-foreground"><Users className="h-3 w-3" /> AGENT PRESENCE <span className="ml-auto text-[9px] font-normal text-muted-foreground/50">{connected ? "room connected" : "room disconnected"}</span></div>
    <div className="flex flex-wrap gap-1.5">
      {agents.map((agent) => {
        const persisted = presence.find(item => item.agentSlug === agent.slug);
        const fresh = persisted && Date.now() - new Date(persisted.lastSeenAt).getTime() < 30_000;
        const status = streamingAgents.has(agent.slug) ? "busy" : fresh ? persisted.status : selectedAgents.includes(agent.slug) && connected ? "waiting" : "offline";
        const color = status === "busy" ? "bg-amber-400" : status === "waiting" ? "bg-cyan-400" : status === "idle" ? "bg-emerald-400" : "bg-zinc-500";
        return <span key={agent.slug} className="inline-flex items-center gap-1 rounded border border-border/30 px-1.5 py-0.5 text-[9px] font-mono text-muted-foreground" title={`${agent.name}: ${status}`}><span className={`h-1.5 w-1.5 rounded-full ${color} ${status === "busy" ? "animate-pulse" : ""}`} />{agent.name.split(" ")[0]}<span className="text-muted-foreground/40">{status}</span></span>;
      })}
    </div>
  </section>;
}

function SocketEventHistoryPanel({ events, isLoading, agentFilter, eventTypeFilter, fromFilter, toFilter, onAgentFilter, onEventTypeFilter, onFromFilter, onToFilter, onClear }: { events: SocketEventRecord[]; isLoading: boolean; agentFilter: string; eventTypeFilter: string; fromFilter: string; toFilter: string; onAgentFilter: (value: string) => void; onEventTypeFilter: (value: string) => void; onFromFilter: (value: string) => void; onToFilter: (value: string) => void; onClear: () => void }) {
  if (isLoading) return null;
  return <section className="mx-2 rounded-lg border border-violet-500/20 bg-violet-500/[0.035] px-3 py-2" aria-label="Persistent Boardroom event history">
    <div className="mb-2 flex items-center gap-2 text-[10px] font-mono font-bold tracking-wider text-violet-200"><Clock className="h-3 w-3" /> SOCKET EVENT HISTORY <span className="text-[9px] font-normal text-muted-foreground/50">persisted lifecycle events · newest first</span></div>
    <div className="mb-2 flex flex-wrap gap-1.5"><input value={agentFilter} onChange={event => onAgentFilter(event.target.value)} placeholder="agent slug" className="h-6 w-28 rounded border border-border/40 bg-background/50 px-2 text-[9px] font-mono" /><input value={eventTypeFilter} onChange={event => onEventTypeFilter(event.target.value)} placeholder="event type" className="h-6 w-28 rounded border border-border/40 bg-background/50 px-2 text-[9px] font-mono" /><input type="date" value={fromFilter} onChange={event => onFromFilter(event.target.value)} className="h-6 rounded border border-border/40 bg-background/50 px-1 text-[9px] font-mono" /><input type="date" value={toFilter} onChange={event => onToFilter(event.target.value)} className="h-6 rounded border border-border/40 bg-background/50 px-1 text-[9px] font-mono" /><button type="button" onClick={onClear} className="h-6 rounded border border-border/40 px-2 text-[9px] font-mono text-muted-foreground hover:text-foreground">clear</button></div>
    <div className="max-h-36 space-y-1 overflow-y-auto">
      {events.length ? events.slice(0, 12).map((event) => <div key={event.id} id={`evidence-${event.relatedHandoffId ?? event.id}`} className="flex items-start gap-2 text-[9px] font-mono"><span className="shrink-0 text-violet-300">{event.label}</span><span className="min-w-0 flex-1 truncate text-muted-foreground/75">{event.detail}</span><span className="shrink-0 text-muted-foreground/40">{new Date(event.createdAt).toLocaleTimeString()}</span></div>) : <p className="text-[10px] font-mono text-muted-foreground/60">No persisted events match these filters.</p>}
    </div>
  </section>;
}

/* --- Streaming Agent Card ------------------------------------------------- */
function StreamingAgentCard({
  agent,
  agentDefinitions,
  isSpeaking,
  voiceEnabled,
  onToggleVoice,
}: {
  agent: StreamingAgent;
  agentDefinitions: AgentDirectoryEntry[];
  isSpeaking: boolean;
  voiceEnabled: boolean;
  onToggleVoice: (slug: string) => void;
}) {
  const agentDef = agentDefinitions.find((d) => d.slug === agent.slug);
  const hasVoiceProfile = AGENT_VOICE_PROFILES.some((p) => p.slug === agent.slug);

  return (
    <div className="flex gap-3">
      <AgentAvatar slug={agent.slug} color={agent.color ?? undefined} isSpeaking={isSpeaking} />
      <div className="max-w-[85%] md:max-w-[75%] rounded-lg px-3 md:px-4 py-2.5 md:py-3 bg-card border border-border/50 text-foreground overflow-hidden">
        <div className="flex items-center gap-2 mb-1.5">
          <span className="text-xs font-bold" style={{ color: agent.color ?? "#888" }}>
            {agent.name}
          </span>
          {agentDef && (
            <Badge
              variant="outline"
              className="text-[8px] font-mono py-0 h-4"
              style={{ borderColor: `${agent.color}30`, color: agent.color ?? undefined }}
            >
              {agentDef.title.split(" ")[0]}
            </Badge>
          )}
          {agent.isStreaming && (
            <span className="flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />
              <span className="text-[8px] font-mono text-primary">STREAMING</span>
            </span>
          )}
          {isSpeaking && (
            <span className="flex items-center gap-1">
              <Volume2 className="h-3 w-3 text-primary animate-pulse" />
              <span className="text-[8px] font-mono text-primary">SPEAKING</span>
            </span>
          )}
          {hasVoiceProfile && (
            <button
              onClick={() => onToggleVoice(agent.slug)}
              className={`ml-auto p-0.5 rounded transition-colors ${
                voiceEnabled
                  ? "text-primary hover:text-primary/80"
                  : "text-muted-foreground/30 hover:text-muted-foreground/60"
              }`}
              title={voiceEnabled ? `Mute ${agent.name}` : `Unmute ${agent.name}`}
            >
              {voiceEnabled ? <Volume2 className="h-3 w-3" /> : <VolumeX className="h-3 w-3" />}
            </button>
          )}
        </div>
        <div className="text-xs md:text-sm leading-relaxed break-words overflow-wrap-anywhere">
          {agent.content ? (
            <Streamdown>{stripReferralTags(agent.content)}</Streamdown>
          ) : (
            <span className="text-muted-foreground/50 text-xs font-mono flex items-center gap-1">
              <Loader2 className="h-3 w-3 animate-spin" />
              Formulating response...
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

/* --- Live Meeting Transcript ---------------------------------------------- */
function LiveTranscriptPanel({
  entries,
  activeSpeaker,
  agentDefinitions,
  copiedEntryId,
  onCopy,
}: {
  entries: LiveTranscriptEntry[];
  activeSpeaker: string | null;
  agentDefinitions: AgentDirectoryEntry[];
  copiedEntryId: string | null;
  onCopy: (entry: LiveTranscriptEntry) => void;
}) {
  if (entries.length === 0) return null;

  return (
    <section className="mx-2 rounded-xl border border-primary/20 bg-primary/[0.035] overflow-hidden" aria-label="Live meeting transcript">
      <div className="flex items-center justify-between gap-3 border-b border-primary/10 px-3 py-2.5">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-3.5 w-3.5 text-primary" />
          <span className="text-[10px] font-mono font-bold tracking-[0.16em] text-primary">LIVE MEETING TRANSCRIPT</span>
          <span className="rounded-full border border-primary/20 px-1.5 py-0.5 text-[8px] font-mono text-primary/70">{entries.length} TURNS</span>
        </div>
        {activeSpeaker ? (
          <span className="flex items-center gap-1.5 text-[9px] font-mono text-primary">
            <Radio className="h-3 w-3 animate-pulse" />
            {agentDefinitions.find((agent) => agent.slug === activeSpeaker)?.name ?? "Agent"} SPEAKING
          </span>
        ) : (
          <span className="text-[9px] font-mono text-muted-foreground/60">ROOM LISTENING</span>
        )}
      </div>
      <div className="max-h-72 space-y-2 overflow-y-auto p-3" aria-live="polite">
        {entries.map((entry) => {
          const isActive = activeSpeaker === entry.slug;
          const color = entry.color ?? agentDefinitions.find((agent) => agent.slug === entry.slug)?.avatarColor ?? "#888";
          return (
            <div
              key={entry.id}
              className={`flex gap-2.5 rounded-lg border px-2.5 py-2 transition-all duration-200 ${isActive ? "border-primary/40 bg-primary/[0.08] shadow-[0_0_18px_rgba(34,197,94,0.08)]" : "border-border/30 bg-background/20"}`}
            >
              <AgentAvatar slug={entry.slug} color={color} isSpeaking={isActive} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold" style={{ color }}>{entry.name}</span>
                  {isActive && <span className="flex items-center gap-1 text-[8px] font-mono text-primary"><span className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />LIVE</span>}
                  {!entry.isComplete && !isActive && <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />}
                  <span className="ml-auto shrink-0 text-[9px] font-mono tabular-nums text-muted-foreground/60" title="Local transcript timestamp">
                    {formatPreciseTimestamp(entry.timestamp)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onCopy(entry)}
                    className="shrink-0 rounded p-1 text-muted-foreground/60 transition-colors hover:bg-primary/10 hover:text-primary focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary"
                    aria-label={`Copy ${entry.name} transcript message`}
                    title="Copy transcript message"
                  >
                    {copiedEntryId === entry.id ? <Check className="h-3 w-3 text-primary" /> : <Copy className="h-3 w-3" />}
                  </button>
                </div>
                <div className="mt-1 text-[11px] leading-5 text-foreground/85 break-words overflow-wrap-anywhere">
                  {entry.content ? <Streamdown>{stripReferralTags(entry.content)}</Streamdown> : <span className="text-muted-foreground/50">Listening for the response...</span>}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/* --- Connection Status Indicator ------------------------------------------ */
function ConnectionStatus({ state }: { state: string }) {
  const config = {
    connected: { icon: Wifi, color: "text-green-400", label: "LIVE", dot: "bg-green-500" },
    streaming: { icon: Wifi, color: "text-green-400", label: "STREAMING", dot: "bg-green-500" },
    connecting: { icon: Loader2, color: "text-yellow-400", label: "CONNECTING", dot: "bg-yellow-500" },
    disconnected: { icon: WifiOff, color: "text-red-400", label: "OFFLINE", dot: "bg-red-500" },
    error: { icon: WifiOff, color: "text-red-400", label: "ERROR", dot: "bg-red-500" },
  }[state] ?? { icon: WifiOff, color: "text-zinc-400", label: "UNKNOWN", dot: "bg-zinc-500" };

  const Icon = config.icon;

  return (
    <div className="flex items-center gap-2">
      <div className={`h-2 w-2 rounded-full ${config.dot} ${state === "connected" ? "animate-pulse" : ""}`} />
      <Icon className={`h-3.5 w-3.5 ${config.color} ${state === "connecting" ? "animate-spin" : ""}`} />
      <span className={`text-[10px] font-mono ${config.color}`}>{config.label}</span>
    </div>
  );
}

/* --- Voice Control Panel ------------------------------------------------- */
function VoiceControlPanel({
  globalEnabled,
  agentEnabled,
  isSpeaking,
  currentSpeaker,
  voiceUnlocked,
  agentDefinitions,
  onToggleGlobal,
  onToggleAgent,
  onStopAll,
  onUnlockVoice,
}: {
  globalEnabled: boolean;
  agentEnabled: Record<string, boolean>;
  isSpeaking: boolean;
  currentSpeaker: string | null;
  voiceUnlocked: boolean;
  agentDefinitions: AgentDirectoryEntry[];
  onToggleGlobal: () => void;
  onToggleAgent: (slug: string) => void;
  onStopAll: () => void;
  onUnlockVoice: () => void;
}) {
  const speakerDef = currentSpeaker
    ? agentDefinitions.find((d) => d.slug === currentSpeaker)
    : null;

  return (
    <div className="flex items-center gap-2">
      {/* Speaking indicator */}
      {isSpeaking && speakerDef && (
        <div className="flex items-center gap-1.5 mr-1 animate-in fade-in duration-200">
          <div className="flex items-center gap-0.5">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="w-0.5 bg-primary rounded-full animate-pulse"
                style={{
                  height: `${6 + Math.random() * 8}px`,
                  animationDelay: `${i * 0.15}s`,
                  animationDuration: "0.6s",
                }}
              />
            ))}
          </div>
          <span
            className="text-[9px] font-mono font-bold"
            style={{ color: speakerDef.avatarColor }}
          >
            {speakerDef.name.split(" ")[0]}
          </span>
        </div>
      )}

      {/* Per-agent voice toggles for voice-enabled agents */}
      {AGENT_VOICE_PROFILES.map((profile) => {
        const def = agentDefinitions.find((d) => d.slug === profile.slug);
        if (!def) return null;
        const enabled = agentEnabled[profile.slug] !== false;
        return (
          <button
            key={profile.slug}
            onClick={() => onToggleAgent(profile.slug)}
            className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-mono transition-all border ${
              enabled && globalEnabled
                ? "border-primary/30 text-primary bg-primary/5"
                : "border-border/20 text-muted-foreground/30 bg-transparent"
            }`}
            title={`${enabled ? "Mute" : "Unmute"} ${def.name}`}
          >
            {enabled ? <Volume2 className="h-2.5 w-2.5" /> : <VolumeX className="h-2.5 w-2.5" />}
            <span style={{ color: enabled && globalEnabled ? def.avatarColor : undefined }}>
              {def.name.split(" ")[0]}
            </span>
          </button>
        );
      })}

      {/* Stop button when speaking */}
      {isSpeaking && (
        <button
          onClick={onStopAll}
          className="px-1.5 py-0.5 rounded text-[9px] font-mono text-destructive border border-destructive/30 hover:bg-destructive/10 transition-all"
          title="Stop speaking"
        >
          STOP
        </button>
      )}

      {/* Mobile voice unlock button - shown when voice is enabled but not unlocked */}
      {globalEnabled && !voiceUnlocked && (
        <button
          onClick={onUnlockVoice}
          className="px-2 py-1 rounded-md text-[9px] font-mono font-bold text-amber-400 border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 transition-all animate-pulse"
          title="Tap to enable voice on this device"
        >
          TAP TO ENABLE VOICE
        </button>
      )}

      {/* Global voice toggle */}
      <button
        onClick={() => {
          onToggleGlobal();
          // Also unlock voice when toggling on (user gesture)
          if (!globalEnabled) onUnlockVoice();
        }}
        className={`p-1.5 rounded-md transition-all border ${
          globalEnabled
            ? "border-primary/30 bg-primary/10 text-primary hover:bg-primary/20"
            : "border-border/30 bg-transparent text-muted-foreground/40 hover:text-muted-foreground"
        }`}
        title={globalEnabled ? "Disable all voice output" : "Enable voice output"}
      >
        {globalEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
      </button>
    </div>
  );
}

/* --- Transcript Archive Panel -------------------------------------------- */
function TranscriptArchivePanel({
  transcripts,
  isLoading,
}: {
  transcripts: TranscriptRecord[];
  isLoading: boolean;
}) {
  const [expanded, setExpanded] = useState<number | null>(null);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="h-4 w-4 animate-spin text-primary mr-2" />
        <span className="text-xs font-mono text-muted-foreground">Loading archives...</span>
      </div>
    );
  }

  if (transcripts.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-8 text-center">
        <Archive className="h-8 w-8 text-muted-foreground/20 mb-2" />
        <p className="text-xs font-mono text-muted-foreground/60">No archived sessions yet</p>
        <p className="text-[10px] text-muted-foreground/40 mt-1">
          End a session to archive it with SHA-256 verification
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {transcripts.map((t) => {
        const agents = Array.isArray(t.agentsSummoned) ? (t.agentsSummoned as string[]) : [];
        const isExpanded = expanded === t.id;
        const durationStr = t.duration
          ? `${Math.floor(t.duration / 60)}m ${t.duration % 60}s`
          : "N/A";

        return (
          <div
            key={t.id}
            className="rounded-lg border border-border/30 bg-card/50 overflow-hidden transition-all"
          >
            <button
              onClick={() => setExpanded(isExpanded ? null : t.id)}
              className="w-full flex items-center justify-between px-4 py-3 hover:bg-card/80 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <FileText className="h-4 w-4 text-primary/60 shrink-0" />
                <div className="text-left min-w-0">
                  <p className="text-xs font-mono text-foreground truncate">{t.title}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-[10px] text-muted-foreground/60 font-mono">
                      {new Date(t.archivedAt).toLocaleDateString()} {new Date(t.archivedAt).toLocaleTimeString()}
                    </span>
                    <span className="text-[10px] text-muted-foreground/40">
                      {t.messageCount} msgs
                    </span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Badge variant="outline" className="text-[8px] font-mono py-0 h-4 border-primary/20 text-primary/60">
                  <Lock className="h-2 w-2 mr-0.5" />
                  HASHED
                </Badge>
                {isExpanded ? (
                  <ChevronUp className="h-3.5 w-3.5 text-muted-foreground/40" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5 text-muted-foreground/40" />
                )}
              </div>
            </button>

            {isExpanded && (
              <div className="px-4 pb-3 border-t border-border/20 pt-2 space-y-2 animate-in fade-in slide-in-from-top-1 duration-200">
                <div className="grid grid-cols-2 gap-2 text-[10px] font-mono">
                  <div>
                    <span className="text-muted-foreground/50">Duration:</span>{" "}
                    <span className="text-foreground">{durationStr}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground/50">Messages:</span>{" "}
                    <span className="text-foreground">{t.messageCount}</span>
                  </div>
                  <div className="col-span-2">
                    <span className="text-muted-foreground/50">Agents:</span>{" "}
                    <span className="text-foreground">
                      {agents.length > 0 ? agents.join(", ") : "N/A"}
                    </span>
                  </div>
                </div>
                <div className="bg-background/50 rounded px-3 py-2 border border-border/20">
                  <div className="flex items-center gap-1.5 mb-1">
                    <Hash className="h-3 w-3 text-primary/60" />
                    <span className="text-[9px] font-mono text-primary/60">SHA-256 TRANSCRIPT HASH</span>
                  </div>
                  <p className="text-[9px] font-mono text-foreground/80 break-all leading-relaxed">
                    {t.transcriptHash}
                  </p>
                  {t.previousTranscriptHash && (
                    <div className="mt-1.5">
                      <span className="text-[8px] font-mono text-muted-foreground/40">PREV CHAIN: </span>
                      <span className="text-[8px] font-mono text-muted-foreground/50 break-all">
                        {t.previousTranscriptHash.slice(0, 16)}...
                      </span>
                    </div>
                  )}
                </div>
                {t.storageUrl && (
                  <a
                    href={t.storageUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[10px] font-mono text-primary/60 hover:text-primary transition-colors"
                  >
                    <FileText className="h-3 w-3" />
                    Download raw transcript
                  </a>
                )}
                {!t.storageUrl && t.objectAvailability === "authorization_required" && (
                  <div className="rounded border border-primary/15 bg-primary/[0.03] px-3 py-2 text-[9px] font-mono leading-relaxed text-muted-foreground/60">
                    Original archive object is preserved by hash and metadata. Direct object access now requires the historical storage authorization; use the session history above to review the restored dialogue.
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/* --- Main Boardroom Component --------------------------------------------- */
export default function Boardroom() {
  const { user } = useAuth();
  const [showAudioSettings, setShowAudioSettings] = useState(false);
  const [agentRoundtableMode, setAgentRoundtableMode] = useState(() => {
    if (typeof window === "undefined") return true;
    return window.localStorage.getItem("axi-agent-roundtable-mode") !== "off";
  });
  const [liveMeetingNoiseGate, setLiveMeetingNoiseGate] = useState(() => {
    if (typeof window === "undefined") return 0.02;
    const stored = Number(window.localStorage.getItem("axi-live-meeting-noise-gate"));
    return Number.isFinite(stored) && stored >= 0.005 && stored <= 0.08 ? stored : 0.02;
  });
  const [liveMeetingPauseTolerance, setLiveMeetingPauseTolerance] = useState(() => {
    if (typeof window === "undefined") return 2200;
    const stored = Number(window.localStorage.getItem("axi-live-meeting-pause-tolerance"));
    return Number.isFinite(stored) && stored >= 800 && stored <= 4000 ? stored : 2200;
  });
  const [message, setMessage] = useState("");
  const [liveSendError, setLiveSendError] = useState<string | null>(null);
  const [liveAcceptedMessageId, setLiveAcceptedMessageId] = useState<number | null>(null);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [keyboardDictationMode, setKeyboardDictationMode] = useState(false);
  const liveSendPendingRef = useRef(false);
  const liveSessionIdRef = useRef<number | null>(null);
  const [selectedAgents, setSelectedAgents] = useState<string[]>([]);
  const [agentPickerSearch, setAgentPickerSearch] = useState("");
  const initializedRosterRef = useRef(false);
  const greetedSessionRef = useRef<number | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [pageVisible, setPageVisible] = useState(() =>
    typeof document === "undefined" || document.visibilityState !== "hidden"
  );
  const pageWasHiddenRef = useRef(false);
  const [streamingAgents, setStreamingAgents] = useState<Map<string, StreamingAgent>>(new Map());
  const [liveTranscriptEntries, setLiveTranscriptEntries] = useState<LiveTranscriptEntry[]>([]);
  const [liveRoomEvents, setLiveRoomEvents] = useState<LiveRoomEvent[]>([]);
  const [copiedTranscriptEntryId, setCopiedTranscriptEntryId] = useState<string | null>(null);
  const [referralBanners, setReferralBanners] = useState<ReferralBanner[]>([]);
  const [smartRouting, setSmartRouting] = useState<SmartRoutingInfo | null>(null);
  const [showArchive, setShowArchive] = useState(false);
  const [isArchiving, setIsArchiving] = useState(false);
  const [showFileManager, setShowFileManager] = useState(false);
  const [hiveStatusError, setHiveStatusError] = useState<string | null>(null);
  const [handoffRetryError, setHandoffRetryError] = useState<string | null>(null);
  const [retryingHandoffId, setRetryingHandoffId] = useState<number | null>(null);
  const [selectedHandoffId, setSelectedHandoffId] = useState<number | null>(null);
  const [eventAgentFilter, setEventAgentFilter] = useState("");
  const [eventTypeFilter, setEventTypeFilter] = useState("");
  const [eventFromFilter, setEventFromFilter] = useState("");
  const [eventToFilter, setEventToFilter] = useState("");
  const [pendingAttachment, setPendingAttachment] = useState<{ documentId: number; attachmentId: string; fileName: string; sha256Hash: string; processingStatus: "ready" | "failed"; extractionStatus: "pending" | "ready" } | null>(null);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const attachmentInputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const [cursorPosition, setCursorPosition] = useState(0);
  const autoScrollRef = useRef(true);
  const socketEventRefreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const handleVisibilityChange = () => {
      const visible = document.visibilityState !== "hidden";
      if (!visible) pageWasHiddenRef.current = true;
      setPageVisible(visible);
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, []);

  const { connectionState, send, subscribe, abort } = useBoardroomSSE();
  const [voiceState, voiceActions] = useElevenLabsVoice();

  const appendLiveRoomEvent = useCallback((event: Omit<LiveRoomEvent, "id" | "timestamp">) => {
    setLiveRoomEvents((previous) => [
      ...previous,
      {
        ...event,
        id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
        timestamp: Date.now(),
      },
    ].slice(-24));
  }, []);

  // Voice input: microphone → Whisper transcription → fills message input
  const [voiceInputState, voiceInputActions] = useVoiceInput({
    onTranscription: (text) => {
      setMessage((prev) => (prev ? prev + " " + text : text));
      // Auto-focus the input after transcription
      setTimeout(() => inputRef.current?.focus(), 100);
    },
  });

  const agentsQuery = trpc.agent.list.useQuery();
  const hiveWorkersQuery = trpc.hiveWorker.list.useQuery(undefined, { enabled: user?.role === "admin" });
  const resumeHiveMutation = trpc.hiveWorker.resume.useMutation({
    onSuccess: () => {
      setHiveStatusError(null);
      void hiveWorkersQuery.refetch();
    },
    onError: (error) => setHiveStatusError(error.message),
  });
  const sessionMutation = trpc.boardroom.getOrCreateSession.useMutation();
  const archiveMutation = trpc.boardroom.archiveSession.useMutation();
  const newSessionMutation = trpc.boardroom.newSession.useMutation();
  const retryBlockedHandoffMutation = trpc.boardroom.retryBlockedHandoff.useMutation({
    onSuccess: async () => {
      setRetryingHandoffId(null);
      setHandoffRetryError(null);
      await handoffsQuery.refetch();
    },
    onError: (error) => {
      setRetryingHandoffId(null);
      setHandoffRetryError(error.message);
    },
  });
  const transcriptsQuery = trpc.boardroom.transcripts.useQuery(undefined, {
    enabled: showArchive,
  });
  const utils = trpc.useUtils();
  const attachmentUploadMutation = trpc.files.uploadFile.useMutation({
    onSuccess: (data) => {
      setPendingAttachment({ documentId: data.documentId, attachmentId: data.attachmentId, fileName: data.fileName, sha256Hash: data.sha256Hash, processingStatus: data.processingStatus, extractionStatus: data.extractionStatus });
      setAttachmentError(null);
    },
    onError: (error) => setAttachmentError(error.message),
  });

  const [sessionId, setSessionId] = useState<number | null>(null);
  const [sessionContext, setSessionContext] = useState<string>("");
  const { connectionState: socketConnectionState, subscribe: subscribeSocket } = useBoardroomSocket(sessionId, pageVisible);

  // Session persistence: auto-resume previous session
  const getActiveSessionQuery = trpc.session.getActiveSession.useQuery(undefined, {
    enabled: !!user,
  });
  const getContextForPromptQuery = trpc.session.getContextForPrompt.useQuery(
    { sessionId: sessionId! },
    { enabled: !!sessionId }
  );

  const messagesQuery = trpc.boardroom.messages.useQuery(
    { sessionId: sessionId! },
    { enabled: !!sessionId, refetchInterval: isStreaming || !pageVisible ? false : 10000, refetchIntervalInBackground: false }
  );
  const handoffsQuery = trpc.boardroom.handoffs.useQuery(
    { sessionId: sessionId! },
    { enabled: !!sessionId, refetchInterval: isStreaming || !pageVisible ? false : 10000, refetchIntervalInBackground: false }
  );
  const handoffDetailQuery = trpc.boardroom.handoffDetail.useQuery(
    { sessionId: sessionId!, handoffId: selectedHandoffId! },
    { enabled: !!sessionId && !!selectedHandoffId }
  );
  const eventFilterInput = useMemo(() => ({
    sessionId: sessionId!,
    limit: 200,
    agentSlug: eventAgentFilter || undefined,
    eventType: eventTypeFilter || undefined,
    from: eventFromFilter ? new Date(`${eventFromFilter}T00:00:00`) : undefined,
    to: eventToFilter ? new Date(`${eventToFilter}T23:59:59`) : undefined,
  }), [eventAgentFilter, eventFromFilter, eventToFilter, eventTypeFilter, sessionId]);
  const socketEventsQuery = trpc.boardroom.socketEvents.useQuery(
    eventFilterInput,
    { enabled: !!sessionId, refetchInterval: socketConnectionState === "connected" ? false : isStreaming || !pageVisible ? false : 10000, refetchIntervalInBackground: false }
  );
  const presenceQuery = trpc.boardroom.presence.useQuery({ sessionId: sessionId! }, { enabled: !!sessionId, refetchInterval: pageVisible ? 5000 : false, refetchIntervalInBackground: false });

  useEffect(() => {
    if (!sessionId) return;
    const unsubscribe = subscribeSocket((message) => {
      if (message.type !== "room_event" || socketEventRefreshTimerRef.current) return;
      socketEventRefreshTimerRef.current = setTimeout(() => {
        socketEventRefreshTimerRef.current = null;
        void socketEventsQuery.refetch();
      }, 150);
    });
    return () => {
      unsubscribe();
      if (socketEventRefreshTimerRef.current) {
        clearTimeout(socketEventRefreshTimerRef.current);
        socketEventRefreshTimerRef.current = null;
      }
    };
  }, [sessionId, socketEventsQuery.refetch, subscribeSocket]);

  useEffect(() => {
    if (!pageVisible || !pageWasHiddenRef.current || !sessionId) return;
    pageWasHiddenRef.current = false;
    void Promise.all([
      messagesQuery.refetch(),
      handoffsQuery.refetch(),
      socketEventsQuery.refetch(),
      presenceQuery.refetch(),
    ]);
  }, [pageVisible, sessionId]);

  const presenceHeartbeatMutation = trpc.boardroom.presenceHeartbeat.useMutation({ onSuccess: () => void presenceQuery.refetch() });
  const retryBlockedHandoff = useCallback((handoffId: number) => {
    if (!sessionId || retryBlockedHandoffMutation.isPending) return;
    setHandoffRetryError(null);
    setRetryingHandoffId(handoffId);
    retryBlockedHandoffMutation.mutate({ sessionId, handoffId });
  }, [retryBlockedHandoffMutation, sessionId]);

  const agents = agentsQuery.data ?? [];
  const primaryHiveWorker = hiveWorkersQuery.data?.[0];
  const agentDefinitions = useMemo<AgentDirectoryEntry[]>(() => agents
    .filter((agent) => agent.status === "active")
    .map((agent) => ({
      slug: agent.slug,
      name: agent.name,
      title: agent.title,
      division: agent.division,
      specialty: agent.specialty,
      avatarColor: agent.accent,
    sortOrder: agent.sortOrder,
  })), [agents]);

  useEffect(() => {
    if (!pageVisible || !sessionId || selectedAgents.length === 0) return;
    const heartbeat = () => selectedAgents.slice(0, 50).forEach((agentSlug) => {
      const status = streamingAgents.has(agentSlug) ? "busy" : isStreaming ? "waiting" : "online";
      presenceHeartbeatMutation.mutate({ sessionId, agentSlug, status });
    });
    heartbeat();
    const timer = window.setInterval(heartbeat, 10000);
    return () => window.clearInterval(timer);
  }, [isStreaming, pageVisible, presenceHeartbeatMutation, selectedAgents, sessionId, streamingAgents]);

  // All restored identities remain in one room. The five department leaders speak by
  // default while specialists work behind them or speak when directly summoned.
  useEffect(() => {
    if (!initializedRosterRef.current && agentDefinitions.length > 0) {
      setSelectedAgents(BOARDROOM_LEADER_SLUGS.filter((slug) => agentDefinitions.some((agent) => agent.slug === slug)));
      initializedRosterRef.current = true;
    }
  }, [agentDefinitions]);

  // --- Live Meeting Mode: continuous listening with VAD ---
  const handleLiveTranscription = useCallback((text: string) => {
    const normalizedText = text.trim();
    if (!normalizedText) {
      setLiveSendError("Live Meeting produced an empty transcript and did not send it.");
      return;
    }
    if (liveSendPendingRef.current || isStreaming) {
      setLiveSendError("Live Meeting captured speech while the previous Boardroom turn was still active; it was not sent twice.");
      return;
    }

    void (async () => {
      let activeSessionId = liveSessionIdRef.current;
      if (!activeSessionId || !Number.isInteger(activeSessionId) || activeSessionId <= 0) {
        const queriedId = getActiveSessionQuery.data?.session?.id;
        if (queriedId && Number.isInteger(queriedId) && queriedId > 0) {
          activeSessionId = queriedId;
        } else {
          try {
            const readySession = await sessionMutation.mutateAsync();
            activeSessionId = readySession?.id ?? null;
          } catch (error) {
            setLiveSendError(`Live Meeting could not prepare a Boardroom session: ${error instanceof Error ? error.message : "unknown error"}`);
            return;
          }
        }
      }
      if (!activeSessionId || !Number.isInteger(activeSessionId) || activeSessionId <= 0) {
        setLiveSendError("Live Meeting captured speech before a Boardroom session was ready.");
        return;
      }

      liveSessionIdRef.current = activeSessionId;
      setSessionId(activeSessionId);
      autoScrollRef.current = true;
      setSmartRouting(null);
      setLiveSendError(null);
      setLiveAcceptedMessageId(null);
      liveSendPendingRef.current = true;

      const mentionedSlugs = extractMentionedSlugs(normalizedText, agentDefinitions);
      const effectiveTargets = mentionedSlugs.length > 0
        ? mentionedSlugs
        : selectedAgents.length > 0
          ? selectedAgents
          : undefined;

      // The server already loads session history and agent memory. Sending only the current
      // transcript avoids duplicating a potentially long persisted context into the 6,000-character request.
      const sent = await send({
        type: "boardroom_message",
        sessionId: activeSessionId,
        content: normalizedText,
        targetAgentSlugs: effectiveTargets,
        meetingMode: agentRoundtableMode ? "roundtable" : "standard",
        userId: user?.id,
      });
      if (!sent && liveSendPendingRef.current) {
        liveSendPendingRef.current = false;
        setLiveSendError("Live Meeting send failed before the Boardroom accepted the transcript.");
      }
    })();
  }, [getActiveSessionQuery.data?.session?.id, selectedAgents, agentRoundtableMode, user, send, agentDefinitions, sessionMutation, isStreaming]);

  const handleLiveInterrupt = useCallback(() => {
    abort();
    voiceActions.stopAll();
    setIsStreaming(false);
    setStreamingAgents(new Map());
  }, [abort, voiceActions]);

  const [liveMeetingState, liveMeetingActions] = useLiveMeeting({
    onTranscription: handleLiveTranscription,
    onInterrupt: handleLiveInterrupt,
    isStreaming,
    silenceThreshold: liveMeetingPauseTolerance,
    minSpeechDuration: 700,
    vadThreshold: liveMeetingNoiseGate,
  });

  const updateLiveMeetingNoiseGate = useCallback((value: number) => {
    setLiveMeetingNoiseGate(value);
    window.localStorage.setItem("axi-live-meeting-noise-gate", String(value));
  }, []);

  const updateLiveMeetingPauseTolerance = useCallback((value: number) => {
    setLiveMeetingPauseTolerance(value);
    window.localStorage.setItem("axi-live-meeting-pause-tolerance", String(value));
  }, []);

  const toggleAgentRoundtableMode = useCallback(() => {
    setAgentRoundtableMode((enabled) => {
      const next = !enabled;
      window.localStorage.setItem("axi-agent-roundtable-mode", next ? "on" : "off");
      return next;
    });
  }, []);

  const toggleKeyboardDictationMode = useCallback(() => {
    if (!keyboardDictationMode && liveMeetingState.isActive) {
      liveMeetingActions.stop();
    }
    setKeyboardDictationMode((active) => !active);
    setLiveSendError(null);
    setTimeout(() => inputRef.current?.focus(), 0);
  }, [keyboardDictationMode, liveMeetingState.isActive, liveMeetingActions]);

  const messages = (messagesQuery.data ?? []) as MessageItem[];

  // A new/empty room opens with the lead speaking first. Existing sessions are
  // never replayed, and the ref prevents React/query refreshes from duplicating it.
  useEffect(() => {
    if (!sessionId || !messagesQuery.isSuccess || messages.length > 0 || isStreaming || greetedSessionRef.current === sessionId) return;
    greetedSessionRef.current = sessionId;
    void send({
      type: "boardroom_message",
      sessionId,
      content: "Good to see you, Chairman. SIGMA is online and coordinating the room. The current lattice work order is at G2 topology review: Okafor has blocked FEA until a watertight v0.2 revision passes. Kael’s next action is the controlled repair-study path. I’ll keep the team focused on that sequence.",
      targetAgentSlugs: ["sigma"],
      meetingMode: agentRoundtableMode ? "roundtable" : "standard",
      userId: user?.id,
    });
  }, [agentRoundtableMode, isStreaming, messages.length, messagesQuery.isSuccess, send, sessionId, user?.id]);

  const agentMap = useMemo(() => {
    const map: Record<string, AgentDirectoryEntry> = {};
    for (const def of agentDefinitions) {
      map[def.name] = def;
    }
    return map;
  }, [agentDefinitions]);

  const activeSpeakerSlug = voiceState.isSpeaking && voiceState.currentSpeaker
    ? voiceState.currentSpeaker
    : Array.from(streamingAgents.values()).find((agent) => agent.isStreaming)?.slug ?? null;

  const copyTranscriptEntry = useCallback(async (entry: LiveTranscriptEntry) => {
    const text = `${entry.name} — ${formatPreciseTimestamp(entry.timestamp)}\n${stripReferralTags(entry.content)}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedTranscriptEntryId(entry.id);
      window.setTimeout(() => setCopiedTranscriptEntryId((current) => current === entry.id ? null : current), 1400);
    } catch {
      setCopiedTranscriptEntryId(null);
    }
  }, []);

  // Auto-resume session on mount with context persistence
  useEffect(() => {
    if (getActiveSessionQuery.data?.session) {
      const activeSession = getActiveSessionQuery.data.session;
      liveSessionIdRef.current = activeSession.id;
      setSessionId(activeSession.id);
      // Load persisted context if available
      if (getActiveSessionQuery.data.context) {
        setSessionContext(getActiveSessionQuery.data.context.context);
      }
    }
  }, [getActiveSessionQuery.data]);

  // Load context string for agent prompt injection
  useEffect(() => {
    if (getContextForPromptQuery.data?.context) {
      setSessionContext(getContextForPromptQuery.data.context);
    }
  }, [getContextForPromptQuery.data]);

  // Smart auto-scroll: scroll to bottom when new content arrives, but respect manual scroll-up
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    const handleScroll = () => {
      // If user is within 100px of bottom, enable auto-scroll; otherwise disable
      const isNearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 100;
      autoScrollRef.current = isNearBottom;
    };

    el.addEventListener("scroll", handleScroll);
    return () => el.removeEventListener("scroll", handleScroll);
  }, []);

  // Perform auto-scroll when messages change
  useEffect(() => {
    if (autoScrollRef.current && scrollRef.current) {
      scrollRef.current.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: "smooth",
      });
    }
  }, [messages.length, streamingAgents, referralBanners.length]);

  // Subscribe to WebSocket messages — with voice integration
  useEffect(() => {
    const unsub = subscribe((msg: SSEMessage) => {
      switch (msg.type) {
        case "agents_responding":
          appendLiveRoomEvent({
            kind: "turn",
            label: "TURN OPEN",
            detail: `${msg.agents?.length ?? 0} agent${(msg.agents?.length ?? 0) === 1 ? "" : "s"} entered the live lane`,
          });
          setIsStreaming(true);
          setStreamError(null);
          setStreamingAgents(new Map());
          setLiveTranscriptEntries([]);
          setSmartRouting(null);
          // Stop any ongoing speech when new responses start
          voiceActions.stopAll();
          // Force auto-scroll for new responses
          autoScrollRef.current = true;
          break;

        case "smart_routing":
          appendLiveRoomEvent({
            kind: "system",
            label: "ROUTING",
            detail: `${msg.suggestedAgents?.length ?? 0} specialist route${(msg.suggestedAgents?.length ?? 0) === 1 ? "" : "s"} suggested`,
          });
          setSmartRouting({
            suggestedAgents: msg.suggestedAgents ?? [],
            timestamp: Date.now(),
          });
          break;

        case "boardroom_message_persisted":
          appendLiveRoomEvent({
            kind: "system",
            label: "PERSISTED",
            detail: `Chairman message acknowledged by server (#${msg.messageId})`,
          });
          if (liveSendPendingRef.current && msg.role === "user") {
            liveSendPendingRef.current = false;
            setLiveAcceptedMessageId(msg.messageId);
            setLiveSendError(null);
          }
          break;

        case "agent_stream_start":
          appendLiveRoomEvent({
            kind: "agent",
            label: "SPEAKING",
            detail: `${msg.agentName} opened a response stream`,
            agentSlug: msg.agentSlug,
            agentName: msg.agentName,
            color: msg.agentColor,
          });
          setLiveTranscriptEntries((prev) => [
            ...prev,
            {
              id: `${msg.agentSlug}-${Date.now()}-${Math.random().toString(16).slice(2)}`,
              slug: msg.agentSlug,
              name: msg.agentName,
              color: msg.agentColor,
              content: "",
              isComplete: false,
              timestamp: Date.now(),
            },
          ]);
          setStreamingAgents((prev) => {
            const next = new Map(prev);
            next.set(msg.agentSlug, {
              slug: msg.agentSlug,
              name: msg.agentName,
              color: msg.agentColor,
              content: "",
              isStreaming: true,
              isComplete: false,
            });
            return next;
          });
          break;

        case "agent_stream_chunk":
          setLiveTranscriptEntries((prev) => prev.map((entry) =>
            entry.slug === msg.agentSlug && !entry.isComplete
              ? { ...entry, content: entry.content + msg.chunk }
              : entry
          ));
          setStreamingAgents((prev) => {
            const next = new Map(prev);
            const existing = next.get(msg.agentSlug);
            if (existing) {
              next.set(msg.agentSlug, {
                ...existing,
                content: existing.content + msg.chunk,
              });
            }
            return next;
          });
          // Feed chunk to voice engine for real-time TTS
          voiceActions.feedChunk(msg.agentSlug, msg.chunk);
          // Auto-scroll during streaming
          if (autoScrollRef.current && scrollRef.current) {
            scrollRef.current.scrollTo({
              top: scrollRef.current.scrollHeight,
              behavior: "smooth",
            });
          }
          break;

        case "agent_stream_end":
          appendLiveRoomEvent({
            kind: msg.failed ? "error" : "agent",
            label: msg.failed ? "FAILED" : "HANDOFF READY",
            detail: msg.failed ? `${msg.agentName} stream failed` : `${msg.agentName} finished and returned its packet`,
            agentSlug: msg.agentSlug,
            agentName: msg.agentName,
          });
          setLiveTranscriptEntries((prev) => prev
            .filter((entry) => !(entry.slug === msg.agentSlug && msg.failed && !entry.content))
            .map((entry) => entry.slug === msg.agentSlug ? { ...entry, isComplete: true } : entry));
          setStreamingAgents((prev) => {
            const next = new Map(prev);
            if (msg.failed) { next.delete(msg.agentSlug); return next; }
            const existing = next.get(msg.agentSlug);
            if (existing) {
              next.set(msg.agentSlug, {
                ...existing,
                isStreaming: false,
                isComplete: true,
              });
            }
            return next;
          });
          // Flush remaining buffered text for this agent
          if (!msg.failed) voiceActions.flushAgent(msg.agentSlug);
          break;

        case "agent_referral":
          appendLiveRoomEvent({
            kind: "handoff",
            label: "HANDOFF",
            detail: `${msg.fromAgentName} routed work to ${(msg.referrals ?? []).map((referral) => referral.name).join(", ") || "the specialist lane"}`,
            agentSlug: msg.fromAgentSlug,
            agentName: msg.fromAgentName,
          });
          setReferralBanners((prev) => {
            // Use a unique ID with timestamp + random suffix to prevent collisions
            const uniqueId = `ref-${Date.now()}-${Math.random().toString(16).slice(2)}-${msg.fromAgentSlug}`;
            return [
              ...prev,
              {
                id: uniqueId,
                fromAgentSlug: msg.fromAgentSlug,
                fromAgentName: msg.fromAgentName,
                referrals: msg.referrals ?? [],
                timestamp: Date.now(),
                dismissed: false,
                summoned: false,
              },
            ];
          });
          break;

        case "interrupt_halt":
          appendLiveRoomEvent({ kind: "system", label: "HALTED", detail: "Chairman stop command closed the active turn" });
          // Server detected a halt command — no agent responses sent
          setIsStreaming(false);
          setStreamingAgents(new Map());
          setLiveTranscriptEntries((prev) => prev.map((entry) => ({ ...entry, isComplete: true })));
          voiceActions.stopAll();
          setTimeout(() => messagesQuery.refetch(), 300);
          break;

        case "all_agents_complete":
          appendLiveRoomEvent({ kind: "turn", label: "TURN COMPLETE", detail: "All active agent packets returned to the room" });
          setIsStreaming(false);
          liveSendPendingRef.current = false;
          setTimeout(() => {
            messagesQuery.refetch();
            setStreamingAgents(new Map());
          }, 500);
          break;

        case "error":
          appendLiveRoomEvent({ kind: "error", label: "SOCKET ERROR", detail: msg.message });
          setIsStreaming(false);
          setStreamError(msg.message);
          if (liveSendPendingRef.current) {
            liveSendPendingRef.current = false;
            setLiveSendError(`Live Meeting send failed: ${msg.message}`);
          }
          break;
      }
    });

    return unsub;
  }, [appendLiveRoomEvent, subscribe, voiceActions]);

  const handleAttachmentSelect = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size <= 0 || file.size > 5 * 1024 * 1024) {
      setAttachmentError("Boardroom attachments must be between 1 byte and 5 MB.");
      return;
    }
    setPendingAttachment(null);
    setAttachmentError(null);
    const reader = new FileReader();
    reader.onerror = () => setAttachmentError("The selected file could not be read.");
    reader.onload = () => {
      const encoded = String(reader.result ?? "");
      const commaIndex = encoded.indexOf(",");
      const fileContent = commaIndex >= 0 ? encoded.slice(commaIndex + 1) : encoded;
      attachmentUploadMutation.mutate({
        fileName: file.name,
        fileType: file.type,
        fileContent,
        conversationId: sessionId ?? undefined,
        description: "Attached from the canonical Boardroom composer.",
        isPublic: false,
      });
    };
    reader.readAsDataURL(file);
  }, [attachmentUploadMutation, sessionId]);

  const removePendingAttachment = useCallback(() => {
    setPendingAttachment(null);
    setAttachmentError(null);
  }, []);

  // Send message — with @-mention parsing and interrupt detection
  const handleSend = useCallback(() => {
    if ((!message.trim() && !pendingAttachment) || !sessionId) return;
    // Preserve the original Boardroom behavior on mobile: sending a normal
    // Chairman message is already a trusted user gesture, so use it to
    // unlock the speech queue before the SSE agent chunks arrive. Socket
    // history remains independent of this audio path.
    if (!voiceState.voiceUnlocked) voiceActions.unlockVoice();
    const content = message.trim();

    // Check if this is an interrupt command while agents are streaming
    if (isStreaming && isInterruptCommand(content)) {
      abort();
      voiceActions.stopAll();
      setIsStreaming(false);
      setStreamingAgents(new Map());
      setMessage("");
      setCursorPosition(0);
      send({
        type: "boardroom_message",
        sessionId,
        content,
        userId: user?.id,
      });
      return;
    }

    if (isStreaming) return;

    setMessage("");
    setCursorPosition(0);
    setPendingAttachment(null);
    setAttachmentError(null);
    setSmartRouting(null);
    autoScrollRef.current = true;

    // Parse @mentions from the message to determine target agents
    const mentionedSlugs = extractMentionedSlugs(content, agentDefinitions);
    const effectiveTargets = mentionedSlugs.length > 0
      ? mentionedSlugs
      : selectedAgents.length > 0
        ? selectedAgents
        : undefined;

    send({
      type: "boardroom_message",
      sessionId,
      content,
      targetAgentSlugs: effectiveTargets,
      meetingMode: agentRoundtableMode ? "roundtable" : "standard",
      attachmentFileId: pendingAttachment?.documentId,
      attachmentFileName: pendingAttachment?.fileName,
      userId: user?.id,
    });
  }, [message, pendingAttachment, sessionId, isStreaming, selectedAgents, agentRoundtableMode, user, send, abort, voiceActions, voiceState.voiceUnlocked]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const toggleAgent = (slug: string) => {
    setSelectedAgents((prev) =>
      prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug]
    );
  };

  const selectAllAgents = () => {
    setSelectedAgents(agentDefinitions.map((d) => d.slug));
  };

  // Handle referral summon — add the referred agents to the selection
  const handleReferralSummon = useCallback((slugs: string[]) => {
    setSelectedAgents((prev) => {
      const next = new Set(prev);
      for (const s of slugs) next.add(s);
      return Array.from(next);
    });
    setReferralBanners((prev) =>
      prev.map((b) =>
        b.referrals.some((r) => slugs.includes(r.slug))
          ? { ...b, summoned: true }
          : b
      )
    );
  }, []);

  const handleReferralDismiss = useCallback((id: string) => {
    setReferralBanners((prev) =>
      prev.map((b) => (b.id === id ? { ...b, dismissed: true } : b))
    );
  }, []);

  // Archive current session
  const handleArchiveSession = useCallback(() => {
    if (!sessionId || isArchiving || isStreaming) return;
    setIsArchiving(true);
    archiveMutation.mutate(
      { sessionId },
      {
        onSuccess: (result) => {
          setIsArchiving(false);
          if (result.success) {
            // Refresh transcripts if archive panel is open
            utils.boardroom.transcripts.invalidate();
            // Show archive panel
            setShowArchive(true);
            // Create a new session automatically
            handleNewSession();
          }
        },
        onError: () => {
          setIsArchiving(false);
        },
      }
    );
  }, [sessionId, isArchiving, isStreaming, archiveMutation, utils]);

  // Start a new session
  const handleNewSession = useCallback(() => {
    if (isStreaming) return;
    newSessionMutation.mutate(
      { title: `Strategy Session — ${new Date().toLocaleDateString()}` },
      {
        onSuccess: (data) => {
          if (data) {
            liveSessionIdRef.current = data.id;
            setSessionId(data.id);
            setStreamingAgents(new Map());
            setReferralBanners([]);
            setSmartRouting(null);
            setMessage("");
            voiceActions.stopAll();
            // Invalidate messages for the new session
            utils.boardroom.messages.invalidate();
          }
        },
      }
    );
  }, [isStreaming, newSessionMutation, voiceActions, utils]);

  // Group agents by division for the selector
  const agentsByDivision = useMemo(() => {
    const groups: Record<string, AgentDirectoryEntry[]> = {};
    const query = agentPickerSearch.trim().toLowerCase();
    for (const def of agentDefinitions) {
      if (query && ![def.name, def.slug, def.title, def.specialty, def.division].some((value) => value.toLowerCase().includes(query))) continue;
      if (!groups[def.division]) groups[def.division] = [];
      groups[def.division].push(def);
    }
    return groups;
  }, [agentDefinitions, agentPickerSearch]);

  const prioritySpecialists = useMemo(() => ["fea-simulation-engineer", "molecular-engineer", "lattice-engineer"]
    .map((slug) => agentDefinitions.find((def) => def.slug === slug))
    .filter((def): def is AgentDirectoryEntry => Boolean(def)), [agentDefinitions]);

  const divisionLabels: Record<string, string> = {
    command: "CMD",
    legal: "LEG",
    infrastructure: "INF",
    engineering: "ENG",
  };

  // Active referral banners (not dismissed)
  const activeReferrals = referralBanners.filter((b) => !b.dismissed);

  // A normal tap, click, or keypress anywhere in the Boardroom is a valid browser
  // user gesture. Use it to unlock speech silently so the user never has to find a
  // second "enable voice" control before hearing the agents.
  const unlockBoardroomAudio = useCallback(() => {
    if (!voiceState.voiceUnlocked && voiceState.globalEnabled) {
      voiceActions.unlockVoice();
    }
  }, [voiceActions, voiceState.globalEnabled, voiceState.voiceUnlocked]);

  return (
    <div
      className="flex flex-col h-[calc(100vh-2rem)] max-h-[calc(100vh-2rem)] overflow-hidden"
      onPointerDownCapture={unlockBoardroomAudio}
      onKeyDownCapture={unlockBoardroomAudio}
    >
      {/* Header */}
      <div className="pb-3 md:pb-4 border-b border-border/30 shrink-0">
        {/* Top row: title + connection status */}
        <div className="flex items-center justify-between">
          <div className="min-w-0">
            <h1 className="text-base md:text-xl font-bold tracking-tight flex items-center gap-1.5 md:gap-2 flex-wrap">
              <Shield className="h-4 w-4 md:h-5 md:w-5 text-primary shrink-0" />
              <span className="truncate">STRATEGY SESSION</span>
              <span className="hidden md:inline-flex items-center gap-1">
                <Badge variant="outline" className="text-[8px] font-mono py-0 h-4 border-primary/30 text-primary">
                  <Zap className="h-2.5 w-2.5 mr-0.5" />
                  REAL-TIME
                </Badge>
                <Badge variant="outline" className="text-[8px] font-mono py-0 h-4 border-amber-500/30 text-amber-400">
                  <GitBranch className="h-2.5 w-2.5 mr-0.5" />
                  CROSS-REFERRAL
                </Badge>
                <Badge variant="outline" className="text-[8px] font-mono py-0 h-4 border-cyan-500/30 text-cyan-400">
                  <Volume2 className="h-2.5 w-2.5 mr-0.5" />
                  VOICE
                </Badge>
              </span>
            </h1>
            <p className="text-[10px] md:text-xs text-muted-foreground font-mono mt-0.5 truncate">
              {`${BOARDROOM_LEADER_SLUGS.filter((slug) => selectedAgents.includes(slug)).length || 5} department leaders speaking · ${agentDefinitions.length} individual agents available`}
              {voiceState.globalEnabled && " \u00b7 Voice active"}
              {sessionId && <span className="ml-2 text-muted-foreground/40">#{sessionId}</span>}
            </p>
          </div>
          <div className="flex flex-col items-end gap-1">
            <ConnectionStatus state={connectionState} />
            <span className={`text-[8px] font-mono ${socketConnectionState === "connected" ? "text-cyan-400" : socketConnectionState === "error" ? "text-red-400" : "text-muted-foreground"}`}>
              SOCKET {socketConnectionState.toUpperCase()}
            </span>
          </div>
        </div>

        {/* Controls row: session buttons + voice */}
        <div className="flex items-center justify-between mt-2 gap-2 flex-wrap">
          <div className="flex items-center gap-1 md:gap-1.5 flex-wrap">
            <Button
              size="sm"
              variant="outline"
              onClick={handleArchiveSession}
              disabled={isArchiving || isStreaming || !sessionId || messages.length === 0}
              className="h-7 text-[9px] md:text-[10px] font-mono border-amber-500/30 text-amber-400 hover:bg-amber-500/10 px-2 md:px-3"
            >
              {isArchiving ? (
                <Loader2 className="h-3 w-3 mr-1 animate-spin" />
              ) : (
                <Archive className="h-3 w-3 mr-1" />
              )}
              <span className="hidden sm:inline">{isArchiving ? "ARCHIVING..." : "END & ARCHIVE"}</span>
              <span className="sm:hidden">{isArchiving ? "..." : "ARCHIVE"}</span>
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={handleNewSession}
              disabled={isStreaming}
              className="h-7 text-[9px] md:text-[10px] font-mono border-primary/30 text-primary hover:bg-primary/10 px-2 md:px-3"
            >
              <Plus className="h-3 w-3 mr-1" />
              NEW
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setShowArchive(!showArchive)}
              className={`h-7 text-[9px] md:text-[10px] font-mono transition-all px-2 md:px-3 ${
                showArchive
                  ? "border-primary/50 bg-primary/10 text-primary"
                  : "border-border/30 text-muted-foreground hover:text-foreground"
              }`}
            >
              <Clock className="h-3 w-3 mr-1" />
              <span className="hidden sm:inline">ARCHIVE</span>
              <span className="sm:hidden">LOG</span>
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setShowFileManager(!showFileManager)}
              className={`h-7 text-[9px] md:text-[10px] font-mono transition-all px-2 md:px-3 ${
                showFileManager
                  ? "border-primary/50 bg-primary/10 text-primary"
                  : "border-border/30 text-muted-foreground hover:text-foreground"
              }`}
            >
              <FileText className="h-3 w-3 mr-1" />
              <span className="hidden sm:inline">FILES</span>
              <span className="sm:hidden">📁</span>
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setShowAudioSettings((open) => !open)}
              aria-expanded={showAudioSettings}
              aria-controls="live-meeting-audio-settings"
              className={`h-7 text-[9px] md:text-[10px] font-mono transition-all px-2 md:px-3 ${showAudioSettings ? "border-primary/50 bg-primary/10 text-primary" : "border-border/30 text-muted-foreground hover:text-foreground"}`}
            >
              <Settings2 className="h-3 w-3 mr-1" />
              <span className="hidden sm:inline">AUDIO SETTINGS</span>
              <span className="sm:hidden">AUDIO</span>
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={toggleAgentRoundtableMode}
              aria-pressed={agentRoundtableMode}
              title={agentRoundtableMode ? "Agents will respond in sequential handoff dialogue" : "Agents will respond in standard parallel leader mode"}
              className={`h-7 text-[9px] md:text-[10px] font-mono transition-all px-2 md:px-3 ${agentRoundtableMode ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-400" : "border-border/30 text-muted-foreground hover:text-foreground"}`}
            >
              <Users className="h-3 w-3 mr-1" />
              <span className="hidden sm:inline">{agentRoundtableMode ? "ROUNDTABLE ON" : "ROUNDTABLE OFF"}</span>
              <span className="sm:hidden">ROOM</span>
            </Button>
            {user?.role === "admin" && primaryHiveWorker && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => primaryHiveWorker.status !== "active" && resumeHiveMutation.mutate({ id: primaryHiveWorker.id })}
                disabled={primaryHiveWorker.status === "active" || resumeHiveMutation.isPending}
                title={hiveStatusError ?? primaryHiveWorker.lastRunSummary ?? "Hierarchical autonomous R&D worker"}
                className={`h-7 text-[9px] md:text-[10px] font-mono px-2 md:px-3 ${primaryHiveWorker.status === "active" ? "border-emerald-500/40 text-emerald-400 bg-emerald-500/10" : "border-red-500/40 text-red-300 hover:bg-red-500/10"}`}
              >
                {resumeHiveMutation.isPending ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : <Zap className="h-3 w-3 mr-1" />}
                {primaryHiveWorker.status === "active" ? "HIVE ACTIVE" : "ACTIVATE HIVE"}
              </Button>
            )}
          </div>
          <VoiceControlPanel
            globalEnabled={voiceState.globalEnabled}
            agentEnabled={voiceState.agentEnabled}
            isSpeaking={voiceState.isSpeaking}
            currentSpeaker={voiceState.currentSpeaker}
            voiceUnlocked={voiceState.voiceUnlocked}
            agentDefinitions={agentDefinitions}
            onToggleGlobal={voiceActions.toggleGlobal}
            onToggleAgent={voiceActions.toggleAgent}
            onStopAll={voiceActions.stopAll}
            onUnlockVoice={voiceActions.unlockVoice}
          />
        </div>
        {showAudioSettings && (
          <div id="live-meeting-audio-settings" className="mt-3 rounded-lg border border-primary/20 bg-primary/[0.04] p-3 md:p-4">
            <div className="flex items-start justify-between gap-3 mb-3">
              <div>
                <p className="text-[10px] font-mono font-semibold uppercase tracking-wider text-primary">Live Meeting audio tuning</p>
                <p className="text-[10px] text-muted-foreground mt-1">Adjust for your room. Changes apply immediately and are saved on this device.</p>
              </div>
              <Badge variant="outline" className="shrink-0 text-[9px] font-mono border-primary/20 text-primary/80">VAD</Badge>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <label className="grid gap-2">
                <span className="flex items-center justify-between gap-3 text-[10px] font-mono text-foreground">
                  <span>Noise gate threshold</span>
                  <span className="text-primary">{liveMeetingNoiseGate.toFixed(3)}</span>
                </span>
                <input
                  aria-label="Noise gate threshold"
                  type="range"
                  min="0.005"
                  max="0.08"
                  step="0.005"
                  value={liveMeetingNoiseGate}
                  onChange={(event) => updateLiveMeetingNoiseGate(Number(event.target.value))}
                  className="w-full accent-primary"
                />
                <span className="text-[9px] text-muted-foreground">Higher rejects more background noise; lower catches quieter speech.</span>
              </label>
              <label className="grid gap-2">
                <span className="flex items-center justify-between gap-3 text-[10px] font-mono text-foreground">
                  <span>Pause tolerance</span>
                  <span className="text-primary">{(liveMeetingPauseTolerance / 1000).toFixed(1)}s</span>
                </span>
                <input
                  aria-label="Pause tolerance"
                  type="range"
                  min="800"
                  max="4000"
                  step="100"
                  value={liveMeetingPauseTolerance}
                  onChange={(event) => updateLiveMeetingPauseTolerance(Number(event.target.value))}
                  className="w-full accent-primary"
                />
                <span className="text-[9px] text-muted-foreground">Longer waits prevent cutoffs during pauses; shorter sends sooner.</span>
              </label>
            </div>
            <div className="mt-4 border-t border-primary/10 pt-3 text-[10px] text-muted-foreground">
              <span className="font-mono text-emerald-400">{agentRoundtableMode ? "ROUNDTABLE ON" : "ROUNDTABLE OFF"}</span>
              <span className="ml-2">When enabled, each department leader receives the prior leader’s position, responds in turn, and hands the combined discussion to SIGMA for synthesis. Specialists remain internal and feed the leaders through the existing hashed handoff chain.</span>
            </div>
          </div>
        )}
      </div>

      {/* Agent selector bar */}
      <div className="py-3 border-b border-border/20 shrink-0">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[10px] font-mono text-muted-foreground mr-1">
            <Users className="h-3 w-3 inline mr-1" />
            SUMMON:
          </span>
          <input
            value={agentPickerSearch}
            onChange={(event) => setAgentPickerSearch(event.target.value)}
            placeholder="find agent: name / slug / specialty"
            aria-label="Search agents by full name, slug, title, or specialty"
            className="h-6 w-52 rounded border border-primary/25 bg-background/60 px-2 text-[10px] font-mono text-foreground placeholder:text-muted-foreground/50 focus:border-primary/60 focus:outline-none"
          />
          {prioritySpecialists.map((def) => (
            <button
              key={`priority-${def.slug}`}
              type="button"
              onClick={() => toggleAgent(def.slug)}
              title={`${def.name} · ${def.slug} · ${def.title}`}
              className={`rounded border px-2 py-0.5 text-[9px] font-mono transition-all ${selectedAgents.includes(def.slug) ? "border-primary/50 bg-primary/10 text-primary" : "border-amber-500/30 text-amber-300 hover:bg-amber-500/10"}`}
            >
              {def.slug === "fea-simulation-engineer" ? "TENSOR" : def.slug === "molecular-engineer" ? "KAELEN" : "KAEL"}
            </button>
          ))}

          {/* Division groups */}
          {Object.entries(agentsByDivision).map(([division, defs]) => (
            <div key={division} className="flex items-center gap-0.5">
              <span className="text-[8px] font-mono text-muted-foreground/40 mx-1 uppercase">
                {divisionLabels[division] ?? division.slice(0, 3).toUpperCase()}
              </span>
              {defs.map((def) => {
                const hasVoice = AGENT_VOICE_PROFILES.some((p) => p.slug === def.slug);
                return (
                  <button
                    key={def.slug}
                    onClick={() => toggleAgent(def.slug)}
                    title={`${def.name} — ${def.title}`}
                    className={`px-2 py-0.5 rounded text-[10px] font-mono transition-all border ${
                      selectedAgents.includes(def.slug)
                        ? "border-primary/50 bg-primary/10 text-primary"
                        : "border-border/30 bg-transparent text-muted-foreground hover:border-border"
                    }`}
                    style={
                      selectedAgents.includes(def.slug)
                        ? { borderColor: `${def.avatarColor}50`, backgroundColor: `${def.avatarColor}10`, color: def.avatarColor }
                        : undefined
                    }
                  >
                    {hasVoice && <Mic className="h-2 w-2 inline mr-0.5 opacity-60" />}
                    {compactAgentLabel(def.name)}
                  </button>
                );
              })}
            </div>
          ))}

          <div className="flex items-center gap-1 ml-2">
            <button
              onClick={selectAllAgents}
              className="px-2 py-0.5 rounded text-[10px] font-mono text-primary border border-primary/30 hover:bg-primary/10 transition-all flex items-center gap-1"
            >
              <UserPlus className="h-2.5 w-2.5" />
              ALL
            </button>
            {selectedAgents.length > 0 && (
              <button
                onClick={() => setSelectedAgents([])}
                className="px-2 py-0.5 rounded text-[10px] font-mono text-destructive border border-destructive/30 hover:bg-destructive/10 transition-all"
              >
                CLEAR
              </button>
            )}
          </div>
        </div>
        {agentPickerSearch && Object.values(agentsByDivision).flat().length === 0 && (
          <p className="mt-2 text-[10px] font-mono text-amber-300">No active agent matches “{agentPickerSearch}”. Try “Tensor”, “Nakamura”, “Kaelen”, or “Morrow”.</p>
        )}
      </div>

      {/* Controlled lattice work-order progress: review activity is distinct from qualification. */}
      <section className="shrink-0 border-b border-amber-500/15 bg-amber-500/[0.025] px-2 py-2" aria-label="Controlled lattice gate progress">
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <div className="flex items-center gap-1.5 text-[9px] font-mono uppercase tracking-wider text-amber-300">
            <GitBranch className="h-3 w-3" />
            <span>AXI-LATTICE-GEO-20261019-01</span>
            <span className="text-muted-foreground/50 normal-case tracking-normal">G0–G4 gate tracker</span>
          </div>
          <Badge variant="outline" className="h-4 border-red-500/30 px-1.5 text-[8px] font-mono text-red-300">FEA BLOCKED</Badge>
        </div>
        <div className="grid grid-cols-2 gap-1.5 md:grid-cols-5" role="list">
          {CONTROLLED_LATTICE_GATES.map((gate) => {
            const tone = gate.status === "recorded" ? "border-emerald-500/30 bg-emerald-500/5 text-emerald-300" : gate.status === "failed" ? "border-red-500/35 bg-red-500/5 text-red-300" : gate.status === "active" ? "border-amber-500/35 bg-amber-500/5 text-amber-300" : "border-border/25 bg-background/30 text-muted-foreground";
            const icon = gate.status === "recorded" ? <Check className="h-3 w-3" /> : gate.status === "failed" ? <AlertTriangle className="h-3 w-3" /> : gate.status === "active" ? <RotateCw className="h-3 w-3" /> : <Clock className="h-3 w-3" />;
            return <div key={gate.id} role="listitem" className={`rounded border px-2 py-1.5 ${tone}`} title={gate.detail}>
              <div className="flex items-center gap-1.5 text-[9px] font-mono font-semibold"><span>{icon}</span><span>{gate.id}</span><span className="truncate">{gate.name}</span></div>
              <div className="mt-0.5 text-[8px] font-mono uppercase opacity-70">{gate.status}</div>
            </div>;
          })}
        </div>
        <p className="mt-1.5 text-[9px] font-mono text-muted-foreground/60">G1 repair study is active; G2 failed on the supplied topology receipt. Original Vault 3930003–3930009 remain preserved and internal-only.</p>
      </section>

      {/* Unified socket lane: transport-level activity stays visible even when the transcript is scrolled. */}
      <div className="shrink-0 border-b border-primary/15 bg-primary/[0.025] px-2 py-2">
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <div className="flex items-center gap-1.5 text-[9px] font-mono uppercase tracking-wider text-primary">
            <Radio className={`h-3 w-3 ${connectionState === "disconnected" || connectionState === "error" ? "text-red-400" : "animate-pulse"}`} />
            <span>LIVE ROOM SOCKET</span>
            <span className="text-muted-foreground/50 normal-case tracking-normal">SSE event lane</span>
          </div>
          <span className={`text-[9px] font-mono ${connectionState === "disconnected" || connectionState === "error" ? "text-red-400" : "text-emerald-400"}`}>
            {connectionState.toUpperCase()}
          </span>
        </div>
        {liveRoomEvents.length === 0 ? (
          <div className="rounded border border-border/20 px-2 py-1.5 text-[10px] text-muted-foreground/60 font-mono">
            Waiting for the first Board Room event. Agent starts, referrals, acknowledgements, and failures will appear here.
          </div>
        ) : (
          <div className="flex gap-1.5 overflow-x-auto pb-0.5" aria-live="polite">
            {liveRoomEvents.slice(-8).map((event) => (
              <div key={event.id} className={`min-w-[180px] max-w-[260px] rounded border px-2 py-1.5 ${event.kind === "error" ? "border-red-500/30 bg-red-500/5" : event.kind === "handoff" ? "border-amber-500/30 bg-amber-500/5" : "border-border/25 bg-background/40"}`}>
                <div className="flex items-center gap-1.5">
                  {event.agentSlug ? <AgentAvatar slug={event.agentSlug} color={event.color ?? undefined} /> : <Radio className="h-3 w-3 text-primary" />}
                  <span className={`text-[9px] font-mono font-semibold ${event.kind === "error" ? "text-red-400" : event.kind === "handoff" ? "text-amber-400" : "text-primary"}`}>
                    {event.label}
                  </span>
                  <span className="ml-auto text-[8px] text-muted-foreground/50 font-mono">{new Date(event.timestamp).toLocaleTimeString()}</span>
                </div>
                <p className="mt-1 text-[9px] leading-relaxed text-muted-foreground line-clamp-2">{event.detail}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Main content area — split between chat and archive panel */}
      <div className="flex flex-1 min-h-0">
        {/* Messages area — proper scroll container */}
        <div
          ref={scrollRef}
          className={`flex-1 overflow-y-auto py-4 space-y-4 scroll-smooth ${
            showArchive ? "pr-4" : ""
          }`}
          style={{ scrollBehavior: "smooth" }}
        >
          {messages.length === 0 && !isStreaming && streamingAgents.size === 0 && (
            <div className="flex flex-col items-center justify-center h-full text-center">
              <Shield className="h-12 w-12 text-primary/20 mb-4" />
              <p className="text-sm text-muted-foreground font-mono">
                SIGMA Command online. The team is assembled and ready.
              </p>
              <p className="text-xs text-muted-foreground/60 mt-1">
                Address the team to begin the strategy session.
              </p>
              <div className="mt-4 flex items-center gap-4">
                <div className="flex items-center gap-1.5 text-[10px] font-mono text-primary/40">
                  <Zap className="h-3 w-3" />
                  Real-time streaming
                </div>
                <div className="flex items-center gap-1.5 text-[10px] font-mono text-amber-400/40">
                  <GitBranch className="h-3 w-3" />
                  Cross-referral routing
                </div>
                <div className="flex items-center gap-1.5 text-[10px] font-mono text-cyan-400/40">
                  <Volume2 className="h-3 w-3" />
                  Voice synthesis active
                </div>
              </div>
              {voiceState.globalEnabled && (
                <p className="text-[10px] text-primary/40 font-mono mt-3">
                  SIGMA, Archimedes, and Dr. Voss will speak their responses aloud
                </p>
              )}
            </div>
          )}

          {/* Persisted messages */}
          {messages.map((msg) => {
            const isUser = msg.role === "user";
            const { agentName, cleanContent } = parseAgentFromContent(msg.content);
            const agentDef = agentName ? agentMap[agentName] : null;

            return (
              <div key={msg.id} className={`flex gap-3 ${isUser ? "flex-row-reverse" : ""}`}>
                {isUser ? (
                  <div className="h-7 w-7 rounded-md bg-amber-500/10 border border-amber-500/30 flex items-center justify-center shrink-0">
                    <Crown className="h-3.5 w-3.5 text-amber-500" />
                  </div>
                ) : (
                  <AgentAvatar slug={agentDef?.slug} color={agentDef?.avatarColor} />
                )}
                <div
                  className={`max-w-[85%] md:max-w-[75%] rounded-lg px-3 md:px-4 py-2.5 md:py-3 overflow-hidden ${
                    isUser
                      ? "bg-amber-500/10 border border-amber-500/20 text-foreground"
                      : "bg-card border border-border/50 text-foreground"
                  }`}
                >
                  {!isUser && agentName && (
                    <div className="flex items-center gap-2 mb-1.5">
                      <span className="text-xs font-bold" style={{ color: agentDef?.avatarColor ?? "#888" }}>
                        {agentName}
                      </span>
                      {agentDef && (
                        <Badge
                          variant="outline"
                          className="text-[8px] font-mono py-0 h-4"
                          style={{ borderColor: `${agentDef.avatarColor}30`, color: agentDef.avatarColor }}
                        >
                          {agentDef.title.split(" ")[0]}
                        </Badge>
                      )}
                      {AGENT_VOICE_PROFILES.some((p) => p.slug === agentDef?.slug) && (
                        <Volume2 className="h-3 w-3 text-primary/30" />
                      )}
                    </div>
                  )}
                  {isUser && (
                    <div className="flex items-center gap-2 mb-1.5">
                      <span className="text-xs font-bold text-amber-500">
                        {user?.name || "Chairman"}
                      </span>
                      <Badge variant="outline" className="text-[8px] font-mono py-0 h-4 border-amber-500/30 text-amber-500">
                        Founder
                      </Badge>
                    </div>
                  )}
                  {msg.attachmentFileName && (
                    <div className="mb-2 inline-flex max-w-full items-center gap-2 rounded-md border border-amber-500/25 bg-amber-500/5 px-2 py-1 text-[10px] font-mono text-amber-200/90" title="Owner Vault attachment">
                      <Paperclip className="h-3 w-3 shrink-0" />
                      <span className="truncate">{msg.attachmentFileName}</span>
                      <span className="text-[9px] uppercase tracking-wider text-amber-200/50">Vault file</span>
                    </div>
                  )}
                  <div className="text-xs md:text-sm leading-relaxed break-words overflow-wrap-anywhere">
                    <Streamdown>{isUser ? msg.content : cleanContent}</Streamdown>
                  </div>
                  <p className="text-[9px] text-muted-foreground/50 mt-2 font-mono">
                    {new Date(msg.createdAt).toLocaleTimeString()}
                  </p>
                </div>
              </div>
            );
          })}

          {/* Smart routing indicator */}
          {smartRouting && <SmartRoutingIndicator info={smartRouting} />}
          <AgentPresencePanel agents={agentDefinitions} presence={(presenceQuery.data ?? []) as Array<{ agentSlug: string; status: string; lastSeenAt: Date }>} selectedAgents={selectedAgents} streamingAgents={streamingAgents} connected={connectionState === "connected" || connectionState === "streaming"} />
          <SocketEventHistoryPanel events={(socketEventsQuery.data ?? []) as SocketEventRecord[]} isLoading={socketEventsQuery.isLoading} agentFilter={eventAgentFilter} eventTypeFilter={eventTypeFilter} fromFilter={eventFromFilter} toFilter={eventToFilter} onAgentFilter={setEventAgentFilter} onEventTypeFilter={setEventTypeFilter} onFromFilter={setEventFromFilter} onToFilter={setEventToFilter} onClear={() => { setEventAgentFilter(""); setEventTypeFilter(""); setEventFromFilter(""); setEventToFilter(""); }} />
          <CollaborationHandoffPanel handoffs={(handoffsQuery.data ?? []) as HandoffSummary[]} isLoading={handoffsQuery.isLoading} onRetry={retryBlockedHandoff} onSelect={setSelectedHandoffId} retryingId={retryingHandoffId} retryError={handoffRetryError} />

          <LiveTranscriptPanel
            entries={liveTranscriptEntries}
            activeSpeaker={activeSpeakerSlug}
            agentDefinitions={agentDefinitions}
            copiedEntryId={copiedTranscriptEntryId}
            onCopy={copyTranscriptEntry}
          />

          {/* Live streaming agent responses */}
          {streamingAgents.size > 0 && (
            <div className="space-y-4 border-l-2 border-primary/30 pl-4 ml-2">
              <div className="flex items-center gap-2 text-xs font-mono text-primary">
                <Zap className="h-3 w-3" />
                LIVE FEED — {streamingAgents.size} agent{streamingAgents.size > 1 ? "s" : ""} responding
                {voiceState.isSpeaking && (
                  <span className="flex items-center gap-1 ml-2 text-cyan-400">
                    <Volume2 className="h-3 w-3 animate-pulse" />
                    VOICE ACTIVE
                  </span>
                )}
              </div>
              {Array.from(streamingAgents.values()).map((agent) => (
                <StreamingAgentCard
                  key={agent.slug}
                  agent={agent}
                  agentDefinitions={agentDefinitions}
                  isSpeaking={voiceState.currentSpeaker === agent.slug}
                  voiceEnabled={voiceState.agentEnabled[agent.slug] !== false}
                  onToggleVoice={voiceActions.toggleAgent}
                />
              ))}
            </div>
          )}

          {/* Referral banners */}
          {activeReferrals.length > 0 && (
            <div className="space-y-2">
              {activeReferrals.map((banner) => (
                <ReferralBannerCard
                  key={banner.id}
                  banner={banner}
                  agentDefinitions={agentDefinitions}
                  onSummon={handleReferralSummon}
                  onDismiss={handleReferralDismiss}
                />
              ))}
            </div>
          )}

          {isStreaming && streamingAgents.size === 0 && (
            <div className="flex items-center gap-2 text-xs text-muted-foreground font-mono">
              <Loader2 className="h-3 w-3 animate-spin text-primary" />
              Agents are assembling...
            </div>
          )}
        </div>

        {/* File Manager side panel */}
        {showFileManager && (
          <div className="w-96 border-l border-border/30 overflow-y-auto animate-in slide-in-from-right-4 duration-300">
            <FileManager />
          </div>
        )}
        {/* Archive side panel */}
        {showArchive && (
          <div className="w-80 border-l border-border/30 pl-4 overflow-y-auto animate-in slide-in-from-right-4 duration-300">
            <div className="sticky top-0 bg-background/95 backdrop-blur-sm pb-3 pt-4 z-10">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-bold font-mono flex items-center gap-2">
                  <Archive className="h-4 w-4 text-primary" />
                  SESSION ARCHIVE
                </h3>
                <button
                  onClick={() => setShowArchive(false)}
                  className="text-muted-foreground/40 hover:text-muted-foreground text-xs"
                >
                  ✕
                </button>
              </div>
              <p className="text-[10px] text-muted-foreground/60 font-mono mb-3">
                SHA-256 verified session transcripts with forensic chain of custody
              </p>
            </div>
            <TranscriptArchivePanel
              transcripts={(transcriptsQuery.data ?? []) as TranscriptRecord[]}
              isLoading={transcriptsQuery.isLoading}
            />
          </div>
        )}
      </div>

      {/* Input area */}
      <div className="pt-4 border-t border-border/30 shrink-0">
        <div className="flex gap-2 items-end">
          <div className="flex-1 relative">
            {pendingAttachment && (
              <div className="mb-2 flex max-w-full items-center gap-2 rounded-md border border-primary/25 bg-primary/5 px-3 py-2 text-[10px] font-mono text-primary">
                <Paperclip className="h-3 w-3 shrink-0" />
                <span className="min-w-0 flex-1 truncate" title={pendingAttachment.fileName}>{pendingAttachment.fileName}</span>
                <span className="hidden text-[9px] uppercase tracking-wider text-primary/60 sm:inline">{pendingAttachment.processingStatus === "ready" ? "Ready" : "Unavailable"} · {pendingAttachment.attachmentId}</span>
                <button type="button" onClick={removePendingAttachment} className="shrink-0 text-primary/60 hover:text-primary" aria-label="Remove pending attachment" title="Remove attachment">
                  <X className="h-3 w-3" />
                </button>
              </div>
            )}
            <MentionAutocomplete
              inputRef={inputRef}
              value={message}
              onChange={setMessage}
              cursorPosition={cursorPosition}
              agentDefinitions={agentDefinitions}
            />
            <textarea
              ref={inputRef}
              value={message}
              onChange={(e) => {
                setMessage(e.target.value);
                setCursorPosition(e.target.selectionStart ?? 0);
              }}
              onKeyDown={handleKeyDown}
              onSelect={(e) => setCursorPosition((e.target as HTMLTextAreaElement).selectionStart ?? 0)}
              onClick={(e) => setCursorPosition((e.target as HTMLTextAreaElement).selectionStart ?? 0)}
              placeholder={keyboardDictationMode ? "Keyboard Dictation Mode — dictate, then tap Send" : liveMeetingState.isActive ? (liveMeetingState.isSpeaking ? "Listening..." : liveMeetingState.isTranscribing ? "Transcribing..." : "Live Meeting Mode — speak freely") : isStreaming ? "Agents responding... type \"stop\" to halt" : "Address the team... (type @ to mention an agent)"}
              rows={1}
              disabled={liveMeetingState.isActive && !keyboardDictationMode}
              className="w-full resize-none rounded-lg border border-border/50 bg-card/50 px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-primary/50 font-mono disabled:opacity-50"
            />
          </div>
          <input ref={attachmentInputRef} type="file" className="hidden" onChange={handleAttachmentSelect} disabled={attachmentUploadMutation.isPending || isStreaming || liveMeetingState.isActive} />
          <Button
            onClick={() => attachmentInputRef.current?.click()}
            disabled={!sessionId || isStreaming || attachmentUploadMutation.isPending || liveMeetingState.isActive}
            className="h-[46px] px-3 bg-card/80 hover:bg-card text-muted-foreground hover:text-foreground border border-border/50"
            title="Attach a file to the next Boardroom message"
          >
            {attachmentUploadMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Paperclip className="h-4 w-4" />}
            <span className="hidden sm:inline ml-1 text-[10px] uppercase tracking-wider">Attach</span>
          </Button>
          {/* Explicit phone-keyboard dictation fallback */}
          <Button
            onClick={toggleKeyboardDictationMode}
            disabled={!sessionId || isStreaming}
            className={`h-[46px] px-3 transition-all duration-200 ${
              keyboardDictationMode
                ? "bg-primary hover:bg-primary/90 text-primary-foreground"
                : "bg-card/80 hover:bg-card text-muted-foreground hover:text-foreground border border-border/50"
            }`}
            title={keyboardDictationMode ? "Keyboard Dictation Mode ON — dictate, then press Send" : "Use the phone keyboard microphone for one explicit dictated message"}
          >
            <Keyboard className="h-4 w-4" />
            <span className="hidden sm:inline ml-1 text-[10px] uppercase tracking-wider">{keyboardDictationMode ? "Dictate" : "Keyboard"}</span>
          </Button>
          {/* Live Meeting Mode toggle */}
          <Button
            onClick={() => {
              if (keyboardDictationMode) setKeyboardDictationMode(false);

              if (liveMeetingState.isActive) {
                liveMeetingActions.stop();
              } else {
                if (voiceInputState.isRecording) voiceInputActions.cancelRecording();
                liveMeetingActions.start();
              }
            }}
            disabled={keyboardDictationMode || voiceInputState.isProcessing || !sessionId}
            className={`h-[46px] px-3 transition-all duration-200 ${
              liveMeetingState.isActive
                ? liveMeetingState.isSpeaking
                  ? "bg-green-600 hover:bg-green-700 text-white"
                  : liveMeetingState.isTranscribing
                  ? "bg-amber-600 hover:bg-amber-700 text-white"
                  : "bg-primary hover:bg-primary/90 text-primary-foreground"
                : "bg-card/80 hover:bg-card text-muted-foreground hover:text-foreground border border-border/50"
            }`}
            title={liveMeetingState.isActive ? "Live Meeting Mode ON — click to stop" : "Start Live Meeting Mode (hands-free)"}
          >
            {liveMeetingState.isTranscribing ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : liveMeetingState.isActive ? (
              <div className="relative">
                <Mic className="h-4 w-4" />
                {liveMeetingState.isSpeaking && (
                  <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-green-400 animate-pulse" />
                )}
              </div>
            ) : (
              <Mic className="h-4 w-4" />
            )}
          </Button>
          {/* Push-to-talk button (hidden when live mode is active) */}
          {!liveMeetingState.isActive && (
            <Button
              onClick={voiceInputActions.toggleRecording}
              disabled={isStreaming || voiceInputState.isProcessing || !sessionId}
              className={`h-[46px] px-3 transition-all duration-200 ${
                voiceInputState.isRecording
                  ? "bg-red-600 hover:bg-red-700 text-white animate-pulse"
                  : voiceInputState.isProcessing
                  ? "bg-amber-600 hover:bg-amber-700 text-white"
                  : "bg-card/80 hover:bg-card text-muted-foreground hover:text-foreground border border-border/50"
              }`}
              title={voiceInputState.isRecording ? "Stop recording" : voiceInputState.isProcessing ? "Transcribing..." : "Push-to-talk (tap to speak)"}
            >
              {voiceInputState.isProcessing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : voiceInputState.isRecording ? (
                <MicOff className="h-4 w-4" />
              ) : (
                <Mic className="h-4 w-4 opacity-50" />
              )}
            </Button>
          )}
          {/* Send button */}
          <Button
            onClick={handleSend}
            disabled={(!message.trim() && !pendingAttachment) || !sessionId || attachmentUploadMutation.isPending || (connectionState !== "connected" && connectionState !== "streaming")}
            className="h-[46px] px-4 bg-primary text-primary-foreground"
          >
            {isStreaming ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </Button>
        </div>
        {/* Live Meeting Mode status bar */}
        {keyboardDictationMode && (
          <div className="mt-2 px-3 py-2 rounded-md text-xs font-mono bg-primary/10 text-primary border border-primary/20">
            Keyboard Dictation Mode is active. Use the phone keyboard microphone in the composer, then press Send once when the phrase is complete.
          </div>
        )}
        {attachmentError && (
          <div className="mt-2 px-3 py-1.5 rounded-md text-xs font-mono bg-red-500/10 text-red-400 flex items-center gap-2">
            <span>{attachmentError}</span>
            <button onClick={() => setAttachmentError(null)} className="ml-auto text-red-400/70 hover:text-red-400 text-[10px] uppercase tracking-wider">Dismiss</button>
          </div>
        )}
        {liveSendError && (
          <div className="mt-2 px-3 py-1.5 rounded-md text-xs font-mono bg-red-500/10 text-red-400 flex items-center gap-2">
            <span>{liveSendError}</span>
            <button
              onClick={() => setLiveSendError(null)}
              className="ml-auto text-red-400/70 hover:text-red-400 text-[10px] uppercase tracking-wider"
            >
              Dismiss
            </button>
          </div>
        )}
        {liveAcceptedMessageId !== null && !liveSendError && (
          <div className="mt-2 px-3 py-1.5 rounded-md text-xs font-mono bg-green-500/10 text-green-400 border border-green-500/20">
            Live Meeting transcript accepted as Boardroom message #{liveAcceptedMessageId}.
          </div>
        )}
        {streamError && !liveSendError && (
          <div role="alert" className="mt-2 px-3 py-1.5 rounded-md text-xs font-mono bg-red-500/10 text-red-400 flex items-center gap-2">
            <span>{streamError}</span>
            <button onClick={() => setStreamError(null)} className="ml-auto text-red-400/70 hover:text-red-400 text-[10px] uppercase tracking-wider">Dismiss</button>
          </div>
        )}
        {liveMeetingState.isActive && (
          <div className={`mt-2 px-3 py-2 rounded-md text-xs font-mono flex items-center gap-2 ${
            liveMeetingState.isSpeaking
              ? "bg-green-500/10 text-green-400 border border-green-500/20"
              : liveMeetingState.isTranscribing
              ? "bg-amber-500/10 text-amber-400 border border-amber-500/20"
              : "bg-primary/10 text-primary border border-primary/20"
          }`}>
            {liveMeetingState.isSpeaking ? (
              <>
                <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                <span>Listening...</span>
                <div className="flex gap-0.5 ml-2">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <div
                      key={i}
                      className="w-1 rounded-full transition-all duration-75"
                      style={{
                        height: `${Math.max(4, Math.min(16, liveMeetingState.audioLevel * 200 * (1 - i * 0.1)))}px`,
                        backgroundColor: liveMeetingState.audioLevel > (i + 1) * 0.1 ? "#22c55e" : "#22c55e30",
                      }}
                    />
                  ))}
                </div>
              </>
            ) : liveMeetingState.isTranscribing ? (
              <>
                <Loader2 className="h-3 w-3 animate-spin" />
                <span>Transcribing...</span>
              </>
            ) : (
              <>
                <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
                <span>Live Meeting Mode — say &quot;stop&quot; to halt agents</span>
              </>
            )}
            <button
              onClick={liveMeetingActions.stop}
              className="ml-auto text-muted-foreground/70 hover:text-foreground text-[10px] uppercase tracking-wider"
            >
              End Live Mode
            </button>
          </div>
        )}
        {/* Live meeting error */}
        {liveMeetingState.error && (
          <div className="mt-2 rounded-md border border-red-500/25 bg-red-500/10 px-3 py-3 text-xs text-red-200">
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-red-100">{liveMeetingState.errorGuidance?.title ?? "Live Meeting needs attention"}</p>
                <p className="mt-1 leading-5 text-red-200/90">{liveMeetingState.errorGuidance?.message ?? liveMeetingState.error}</p>
                {liveMeetingState.errorGuidance?.tips.length ? (
                  <div className="mt-2 rounded border border-red-500/15 bg-black/10 px-2.5 py-2">
                    <p className="flex items-center gap-1 font-medium text-red-100"><Lightbulb className="h-3.5 w-3.5" />Try this</p>
                    <ul className="mt-1 list-disc space-y-0.5 pl-4 text-red-200/80">
                      {liveMeetingState.errorGuidance.tips.map((tip) => <li key={tip}>{tip}</li>)}
                    </ul>
                  </div>
                ) : null}
                <details className="mt-2 text-[10px] text-red-200/60">
                  <summary className="cursor-pointer select-none">Show technical detail</summary>
                  <p className="mt-1 break-words font-mono">{liveMeetingState.error}</p>
                </details>
              </div>
            </div>
          </div>
        )}
        {/* Voice input status bar (push-to-talk mode) */}
        {!liveMeetingState.isActive && (voiceInputState.isRecording || voiceInputState.isProcessing || voiceInputState.error) && (
          <div className={`mt-2 px-3 py-1.5 rounded-md text-xs font-mono flex items-center gap-2 ${
            voiceInputState.error
              ? "bg-red-500/10 text-red-400"
              : voiceInputState.isRecording
              ? "bg-red-500/10 text-red-400"
              : "bg-amber-500/10 text-amber-400"
          }`}>
            {voiceInputState.isRecording && (
              <>
                <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                <span>Recording... {voiceInputState.recordingDuration}s</span>
                <button
                  onClick={voiceInputActions.cancelRecording}
                  className="ml-auto text-red-400/70 hover:text-red-400 text-[10px] uppercase tracking-wider"
                >
                  Cancel
                </button>
              </>
            )}
            {voiceInputState.isProcessing && (
              <>
                <Loader2 className="h-3 w-3 animate-spin" />
                <span>Transcribing your voice...</span>
              </>
            )}
            {voiceInputState.error && !voiceInputState.isRecording && !voiceInputState.isProcessing && (
              <>
                <span>{voiceInputState.error}</span>
                <button
                  onClick={voiceInputActions.clearError}
                  className="ml-auto text-red-400/70 hover:text-red-400 text-[10px] uppercase tracking-wider"
                >
                  Dismiss
                </button>
              </>
            )}
          </div>
        )}
        <p className="text-[9px] text-muted-foreground/40 font-mono mt-2 text-center">
          AXI-SOVEREIGN &middot; SIGMA Command Center &middot; Voice Synthesis &middot; Cross-Referral Routing &middot; &copy; 2025 Axi-Sovereign
        </p>
        {selectedHandoffId ? <HandoffDetailDrawer detail={handoffDetailQuery.data as HandoffDetail | undefined} isLoading={handoffDetailQuery.isLoading} error={handoffDetailQuery.error?.message} onClose={() => setSelectedHandoffId(null)} /> : null}
      </div>
    </div>
  );
}
