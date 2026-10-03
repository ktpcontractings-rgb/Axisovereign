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
  const [missionObjective, setMissionObjective] = useState("");
  const [missionNotice, setMissionNotice] = useState("");
  const missions = trpc.autonomyChief.list.useQuery(undefined, { refetchInterval: 30_000 });
  const queueMission = trpc.autonomyChief.queue.useMutation({ onSuccess: result => {
    setMissionNotice(`Work order ${result.missionId} queued. Rowan will assign specialists when the existing four-hour Hive schedule next runs; this is not a completed research result.`);
    setMissionObjective(""); void missions.refetch();
  } });
  const resumeMission = trpc.autonomyChief.resume.useMutation({ onSuccess: () => void missions.refetch() });
  const [title, setTitle] = useState("");
  const [hypothesis, setHypothesis] = useState("");
  const [objective, setObjective] = useState("");
  const [constraints, setConstraints] = useState("");
  const [completionStatement, setCompletionStatement] = useState("");
  const [runNotice, setRunNotice] = useState("");
  const sprints = trpc.researchSprints.list.useQuery();
  const session = trpc.boardroom.getOrCreateSession.useMutation();
  const hive = trpc.boardroom.autonomousCycle.useMutation({
    onSuccess: result => {
      setRunNotice(`Hive cycle complete: ${result.responses.length} independent specialist packets and a ${result.synthesis.generated ? "SIGMA synthesis" : "continuity report"} were recorded in Boardroom session ${result.sprintId}.`);
      setTitle("");
      setHypothesis("");
      setObjective("");
      setConstraints("");
      setCompletionStatement("");
      void sprints.refetch();
    },
  });
  const create = trpc.researchSprints.create.useMutation({
    onSuccess: () => {
      setRunNotice("Research plan recorded. Use Start Hive to assign it to the independent agent roster.");
      setTitle("");
      setHypothesis("");
      setObjective("");
      setConstraints("");
      setCompletionStatement("");
      void sprints.refetch();
    },
  });
  const ready = title.trim().length >= 3 && hypothesis.trim().length >= 20 && objective.trim().length >= 20 && constraints.trim().length >= 20 && completionStatement.trim().length >= 20 && !create.isPending && !hive.isPending && !session.isPending;
  const objectivePacket = () => [
    `Sprint: ${title.trim()}`,
    `Hypothesis: ${hypothesis.trim()}`,
    `Objective: ${objective.trim()}`,
    `Constraints: ${constraints.trim()}`,
    `Completion evidence: ${completionStatement.trim()}`,
  ].join("\n\n");

  const startHive = () => {
    if (!ready) return;
    setRunNotice("");
    session.mutate(undefined, { onSuccess: boardroomSession => hive.mutate({ sessionId: boardroomSession.id, objective: objectivePacket() }) });
  };

  return (
    <AxiWorkspace eyebrow="R&D control room" title="Research sprints">
      <section className="axi-frame mb-6 p-6" aria-label="Chief of Autonomy work orders">
        <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="axi-kicker">Mission control · Rowan Hale</p><h2 className="axi-serif mt-2 text-xl">Chief of Autonomy</h2></div><span className="axi-status">Internal coordination only</span></div>
        <p className="mt-3 text-sm leading-6 text-[var(--axi-muted)]">Give Rowan one objective. The Chief plans and assigns bounded work to distinct specialists on the existing four-hour Hive cycle, follows their handoffs through the five department leaders, then records the next internal step or a genuine approval blocker. A queued order has <strong>not</strong> run yet. No external actions or technical validation are granted.</p>
        <form className="mt-5 flex flex-col gap-3 md:flex-row" onSubmit={event => { event.preventDefault(); if (missionObjective.trim().length >= 20) { setMissionNotice(""); queueMission.mutate({ objective: missionObjective.trim() }); } }}>
          <label className="sr-only" htmlFor="chief-mission-objective">Internal mission objective</label>
          <input id="chief-mission-objective" className="axi-input flex-1" value={missionObjective} onChange={event => setMissionObjective(event.target.value)} minLength={20} maxLength={2500} placeholder="What should the team establish or advance next?" />
          <button className="axi-button" type="submit" disabled={missionObjective.trim().length < 20 || queueMission.isPending}>{queueMission.isPending ? "Queueing…" : "Assign to Rowan"}</button>
        </form>
        {missionNotice && <p className="mt-3 text-sm text-[var(--axi-gold-bright)]" role="status">{missionNotice}</p>}
        {queueMission.error && <p className="mt-3 text-sm text-red-300" role="alert">{queueMission.error.message}</p>}
        {missions.error && <p className="mt-3 text-sm text-red-300" role="alert">Unable to load internal work orders: {missions.error.message}</p>}
        {missions.isLoading && <p className="mt-4 text-sm text-[var(--axi-muted)]">Loading assigned work orders…</p>}
        <div className="mt-5 grid gap-3 lg:grid-cols-2">
          {missions.data?.slice().reverse().slice(0, 10).map(mission => <article key={mission.id} className="border border-[var(--axi-line)] bg-black/20 p-4">
            <div className="flex items-center justify-between gap-2"><span className="axi-kicker">Order #{mission.id} · {mission.state}</span><span className="text-xs text-[var(--axi-muted)]">{mission.runCount} observed cycles</span></div>
            <p className="mt-2 text-sm leading-6 text-[var(--axi-cream)]">{mission.objective}</p>
            <p className="mt-3 text-xs text-[var(--axi-muted)]"><strong>Next:</strong> {mission.nextAction || "Awaiting plan"}</p>
            {mission.assignments && Array.isArray(mission.assignments) && mission.assignments.length > 0 ? <p className="mt-2 text-xs text-[var(--axi-muted)]"><strong>Assigned:</strong> {mission.assignments.map((task: any) => task.agentSlug).filter(Boolean).join(", ")}</p> : null}
            {mission.blocker && <p className="mt-2 text-xs text-amber-200"><strong>Blocker:</strong> {mission.blocker}</p>}
            {mission.lastReport && <p className="mt-2 text-xs leading-5 text-[var(--axi-muted)]"><strong>Observed:</strong> {mission.lastReport}</p>}
            {(mission.state === "review" || mission.state === "blocked") && <button className="axi-button secondary mt-3 text-xs" type="button" disabled={resumeMission.isPending} onClick={() => resumeMission.mutate({ missionId: mission.id })}>Resume after review</button>}
          </article>)}
        </div>
        {missions.data?.length === 0 && <p className="mt-4 text-sm text-[var(--axi-muted)]">No work orders yet. Assign one objective; Rowan will route the internal research without requiring you to choose every specialist.</p>}
        {resumeMission.error && <p className="mt-3 text-sm text-red-300" role="alert">{resumeMission.error.message}</p>}
      </section>
      <div className="grid gap-6 xl:grid-cols-[410px_minmax(0,1fr)]">
        <section className="axi-frame p-6">
          <p className="axi-kicker">Autonomous internal R&D</p>
          <h2 className="axi-serif mt-2 text-lg">Start a research sprint</h2>
          <p className="mt-3 text-sm leading-6 text-[var(--axi-muted)]">This objective is assigned to the restored specialist roster. Specialists work independently under their own identities, department leaders synthesize, and the Boardroom records the attributable packets. The cycle is internal-only: no external sending, licensing, fabrication, or protected Root disclosure occurs.</p>
          <form className="mt-6 space-y-4" onSubmit={event => { event.preventDefault(); startHive(); }}>
            <Field label="Sprint title"><input className="axi-input mt-2" value={title} onChange={event => setTitle(event.target.value)} maxLength={256} placeholder="A bounded research question" /></Field>
            <Field label="Hypothesis"><textarea className="axi-input mt-2 min-h-24" value={hypothesis} onChange={event => setHypothesis(event.target.value)} maxLength={6000} placeholder="What could be true, and why is it testable?" /></Field>
            <Field label="Objective"><textarea className="axi-input mt-2 min-h-24" value={objective} onChange={event => setObjective(event.target.value)} maxLength={6000} placeholder="What should the team establish or clarify?" /></Field>
            <Field label="Constraints"><textarea className="axi-input mt-2 min-h-20" value={constraints} onChange={event => setConstraints(event.target.value)} maxLength={6000} placeholder="Evidence, safety, legal, resource, or scope limits" /></Field>
            <Field label="Completion statement"><textarea className="axi-input mt-2 min-h-20" value={completionStatement} onChange={event => setCompletionStatement(event.target.value)} maxLength={4000} placeholder="What evidence would allow a human reviewer to close this sprint?" /></Field>
            <button className="axi-button w-full" type="submit" disabled={!ready}>{session.isPending || hive.isPending ? "Hive working…" : "Start Hive research cycle"}</button>
            <button className="axi-button secondary w-full" type="button" disabled={!ready} onClick={() => create.mutate({ title: title.trim(), hypothesis: hypothesis.trim(), objective: objective.trim(), constraints: constraints.trim(), completionStatement: completionStatement.trim(), evidenceManifest: [] })}>{create.isPending ? "Recording…" : "Record plan without running"}</button>
            {hive.error || create.error || session.error ? <p className="text-xs text-red-300">{hive.error?.message || create.error?.message || session.error?.message}</p> : null}
            {runNotice ? <p className="border border-[var(--axi-line)] bg-black/20 p-3 text-xs leading-5 text-[var(--axi-gold-bright)]" role="status">{runNotice}</p> : null}
          </form>
        </section>
        <section className="space-y-4">
          <div className="axi-frame p-6">
            <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="axi-kicker">Persistent register</p><h2 className="axi-serif mt-2 text-lg">Research queue</h2></div><span className="axi-status">Hive runtime online</span></div>
            <p className="mt-4 text-sm leading-6 text-[var(--axi-muted)]">Starting a sprint invokes the existing hierarchical runtime: independent specialists compute in parallel, five department leaders synthesize their packets, and SIGMA produces the Boardroom synthesis. Completion and release claims remain evidence- and human-review governed.</p>
          </div>
          {sprints.isLoading ? <section className="axi-frame p-8 text-sm text-[var(--axi-muted)]">Loading research queue…</section> : null}
          {!sprints.isLoading && !sprints.data?.length ? <section className="axi-frame p-8 text-center text-sm leading-7 text-[var(--axi-muted)]">No research sprints have been recorded in this clean environment. Start one above to activate the team.</section> : null}
          {sprints.data?.map(sprint => <SprintCard key={sprint.id} sprint={sprint} onStateChange={() => void sprints.refetch()} />)}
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
