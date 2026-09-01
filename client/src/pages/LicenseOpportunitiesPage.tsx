import { FormEvent, useState } from "react";
import { Link } from "wouter";
import { AxiWorkspace } from "./AxiWorkspace";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";

const sectors = ["space", "materials", "manufacturing", "biomedical", "cryptology", "other"] as const;
const paths = ["evaluation", "prototype_proof", "research", "commercial_license"] as const;
const statuses = ["idea", "research", "candidate", "counsel_review", "package_ready", "archived"] as const;

type OpportunityForm = {
  title: string;
  sector: (typeof sectors)[number];
  problemStatement: string;
  proposedProduct: string;
  evidenceReferences: string;
  licensingPath: (typeof paths)[number];
};

const initialForm = (): OpportunityForm => ({ title: "", sector: "materials", problemStatement: "", proposedProduct: "", evidenceReferences: "", licensingPath: "research" });

export default function LicenseOpportunitiesPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const opportunities = trpc.licensing.opportunities.useQuery(undefined, { enabled: isAdmin });
  const [form, setForm] = useState<OpportunityForm>(initialForm);
  const create = trpc.licensing.createOpportunity.useMutation({ onSuccess: () => { opportunities.refetch(); setForm(initialForm()); } });
  const updateStatus = trpc.licensing.updateOpportunityStatus.useMutation({ onSuccess: () => opportunities.refetch() });

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!isAdmin) return;
    const evidenceReferences = form.evidenceReferences.split("\n").map(reference => reference.trim()).filter(Boolean).map(reference => ({ type: "boardroom_reference", reference }));
    create.mutate({ title: form.title.trim(), sector: form.sector, problemStatement: form.problemStatement.trim(), proposedProduct: form.proposedProduct.trim(), evidenceReferences, licensingPath: form.licensingPath });
  }

  if (!isAdmin) return <AxiWorkspace eyebrow="Access boundary" title="Licensable opportunities"><section className="axi-frame max-w-2xl p-7"><p className="axi-kicker">Administrator access required</p><h2 className="axi-serif mt-3 text-xl">Commercial opportunity records are restricted.</h2><p className="mt-4 text-sm leading-7 text-[var(--axi-muted)]">This workspace is for accountable product development and licensing preparation. It does not publish claims or create agreements.</p></section></AxiWorkspace>;

  return <AxiWorkspace eyebrow="Revenue engine" title="Licensable opportunities">
    <section className="axi-frame p-6 md:p-8"><div className="flex flex-wrap items-start justify-between gap-5"><div><p className="axi-kicker">Hive → product → license</p><h2 className="axi-serif mt-2 text-xl">Turn a researched direction into a governed opportunity.</h2><p className="mt-4 max-w-4xl text-sm leading-7 text-[var(--axi-muted)]">This is the commercial bridge between the shared Boardroom and controlled technical packages. Record the problem, proposed product, and source references; then advance the candidate only through human review.</p></div><span className="axi-status">Admin only</span></div></section>
    <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <section className="axi-frame p-6"><p className="axi-kicker">New opportunity</p><form className="mt-5 grid gap-4" onSubmit={submit}><label className="axi-field">Working title<input className="axi-input mt-2" value={form.title} onChange={event => setForm(current => ({ ...current, title: event.target.value }))} required minLength={3} maxLength={256}/></label><div className="grid gap-4 sm:grid-cols-2"><label className="axi-field">Sector<select className="axi-input mt-2" value={form.sector} onChange={event => setForm(current => ({ ...current, sector: event.target.value as OpportunityForm["sector"] }))}>{sectors.map(sector => <option key={sector} value={sector}>{sector}</option>)}</select></label><label className="axi-field">Licensing path<select className="axi-input mt-2" value={form.licensingPath} onChange={event => setForm(current => ({ ...current, licensingPath: event.target.value as OpportunityForm["licensingPath"] }))}>{paths.map(path => <option key={path} value={path}>{path.replaceAll("_", " ")}</option>)}</select></label></div><label className="axi-field">Problem to solve<textarea className="axi-input mt-2 min-h-24 resize-y" value={form.problemStatement} onChange={event => setForm(current => ({ ...current, problemStatement: event.target.value }))} required minLength={20} maxLength={6000}/></label><label className="axi-field">Proposed licensable product<textarea className="axi-input mt-2 min-h-24 resize-y" value={form.proposedProduct} onChange={event => setForm(current => ({ ...current, proposedProduct: event.target.value }))} required minLength={20} maxLength={6000}/></label><label className="axi-field">Evidence references · one per line<textarea className="axi-input mt-2 min-h-24 resize-y" value={form.evidenceReferences} onChange={event => setForm(current => ({ ...current, evidenceReferences: event.target.value }))} placeholder="Boardroom session, Vault record, public source, or research sprint reference" required/></label><button className="axi-button" disabled={create.isPending}>{create.isPending ? "Recording opportunity…" : "Record opportunity candidate"}</button>{create.error ? <p className="text-xs text-red-300">{create.error.message}</p> : null}</form></section>
      <section className="axi-frame overflow-hidden"><div className="border-b border-[var(--axi-line)] px-6 py-5"><p className="axi-kicker">Opportunity register</p><p className="mt-2 text-sm text-[var(--axi-muted)]">Candidates are not revenue, customer, patent, performance, or market validation claims.</p></div><div className="divide-y divide-[var(--axi-line)]">{opportunities.isLoading ? <p className="p-6 text-sm text-[var(--axi-muted)]">Loading opportunities…</p> : null}{opportunities.data?.length ? opportunities.data.map(item => <article className="p-5" key={item.id}><div className="flex flex-wrap justify-between gap-3"><div><p className="axi-serif text-sm text-[var(--axi-cream)]">{item.title}</p><p className="axi-mono mt-1 text-[.65rem] text-[var(--axi-gold)]">{item.opportunityNumber} · {item.sector}</p></div><span className="axi-chip">{item.status.replaceAll("_", " ")}</span></div><p className="mt-3 text-xs leading-6 text-[var(--axi-muted)]">Path: {item.licensingPath.replaceAll("_", " ")} · {Array.isArray(item.evidenceReferences) ? item.evidenceReferences.length : 0} evidence reference{Array.isArray(item.evidenceReferences) && item.evidenceReferences.length === 1 ? "" : "s"}</p><div className="mt-4 flex flex-wrap gap-2">{statuses.filter(status => status !== item.status).map(status => <button type="button" key={status} className="axi-chip transition-colors hover:border-[var(--axi-gold)]" onClick={() => updateStatus.mutate({ id: item.id, status })}>{status.replaceAll("_", " ")}</button>)}{item.status === "candidate" || item.status === "counsel_review" || item.status === "package_ready" ? <Link href="/licensing" className="axi-button px-3 py-2 text-[.62rem]">Open licensing workspace ↗</Link> : null}</div></article>) : <p className="p-10 text-center text-sm leading-7 text-[var(--axi-muted)]">No licensable opportunity candidates recorded yet.</p>}</div></section>
    </div>
  </AxiWorkspace>;
}
