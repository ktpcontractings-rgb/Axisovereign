import { useAuth } from "@/_core/hooks/useAuth";
import { startLogin } from "@/const";
import { trpc } from "@/lib/trpc";
import { COMPANY_NAME, RECOVERY_BOUNDARIES } from "@shared/recovery";
import { Archive, ArrowUpRight, Atom, BookOpenCheck, ClipboardList, Download, FileCheck2, FileKey2, Fingerprint, Landmark, LayoutDashboard, LockKeyhole, MessageSquareText, ShieldCheck, Sigma, Upload, UsersRound } from "lucide-react";
import { ChangeEvent, FormEvent, ReactNode, useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "wouter";
import { useBoardroomSSE } from "@/hooks/useBoardroomSSE";
import { BoardroomVoiceButton } from "@/components/BoardroomVoiceButton";

const workspaceLinks = [
  { href: "/boardroom", label: "Boardroom", icon: MessageSquareText },
  { href: "/proposals", label: "Proposal register", icon: FileKey2 },
  { href: "/licensing", label: "Licensing & POC", icon: FileKey2 },
  { href: "/license-opportunities", label: "Licensable opportunities", icon: Landmark },
  { href: "/provenance", label: "External provenance", icon: Fingerprint },
  { href: "/engineering", label: "Engineering controls", icon: Atom },
  { href: "/ip-evidence", label: "IP evidence", icon: BookOpenCheck },
  { href: "/master-evidence", label: "Master evidence register", icon: ClipboardList },
  { href: "/secure-documents", label: "Secure document service", icon: FileCheck2 },
  { href: "/architecture", label: "Platform architecture", icon: Landmark },
  { href: "/research-sprints", label: "Research sprints", icon: BookOpenCheck },
  { href: "/agent-evaluations", label: "Agent evaluations", icon: ShieldCheck },
  { href: "/agents", label: "Agent roster", icon: UsersRound },
  { href: "/lattice", label: "Lattice archive", icon: Atom },
  { href: "/vault", label: "Vault", icon: LockKeyhole },
  { href: "/ledger", label: "Truth ledger", icon: Landmark },
  { href: "/recovery", label: "Recovery status", icon: ShieldCheck },
];

const adminWorkspaceLink = { href: "/admin", label: "Administration", icon: LayoutDashboard };
const cryptologyWorkspaceLink = { href: "/cryptology", label: "Archimedes cryptology", icon: Sigma };

function initials(name?: string | null) {
  return name?.split(" ").map(part => part[0]).join("").slice(0, 2).toUpperCase() || "AS";
}

export function AxiWorkspace({ eyebrow, title, children }: { eyebrow: string; title: string; children: ReactNode }) {
  const { user, loading, isAuthenticated, logout } = useAuth();
  const [location] = useLocation();
  if (loading) return <div className="axi-page axi-grid flex min-h-screen items-center justify-center"><span className="axi-kicker">Authenticating sovereign R&amp;D workspace</span></div>;
  if (!isAuthenticated) return <AccessGate />;
  const visibleLinks = user?.role === "admin" ? [...workspaceLinks, cryptologyWorkspaceLink, adminWorkspaceLink] : workspaceLinks;
  return <div className="axi-page axi-grid">
    <header className="axi-nav px-5 py-3 md:px-8">
      <div className="mx-auto flex max-w-[1500px] items-center justify-between gap-5">
        <Link href="/" className="flex min-w-0 items-center gap-3"><div className="axi-step-line" aria-hidden="true"><i/><i/><i/><i/></div><div><div className="axi-serif text-xs font-bold text-[var(--axi-gold-bright)]">AXI SOVEREIGN</div><div className="axi-mono text-[.56rem] tracking-[.16em] text-[var(--axi-muted)]">LLC · BOARDROOM VAULT</div></div></Link>
        <div className="axi-status">R&amp;D runtime online</div>
        <button className="axi-link" onClick={logout}>Sign out · {initials(user?.name)}</button>
      </div>
    </header>
    <div className="axi-workspace mx-auto flex max-w-[1500px]">
      <aside className="axi-sidebar shrink-0 px-4 py-7 md:min-h-[calc(100vh-65px)]">
        <div className="mb-7 px-3"><p className="axi-kicker">Agent-led R&amp;D and IP licensing</p><p className="mt-2 text-sm text-[var(--axi-cream)]">{user?.name || "Authorized user"}</p><p className="mt-1 text-xs text-[var(--axi-muted)]">Evidence-governed records</p></div>
        <nav className="flex gap-1 overflow-x-auto md:flex-col">{visibleLinks.map(item => { const Icon = item.icon; return <Link key={item.href} href={item.href} className={`axi-link flex items-center gap-3 whitespace-nowrap rounded-sm px-3 py-3 ${location === item.href ? "active bg-[rgba(215,183,105,.08)]" : ""}`}><Icon size={15}/>{item.label}</Link>; })}</nav>
        <div className="mt-9 hidden px-3 md:block"><div className="axi-rule mb-5"/><p className="axi-kicker">Trade-secret boundary</p><p className="mt-2 text-xs leading-5 text-[var(--axi-muted)]">Dynamic Root substance remains restricted. Only evidence-linked artifacts and metadata may enter governed R&amp;D workflows.</p></div>
      </aside>
      <main className="axi-content px-5 py-8 md:px-10 md:py-11"><div className="mb-8 flex flex-wrap items-end justify-between gap-4"><div><p className="axi-kicker">{eyebrow}</p><h1 className="axi-serif mt-2 text-2xl font-bold text-[var(--axi-cream)] md:text-3xl">{title}</h1></div><span className="axi-chip">{COMPANY_NAME}</span></div>{children}</main>
    </div>
  </div>;
}

function AccessGate() {
  return <div className="axi-page axi-grid flex min-h-screen items-center justify-center p-5"><section className="axi-frame w-full max-w-lg p-8 text-center md:p-12"><div className="axi-step-line mx-auto w-fit"><i/><i/><i/><i/></div><p className="axi-kicker mt-8">Authorized access only</p><h1 className="axi-serif mt-3 text-2xl font-bold md:text-3xl">The Boardroom Vault is secured.</h1><p className="mx-auto mt-5 max-w-md text-sm leading-7 text-[var(--axi-muted)]">Sign in to enter Axi Sovereign, LLC’s internal agent-led R&amp;D and IP-licensing Boardroom. Recovered material appears only when it has an attributable evidence record.</p><button className="axi-button mt-8" onClick={() => startLogin()}>Authenticate workspace</button></section></div>;
}

export function BoardroomPage() {
  return <AxiWorkspace eyebrow="Strategic command" title="The Boardroom"><Boardroom /></AxiWorkspace>;
}

export function ProposalsPage() {
  const { user } = useAuth();
  const session = trpc.boardroom.getOrCreateSession.useMutation();
  const [sessionId, setSessionId] = useState<number>();
  const [statement, setStatement] = useState("");
  const [context, setContext] = useState("");
  const proposals = trpc.boardroom.proposals.useQuery({ sessionId: sessionId ?? 0 }, { enabled: Boolean(sessionId) });
  const record = trpc.boardroom.recordProposal.useMutation({ onSuccess: () => { setStatement(""); setContext(""); proposals.refetch(); } });
  const mayRecord = user?.role === "admin" && Boolean(sessionId) && Boolean(statement.trim()) && !record.isPending;

  useEffect(() => {
    if (!sessionId && !session.isPending) session.mutate(undefined, { onSuccess: value => setSessionId(value.id) });
  }, [sessionId, session]);

  return <AxiWorkspace eyebrow="Human governance record" title="Proposal register"><div className="grid gap-6 xl:grid-cols-[390px_minmax(0,1fr)]"><section className="axi-frame p-6"><p className="axi-kicker">New working record</p><h2 className="axi-serif mt-2 text-lg">Record a proposal</h2><p className="mt-3 text-sm leading-6 text-[var(--axi-muted)]">A proposal is a human-authored working record. Recording it does not create a vote, approval, policy, legal conclusion, or authoritative company decision.</p><form className="mt-6 space-y-4" onSubmit={event => { event.preventDefault(); if (mayRecord && sessionId) record.mutate({ sessionId, statement: statement.trim(), context: context.trim() || undefined }); }}><div><label className="axi-kicker">Proposal statement</label><textarea value={statement} onChange={event => setStatement(event.target.value)} className="axi-input mt-2 min-h-28 resize-y" maxLength={2000} placeholder="State the action, question, or issue to be preserved for human review." disabled={user?.role !== "admin"}/></div><div><label className="axi-kicker">Context · optional</label><textarea value={context} onChange={event => setContext(event.target.value)} className="axi-input mt-2 min-h-24 resize-y" maxLength={6000} placeholder="Record evidence, constraints, open questions, or required reviewers." disabled={user?.role !== "admin"}/></div><button type="submit" className="axi-button w-full" disabled={!mayRecord}>{record.isPending ? "Recording…" : "Record proposal"}</button>{user?.role !== "admin" ? <p className="text-xs leading-6 text-[var(--axi-muted)]">Only the workspace administrator can create a proposal record.</p> : null}{record.error ? <p className="text-xs text-red-300">{record.error.message}</p> : null}</form></section><section className="axi-frame overflow-hidden"><div className="border-b border-[var(--axi-line)] px-6 py-5"><p className="axi-kicker">Fresh session register</p><p className="mt-2 text-sm text-[var(--axi-muted)]">Each entry is hash-linked into the clean recovery ledger and remains a non-authoritative record.</p></div><div className="divide-y divide-[var(--axi-line)]">{proposals.isLoading || session.isPending ? <p className="p-6 text-sm text-[var(--axi-muted)]">Preparing fresh proposal record…</p> : null}{proposals.data?.length ? proposals.data.map(proposal => <article key={proposal.id} className="p-6"><div className="flex flex-wrap items-start justify-between gap-3"><span className="axi-chip">{proposal.status}</span><code className="axi-mono text-[.65rem] text-[var(--axi-gold)]">{proposal.statementHash.slice(0, 18)}…</code></div><p className="mt-4 text-sm leading-7 text-[var(--axi-cream)]">{proposal.statement}</p>{proposal.context ? <p className="mt-3 border-l border-[var(--axi-line-strong)] pl-4 text-sm leading-6 text-[var(--axi-muted)]">{proposal.context}</p> : null}<p className="axi-mono mt-4 text-[.65rem] text-[var(--axi-muted)]">Recorded {new Date(proposal.createdAt).toLocaleString()} · human-authored · no generated outcome</p></article>) : <p className="p-10 text-center text-sm leading-7 text-[var(--axi-muted)]">No proposals have been recorded in this fresh session.</p>}</div></section></div></AxiWorkspace>;
}

export function AdminPage() {
  const { user } = useAuth();
  const overview = trpc.admin.overview.useQuery(undefined, { enabled: user?.role === "admin" });
  const rosterEvidence = trpc.admin.rosterEvidence.useQuery(undefined, { enabled: user?.role === "admin" });
  const portability = trpc.portability.snapshot.useQuery(undefined, { enabled: user?.role === "admin" });
  if (user?.role !== "admin") return <AxiWorkspace eyebrow="Access boundary" title="Administration"><section className="axi-frame max-w-xl p-7"><p className="axi-kicker">Administrator access required</p><p className="mt-4 text-sm leading-7 text-[var(--axi-muted)]">This fresh-environment overview intentionally exposes no user data, historical activity, financial metrics, or operational controls to non-administrators.</p></section></AxiWorkspace>;
  const measures = overview.data ? [
    ["Recovered profiles", overview.data.profiles, "Approved source baseline"],
    ["Fresh sessions", overview.data.sessions, "Current environment only"],
    ["Recorded messages", overview.data.messages, "No historical import"],
    ["Proposal records", overview.data.proposals, "Human-authored only"],
    ["Vault documents", overview.data.vaultDocuments, "Fresh secure ingestion"],
    ["Ledger entries", overview.data.ledgerEntries, "New provenance chain"],
  ] : [];
  return <AxiWorkspace eyebrow="Administrator control" title="Recovery overview"><section className="axi-frame p-6 md:p-8"><div className="flex flex-wrap items-start justify-between gap-5"><div><p className="axi-kicker">Live aggregate counts</p><h2 className="axi-serif mt-2 text-xl">Fresh-environment administration</h2></div><span className="axi-status">Admin only</span></div><p className="mt-5 max-w-4xl text-sm leading-7 text-[var(--axi-muted)]">This recovery view uses current aggregate counts from the clean database. It intentionally excludes historical ticketing constructs, unsupported commercial assumptions, historical users, unverified AI activity, and any unverified operational claims from the recovered source.</p><div className="mt-7 grid gap-px bg-[var(--axi-line)] sm:grid-cols-2 xl:grid-cols-3">{overview.isLoading ? <p className="col-span-full bg-[var(--axi-panel)] p-6 text-sm text-[var(--axi-muted)]">Loading fresh control records…</p> : measures.map(([label, value, note]) => <article key={String(label)} className="bg-[var(--axi-panel)] p-5"><p className="axi-kicker">{label}</p><p className="axi-serif mt-4 text-3xl text-[var(--axi-gold-bright)]">{value}</p><p className="mt-3 text-xs text-[var(--axi-muted)]">{note}</p></article>)}</div></section><section className="axi-frame mt-6 p-6"><div className="flex flex-wrap items-start justify-between gap-5"><div><p className="axi-kicker">Checksum-linked roster evidence</p><h2 className="axi-serif mt-2 text-lg">Visible session-list reconciliation</h2></div><span className="axi-status">No image re-opened</span></div><p className="mt-4 max-w-5xl text-sm leading-7 text-[var(--axi-muted)]">Names were transcribed only from the screenshot already visible in the owner’s message. Exact matches corroborate existing source-backed identities; unmatched names remain non-active leads with no inferred role, credential, capability, or routing path.</p>{rosterEvidence.data ? <><div className="mt-5 grid gap-px bg-[var(--axi-line)] sm:grid-cols-3"><article className="bg-[var(--axi-panel)] p-5"><p className="axi-kicker">Exact matches</p><p className="axi-serif mt-3 text-3xl text-[var(--axi-gold-bright)]">{rosterEvidence.data.exactSourceBackedMatches.length}</p></article><article className="bg-[var(--axi-panel)] p-5"><p className="axi-kicker">Likely matches asserted</p><p className="axi-serif mt-3 text-3xl text-[var(--axi-gold-bright)]">{rosterEvidence.data.likelyUnconfirmedMatches.length}</p></article><article className="bg-[var(--axi-panel)] p-5"><p className="axi-kicker">Non-active leads</p><p className="axi-serif mt-3 text-3xl text-[var(--axi-gold-bright)]">{rosterEvidence.data.unmatchedRecoveryLeads.length}</p></article></div><div className="mt-5 grid gap-5 xl:grid-cols-2"><article className="border border-[var(--axi-line)] p-5"><p className="axi-kicker">Corroborated active names</p><p className="mt-3 text-sm leading-7 text-[var(--axi-cream)]">{rosterEvidence.data.exactSourceBackedMatches.join(" · ")}</p></article><article className="border border-[var(--axi-line)] p-5"><p className="axi-kicker">Unmatched recovery leads · not active</p><p className="mt-3 text-sm leading-7 text-[var(--axi-muted)]">{rosterEvidence.data.unmatchedRecoveryLeads.join(" · ")}</p></article></div><p className="axi-mono mt-5 break-all text-[.65rem] text-[var(--axi-muted)]">Evidence SHA-256: {rosterEvidence.data.sha256}</p></> : <p className="mt-5 text-sm text-[var(--axi-muted)]">Loading protected roster evidence…</p>}</section><section className="axi-frame mt-6 p-6"><div className="flex flex-wrap items-start justify-between gap-5"><div><p className="axi-kicker">Portability contract</p><h2 className="axi-serif mt-2 text-lg">Owner-controlled migration snapshot</h2></div><span className="axi-status">No data moved</span></div><p className="mt-4 max-w-5xl text-sm leading-7 text-[var(--axi-muted)]">This secret-free snapshot records exportable counts, object inventory state, audit-chain endpoints, and the versioned manifest hash. It does not include object bytes, presigned URLs, credentials, or an automatic migration pathway.</p>{portability.data ? <><div className="mt-5 grid gap-px bg-[var(--axi-line)] sm:grid-cols-4"><article className="bg-[var(--axi-panel)] p-5"><p className="axi-kicker">Manifest version</p><p className="axi-serif mt-3 text-lg text-[var(--axi-gold-bright)]">{portability.data.schemaVersion}</p></article><article className="bg-[var(--axi-panel)] p-5"><p className="axi-kicker">Vault references</p><p className="axi-serif mt-3 text-3xl text-[var(--axi-gold-bright)]">{portability.data.objectInventory.records}</p></article><article className="bg-[var(--axi-panel)] p-5"><p className="axi-kicker">Forensic events</p><p className="axi-serif mt-3 text-3xl text-[var(--axi-gold-bright)]">{portability.data.counts.forensicEvents}</p></article><article className="bg-[var(--axi-panel)] p-5"><p className="axi-kicker">Secret values</p><p className="axi-serif mt-3 text-lg text-[var(--axi-gold-bright)]">Excluded</p></article></div><p className="axi-mono mt-5 break-all text-[.65rem] text-[var(--axi-muted)]">Manifest SHA-256: {portability.data.manifestHash}</p><p className="axi-mono mt-2 break-all text-[.65rem] text-[var(--axi-muted)]">Snapshot SHA-256: {portability.data.snapshotHash}</p></> : <p className="mt-5 text-sm text-[var(--axi-muted)]">Preparing protected portability snapshot…</p>}</section><section className="axi-frame mt-6 p-6"><p className="axi-kicker">Control boundary</p><p className="mt-3 max-w-4xl text-sm leading-7 text-[var(--axi-muted)]">This is a monitoring surface, not a ticketing, billing, employee-management, compliance, autonomous-control, or migration-execution system. Data movement requires a separately authorized export, destination security design, restore rehearsal, and cutover approval.</p></section></AxiWorkspace>;
}

function Boardroom() {
  const session = trpc.boardroom.getOrCreateSession.useMutation();
  const agents = trpc.agents.list.useQuery();
  const [sessionId, setSessionId] = useState<number>();
  const [draft, setDraft] = useState("");
  const [selectedAgent, setSelectedAgent] = useState("sigma");
  const [roomAgents, setRoomAgents] = useState<string[]>(["sigma"]);
  const [lastHiveCycle, setLastHiveCycle] = useState<{ sprintId: number; runHash: string; synthesisGenerated: boolean; opportunity: { id: number; opportunityNumber: string; status: "idea" } | null }>();
  const messages = trpc.boardroom.messages.useQuery({ sessionId: sessionId ?? 0 }, { enabled: Boolean(sessionId) });
  const voiceMappings = trpc.voice.mappings.useQuery();
  const send = trpc.boardroom.sendMessage.useMutation({ onSuccess: () => { setDraft(""); messages.refetch(); } });
  const roundtable = trpc.boardroom.roundtable.useMutation({ onSuccess: () => { setDraft(""); messages.refetch(); } });
  const autonomousCycle = trpc.boardroom.autonomousCycle.useMutation({ onSuccess: result => { setDraft(""); messages.refetch(); setLastHiveCycle({ sprintId: result.sprintId, runHash: result.runHash, synthesisGenerated: result.synthesis.generated, opportunity: result.opportunity }); } });
  const archive = trpc.boardroom.archiveSession.useMutation({ onSuccess: () => { setSessionId(undefined); } });
  const { connectionState, send: streamSend, subscribe: streamSubscribe } = useBoardroomSSE();
  const [streamingAgents, setStreamingAgents] = useState<Map<string, { name: string; content: string; color: string | null }>>(new Map());
  const [referrals, setReferrals] = useState<Array<{ fromAgentName: string; referredName: string; referredSlug: string; referredDivision: string }>>([]);

  useEffect(() => {
    const unsubscribe = streamSubscribe(message => {
      if (message.type === "agents_responding") { setStreamingAgents(new Map()); setReferrals([]); }
      if (message.type === "agent_stream_start") setStreamingAgents(current => new Map(current).set(message.agentSlug, { name: message.agentName, content: "", color: message.agentColor }));
      if (message.type === "agent_stream_chunk") setStreamingAgents(current => {
        const next = new Map(current);
        const previous = next.get(message.agentSlug) ?? { name: message.agentSlug, content: "", color: null };
        next.set(message.agentSlug, { ...previous, content: previous.content + message.chunk });
        return next;
      });
      if (message.type === "agent_referral") setReferrals(current => [...current, ...message.referrals.map(referral => ({ fromAgentName: message.fromAgentName, ...referral }))]);
      if (message.type === "all_agents_complete") { setDraft(""); messages.refetch(); }
    });
    return () => { unsubscribe(); };
  }, [messages, streamSubscribe]);

  useEffect(() => {
    if (!sessionId && !session.isPending) session.mutate(undefined, { onSuccess: value => setSessionId(value.id) });
  }, [sessionId, session]);

  const agentList = agents.data ?? [];
  const selected = agentList.find(agent => agent.slug === selectedAgent);
  const routingSuggestions = useMemo(() => {
    const normalized = draft.trim().toLowerCase();
    if (normalized.length < 3) return [];
    return agentList
      .filter(agent => agent.slug !== selectedAgent)
      .map(agent => ({ agent, score: agent.routingKeywords.reduce((score, keyword) => score + (normalized.includes(keyword.toLowerCase()) ? 1 : 0), 0) }))
      .filter(item => item.score > 0)
      .sort((a, b) => b.score - a.score || a.agent.name.localeCompare(b.agent.name))
      .slice(0, 3)
      .map(item => item.agent);
  }, [agentList, draft, selectedAgent]);
  const toggleRoomAgent = (slug: string) => { setSelectedAgent(slug); setRoomAgents(current => current.includes(slug) ? current : current.length < 8 ? [...current, slug] : current); };
  const canSend = Boolean(sessionId && draft.trim() && connectionState !== "streaming" && !roundtable.isPending);
  const canAskRoom = Boolean(sessionId && draft.trim() && roomAgents.length > 0 && !send.isPending && !roundtable.isPending && !autonomousCycle.isPending);
  const canRunCycle = Boolean(sessionId && draft.trim() && !send.isPending && !roundtable.isPending && !autonomousCycle.isPending);
  return <div className="grid gap-6 xl:grid-cols-[265px_minmax(0,1fr)]">
    <aside className="axi-frame p-4"><p className="axi-kicker">Hive participants</p><p className="mt-2 text-xs leading-5 text-[var(--axi-muted)]">Every active source-backed profile can be invited into this strategy room.</p><div className="mt-4 space-y-2">{agentList.map(agent => <button key={agent.slug} onClick={() => toggleRoomAgent(agent.slug)} className={`w-full border p-3 text-left transition-colors ${selectedAgent === agent.slug ? "border-[var(--axi-gold)] bg-[rgba(215,183,105,.1)]" : "border-[var(--axi-line)] hover:border-[var(--axi-line-strong)]"}`}><div className="flex items-center gap-3"><span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: agent.accent }}/><span className="axi-serif text-xs text-[var(--axi-cream)]">{agent.name}</span></div><p className="ml-[1.4rem] mt-1 text-xs text-[var(--axi-muted)]">{agent.title}</p></button>)}</div></aside>
    <section className="axi-frame flex min-h-[620px] flex-col"><header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--axi-line)] px-5 py-4"><div><p className="axi-kicker">Hive strategy session {sessionId ? `#${sessionId}` : "initializing"}</p><p className="mt-1 text-sm text-[var(--axi-cream)]">{roomAgents.length} active participant{roomAgents.length === 1 ? "" : "s"} in this room · {selected?.name || "SIGMA"} is focused.</p><p className="mt-2 text-xs leading-5 text-[var(--axi-muted)]">Dynamic Root stewardship → lattice and materials R&amp;D → licensable technical packages</p></div><button className="axi-button secondary" disabled={!sessionId || archive.isPending} onClick={() => sessionId && archive.mutate({ sessionId })}><Archive size={14} className="mr-2 inline"/>Archive session</button></header>
      <div className="flex-1 space-y-4 overflow-y-auto p-5">{messages.isLoading || session.isPending ? <p className="axi-kicker">Preparing clean session record…</p> : null}{messages.data?.length === 0 ? <div className="py-16 text-center"><Fingerprint className="mx-auto text-[var(--axi-gold)]" size={34}/><h2 className="axi-serif mt-4 text-lg">The strategy room is ready.</h2><p className="mx-auto mt-3 max-w-md text-sm leading-6 text-[var(--axi-muted)]">Bring any active participant into the room, ask one specialist directly, or convene the selected group around a research or licensing question.</p></div> : null}{messages.data?.map(message => { const attributedAgent = message.role === "assistant" ? agentList.find(agent => agent.id === message.agentId) : undefined; const voice = attributedAgent ? voiceMappings.data?.find(mapping => mapping.agentSlug === attributedAgent.slug) : undefined; return <article key={message.id} className={`axi-message ${message.role === "assistant" ? "assistant" : ""}`}><div className="mb-2 flex items-center justify-between gap-4"><span className="axi-kicker">{attributedAgent?.name || (message.role === "assistant" ? "Hive participant" : "Chairman")}</span><span className="axi-mono text-[.62rem] text-[var(--axi-muted)]">{new Date(message.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span></div><p className="whitespace-pre-wrap text-sm leading-7 text-[var(--axi-cream)]">{message.content}</p>{voice ? <BoardroomVoiceButton messageId={message.id} voiceName={voice.voiceName}/> : null}</article>; })}{streamingAgents.size > 0 ? <div className="space-y-3 border-t border-[var(--axi-line)] pt-4"><p className="axi-kicker">Live Hive dialogue · {connectionState}</p>{Array.from(streamingAgents.entries()).map(([slug, agent]) => <article key={slug} className="axi-message assistant"><div className="mb-2 flex items-center gap-3"><span className="h-2.5 w-2.5 rounded-full" style={{ background: agent.color || "var(--axi-gold)" }}/><span className="axi-kicker">{agent.name}</span><span className="axi-chip">STREAMING</span></div><p className="whitespace-pre-wrap text-sm leading-7 text-[var(--axi-cream)]">{agent.content || "Listening…"}</p></article>)}</div> : null}{referrals.length > 0 ? <div className="border border-[var(--axi-gold)]/40 bg-[rgba(215,183,105,.06)] p-4"><p className="axi-kicker">Cross-domain referrals</p><div className="mt-2 space-y-2">{referrals.map((referral, index) => <p key={`${referral.referredSlug}-${index}`} className="flex flex-wrap items-center gap-2 text-sm leading-6 text-[var(--axi-cream)]"><span><span className="text-[var(--axi-gold-bright)]">{referral.fromAgentName}</span> recommends <span className="text-[var(--axi-gold-bright)]">{referral.referredName}</span> · {referral.referredDivision}</span><button type="button" className="axi-chip transition-colors hover:border-[var(--axi-gold)]" onClick={() => toggleRoomAgent(referral.referredSlug)}>{roomAgents.includes(referral.referredSlug) ? "Invited" : "Invite to room"}</button></p>)}</div></div> : null}</div>
      <form className="border-t border-[var(--axi-line)] p-4" onSubmit={event => { event.preventDefault(); if (canSend && sessionId) void streamSend({ sessionId, content: draft.trim(), targetAgentSlugs: [selectedAgent] }); }}><label className="axi-kicker">Directive or question</label><textarea value={draft} onChange={event => setDraft(event.target.value)} className="axi-input mt-2 min-h-28 resize-y" placeholder="State the objective, available evidence, constraints, and the decision you need to make." maxLength={6000}/>{routingSuggestions.length ? <div className="mt-3 border border-[var(--axi-line)] bg-black/20 p-3"><p className="axi-kicker">Source-backed routing suggestions</p><div className="mt-2 flex flex-wrap gap-2">{routingSuggestions.map(agent => <button type="button" className="axi-chip transition-colors hover:border-[var(--axi-gold)]" key={agent.slug} onClick={() => toggleRoomAgent(agent.slug)}>{agent.name}</button>)}</div><p className="mt-2 text-[.65rem] leading-5 text-[var(--axi-muted)]">Suggestions add a source-backed profile to this room; no incomplete historical profile is activated.</p></div> : null}<div className="mt-3 flex flex-wrap gap-2"><span className="axi-kicker self-center">Room participants</span>{roomAgents.map(slug => { const agent = agentList.find(item => item.slug === slug); return agent ? <button type="button" className="axi-chip transition-colors hover:border-[var(--axi-gold)]" key={slug} onClick={() => setSelectedAgent(slug)}>{agent.name}</button> : null; })}</div><div className="mt-3 flex flex-wrap items-center justify-between gap-3"><p className="text-xs text-[var(--axi-muted)]">Ask one agent, convene the room, or start a research cycle for the current objective.</p><div className="flex gap-2"><button className="axi-button secondary" type="submit" disabled={!canSend}>{send.isPending ? "Consulting…" : "Ask focused agent"}</button><button className="axi-button" type="button" disabled={!canAskRoom || connectionState === "streaming"} onClick={() => sessionId && void streamSend({ sessionId, content: draft.trim(), targetAgentSlugs: roomAgents })}>{connectionState === "streaming" ? "Room speaking…" : "Ask the room"}</button><button className="axi-button" type="button" disabled={!canRunCycle} onClick={() => sessionId && autonomousCycle.mutate({ sessionId, objective: draft.trim() })}>{autonomousCycle.isPending ? "Hive working…" : "Run Hive research cycle"}</button></div></div>{send.error || roundtable.error || autonomousCycle.error ? <p className="mt-3 text-xs text-red-300">{send.error?.message || roundtable.error?.message || autonomousCycle.error?.message}</p> : null}{connectionState === "disconnected" || connectionState === "error" ? <p className="mt-3 text-xs text-amber-200">Live stream is unavailable; the Boardroom remains available through the bounded fallback route.</p> : null}</form>
      {lastHiveCycle ? <div className="border-t border-[var(--axi-gold)]/40 bg-[rgba(215,183,105,.06)] p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="axi-kicker">Hive cycle handoff</p><p className="mt-2 text-sm text-[var(--axi-cream)]">Research sprint #{lastHiveCycle.sprintId} · SIGMA synthesis {lastHiveCycle.synthesisGenerated ? "recorded" : "held in continuity mode"}</p></div><code className="axi-mono text-[.62rem] text-[var(--axi-muted)]">{lastHiveCycle.runHash.slice(0, 16)}…</code></div>{lastHiveCycle.opportunity ? <div className="mt-3 flex flex-wrap items-center justify-between gap-3"><p className="text-sm leading-6 text-[var(--axi-muted)]">{lastHiveCycle.opportunity.opportunityNumber} is recorded as an unvalidated licensing idea candidate for human review.</p><Link className="axi-button secondary" href="/license-opportunities">Review opportunity</Link></div> : <p className="mt-3 text-xs leading-6 text-[var(--axi-muted)]">No commercial candidate was created because the real-response and synthesis evidence threshold was not met.</p>}</div> : null}
    </section>
  </div>;
}

export function AgentsPage() {
  const agents = trpc.agents.list.useQuery();
  return <AxiWorkspace eyebrow="Recovered capability" title="Agent roster"><div className="axi-frame overflow-hidden"><div className="grid gap-px bg-[var(--axi-line)] md:grid-cols-2">{agents.data?.map(agent => <article key={agent.slug} className="bg-[var(--axi-panel)] p-6"><div className="flex items-start justify-between gap-4"><div><p className="axi-kicker">{agent.division}</p><h2 className="axi-serif mt-2 text-lg text-[var(--axi-cream)]">{agent.name}</h2><p className="mt-1 text-sm text-[var(--axi-gold)]">{agent.title}</p></div><span className="h-3 w-3 rounded-full" style={{ background: agent.accent }}/></div><p className="mt-5 text-sm leading-6 text-[var(--axi-muted)]">{agent.specialty}</p>{agent.operationalBoundary ? <p className="mt-4 border-l border-[var(--axi-line-strong)] pl-4 text-xs leading-6 text-[var(--axi-muted)]">{agent.operationalBoundary}</p> : null}<div className="mt-6 flex flex-wrap items-center gap-2"><span className="axi-chip">Source definition recovered</span><span className="axi-chip">{agent.status}</span><span className="axi-chip">{agent.sourceEvidence?.kind === "repository" ? "Repository evidence" : "Supplied document"}</span></div></article>)}</div></div><section className="axi-frame mt-6 p-6"><p className="axi-kicker">Roster recovery boundary</p><h2 className="axi-serif mt-2 text-lg text-[var(--axi-cream)]">Twenty source-backed profiles are active in the clean environment.</h2><p className="mt-4 max-w-4xl text-sm leading-7 text-[var(--axi-muted)]">The repository provides 19 complete profile definitions, and the supplied Lattice Engineering master knowledge base supports one additional bounded profile. The owner-described 41-profile environment is not yet fully recovered; 21 profile definitions remain unaccounted for. Source-recovered names and titles are AI personas, not proof of real identities, professional credentials, licensure, employment, authority, or historical activity.</p><p className="mt-3 max-w-4xl text-sm leading-7 text-[var(--axi-muted)]">The repository comment says “13 legal specialists,” but its complete agent-definition array contains 12 legal-labelled profiles. Four more names occur only in the referral registry without full prompts. Those incomplete candidates remain archive evidence and are not activated.</p></section></AxiWorkspace>;
}

const archivedLatticeFacts = [
  ["Archive context", "ARCHIMEDES OF ENGINEERING — Master Knowledge Base"],
  ["Archive-reported frequency", "2.4 kHz"],
  ["Archive-reported amplitude", "0.003 mm"],
  ["Archive-reported lattice", "TPMS Gyroid · W-AM · inverted pyramid"],
  ["Archive-reported target", "15,000 PSI"],
];

const gyroidGeometryFacts = [
  ["Asset", "Gyroid lattice · binary STL"],
  ["Units", "Millimetres · user-confirmed"],
  ["Mesh", "6,480 triangles"],
  ["Envelope", "10.433 × 10.500 × 10.500 mm"],
  ["Surface estimate", "1,619.999772 mm²"],
  ["Integrity", "SHA-256 · 5c0d2f6e…f299dec1"],
];

const latticeKnowledgeScope = [
  "TPMS and hierarchical lattice taxonomy",
  "Refractory-material process constraints",
  "Fusion and biomedical research contexts",
  "Simulation and implicit-modeling tool references",
  "Dynamic-routing research concept",
  "Intended downstream engineering file formats",
];

export function LatticePage() {
  return <AxiWorkspace eyebrow="Recovered reference" title="Lattice Engineering archive">
    <section className="axi-frame p-6 md:p-8"><div className="flex flex-wrap items-start justify-between gap-5"><div><p className="axi-kicker">Direct source evidence · master knowledge base</p><h2 className="axi-serif mt-2 text-xl text-[var(--axi-cream)]">Lattice Engineering Agent profile recovered.</h2></div><span className="axi-status">Bounded profile</span></div><p className="mt-5 max-w-4xl text-sm leading-7 text-[var(--axi-muted)]">The supplied master knowledge-base PDF directly supports recovery of a specialized Lattice Engineering Agent and its research taxonomy. It does not establish that archived constants, proprietary methods, simulations, manufacturing outputs, biomedical uses, fusion applications, or performance statements were independently validated or implemented.</p><div className="mt-7 grid gap-px bg-[var(--axi-line)] md:grid-cols-2 xl:grid-cols-3">{latticeKnowledgeScope.map(item => <article key={item} className="bg-[var(--axi-panel)] p-4"><p className="axi-kicker">Recovered scope</p><p className="axi-serif mt-3 text-sm text-[var(--axi-cream)]">{item}</p></article>)}</div><div className="mt-6 border-t border-[var(--axi-line)] pt-5 text-xs leading-6 text-[var(--axi-muted)]"><BookOpenCheck className="mr-2 inline text-[var(--axi-gold)]" size={15}/>Source integrity: <code className="axi-mono text-[var(--axi-gold)]">bd25898d…e8e71c1</code>. References, numerical parameters, and software claims require current source and qualified engineering verification before operational use.</div></section>
    <section className="axi-frame mt-6 p-6 md:p-8"><div className="flex flex-wrap items-start justify-between gap-5"><div><p className="axi-kicker">Archive source · MHT snapshot</p><h2 className="axi-serif mt-2 text-xl text-[var(--axi-cream)]">A recovered engineering reference—not a live validation.</h2></div><span className="axi-status">Archive-reported</span></div><p className="mt-5 max-w-4xl text-sm leading-7 text-[var(--axi-muted)]">The supplied Axi Sovereign archive captured the former <strong className="font-medium text-[var(--axi-cream)]">Lattice Engineering</strong> page, its navigation taxonomy, and a static knowledge-base snapshot. These values are preserved as historical reference material only. They have not been independently verified, calculated, or represented as current engineering output in this clean environment.</p><div className="mt-7 grid gap-px bg-[var(--axi-line)] md:grid-cols-2 xl:grid-cols-5">{archivedLatticeFacts.map(([label, value]) => <article key={label} className="bg-[var(--axi-panel)] p-4"><p className="axi-kicker">{label}</p><p className="axi-serif mt-3 text-sm text-[var(--axi-cream)]">{value}</p></article>)}</div></section>
    <section className="axi-frame mt-6 p-6 md:p-8"><div className="flex flex-wrap items-start justify-between gap-5"><div><p className="axi-kicker">Geometry evidence · supplied STL</p><h2 className="axi-serif mt-2 text-xl text-[var(--axi-cream)]">Gyroid asset receipt</h2></div><span className="axi-status">Archive-only metadata</span></div><p className="mt-5 max-w-4xl text-sm leading-7 text-[var(--axi-muted)]">This record reflects passive analysis of the supplied binary STL only. It confirms mesh and dimensional metadata for recovery tracking; it does not certify printability, material selection, simulation results, safety, or engineering performance.</p><div className="mt-7 grid gap-px bg-[var(--axi-line)] md:grid-cols-2 xl:grid-cols-3">{gyroidGeometryFacts.map(([label, value]) => <article key={label} className="bg-[var(--axi-panel)] p-4"><p className="axi-kicker">{label}</p><p className="axi-serif mt-3 text-sm text-[var(--axi-cream)]">{value}</p></article>)}</div></section>
    <section className="mt-6 grid gap-6 xl:grid-cols-[1.1fr_.9fr]"><article className="axi-frame p-6"><p className="axi-kicker">Recovered navigation taxonomy</p><h2 className="axi-serif mt-2 text-lg">Engineering surface preserved in the archive</h2><div className="mt-5 flex flex-wrap gap-2">{["Architectures", "W constants", "Lattice constants", "Domains", "Software", "3D Viewer", "Dynamic Routing", "White Papers", "Quantum Materials", "Verification"].map(item => <span className="axi-chip" key={item}>{item}</span>)}</div><p className="mt-6 text-sm leading-7 text-[var(--axi-muted)]">The clean rebuild retains this taxonomy as a reference for future, separately validated engineering modules. It does not activate simulation, materials analysis, or design outputs from an archived web page.</p></article><article className="axi-frame p-6"><p className="axi-kicker">Archived consultation prompts</p><h2 className="axi-serif mt-2 text-lg">Prompts recovered as research questions</h2><ul className="mt-5 space-y-3 text-sm leading-6 text-[var(--axi-muted)]"><li>What TPMS geometry is best for osseointegration?</li><li>Design a tungsten lattice for a fusion divertor PFC.</li><li>Compare EBM versus L-PBF for tungsten additive manufacturing.</li><li>Explain Dynamic Routing and advanced lattice constants.</li></ul><div className="mt-6 border-t border-[var(--axi-line)] pt-5 text-xs leading-6 text-[var(--axi-muted)]"><BookOpenCheck className="mr-2 inline text-[var(--axi-gold)]" size={15}/>These are retained as archived research prompts, not recommendations, specifications, or claims of validated engineering performance.</div></article></section>
  </AxiWorkspace>;
}

function fileToBase64(file: File) { return new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result).split(",")[1] ?? ""); reader.onerror = () => reject(new Error("The selected file could not be read.")); reader.readAsDataURL(file); }); }

