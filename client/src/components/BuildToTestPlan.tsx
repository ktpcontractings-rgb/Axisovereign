import { useEffect, useMemo, useState } from "react";
import { trpc } from "@/lib/trpc";

const statusOptions = ["ready", "in_progress", "evidence_submitted", "review_pending", "complete", "blocked"] as const;
type NextStatus = (typeof statusOptions)[number];

const displayList = (value: unknown) => Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === "string") : [];

export function BuildToTestPlan() {
  const packages = trpc.licensing.packages.useQuery();
  const vault = trpc.vault.list.useQuery();
  const [packageId, setPackageId] = useState("");
  const [selectedWorkItemId, setSelectedWorkItemId] = useState("");
  const [form, setForm] = useState({ status: "in_progress" as NextStatus, assignedToName: "", executionReference: "", evidenceVaultDocumentIds: [] as number[], reviewerRole: "", reviewerReference: "", reviewNote: "" });

  useEffect(() => {
    if (packageId || !packages.data?.length) return;
    const preferred = packages.data.find(item => item.packageNumber === "AXS-LIC-2026-MTIZ8JAN") ?? packages.data[0];
    if (preferred) setPackageId(String(preferred.id));
  }, [packageId, packages.data]);

  const numericPackageId = Number(packageId) || 1;
  const plan = trpc.licensing.buildToTestPlan.useQuery({ packageId: numericPackageId }, { enabled: Boolean(packageId) });
  const artifacts = trpc.licensing.packageArtifacts.useQuery({ packageId: numericPackageId }, { enabled: Boolean(packageId) });
  const initialize = trpc.licensing.initializeBuildToTestPlan.useMutation({ onSuccess: () => plan.refetch() });
  const advance = trpc.licensing.advanceBuildToTestWorkItem.useMutation({ onSuccess: () => { plan.refetch(); setSelectedWorkItemId(""); setForm({ status: "in_progress", assignedToName: "", executionReference: "", evidenceVaultDocumentIds: [], reviewerRole: "", reviewerReference: "", reviewNote: "" }); } });

  const selectedItem = useMemo(() => plan.data?.items.find(item => String(item.id) === selectedWorkItemId), [plan.data?.items, selectedWorkItemId]);
  const verifiedVault = useMemo(() => vault.data?.filter(item => item.status === "verified") ?? [], [vault.data]);
  const verifiedRoles = useMemo(() => new Set(artifacts.data?.filter(item => item.releaseStatus !== "revoked").map(item => item.artifactRole) ?? []), [artifacts.data]);

  function selectItem(item: NonNullable<typeof selectedItem>) {
    setSelectedWorkItemId(String(item.id));
    setForm({
      status: item.status === "planned" || item.status === "blocked" ? "ready" : item.status === "ready" ? "in_progress" : item.status === "in_progress" ? "evidence_submitted" : item.status === "evidence_submitted" ? "review_pending" : item.status === "review_pending" ? "complete" : "blocked",
      assignedToName: item.assignedToName ?? "",
      executionReference: item.executionReference ?? "",
      evidenceVaultDocumentIds: Array.isArray(item.evidenceVaultDocumentIds) ? item.evidenceVaultDocumentIds.filter((value): value is number => typeof value === "number") : [],
      reviewerRole: item.reviewerRole ?? "",
      reviewerReference: item.reviewerReference ?? "",
      reviewNote: item.reviewNote ?? "",
    });
  }

  function submitUpdate(event: React.FormEvent) {
    event.preventDefault();
    if (!selectedItem) return;
    advance.mutate({
      workItemId: selectedItem.id,
      status: form.status,
      assignedToName: form.assignedToName.trim() || undefined,
      executionReference: form.executionReference.trim() || undefined,
      evidenceVaultDocumentIds: form.evidenceVaultDocumentIds,
      reviewerRole: form.reviewerRole.trim() || undefined,
      reviewerReference: form.reviewerReference.trim() || undefined,
      reviewNote: form.reviewNote.trim() || undefined,
    });
  }

  return <section className="axi-frame mt-6 overflow-hidden">
    <div className="border-b border-[var(--axi-line)] px-6 py-6 md:px-8">
      <div className="flex flex-wrap items-start justify-between gap-5">
        <div className="max-w-3xl"><p className="axi-kicker">1c · Start-to-finish operations</p><h2 className="axi-serif mt-2 text-xl">Build-to-test work plan</h2><p className="mt-3 text-sm leading-7 text-[var(--axi-muted)]">This is the accountable execution path from controlled design intake through an independent LPBF build, inspection, physical testing, technical disposition, counsel review, and controlled release. The system records assignments, evidence, and human dispositions; it does not manufacture, test, or approve work on its own.</p></div>
        <label className="axi-field min-w-72">Package<select className="axi-input mt-2" value={packageId} onChange={event => { setPackageId(event.target.value); setSelectedWorkItemId(""); }}><option value="">Select a package</option>{packages.data?.map(item => <option value={item.id} key={item.id}>{item.packageNumber} · v{item.version}</option>)}</select></label>
      </div>
    </div>

    {!packageId ? <p className="p-8 text-sm text-[var(--axi-muted)]">Select a package to view or initialize its operational work plan.</p> : plan.isLoading ? <p className="p-8 text-sm text-[var(--axi-muted)]">Loading the controlled work plan…</p> : plan.error ? <p className="p-8 text-sm text-red-300">{plan.error.message}</p> : !plan.data?.items.length ? <div className="p-8"><p className="text-sm leading-7 text-[var(--axi-muted)]">No build-to-test plan is registered for this package. Initialization creates the fixed AXS-BTT-1.0 work breakdown; it does not complete, assign, approve, or release any item.</p><button className="axi-button mt-5" disabled={initialize.isPending} onClick={() => initialize.mutate({ packageId: numericPackageId })}>{initialize.isPending ? "Initializing…" : "Initialize controlled work plan"}</button>{initialize.error ? <p className="mt-3 text-xs text-red-300">{initialize.error.message}</p> : null}</div> : <>
      <div className="grid gap-px border-b border-[var(--axi-line)] bg-[var(--axi-line)] sm:grid-cols-2 xl:grid-cols-4">
        <div className="bg-[var(--axi-panel)] p-5"><p className="axi-kicker">Progress</p><p className="axi-serif mt-2 text-2xl">{plan.data.summary.complete}/{plan.data.summary.total}</p><div className="mt-3 h-1.5 overflow-hidden rounded-full bg-black/30"><div className="h-full bg-[var(--axi-gold)] transition-[width] duration-200" style={{ width: `${plan.data.summary.percentComplete}%` }}/></div></div>
        <div className="bg-[var(--axi-panel)] p-5"><p className="axi-kicker">Manifest</p><p className="mt-2 text-sm leading-6 text-[var(--axi-muted)]">{plan.data.summary.manifestBlocker ?? "Required work complete"}</p></div>
        <div className="bg-[var(--axi-panel)] p-5"><p className="axi-kicker">Prototype</p><p className="mt-2 text-sm leading-6 text-[var(--axi-muted)]">{plan.data.summary.prototypeBlocker ?? "Required work complete"}</p></div>
        <div className="bg-[var(--axi-panel)] p-5"><p className="axi-kicker">Delivery</p><p className="mt-2 text-sm leading-6 text-[var(--axi-muted)]">{plan.data.summary.deliveryBlocker ?? "Required work complete"}</p></div>
      </div>

      <div className="grid xl:grid-cols-[1.4fr_.8fr]">
        <div className="divide-y divide-[var(--axi-line)] border-r border-[var(--axi-line)]">
          {plan.data.items.map(item => {
            const requiredRoles = displayList(item.requiredPackageArtifactRoles);
            const missingRoles = requiredRoles.filter(role => !verifiedRoles.has(role as never));
            const predecessors = displayList(item.predecessorCodes);
            return <article className="p-5 md:p-6" key={item.id}>
              <div className="flex flex-wrap items-start justify-between gap-4"><div className="max-w-3xl"><div className="flex flex-wrap items-center gap-2"><span className="axi-mono text-[.68rem] text-[var(--axi-gold)]">{item.workCode}</span><span className="axi-chip">{item.stage.replaceAll("_", " ")}</span><span className="axi-status">{item.status.replaceAll("_", " ")}</span></div><h3 className="axi-serif mt-3 text-base text-[var(--axi-cream)]">{item.title}</h3><p className="mt-2 text-xs leading-6 text-[var(--axi-muted)]">Accountable role: {item.responsibleRole}{item.assignedToName ? ` · assigned to ${item.assignedToName}` : " · unassigned"}</p></div><button className="axi-button secondary" disabled={item.status === "complete" || item.status === "waived"} onClick={() => selectItem(item)}>{item.status === "complete" ? "Completed" : "Update work"}</button></div>
              <p className="mt-4 text-sm leading-7 text-[var(--axi-muted)]">{item.completionCriteria}</p>
              <div className="mt-4 grid gap-4 text-xs leading-6 md:grid-cols-3"><div><p className="axi-kicker">Predecessors</p><p className="mt-1 text-[var(--axi-muted)]">{predecessors.length ? predecessors.join(", ") : "None — may begin"}</p></div><div><p className="axi-kicker">Package roles</p><p className="mt-1 text-[var(--axi-muted)]">{requiredRoles.join(", ")}</p>{missingRoles.length ? <p className="mt-1 text-amber-300">Missing: {missingRoles.join(", ")}</p> : <p className="mt-1 text-emerald-300">Required roles linked</p>}</div><div><p className="axi-kicker">Release impact</p><p className="mt-1 text-[var(--axi-muted)]">{item.releaseImpact.replaceAll("_", " ")}</p></div></div>
              <details className="mt-4"><summary className="cursor-pointer text-xs text-[var(--axi-gold)]">Required evidence checklist</summary><ul className="mt-2 grid gap-1 pl-5 text-xs leading-6 text-[var(--axi-muted)]">{displayList(item.requiredArtifactTypes).map(value => <li className="list-disc" key={value}>{value}</li>)}</ul></details>
            </article>;
          })}
        </div>

        <aside className="p-5 md:p-6">
          <p className="axi-kicker">Accountable update</p>{selectedItem ? <form className="mt-4 grid gap-4" onSubmit={submitUpdate}><div><p className="axi-serif text-base text-[var(--axi-cream)]">{selectedItem.workCode} · {selectedItem.title}</p><p className="mt-2 text-xs leading-6 text-[var(--axi-muted)]">Use sequential status changes. Evidence submission requires a real execution reference, currently verified Vault documents, and every required package-artifact role. Completion additionally requires an accepted human review.</p></div><label className="axi-field">Next status<select className="axi-input mt-2" value={form.status} onChange={event => setForm(current => ({ ...current, status: event.target.value as NextStatus }))}>{statusOptions.map(status => <option value={status} key={status}>{status.replaceAll("_", " ")}</option>)}</select></label><label className="axi-field">Assigned person or organization<input className="axi-input mt-2" value={form.assignedToName} onChange={event => setForm(current => ({ ...current, assignedToName: event.target.value }))} maxLength={256} placeholder={selectedItem.responsibleRole}/></label><label className="axi-field">Execution / traveler / report reference<input className="axi-input mt-2" value={form.executionReference} onChange={event => setForm(current => ({ ...current, executionReference: event.target.value }))} maxLength={512} placeholder="Required at evidence submission"/></label><label className="axi-field">Verified Vault evidence<select className="axi-input mt-2 min-h-32" multiple value={form.evidenceVaultDocumentIds.map(String)} onChange={event => setForm(current => ({ ...current, evidenceVaultDocumentIds: Array.from(event.currentTarget.selectedOptions).map(option => Number(option.value)) }))}>{verifiedVault.map(document => <option value={document.id} key={document.id}>{document.fileName} · {document.sha256Hash.slice(0, 12)}…</option>)}</select><span className="mt-1 block text-[.68rem] text-[var(--axi-muted)]">Hold Ctrl/Cmd to select multiple evidence records.</span></label><label className="axi-field">Reviewer role<input className="axi-input mt-2" value={form.reviewerRole} onChange={event => setForm(current => ({ ...current, reviewerRole: event.target.value }))} maxLength={256}/></label><label className="axi-field">Review reference<input className="axi-input mt-2" value={form.reviewerReference} onChange={event => setForm(current => ({ ...current, reviewerReference: event.target.value }))} maxLength={512}/></label><label className="axi-field">Review note<textarea className="axi-input mt-2 min-h-28 resize-y" value={form.reviewNote} onChange={event => setForm(current => ({ ...current, reviewNote: event.target.value }))} maxLength={3000} placeholder="Required for completion; record evidence scope, acceptance basis, limitations, and remaining actions."/></label><button className="axi-button" disabled={advance.isPending}>{advance.isPending ? "Recording…" : "Record guarded transition"}</button>{advance.error ? <p className="text-xs leading-6 text-red-300">{advance.error.message}</p> : null}</form> : <p className="mt-4 text-sm leading-7 text-[var(--axi-muted)]">Choose an unfinished work item to assign responsibility, submit verified evidence, request review, or record an accepted human disposition.</p>}
        </aside>
      </div>
    </>}
  </section>;
}
