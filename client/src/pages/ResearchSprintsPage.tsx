import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { AxiWorkspace } from "./AxiWorkspace";

const states = ["proposed", "active", "review", "completed", "archived"] as const;

type Sprint = {
  id: number;
  title: string;
  hypothesis: string;
  objective: string;
  constraints: string;
  completionStatement: string;
  reviewState: string;
  sprintHash: string;
  createdAt: Date;
};

export default function ResearchSprintsPage() {
  const [title, setTitle] = useState("");
  const [hypothesis, setHypothesis] = useState("");
  const [objective, setObjective] = useState("");
  const [constraints, setConstraints] = useState("");
  const [completionStatement, setCompletionStatement] = useState("");
  const sprints = trpc.researchSprints.list.useQuery();
  const create = trpc.researchSprints.create.useMutation({
    onSuccess: () => {
      setTitle("");
      setHypothesis("");
      setObjective("");
      setConstraints("");
      setCompletionStatement("");
      sprints.refetch();
    },
  });
  const ready = title.trim().length >= 3 && hypothesis.trim().length >= 20 && objective.trim().length >= 20 && constraints.trim().length >= 20 && completionStatement.trim().length >= 20 && !create.isPending;

  return (
    <AxiWorkspace eyebrow="R&D control room" title="Research sprints">
      <div className="grid gap-6 xl:grid-cols-[410px_minmax(0,1fr)]">
        <section className="axi-frame p-6">
          <p className="axi-kicker">Human-governed work item</p>
          <h2 className="axi-serif mt-2 text-lg">Open a research sprint</h2>
          <p className="mt-3 text-sm leading-6 text-[var(--axi-muted)]">This record preserves a hypothesis and a reviewable plan. It does not run agents, create findings, report progress metrics, or authorize external action.</p>
          <form className="mt-6 space-y-4" onSubmit={event => {
            event.preventDefault();
            if (ready) create.mutate({ title: title.trim(), hypothesis: hypothesis.trim(), objective: objective.trim(), constraints: constraints.trim(), completionStatement: completionStatement.trim(), evidenceManifest: [] });
          }}>
            <Field label="Sprint title"><input className="axi-input mt-2" value={title} onChange={event => setTitle(event.target.value)} maxLength={256} placeholder="A bounded research question" /></Field>
            <Field label="Hypothesis"><textarea className="axi-input mt-2 min-h-24" value={hypothesis} onChange={event => setHypothesis(event.target.value)} maxLength={6000} placeholder="What could be true, and why is it testable?" /></Field>
            <Field label="Objective"><textarea className="axi-input mt-2 min-h-24" value={objective} onChange={event => setObjective(event.target.value)} maxLength={6000} placeholder="What should this sprint establish or clarify?" /></Field>
            <Field label="Constraints"><textarea className="axi-input mt-2 min-h-20" value={constraints} onChange={event => setConstraints(event.target.value)} maxLength={6000} placeholder="Evidence, safety, legal, resource, or scope limits" /></Field>
            <Field label="Completion statement"><textarea className="axi-input mt-2 min-h-20" value={completionStatement} onChange={event => setCompletionStatement(event.target.value)} maxLength={4000} placeholder="What evidence would allow a human reviewer to close this sprint?" /></Field>
            <button className="axi-button w-full" type="submit" disabled={!ready}>{create.isPending ? "Recording…" : "Record proposed sprint"}</button>
            {create.error ? <p className="text-xs text-red-300">{create.error.message}</p> : null}
          </form>
        </section>
        <section className="space-y-4">
          <div className="axi-frame p-6">
            <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="axi-kicker">Persistent register</p><h2 className="axi-serif mt-2 text-lg">Research queue</h2></div><span className="axi-status">No autonomous execution</span></div>
            <p className="mt-4 text-sm leading-6 text-[var(--axi-muted)]">State changes are human-recorded and hash-linked. A completed state records review workflow only; it does not prove a scientific result.</p>
          </div>
          {sprints.isLoading ? <section className="axi-frame p-8 text-sm text-[var(--axi-muted)]">Loading research queue…</section> : null}
          {!sprints.isLoading && !sprints.data?.length ? <section className="axi-frame p-8 text-center text-sm leading-7 text-[var(--axi-muted)]">No research sprints have been recorded in this clean environment.</section> : null}
          {sprints.data?.map(sprint => <SprintCard key={sprint.id} sprint={sprint} onStateChange={() => sprints.refetch()} />)}
        </section>
      </div>
    </AxiWorkspace>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div><label className="axi-kicker">{label}</label>{children}</div>;
}

function SprintCard({ sprint, onStateChange }: { sprint: Sprint; onStateChange: () => void }) {
  const update = trpc.researchSprints.updateState.useMutation({ onSuccess: onStateChange });
  return <article className="axi-frame p-6"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="axi-kicker">Sprint {sprint.id}</p><h2 className="axi-serif mt-2 text-lg">{sprint.title}</h2></div><span className="axi-chip">{sprint.reviewState}</span></div><div className="mt-5 grid gap-4 md:grid-cols-2"><Info label="Hypothesis" value={sprint.hypothesis} /><Info label="Objective" value={sprint.objective} /><Info label="Constraints" value={sprint.constraints} muted /><Info label="Closure evidence" value={sprint.completionStatement} muted /></div><div className="mt-5 flex flex-wrap items-center gap-2"><select className="axi-input max-w-xs" value={sprint.reviewState} onChange={event => update.mutate({ id: sprint.id, reviewState: event.target.value as typeof states[number] })} disabled={update.isPending}>{states.map(state => <option key={state} value={state}>{state}</option>)}</select><code className="axi-mono break-all text-[.62rem] text-[var(--axi-muted)]">{sprint.sprintHash}</code></div></article>;
}

function Info({ label, value, muted = false }: { label: string; value: string; muted?: boolean }) {
  return <div><p className="axi-kicker">{label}</p><p className={`mt-2 text-sm leading-6 ${muted ? "text-[var(--axi-muted)]" : "text-[var(--axi-cream)]"}`}>{value}</p></div>;
}