export function VaultPage() {
  const { user } = useAuth();
  const canAdminister = user?.role === "admin";
  const documents = trpc.vault.list.useQuery(undefined, { enabled: canAdminister });
  const [file, setFile] = useState<File>();
  const [classification, setClassification] = useState<"internal" | "confidential" | "restricted">("internal");
  const [reviewDocumentId, setReviewDocumentId] = useState("");
  const [reviewStatus, setReviewStatus] = useState<"verified" | "rejected">("verified");
  const [reviewNote, setReviewNote] = useState("");
  const upload = trpc.vault.upload.useMutation({ onSuccess: () => { setFile(undefined); documents.refetch(); } });
  const review = trpc.vault.updateStatus.useMutation({ onSuccess: () => { setReviewDocumentId(""); setReviewNote(""); documents.refetch(); } });
  const openFile = trpc.files.downloadFile.useMutation({
    onSuccess: data => {
      const link = document.createElement("a");
      link.href = data.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.download = data.fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    },
  });
  async function onFileChange(event: ChangeEvent<HTMLInputElement>) { const next = event.target.files?.[0]; if (next && next.size <= 5 * 1024 * 1024) setFile(next); else if (next) alert("Vault uploads are limited to 5 MB in the clean validation build."); }
  async function uploadFile() { if (!file) return; const base64 = await fileToBase64(file); upload.mutate({ fileName: file.name, fileType: file.type || "application/octet-stream", base64, classification }); }
  const pendingDocuments = documents.data?.filter(document => document.status === "pending" && document.objectAvailability === "managed") ?? [];
  function reviewDocument(event: FormEvent) { event.preventDefault(); if (canAdminister && reviewDocumentId) review.mutate({ id: Number(reviewDocumentId), status: reviewStatus, reviewNote: reviewNote.trim() }); }
  if (!canAdminister) return <AxiWorkspace eyebrow="Access boundary" title="The Vault"><section className="axi-frame max-w-2xl p-7"><p className="axi-kicker">Administrator access required</p><h2 className="axi-serif mt-3 text-xl">Vault inventory and custody records are restricted.</h2><p className="mt-4 text-sm leading-7 text-[var(--axi-muted)]">Vault metadata may identify confidential artifacts and their integrity records. Only the workspace administrator can view, ingest, or disposition Vault documents.</p></section></AxiWorkspace>;
  return <AxiWorkspace eyebrow="Integrity & custody" title="The Vault"><div className="grid gap-6 xl:grid-cols-[360px_minmax(0,1fr)]"><section className="axi-frame p-6"><p className="axi-kicker">Secure ingestion</p><h2 className="axi-serif mt-2 text-lg">New document record</h2><p className="mt-3 text-sm leading-6 text-[var(--axi-muted)]">Every new file receives a SHA-256 integrity value and an event in the current forensic chain. Recovered historical metadata is listed below, but its original objects remain restricted until storage access and hashes are re-established.</p><div className="mt-6 space-y-4"><input className="axi-input text-xs" type="file" onChange={onFileChange} disabled={!canAdminister || upload.isPending}/><select className="axi-input" value={classification} onChange={event => setClassification(event.target.value as typeof classification)} disabled={!canAdminister}><option value="internal">Internal</option><option value="confidential">Confidential</option><option value="restricted">Restricted</option></select><button className="axi-button flex w-full items-center justify-center gap-2" disabled={!file || !canAdminister || upload.isPending} onClick={uploadFile}><Upload size={14}/>{upload.isPending ? "Hashing & storing…" : "Ingest document"}</button>{!canAdminister ? <p className="text-xs text-[var(--axi-muted)]">Vault ingestion is restricted to the workspace administrator.</p> : null}{upload.error ? <p className="text-xs text-red-300">{upload.error.message}</p> : null}</div></section><section className="axi-frame overflow-hidden"><div className="border-b border-[var(--axi-line)] px-6 py-5"><p className="axi-kicker">Vault inventory</p><p className="mt-2 text-xs text-[var(--axi-muted)]">Open is available only for current managed objects. Historical metadata-only records remain unavailable until their original bytes are recovered.</p></div><div className="overflow-x-auto"><table className="axi-table"><thead><tr><th>Document</th><th>Classification</th><th>Integrity</th><th>Status</th><th>Content</th></tr></thead><tbody>{documents.data?.length ? documents.data.map(document => <tr key={document.id}><td><p className="text-sm text-[var(--axi-cream)]">{document.fileName}</p><p className="axi-mono mt-1 text-[.62rem] text-[var(--axi-muted)]">{document.fileSizeBytes.toLocaleString()} bytes</p></td><td><span className="axi-chip">{document.classification}</span></td><td><code className="axi-mono text-[.65rem] text-[var(--axi-gold)]">{document.sha256Hash.slice(0, 16)}…</code></td><td><span className="axi-status">{document.objectAvailability === "managed" ? document.status : "metadata only"}</span></td><td>{document.objectAvailability === "managed" ? <button className="axi-link inline-flex items-center gap-1" type="button" disabled={openFile.isPending} onClick={() => openFile.mutate({ fileId: document.id })}><ArrowUpRight size={13}/>Open</button> : <span className="text-xs text-[var(--axi-muted)]">Original bytes unavailable</span>}</td></tr>) : <tr><td colSpan={5} className="py-16 text-center text-sm text-[var(--axi-muted)]">No Vault records are available.</td></tr>}</tbody></table>{openFile.error ? <p className="px-6 py-3 text-xs text-red-300">{openFile.error.message}</p> : null}</div></section></div>{canAdminister ? <section className="axi-frame mt-6 p-6"><p className="axi-kicker">Accountable intake review</p><h2 className="axi-serif mt-2 text-lg">Verify or reject an available pending document</h2><p className="mt-3 max-w-4xl text-sm leading-6 text-[var(--axi-muted)]">This status records intake review and is hash-linked to the ledger with the administrator and a required review note. It does not certify technical validity, legal sufficiency, safety, performance, or release authorization.</p><form className="mt-5 grid gap-4 md:grid-cols-[1.1fr_.5fr_1.4fr_auto]" onSubmit={reviewDocument}><label className="axi-field">Pending document<select className="axi-input mt-2" value={reviewDocumentId} onChange={event => setReviewDocumentId(event.target.value)} required><option value="">Select a pending document</option>{pendingDocuments.map(document => <option value={document.id} key={document.id}>{document.fileName} · {document.sha256Hash.slice(0, 12)}…</option>)}</select></label><label className="axi-field">Disposition<select className="axi-input mt-2" value={reviewStatus} onChange={event => setReviewStatus(event.target.value as typeof reviewStatus)}><option value="verified">Verified intake</option><option value="rejected">Rejected intake</option></select></label><label className="axi-field">Review note<textarea className="axi-input mt-2 min-h-20 resize-y" value={reviewNote} onChange={event => setReviewNote(event.target.value)} required minLength={3} maxLength={2000} placeholder="State the evidence reviewed and the limits of this intake disposition."/></label><button className="axi-button self-end" disabled={!reviewDocumentId || reviewNote.trim().length < 3 || review.isPending}>{review.isPending ? "Recording…" : "Record disposition"}</button>{review.error ? <p className="md:col-span-4 text-xs text-red-300">{review.error.message}</p> : null}</form></section> : null}</AxiWorkspace>;
}

