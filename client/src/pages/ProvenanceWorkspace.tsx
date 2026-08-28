import { AxiWorkspace } from "./AxiWorkspace";
import { trpc } from "@/lib/trpc";
import { FormEvent, useMemo, useState } from "react";
import { useAuth } from "@/_core/hooks/useAuth";

const receiptTypes = ["artifact_review", "cad", "mesh", "simulation", "slicing", "machine_review", "physical_test"] as const;
const receiptStatuses = ["declared", "submitted", "completed", "failed", "cancelled"] as const;
const classificationFor = (receiptType: typeof receiptTypes[number]) => receiptType === "simulation" ? "simulation" : receiptType === "physical_test" ? "physical_test" : receiptType === "machine_review" ? "machine_review" : "not_applicable";

export default function ProvenanceWorkspace() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const receipts = trpc.provenance.receipts.useQuery(undefined, { enabled: isAdmin });
  const vault = trpc.vault.list.useQuery(undefined, { enabled: isAdmin });
  const [form, setForm] = useState({ receiptType: "artifact_review" as typeof receiptTypes[number], sourceVaultDocumentId: "", additionalInputVaultDocumentIds: [] as string[], resultVaultDocumentId: "", parameterManifest: "{}", toolName: "", toolVendor: "", toolVersion: "", executionEnvironment: "", executorOrganization: "", executorReference: "", logReference: "", status: "declared" as typeof receiptStatuses[number], completedAt: "" });
  const [formError, setFormError] = useState<string>();
  const record = trpc.provenance.recordReceipt.useMutation({ onSuccess: () => { receipts.refetch(); setForm(current => ({ ...current, sourceVaultDocumentId: "", additionalInputVaultDocumentIds: [], resultVaultDocumentId: "", parameterManifest: "{}", toolName: "", toolVendor: "", toolVersion: "", executionEnvironment: "", executorOrganization: "", executorReference: "", logReference: "", status: "declared", completedAt: "" })); setFormError(undefined); } });
  const verifiedDocuments = useMemo(() => vault.data?.filter(document => document.status === "verified") ?? [], [vault.data]);
  const classification = classificationFor(form.receiptType);

  const update = (key: keyof typeof form, value: string | string[]) => setForm(current => ({ ...current, [key]: value }));
  function updateReceiptType(value: typeof receiptTypes[number]) { setForm(current => ({ ...current, receiptType: value, status: current.status, completedAt: current.completedAt })); }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!isAdmin || !form.sourceVaultDocumentId) return;
    let parameterManifest: Record<string, unknown>;
    try {
      const parsed = JSON.parse(form.parameterManifest);
      if (!parsed || Array.isArray(parsed) || typeof parsed !== "object") throw new Error();
      parameterManifest = parsed as Record<string, unknown>;
    } catch {
      setFormError("Parameter manifest must be a JSON object. Do not include secrets, credentials, or private transfer links.");
      return;
    }
    if (form.status === "completed" && !form.completedAt) { setFormError("A completed receipt requires the human-recorded completion date."); return; }
    setFormError(undefined);
    record.mutate({ receiptType: form.receiptType, resultClassification: classification, sourceVaultDocumentId: Number(form.sourceVaultDocumentId), additionalInputVaultDocumentIds: form.additionalInputVaultDocumentIds.map(Number), resultVaultDocumentId: form.resultVaultDocumentId ? Number(form.resultVaultDocumentId) : undefined, parameterManifest, toolName: form.toolName.trim(), toolVendor: form.toolVendor.trim(), toolVersion: form.toolVersion.trim(), executionEnvironment: form.executionEnvironment.trim(), executorOrganization: form.executorOrganization.trim(), executorReference: form.executorReference.trim(), logReference: form.logReference.trim(), status: form.status, completedAt: form.completedAt ? new Date(`${form.completedAt}T12:00:00.000Z`) : undefined });
  }

  if (!isAdmin) return <AxiWorkspace eyebrow="Access boundary" title="External work provenance"><section className="axi-frame max-w-2xl p-7"><p className="axi-kicker">Administrator access required</p><h2 className="axi-serif mt-3 text-xl">Tool and test provenance is restricted.</h2><p className="mt-4 text-sm leading-7 text-[var(--axi-muted)]">This register may contain controlled source hashes, external executor references, and returned-evidence metadata. It is not available to general authenticated users.</p></section></AxiWorkspace>;

  return <AxiWorkspace eyebrow="Reproducibility record" title="External work provenance">
    <section className="axi-frame p-6 md:p-8"><div className="flex flex-wrap items-start justify-between gap-5"><div><p className="axi-kicker">Execution boundary</p><h2 className="axi-serif mt-2 text-xl">Record real external work; do not simulate it here.</h2></div><span className="axi-status">Admin only</span></div><p className="mt-5 max-w-5xl text-sm leading-7 text-[var(--axi-muted)]">This register preserves externally supplied or locally performed work metadata with verified Vault sources, parameter manifests, tool/version identification, external executor references, and checksums. This managed application does not run CAD, mesh, solver, slicer, post-processing, machine-control, or physical-test jobs. A receipt is not evidence that a tool ran correctly, an output is valid, a design is safe, a physical test passed, or G-code is machine-ready.</p></section>

    <section className="axi-frame mt-6 p-6"><p className="axi-kicker">New external work receipt</p><h2 className="axi-serif mt-2 text-lg">Record reproducibility metadata</h2><p className="mt-3 max-w-5xl text-sm leading-6 text-[var(--axi-muted)]">Use supplied identifiers and human-recorded references. Do not add credentials, passwords, unredacted private URLs, Dynamic Root content, or unsupported result claims. Simulation, physical-test, and machine-review classifications are kept distinct by design.</p><form className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3" onSubmit={submit}>
      <label className="axi-field">Receipt type<select className="axi-input mt-2" value={form.receiptType} onChange={event => updateReceiptType(event.target.value as typeof receiptTypes[number])}>{receiptTypes.map(value => <option key={value} value={value}>{value.replaceAll("_", " ")}</option>)}</select></label>
      <label className="axi-field">Result classification<input className="axi-input mt-2 opacity-70" value={classification.replaceAll("_", " ")} readOnly aria-readonly/></label>
      <label className="axi-field">Receipt status<select className="axi-input mt-2" value={form.status} onChange={event => update("status", event.target.value)}>{receiptStatuses.map(value => <option key={value} value={value}>{value}</option>)}</select></label>
      <label className="axi-field">Primary verified Vault input<select className="axi-input mt-2" value={form.sourceVaultDocumentId} onChange={event => update("sourceVaultDocumentId", event.target.value)} required><option value="">Select a verified document</option>{verifiedDocuments.map(document => <option key={document.id} value={document.id}>{document.fileName} · {document.sha256Hash.slice(0, 12)}…</option>)}</select></label>
      <label className="axi-field">Additional verified inputs · optional<select className="axi-input mt-2 min-h-24" multiple value={form.additionalInputVaultDocumentIds} onChange={event => update("additionalInputVaultDocumentIds", Array.from(event.currentTarget.selectedOptions).map(option => option.value))}>{verifiedDocuments.filter(document => String(document.id) !== form.sourceVaultDocumentId).map(document => <option key={document.id} value={document.id}>{document.fileName} · {document.sha256Hash.slice(0, 12)}…</option>)}</select></label>
      <label className="axi-field">Verified returned output · optional<select className="axi-input mt-2" value={form.resultVaultDocumentId} onChange={event => update("resultVaultDocumentId", event.target.value)}><option value="">No output document linked</option>{verifiedDocuments.map(document => <option key={document.id} value={document.id}>{document.fileName} · {document.sha256Hash.slice(0, 12)}…</option>)}</select></label>
      <label className="axi-field">Tool name<input className="axi-input mt-2" value={form.toolName} onChange={event => update("toolName", event.target.value)} required minLength={2} maxLength={256} placeholder="e.g., tool named by executor"/></label>
      <label className="axi-field">Tool vendor or custodian<input className="axi-input mt-2" value={form.toolVendor} onChange={event => update("toolVendor", event.target.value)} required minLength={2} maxLength={256} placeholder="Name the vendor or custodian"/></label>
      <label className="axi-field">Tool version<input className="axi-input mt-2" value={form.toolVersion} onChange={event => update("toolVersion", event.target.value)} required minLength={1} maxLength={128}/></label>
      <label className="axi-field">Execution environment<input className="axi-input mt-2" value={form.executionEnvironment} onChange={event => update("executionEnvironment", event.target.value)} required minLength={2} maxLength={256} placeholder="External/local environment only"/></label>
      <label className="axi-field">Executor organization<input className="axi-input mt-2" value={form.executorOrganization} onChange={event => update("executorOrganization", event.target.value)} required minLength={2} maxLength={256}/></label>
      <label className="axi-field">Executor/run reference<input className="axi-input mt-2" value={form.executorReference} onChange={event => update("executorReference", event.target.value)} required minLength={2} maxLength={256} placeholder="Work order, run, or custody reference"/></label>
      <label className="axi-field xl:col-span-2">Non-secret log reference<input className="axi-input mt-2" value={form.logReference} onChange={event => update("logReference", event.target.value)} required minLength={2} maxLength={512} placeholder="Checksum, Vault record, or controlled external log reference"/></label>
      <label className="axi-field">Completion date · required only if completed<input className="axi-input mt-2" type="date" value={form.completedAt} onChange={event => update("completedAt", event.target.value)}/></label>
      <label className="axi-field md:col-span-2 xl:col-span-3">Immutable parameter manifest · JSON object<textarea className="axi-input mt-2 min-h-32 resize-y axi-mono text-xs" value={form.parameterManifest} onChange={event => update("parameterManifest", event.target.value)} required spellCheck={false} placeholder={'{"parameter": "recorded value", "units": "as supplied"}'}/></label>
      <div className="md:col-span-2 xl:col-span-3"><button className="axi-button" disabled={!form.sourceVaultDocumentId || !form.toolName.trim() || !form.toolVendor.trim() || !form.toolVersion.trim() || !form.executionEnvironment.trim() || !form.executorOrganization.trim() || !form.executorReference.trim() || !form.logReference.trim() || record.isPending}>{record.isPending ? "Recording receipt…" : "Record external provenance receipt"}</button>{formError ? <p className="mt-3 text-xs text-red-300">{formError}</p> : null}{record.error ? <p className="mt-3 text-xs text-red-300">{record.error.message}</p> : null}</div>
    </form></section>

    <section className="axi-frame mt-6 overflow-hidden"><div className="border-b border-[var(--axi-line)] px-6 py-5"><p className="axi-kicker">Provenance receipt register</p><p className="mt-2 text-sm leading-6 text-[var(--axi-muted)]">Each entry records claimed external provenance and checksum-linked inputs. Status is a receipt status, not technical validation or a business/engineering conclusion.</p></div><div className="overflow-x-auto"><table className="axi-table"><thead><tr><th>Type</th><th>Classification</th><th>External executor</th><th>Tool / version</th><th>Input count</th><th>Receipt hash</th><th>Status</th></tr></thead><tbody>{receipts.isLoading ? <tr><td colSpan={7} className="py-10 text-center text-sm text-[var(--axi-muted)]">Loading provenance receipts…</td></tr> : receipts.data?.length ? receipts.data.map(receipt => <tr key={receipt.id}><td><span className="axi-chip">{receipt.receiptType.replaceAll("_", " ")}</span></td><td>{receipt.resultClassification.replaceAll("_", " ")}</td><td className="text-sm text-[var(--axi-cream)]">{receipt.executorOrganization}</td><td>{receipt.toolName} · {receipt.toolVersion}</td><td>{Array.isArray(receipt.inputManifest) ? receipt.inputManifest.length : "recorded"}</td><td><code className="axi-mono text-[.65rem] text-[var(--axi-gold)]">{receipt.receiptHash.slice(0, 16)}…</code></td><td><span className="axi-status">{receipt.status}</span></td></tr>) : <tr><td colSpan={7} className="py-14 text-center text-sm text-[var(--axi-muted)]">No external-tool provenance receipts have been recorded in the clean environment.</td></tr>}</tbody></table></div></section>
  </AxiWorkspace>;
}
