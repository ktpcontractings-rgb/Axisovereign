import { ArrowRight, CheckCircle2, FileCheck2, LockKeyhole, ShieldCheck } from "lucide-react";
import { Link } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { AxiWorkspace } from "./AxiWorkspace";

const steps = [
  { title: "Controlled intake", body: "Receive a client artifact and declared manifest through an owner-scoped upload boundary.", icon: LockKeyhole },
  { title: "Integrity receipt", body: "Compute SHA-256 over received bytes, preserve a tamper-evident receipt, and keep the original object in managed storage.", icon: FileCheck2 },
  { title: "Bounded review", body: "Run non-executing inventory and evidence review. Review activity never becomes technical, legal, safety, or release approval.", icon: ShieldCheck },
];

export default function SecureDocumentsPage() {
  const { isAuthenticated } = useAuth();
  const metrics = trpc.clientIntake.metrics.useQuery(undefined, { enabled: isAuthenticated });
  const automation = trpc.clientIntake.automation.useQuery(undefined, { enabled: isAuthenticated });
  const recent = trpc.clientIntake.list.useQuery({ limit: 8, offset: 0 }, { enabled: isAuthenticated });

  return <AxiWorkspace eyebrow="Commercial service / phase one" title="Secure document workflow">
    <section className="axi-frame p-6 md:p-8">
      <div className="flex flex-wrap items-start justify-between gap-6">
        <div className="max-w-3xl">
          <p className="axi-kicker">Common service foundation</p>
          <h2 className="axi-serif mt-2 text-xl md:text-2xl">Traceability before interpretation</h2>
          <p className="mt-4 text-sm leading-7 text-[var(--axi-muted)]">A secure, evidence-first document service for client artifact intake, provenance capture, integrity receipts, bounded review, and qualification-readiness packaging. It is designed to establish what was received and what remains unresolved before any commercial, technical, legal, or manufacturing claim is made.</p>
        </div>
        <Link href="/client-intake" className="axi-button inline-flex items-center gap-2">Start secure intake <ArrowRight size={15}/></Link>
      </div>
      <div className="mt-8 grid gap-px bg-[var(--axi-line)] md:grid-cols-3">
        {steps.map(({ title, body, icon: Icon }) => <article className="bg-[var(--axi-panel)] p-5" key={title}><Icon size={18} className="text-[var(--axi-gold)]"/><p className="mt-4 text-sm font-semibold text-[var(--axi-cream)]">{title}</p><p className="mt-2 text-xs leading-6 text-[var(--axi-muted)]">{body}</p></article>)}
      </div>
    </section>
    <section className="mt-6 grid gap-px bg-[var(--axi-line)] sm:grid-cols-2 xl:grid-cols-4">
      <article className="bg-[var(--axi-panel)] p-5"><p className="axi-kicker">Submissions received</p><p className="axi-serif mt-3 text-3xl text-[var(--axi-gold-bright)]">{metrics.data?.sourcesIngested ?? "—"}</p></article>
      <article className="bg-[var(--axi-panel)] p-5"><p className="axi-kicker">Awaiting review</p><p className="axi-serif mt-3 text-3xl text-[var(--axi-gold-bright)]">{metrics.data?.reviewsPending ?? "—"}</p></article>
      <article className="bg-[var(--axi-panel)] p-5"><p className="axi-kicker">Automation</p><p className="mt-4 text-sm text-[var(--axi-cream)]">{automation.data?.enabled ? "24-hour review lane enabled" : "Manual activation required"}</p></article>
      <article className="bg-[var(--axi-panel)] p-5"><p className="axi-kicker">Commercial posture</p><p className="mt-4 text-sm text-[var(--axi-cream)]">Evidence readiness only</p></article>
    </section>
    <section className="axi-frame mt-6 overflow-hidden">
      <div className="border-b border-[var(--axi-line)] px-6 py-5"><p className="axi-kicker">Recent secure intakes</p><p className="mt-2 text-xs text-[var(--axi-muted)]">Owner-scoped receipts from the governed intake pipeline. Open an intake to inspect its manifest, bounded inventory, and review activity.</p></div>
      <div className="divide-y divide-[var(--axi-line)]">{recent.isLoading ? <p className="p-6 text-sm text-[var(--axi-muted)]">Loading secure intake receipts…</p> : recent.data?.items.length ? recent.data.items.map(item => <Link href={`/client-intake?submission=${item.id}`} key={item.id} className="flex flex-wrap items-center justify-between gap-4 p-6 transition-colors hover:bg-white/[.025]"><div className="min-w-0"><p className="truncate text-sm text-[var(--axi-cream)]">{item.fileName}</p><p className="axi-mono mt-2 text-[.62rem] text-[var(--axi-muted)]">{item.clientReference} · {item.status} · {item.artifactSha256.slice(0, 16)}…</p></div><span className="axi-chip inline-flex items-center gap-2"><CheckCircle2 size={13}/> Receipt recorded</span></Link>) : <p className="p-10 text-center text-sm text-[var(--axi-muted)]">No secure intake receipts yet. Start with a controlled client submission.</p>}</div>
    </section>
    <section className="axi-frame mt-6 p-6"><p className="axi-kicker">Commercial boundary</p><p className="mt-3 max-w-4xl text-sm leading-7 text-[var(--axi-muted)]">This first service can be offered as a traceability and verification-readiness engagement. Pricing, licensing, manufacturing qualification, patent validity, and performance claims remain separate decisions requiring their own evidence and approvals.</p></section>
  </AxiWorkspace>;
}