export function LedgerPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const ledger = trpc.ledger.list.useQuery(undefined, { enabled: isAdmin });
  if (!isAdmin) return <AxiWorkspace eyebrow="Access boundary" title="Truth ledger"><section className="axi-frame max-w-2xl p-7"><p className="axi-kicker">Administrator access required</p><h2 className="axi-serif mt-3 text-xl">Custody and integrity records are restricted.</h2><p className="mt-4 text-sm leading-7 text-[var(--axi-muted)]">The ledger may reveal confidential artifact and activity metadata. It is limited to the workspace administrator.</p></section></AxiWorkspace>;
  return <AxiWorkspace eyebrow="Cryptographic record" title="Truth ledger"><section className="axi-frame overflow-hidden"><div className="flex items-center justify-between border-b border-[var(--axi-line)] px-6 py-5"><div><p className="axi-kicker">Fresh genesis chain</p><p className="mt-2 text-sm text-[var(--axi-muted)]">Ledger entries begin with the clean recovery environment.</p></div><Fingerprint className="text-[var(--axi-gold)]"/></div><div className="overflow-x-auto"><table className="axi-table"><thead><tr><th>Event</th><th>Description</th><th>Proof hash</th><th>Created</th></tr></thead><tbody>{ledger.data?.length ? ledger.data.map(entry => <tr key={entry.id}><td><span className="axi-chip">{entry.eventType.replaceAll("_", " ")}</span></td><td className="max-w-lg text-sm text-[var(--axi-cream)]">{entry.description}</td><td><code className="axi-mono text-[.65rem] text-[var(--axi-gold)]">{entry.proofHash.slice(0, 18)}…</code></td><td className="text-xs text-[var(--axi-muted)]">{new Date(entry.createdAt).toLocaleString()}</td></tr>) : <tr><td colSpan={4} className="py-16 text-center text-sm text-[var(--axi-muted)]">No entries yet. Vault ingestion and session archiving will create new evidence records.</td></tr>}</tbody></table></div></section></AxiWorkspace>;
}

