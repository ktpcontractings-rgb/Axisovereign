import { trpc } from "@/lib/trpc";
import { Badge } from "@/components/ui/badge";
import { BookOpen, CheckCircle, Hash, ShieldCheck } from "lucide-react";

function labelEventType(value?: string | null) {
  const normalized = value?.trim() || "unknown_event";
  return normalized.split("_").map(part => part.charAt(0).toUpperCase() + part.slice(1)).join(" ");
}

export default function HistoricalLedger() {
  const entries = trpc.ledger.historicalEntries.useQuery();
  const summary = trpc.ledger.historicalSummary.useQuery();
  const counts = summary.data?.eventTypeCounts ?? {};
  return <div className="space-y-6 p-4 md:p-7">
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 className="flex items-center gap-3 text-2xl font-bold tracking-tight"><BookOpen className="h-6 w-6 text-primary"/>TRUTH TAX LEDGER</h1>
        <p className="mt-1 max-w-3xl text-sm font-mono leading-6 text-muted-foreground">Recovered production verification history · read-only continuity record</p>
      </div>
      <Badge variant="outline" className="gap-1 border-primary/30 font-mono text-[10px] text-primary"><ShieldCheck className="h-3 w-3"/>ORIGINAL NEON</Badge>
    </header>

    <div className="rounded-xl border border-amber-400/20 bg-amber-400/[0.04] p-4 text-xs leading-6 text-muted-foreground">
      This historical ledger records forensic and quantum verification events preserved from the original production database. It is distinct from the owner-described LiDAR infrastructure-monitoring “Truth Tax” business model. A stored proof hash establishes record identity/integrity, not technical validation, revenue, commercial approval, or legal effect.
    </div>

    <section className="grid gap-4 sm:grid-cols-3">
      <div className="rounded-xl border border-primary/20 bg-primary/5 p-5"><Hash className="h-5 w-5 text-primary"/><p className="mt-3 text-3xl font-bold">{summary.data?.entryCount ?? "—"}</p><p className="mt-1 text-[10px] font-mono text-muted-foreground">RECOVERED ENTRIES</p></div>
      {Object.entries(counts).map(([eventType, count]) => <div key={eventType} className="rounded-xl border border-border/50 bg-card/50 p-5"><CheckCircle className="h-5 w-5 text-emerald-400"/><p className="mt-3 text-3xl font-bold">{count}</p><p className="mt-1 text-[10px] font-mono text-muted-foreground">{labelEventType(eventType).toUpperCase()}</p></div>)}
    </section>

    <section>
      <h2 className="mb-3 flex items-center gap-2 text-sm font-bold font-mono text-muted-foreground"><BookOpen className="h-4 w-4"/>ORIGINAL LEDGER EVENTS ({summary.data?.entryCount ?? 0})</h2>
      {entries.isLoading ? <div className="rounded-xl border border-border/30 bg-card/30 p-12 text-center text-sm font-mono text-muted-foreground">Loading recovered ledger…</div> : entries.data?.length ? <div className="space-y-2">{entries.data.map(entry => <article key={entry.id} className="rounded-lg border border-border/50 bg-card/50 p-4">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><Badge variant="outline" className="border-primary/20 text-[9px] font-mono text-primary">{labelEventType(entry.eventType).toUpperCase()}</Badge><p className="mt-2 text-xs font-mono text-muted-foreground">Original record #{entry.originalLedgerId}{entry.agentName ? ` · ${entry.agentName}` : ""}</p></div><time className="text-[10px] font-mono text-muted-foreground">{new Date(entry.createdAt).toLocaleString()}</time></div>
        <div className="mt-3 rounded border border-border/30 bg-background/40 px-3 py-2"><p className="text-[9px] font-mono text-primary/60">SHA-256 PROOF</p><p className="mt-1 break-all text-[9px] font-mono text-foreground/75">{entry.sha256Proof}</p></div>
      </article>)}</div> : <div className="rounded-xl border border-border/30 bg-card/30 p-12 text-center text-sm font-mono text-muted-foreground">No historical ledger records are available.</div>}
    </section>
  </div>;
}