const masterEvidenceLabelText: Record<string, string> = {
  byte_integrity_verified_claim_unvalidated: "Byte-integrity verified; technical claim unvalidated",
  previously_reviewed_byte_check_pending: "Previously reviewed; current byte check pending",
  source_provided_claim: "Source-provided claim",
  open_evidence_gap: "Open evidence gap",
};

const masterEvidenceTrackText: Record<string, string> = {
  lattice: "Lattice",
  materials: "Materials",
  cryptographic: "Cryptographic",
  medical: "Medical",
  inspection: "Inspection",
  secure_documents: "Secure documents",
};

const masterEvidenceSourceFamilyText: Record<string, string> = {
  vault_document: "Vault document",
  patent_ip: "Patent / IP",
  prototype: "Prototype",
  engineering: "Engineering",
  simulation: "Simulation",
  external_tool: "External tool",
  commercial_package: "Commercial package",
  historical_agent_memory: "Historical memory",
  historical_boardroom_message: "Historical Boardroom",
  historical_meeting_transcript: "Historical transcript",
  historical_truth_tax_ledger: "Historical Truth Tax",
  historical_staging: "Historical staging",
};

const masterEvidenceArtifactResolutionText: Record<string, string> = {
  managed_bytes_available: "Managed bytes available",
  authorization_required_metadata: "Authorization-gated metadata",
  historical_text_preserved: "Historical text preserved",
  metadata_only: "Metadata only",
  duplicate_identity: "Duplicate identity",
  unresolved_source: "Unresolved source",
  not_applicable: "Not applicable",
};

const masterEvidenceStatusText: Record<string, string> = {
  active: "Active",
  superseded: "Superseded",
  duplicate: "Duplicate",
  withdrawn: "Withdrawn",
  pending_review: "Pending review",
};

type MasterEvidenceTrack = "lattice" | "materials" | "cryptographic" | "medical" | "inspection" | "secure_documents";
type MasterEvidenceSourceFamily = string;
type MasterEvidenceStatus = "active" | "superseded" | "duplicate" | "withdrawn" | "pending_review";
type MasterEvidenceLabel = "byte_integrity_verified_claim_unvalidated" | "previously_reviewed_byte_check_pending" | "source_provided_claim" | "open_evidence_gap";

function downloadRegisterFile(contentBase64: string, fileName: string, mimeType: string) {
  const bytes = Uint8Array.from(atob(contentBase64), character => character.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type: mimeType }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function MasterEvidenceRegisterPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const [productTrack, setProductTrack] = useState<MasterEvidenceTrack | "">("");
  const [productLine, setProductLine] = useState<MasterEvidenceTrack | "">("");
  const [sourceFamily, setSourceFamily] = useState<MasterEvidenceSourceFamily | "">("");
  const [recordStatus, setRecordStatus] = useState<MasterEvidenceStatus | "">("");
  const [evidenceLabel, setEvidenceLabel] = useState<MasterEvidenceLabel | "">("");
  const [acknowledgmentNote, setAcknowledgmentNote] = useState("");
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [bulkStatus, setBulkStatus] = useState<MasterEvidenceStatus>("active");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [jumpPage, setJumpPage] = useState("1");
  const [allMatchingSelected, setAllMatchingSelected] = useState(false);
  const filters = useMemo(() => ({ registerVersion: "MER-2026-10-17-v1", sourceFamily: sourceFamily || undefined, productLine: productLine || undefined, productTrack: productTrack || undefined, recordStatus: recordStatus || undefined, evidenceLabel: evidenceLabel || undefined }), [sourceFamily, productLine, productTrack, recordStatus, evidenceLabel]);
  const register = trpc.masterEvidence.list.useQuery({ ...filters, page, pageSize }, { enabled: isAdmin });
  const summary = trpc.masterEvidence.summary.useQuery(filters, { enabled: isAdmin });
  const historicalCoverage = trpc.masterEvidence.historicalCoverage.useQuery(undefined, { enabled: isAdmin });
  const exportsQuery = trpc.masterEvidence.exports.useQuery(undefined, { enabled: isAdmin });
  const populate = trpc.masterEvidence.populate.useMutation({ onSuccess: () => { register.refetch(); summary.refetch(); historicalCoverage.refetch(); } });
  const statusUpdate = trpc.masterEvidence.updateStatus.useMutation({ onSuccess: () => register.refetch() });
  const bulkStatusUpdate = trpc.masterEvidence.bulkUpdateStatus.useMutation({ onSuccess: () => { setSelectedIds([]); setAllMatchingSelected(false); register.refetch(); summary.refetch(); } });
  const createExport = trpc.masterEvidence.createExport.useMutation({ onSuccess: result => downloadRegisterFile(result.contentBase64, result.fileName, result.mimeType) });
  const redownload = trpc.masterEvidence.redownload.useMutation({ onSuccess: result => downloadRegisterFile(result.contentBase64, result.fileName, result.mimeType) });
  const acknowledge = trpc.masterEvidence.acknowledgeExport.useMutation({ onSuccess: () => { setAcknowledgmentNote(""); exportsQuery.refetch(); } });
  useEffect(() => { setPage(1); setJumpPage("1"); setSelectedIds([]); setAllMatchingSelected(false); }, [sourceFamily, productLine, productTrack, recordStatus, evidenceLabel]);
  if (!isAdmin) return <AxiWorkspace eyebrow="Access boundary" title="Master evidence register"><section className="axi-frame max-w-2xl p-7"><p className="axi-kicker">Administrator access required</p><h2 className="axi-serif mt-3 text-xl">The evidence register is restricted.</h2><p className="mt-4 text-sm leading-7 text-[var(--axi-muted)]">The register exposes confidential artifact names, provenance references, and integrity metadata. It is limited to the workspace administrator.</p></section></AxiWorkspace>;
  const records = register.data?.records ?? [];
  const counts = summary.data?.labelCounts ?? {};
  const historical = historicalCoverage.data;
  const trackStatusCounts = summary.data?.trackStatusCounts ?? {};
  const maxTrackStatusCount = Math.max(1, ...Object.values(trackStatusCounts));
  const toggleSelected = (id: number) => { setAllMatchingSelected(false); setSelectedIds(current => current.includes(id) ? current.filter(selectedId => selectedId !== id) : current.length >= 100 ? current : [...current, id]); };
  const allVisibleSelected = allMatchingSelected || (records.length > 0 && records.every(record => selectedIds.includes(record.id)));
  const totalPages = register.data?.totalPages ?? 1;
  const exportInput = { sourceFamily: sourceFamily || undefined, productLine: productLine || undefined, productTrack: productTrack || undefined, recordStatus: recordStatus || undefined, evidenceLabel: evidenceLabel || undefined };
  return <AxiWorkspace eyebrow="Evidence control" title="Master evidence register">
    <section className="axi-frame p-6 md:p-8"><div className="flex flex-wrap items-start justify-between gap-5"><div><p className="axi-kicker">MER-2026-10-17-v1</p><h2 className="axi-serif mt-2 text-xl">One authoritative evidence index</h2><p className="mt-3 max-w-4xl text-sm leading-7 text-[var(--axi-muted)]">This register indexes owner-attributed current evidence plus restored Boardroom messages, agent documents, transcripts, historical Truth Tax entries, and redacted staging metadata. Historical bodies remain outside the register; original IDs, dates, hashes, and artifact-resolution state are preserved. Labels describe evidence posture only; they do not certify technical, legal, safety, performance, or commercial claims.</p></div><button className="axi-button" type="button" disabled={populate.isPending} onClick={() => populate.mutate()}>{populate.isPending ? "Indexing records…" : "Reconcile current + history"}</button></div>{populate.data ? <p className="mt-4 text-xs text-[var(--axi-green)]">Discovered {populate.data.discovered}; inserted {populate.data.inserted}; already indexed {populate.data.existing}.</p> : null}{populate.error ? <p className="mt-4 text-xs text-red-300">{populate.error.message}</p> : null}</section>
    <div className="mt-6 grid gap-px bg-[var(--axi-line)] sm:grid-cols-2 xl:grid-cols-4">{Object.entries(masterEvidenceLabelText).map(([label, text]) => <article className="bg-[var(--axi-panel)] p-5" key={label}><p className="axi-kicker">{text}</p><p className="axi-serif mt-3 text-3xl text-[var(--axi-gold-bright)]">{counts[label] ?? 0}</p></article>)}</div>
    <section className="axi-frame mt-6 p-6"><div className="flex flex-wrap items-start justify-between gap-5"><div><p className="axi-kicker">Restored historical coverage</p><h2 className="axi-serif mt-2 text-lg">Historical claims and artifact link state</h2><p className="mt-2 max-w-3xl text-xs leading-5 text-[var(--axi-muted)]">Historical message and continuity bodies stay on the server. This index preserves original IDs, dates, hashes, and claim-to-artifact resolution without rehashing source bytes.</p></div><span className="axi-chip">{historical?.records ?? 0} indexed</span></div><div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-4">{historicalCoverage.isLoading ? <p className="text-sm text-[var(--axi-muted)]">Loading historical coverage…</p> : <>{Object.entries(historical?.sourceFamilies ?? {}).map(([family, total]) => <article className="border border-[var(--axi-line)] bg-black/10 p-4" key={family}><p className="text-xs text-[var(--axi-muted)]">{masterEvidenceSourceFamilyText[family] ?? family}</p><p className="axi-serif mt-2 text-2xl text-[var(--axi-gold-bright)]">{Number(total)}</p></article>)}{Object.entries(historical?.resolutionStates ?? {}).map(([resolution, total]) => <article className="border border-[var(--axi-line)] bg-black/10 p-4" key={resolution}><p className="text-xs text-[var(--axi-muted)]">{masterEvidenceArtifactResolutionText[resolution] ?? resolution}</p><p className="axi-serif mt-2 text-2xl text-[var(--axi-green)]">{Number(total)}</p></article>)}</>}</div><p className="mt-4 text-xs text-[var(--axi-muted)]">{historical?.claimArtifactLinks ?? 0} claim-to-artifact link records. No historical bodies copied; no historical artifact bytes retrieved.</p></section>
    <section className="axi-frame mt-6 p-6"><div className="flex flex-wrap items-end justify-between gap-5"><div><p className="axi-kicker">Track / status matrix</p><h2 className="axi-serif mt-2 text-lg">Register posture at a glance</h2><p className="mt-2 text-xs text-[var(--axi-muted)]">Counts reflect the current filtered owner-scoped view.</p></div><div className="flex flex-wrap gap-2 text-[.65rem] text-[var(--axi-muted)]">{Object.entries(masterEvidenceStatusText).map(([status, label]) => <span className="flex items-center gap-1" key={status}><span className="h-2 w-2 rounded-full bg-[var(--axi-gold)]"/> {label}</span>)}</div></div><div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">{Object.entries(masterEvidenceTrackText).map(([track, label]) => <article className="border border-[var(--axi-line)] bg-black/10 p-4" key={track}><div className="flex items-center justify-between"><p className="text-sm text-[var(--axi-cream)]">{label}</p><span className="axi-mono text-[.65rem] text-[var(--axi-muted)]">{Object.entries(trackStatusCounts).filter(([key]) => key.startsWith(`${track}:`)).reduce((sum, [, count]) => sum + count, 0)}</span></div><div className="mt-3 space-y-2">{Object.entries(masterEvidenceStatusText).map(([status, statusLabel]) => { const value = trackStatusCounts[`${track}:${status}`] ?? 0; return <div className="flex items-center gap-2" key={status}><span className="w-24 truncate text-[.62rem] text-[var(--axi-muted)]">{statusLabel}</span><div className="h-2 flex-1 overflow-hidden rounded-full bg-white/5"><div className="h-full rounded-full bg-[var(--axi-green)] transition-[width] duration-200" style={{ width: `${Math.max(value ? 4 : 0, (value / maxTrackStatusCount) * 100)}%` }}/></div><span className="w-6 text-right text-[.62rem] text-[var(--axi-muted)]">{value}</span></div>; })}</div></article>)}</div></section>
    <section className="axi-frame mt-6 p-6"><div className="flex flex-wrap items-start justify-between gap-5"><div><p className="axi-kicker">Governed views and exports</p><h2 className="axi-serif mt-2 text-lg">Filter the register without changing evidence</h2><p className="mt-2 text-xs leading-5 text-[var(--axi-muted)]">Filters are applied server-side within the current owner scope. Export manifests bind the selected view to a register hash and remain non-qualifying.</p></div><div className="flex flex-wrap gap-2"><button className="axi-button secondary" type="button" disabled={createExport.isPending} onClick={() => createExport.mutate({ exportFormat: "csv", ...exportInput })}><Download size={14}/> CSV export</button><button className="axi-button secondary" type="button" disabled={createExport.isPending} onClick={() => createExport.mutate({ exportFormat: "pdf", ...exportInput })}><Download size={14}/> PDF export</button></div></div><div className="mt-5 grid gap-3 md:grid-cols-5"><label className="text-xs text-[var(--axi-muted)]">Source family<select className="axi-input mt-2" value={sourceFamily} onChange={event => setSourceFamily(event.target.value as MasterEvidenceSourceFamily | "")}><option value="">All source families</option>{Object.entries(masterEvidenceSourceFamilyText).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label><label className="text-xs text-[var(--axi-muted)]">Product line<select className="axi-input mt-2" value={productLine} onChange={event => setProductLine(event.target.value as MasterEvidenceTrack | "")}><option value="">All product lines</option>{Object.entries(masterEvidenceTrackText).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label><label className="text-xs text-[var(--axi-muted)]">Product track<select className="axi-input mt-2" value={productTrack} onChange={event => setProductTrack(event.target.value as MasterEvidenceTrack | "")}><option value="">All tracks</option>{Object.entries(masterEvidenceTrackText).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label><label className="text-xs text-[var(--axi-muted)]">Record status<select className="axi-input mt-2" value={recordStatus} onChange={event => setRecordStatus(event.target.value as MasterEvidenceStatus | "")}><option value="">All statuses</option>{Object.entries(masterEvidenceStatusText).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label><label className="text-xs text-[var(--axi-muted)]">Evidence label<select className="axi-input mt-2" value={evidenceLabel} onChange={event => setEvidenceLabel(event.target.value as MasterEvidenceLabel | "")}><option value="">All evidence labels</option>{Object.entries(masterEvidenceLabelText).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label></div>{createExport.error ? <p className="mt-4 text-xs text-red-300">{createExport.error.message}</p> : null}</section>
    <section className="axi-frame mt-6 overflow-hidden"><div className="border-b border-[var(--axi-line)] px-6 py-5"><div className="flex flex-wrap items-end justify-between gap-4"><div><p className="axi-kicker">Indexed records · {register.data?.total ?? 0} total</p><p className="mt-2 text-xs text-[var(--axi-muted)]">Showing page {register.data?.page ?? page} of {register.data?.totalPages ?? 0}; selections remain active when you move between pages.</p></div><div className="flex flex-wrap items-center gap-2"><span className="text-xs text-[var(--axi-muted)]">{allMatchingSelected ? `All ${register.data?.total ?? 0} matching` : `${selectedIds.length} selected`}</span><button className="axi-button secondary" type="button" disabled={!register.data?.total || bulkStatusUpdate.isPending} onClick={() => { if (window.confirm(`Select all ${register.data?.total ?? 0} records matching the current filters? Bulk updates are capped at 5,000 records.`)) { setAllMatchingSelected(true); setSelectedIds([]); } }}>Select all matching</button><select className="axi-input text-xs" value={bulkStatus} onChange={event => setBulkStatus(event.target.value as MasterEvidenceStatus)} disabled={(!selectedIds.length && !allMatchingSelected) || bulkStatusUpdate.isPending}>{Object.entries(masterEvidenceStatusText).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select><button className="axi-button secondary" type="button" disabled={(!selectedIds.length && !allMatchingSelected) || bulkStatusUpdate.isPending} onClick={() => bulkStatusUpdate.mutate(allMatchingSelected ? { allMatching: true, filters, recordStatus: bulkStatus } : { recordIds: selectedIds.slice(0, 100), recordStatus: bulkStatus })}>{bulkStatusUpdate.isPending ? "Updating…" : "Apply to selected"}</button></div></div>{bulkStatusUpdate.error ? <p className="mt-3 text-xs text-red-300">{bulkStatusUpdate.error.message}</p> : null}</div><div className="overflow-x-auto"><table className="axi-table"><thead><tr><th><input aria-label="Select all visible records" type="checkbox" checked={allVisibleSelected} onChange={() => { if (allMatchingSelected) { setAllMatchingSelected(false); setSelectedIds([]); } else { setSelectedIds(allVisibleSelected ? selectedIds.filter(id => !records.some(record => record.id === id)) : [...new Set([...selectedIds, ...records.map(record => record.id)])].slice(0, 100)); } }}/></th><th>Source</th><th>Track / status</th><th>Evidence label</th><th>Artifact / SHA-256</th><th>Historical provenance</th><th>Classification</th><th>Entry hash</th></tr></thead><tbody>{register.isLoading ? <tr><td colSpan={8} className="py-16 text-center text-sm text-[var(--axi-muted)]">Loading register…</td></tr> : records.length ? records.map(record => <tr key={record.id}><td><input aria-label={`Select ${record.title}`} type="checkbox" checked={selectedIds.includes(record.id)} onChange={() => toggleSelected(record.id)}/></td><td><p className="text-sm text-[var(--axi-cream)]">{record.title}</p><p className="axi-mono mt-1 text-[.62rem] text-[var(--axi-muted)]">{record.sourceKind} · #{record.sourceId}</p><p className="mt-2 text-[.62rem] text-[var(--axi-muted)]">{masterEvidenceSourceFamilyText[record.sourceFamily] ?? record.sourceFamily} · {masterEvidenceTrackText[record.productLine] ?? record.productLine}</p><p className="mt-2 max-w-xl text-xs leading-5 text-[var(--axi-muted)]">{record.notes}</p></td><td><span className="axi-chip">{masterEvidenceTrackText[record.productTrack] ?? record.productTrack}</span><select className="axi-input mt-2 min-w-32 text-xs" value={record.recordStatus} disabled={statusUpdate.isPending || bulkStatusUpdate.isPending} onChange={event => statusUpdate.mutate({ recordId: record.id, recordStatus: event.target.value as "active" | "superseded" | "duplicate" | "withdrawn" | "pending_review" })}>{Object.entries(masterEvidenceStatusText).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></td><td><span className="axi-chip">{masterEvidenceLabelText[record.evidenceLabel] ?? record.evidenceLabel}</span></td><td><p className="axi-mono text-[.62rem] text-[var(--axi-muted)]">Vault #{record.artifactVaultDocumentId ?? "none"}</p><code className="axi-mono text-[.62rem] text-[var(--axi-gold)]">{record.sha256Hash ? `${record.sha256Hash.slice(0, 18)}…` : "No hash recorded"}</code></td><td><p className="text-xs text-[var(--axi-muted)]">Original #{record.sourceOriginalRecordId ?? "n/a"}</p><p className="mt-1 text-xs text-[var(--axi-muted)]">{record.sourceOccurredAt ? new Date(record.sourceOccurredAt).toLocaleString() : "Date unavailable"}</p><span className="axi-chip mt-2">{masterEvidenceArtifactResolutionText[record.artifactResolution] ?? record.artifactResolution}</span></td><td className="text-xs text-[var(--axi-muted)]">{record.classification}</td><td><code className="axi-mono text-[.62rem] text-[var(--axi-gold)]">{record.entryHash.slice(0, 18)}…</code></td></tr>) : <tr><td colSpan={8} className="py-16 text-center text-sm text-[var(--axi-muted)]">No register entries match the selected filters.</td></tr>}</tbody></table></div><div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--axi-line)] px-6 py-4"><div className="flex items-center gap-3"><label className="text-xs text-[var(--axi-muted)]">Rows<select className="axi-input ml-2 w-20 text-xs" value={pageSize} onChange={event => { setPageSize(Number(event.target.value)); setPage(1); setJumpPage("1"); }}><option value={10}>10</option><option value={25}>25</option><option value={50}>50</option><option value={100}>100</option></select></label><span className="text-xs text-[var(--axi-muted)]">{allMatchingSelected ? `All ${register.data?.total ?? 0} matching` : `${selectedIds.length} selections across pages`}</span></div><div className="flex items-center gap-2"><button className="axi-button secondary" type="button" disabled={page <= 1 || register.isFetching} onClick={() => { const previous = Math.max(1, page - 1); setPage(previous); setJumpPage(String(previous)); }}>Previous</button><span className="axi-mono text-xs text-[var(--axi-gold)]">{page} / {register.data?.totalPages ?? 1}</span><button className="axi-button secondary" type="button" disabled={page >= totalPages || register.isFetching} onClick={() => { const next = Math.min(totalPages, page + 1); setPage(next); setJumpPage(String(next)); }}>Next</button><input aria-label="Jump to page" className="axi-input w-16 text-center text-xs" inputMode="numeric" value={jumpPage} onChange={event => setJumpPage(event.target.value.replace(/\D/g, ""))} onKeyDown={event => { if (event.key === "Enter") { const target = Math.min(totalPages, Math.max(1, Number(jumpPage) || 1)); setPage(target); setJumpPage(String(target)); } }} /><button className="axi-button secondary" type="button" disabled={register.isFetching} onClick={() => { const target = Math.min(totalPages, Math.max(1, Number(jumpPage) || 1)); setPage(target); setJumpPage(String(target)); }}>Go</button></div></div></section>
    <section className="axi-frame mt-6 overflow-hidden"><div className="border-b border-[var(--axi-line)] px-6 py-5"><div className="flex items-center gap-3"><FileCheck2 size={17} className="text-[var(--axi-gold)]"/><div><p className="axi-kicker">Export receipts</p><p className="mt-2 text-sm text-[var(--axi-muted)]">Signed manifests bind each download to its exact filtered register view. Acknowledgment records receipt only; it is not technical or legal approval.</p></div></div></div><div className="divide-y divide-[var(--axi-line)]">{exportsQuery.isLoading ? <p className="p-6 text-sm text-[var(--axi-muted)]">Loading export receipts…</p> : exportsQuery.data?.length ? exportsQuery.data.map(exportRecord => <article className="p-6" key={exportRecord.id}><div className="flex flex-wrap items-start justify-between gap-4"><div><p className="axi-kicker">{exportRecord.exportFormat.toUpperCase()} · Export #{exportRecord.id} · {exportRecord.recordCount} records</p><p className="axi-mono mt-2 break-all text-[.62rem] text-[var(--axi-muted)]">Manifest SHA-256: {exportRecord.manifestHash}</p><p className="axi-mono mt-1 break-all text-[.62rem] text-[var(--axi-muted)]">Register SHA-256: {exportRecord.registerHash}</p><p className="axi-mono mt-1 break-all text-[.62rem] text-[var(--axi-muted)]">Manifest signature: {exportRecord.manifestSignature}</p></div><div className="flex items-center gap-2"><button className="axi-button secondary" type="button" disabled={redownload.isPending} onClick={() => redownload.mutate({ exportId: exportRecord.id })}><Download size={14}/> Re-download</button><span className="axi-chip">{exportRecord.acknowledgedAt ? "Acknowledged" : "Receipt pending"}</span></div></div>{redownload.error ? <p className="mt-3 text-xs text-red-300">{redownload.error.message}</p> : null}{exportRecord.acknowledgedAt ? <p className="mt-3 text-xs text-[var(--axi-green)]">Acknowledged {new Date(exportRecord.acknowledgedAt).toLocaleString()}: {exportRecord.acknowledgmentNote}</p> : <form className="mt-4 flex flex-col gap-3 md:flex-row" onSubmit={event => { event.preventDefault(); if (acknowledgmentNote.trim()) acknowledge.mutate({ exportId: exportRecord.id, acknowledgmentNote: acknowledgmentNote.trim() }); }}><input className="axi-input flex-1" value={acknowledgmentNote} onChange={event => setAcknowledgmentNote(event.target.value)} placeholder="Reviewer acknowledgment note" maxLength={2000}/><button className="axi-button secondary" type="submit" disabled={acknowledge.isPending || acknowledgmentNote.trim().length < 5}>{acknowledge.isPending ? "Recording…" : "Acknowledge receipt"}</button></form>}</article>) : <p className="p-10 text-center text-sm text-[var(--axi-muted)]">No signed exports have been created for this owner scope.</p>}</div>{acknowledge.error ? <p className="border-t border-red-500/20 px-6 py-4 text-xs text-red-300">{acknowledge.error.message}</p> : null}</section>
  </AxiWorkspace>;
}

export function RecoveryPage() {
  const status = trpc.recovery.status.useQuery();
  const cards = useMemo(() => status.data ? Object.entries(status.data) : [], [status.data]);
  return <AxiWorkspace eyebrow="Relaunch control" title="Recovery status"><div className="grid gap-5 md:grid-cols-3">{cards.map(([label, value]) => <article className="axi-frame p-6" key={label}><p className="axi-kicker">{label}</p><p className="mt-4 text-sm leading-7 text-[var(--axi-cream)]">{value}</p></article>)}</div><section className="axi-frame mt-6 p-6"><p className="axi-kicker">Explicit boundaries</p><div className="mt-5 grid gap-3 md:grid-cols-3">{RECOVERY_BOUNDARIES.map(boundary => <div className="border border-[var(--axi-line)] bg-black/20 p-4 text-sm leading-6 text-[var(--axi-muted)]" key={boundary}>{boundary}</div>)}</div><div className="mt-6 flex items-start gap-3 border-t border-[var(--axi-line)] pt-5"><BookOpenCheck className="mt-1 shrink-0 text-[var(--axi-gold)]" size={18}/><p className="text-sm leading-6 text-[var(--axi-muted)]">The temporary Manus deployment must pass functional, permission, storage, and recovery-boundary validation before `axisovereign.com` or `www.axisovereign.com` is attached.</p></div></section></AxiWorkspace>;
}

export function CryptologyValidationPage() {
  const { user } = useAuth();
  const validation = trpc.cryptology.balancedPhiValidation.useQuery(undefined, {
    enabled: user?.role === "admin",
  });

  if (user?.role !== "admin") {
    return <AxiWorkspace eyebrow="Access boundary" title="Archimedes cryptology"><section className="axi-frame max-w-2xl p-7"><p className="axi-kicker">Owner administration required</p><h2 className="axi-serif mt-3 text-xl">Cryptology validation is restricted.</h2><p className="mt-4 text-sm leading-7 text-[var(--axi-muted)]">This view exposes controlled validation metadata for Archimedes’ review. It does not expose the sequence source, Dynamic Root substance, credentials, or cryptographic secrets.</p></section></AxiWorkspace>;
  }

  const data = validation.data;
  return <AxiWorkspace eyebrow="Archimedes · evidence review" title="Balanced-phi cryptology validation">
    <div className="flex flex-wrap items-center justify-between gap-3 border border-[var(--axi-gold)]/30 bg-[rgba(215,183,105,.06)] px-5 py-4">
      <div><p className="axi-kicker">Controlled research projection</p><p className="mt-2 text-sm text-[var(--axi-cream)]">Visible to the authorized owner workspace for Archimedes’ independent review.</p></div>
      <span className="axi-chip">{data?.validationStatus ?? "loading"}</span>
    </div>
    {validation.isLoading ? <section className="axi-frame mt-6 p-7"><p className="axi-kicker">Loading evidence projection</p><p className="mt-3 text-sm text-[var(--axi-muted)]">Retrieving the bounded branch-local measurement record.</p></section> : null}
    {validation.error ? <section className="axi-frame mt-6 p-7"><p className="axi-kicker">Access or retrieval error</p><p className="mt-3 text-sm text-red-200">{validation.error.message}</p></section> : null}
    {data ? <>
      <div className="mt-6 grid gap-4 md:grid-cols-4">
        {[
          ["Prime density", `${data.primeDensityPercent.toFixed(3)}%`, "Measured symbols mapped to 2 or 3"],
          ["Shannon entropy", `${data.shannonEntropyBitsPerSymbol.toFixed(12)} bits/symbol`, `Ceiling: ${data.theoreticalEntropyCeilingBitsPerSymbol} bits`],
          ["Sample size", data.sampleSymbols.toLocaleString(), "Deterministic branch-local reproduction"],
          ["Security posture", "Not established", "Research input only"],
        ].map(([label, value, detail]) => <article className="axi-frame p-5" key={label}><p className="axi-kicker">{label}</p><p className="mt-3 text-xl font-semibold text-[var(--axi-green)]">{value}</p><p className="mt-2 text-xs leading-5 text-[var(--axi-muted)]">{detail}</p></article>)}
      </div>
      <section className="axi-frame mt-6 overflow-hidden">
        <div className="border-b border-[var(--axi-line)] px-6 py-5"><p className="axi-kicker">Reproduction parameters</p><h2 className="axi-serif mt-2 text-lg text-[var(--axi-cream)]">{data.mode}</h2></div>
        <div className="grid gap-0 md:grid-cols-2">
          {[["Phase", data.phase.toString()], ["Bucket mapping", data.bucketMapping.join(" · ")], ["Source branch", data.sourceBranch], ["Source commit", data.sourceCommit]].map(([label, value]) => <div className="border-b border-[var(--axi-line)] p-5 md:nth-[odd]:border-r" key={label}><p className="axi-kicker">{label}</p><code className="axi-mono mt-2 block break-all text-xs text-[var(--axi-gold)]">{value}</code></div>)}
        </div>
        <div className="overflow-x-auto"><table className="axi-table"><thead><tr><th>Symbol</th><th>Observed count</th><th>Role in reported density</th></tr></thead><tbody>{Object.entries(data.symbolCounts).map(([symbol, count]) => <tr key={symbol}><td className="font-semibold text-[var(--axi-cream)]">{symbol}</td><td className="text-[var(--axi-muted)]">{count.toLocaleString()}</td><td className="text-xs text-[var(--axi-muted)]">{symbol === "2" || symbol === "3" ? "Included as prime digit" : "Not included as prime digit"}</td></tr>)}</tbody></table></div>
      </section>
      <section className="mt-6 grid gap-5 md:grid-cols-2">
        <article className="axi-frame p-6"><p className="axi-kicker">What this establishes</p><ul className="mt-4 space-y-3 text-sm leading-6 text-[var(--axi-muted)]"><li>• The requested phase and bucket map were reproduced deterministically.</li><li>• The measured four-symbol distribution is approximately uniform at this sample size.</li><li>• The observed entropy remains at the four-symbol ceiling; it does not exceed 2 bits per symbol.</li><li>• The observed prime-digit density is approximately 50%, not 95.11%.</li></ul></article>
        <article className="axi-frame border-red-500/30 p-6"><p className="axi-kicker text-red-200">What this does not establish</p><ul className="mt-4 space-y-3 text-sm leading-6 text-[var(--axi-muted)]"><li>• No private-key generation, entropy-source, LWE, PQC, or quantum-security qualification.</li><li>• No unpredictability, state-recovery resistance, or distinguishability analysis.</li><li>• No physical, manufacturing, flight, or Dynamic Root validation.</li><li>• No licensing, commercialization, or external release approval.</li></ul></article>
      </section>
      <p className="mt-6 text-xs leading-6 text-[var(--axi-muted)]">This projection is an evidence-bound research record for Archimedes. Independent cryptology and security review remain open; the source sequence remains isolated on <code className="axi-mono">{data.sourceBranch}</code>.</p>
    </> : null}
  </AxiWorkspace>;
}
