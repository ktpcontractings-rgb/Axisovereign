import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { CheckCircle2, ClipboardCheck, FileCheck2, GitBranch, LockKeyhole, Mail, MessageSquare, Scale, Send, ShieldCheck, User, Building2, Loader2 } from "lucide-react";
import PublicPageMeta from "@/components/PublicPageMeta";
import PublicSiteFooter from "@/components/PublicSiteFooter";
import PublicSiteHeader from "@/components/PublicSiteHeader";

const serviceDetails = [
  {
    icon: ClipboardCheck,
    label: "Engagement A",
    title: "Artifact-integrity triage",
    detail: "For teams that need a clean starting inventory before deeper engineering or quality review.",
    includes: ["Bounded source and artifact inventory", "SHA-256 receipts and custody notes", "Duplicate, missing, and metadata-only classification", "Prioritized evidence gaps"],
  },
  {
    icon: GitBranch,
    label: "Engagement B",
    title: "Design-to-process lineage review",
    detail: "For programs where the relationship between design, exported artifacts, process records, and inspection evidence is unclear.",
    includes: ["Revision and filename reconciliation", "CAD or source to STL and process-file mapping", "Build and inspection record cross-reference", "Discrepancy log and release-gate recommendation"],
  },
  {
    icon: ShieldCheck,
    label: "Engagement C",
    title: "Validation-readiness packet",
    detail: "For teams preparing to review FEA or physical-validation records with the responsible technical owner.",
    includes: ["Input, output, and calibration register", "Raw-data and uncertainty gap review", "Reviewer and approval ownership map", "Closure plan separating planned from completed work"],
  },
  {
    icon: FileCheck2,
    label: "Engagement D",
    title: "Practitioner handoff packet",
    detail: "For engineering, IP, or diligence work that needs stable source references before professional review.",
    includes: ["Stable source IDs and exact references", "Evidence and claim-support classifications", "Client-supplied docket cross-references", "Open-issues register for the responsible professional"],
  },
];

function ContactForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [organization, setOrganization] = useState("");
  const [title, setTitle] = useState("");
  const [requestType, setRequestType] = useState<"demo" | "nda" | "partnership" | "general">("demo");
  const [message, setMessage] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [isFederal, setIsFederal] = useState(false);

  const submitMutation = trpc.contact.submit.useMutation({
    onSuccess: (data) => {
      setSubmitted(true);
      setIsFederal(data.isFederal);
      const subject = `Scope request from ${name.trim()}`;
      const body = [
        `Name: ${name.trim()}`,
        `Email: ${email.trim()}`,
        `Organization: ${organization.trim() || "Not provided"}`,
        `Title: ${title.trim() || "Not provided"}`,
        `Request type: ${requestType}`,
        "",
        message.trim() || "No message provided.",
        "",
        `Axi-Sovereign intake record: ${data.id}`,
      ].join("\n");
      window.location.href = `mailto:${data.routingAddress}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    },
  });

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim() || !email.trim()) return;
    submitMutation.mutate({
      name: name.trim(),
      email: email.trim(),
      organization: organization.trim() || undefined,
      title: title.trim() || undefined,
      requestType,
      message: message.trim() || undefined,
    });
  };

  if (submitted) {
    return <div className="rounded-xl border border-primary/25 bg-primary/5 p-8 text-center"><CheckCircle2 className="mx-auto mb-4 h-10 w-10 text-primary" /><h3 className="text-lg font-semibold text-foreground">Scope request received</h3><p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-muted-foreground">Your intake record was saved and addressed to sovereign@axisovereign.com. We will use the information to shape a bounded scope.</p>{isFederal && <p className="mt-4 text-xs font-mono text-primary">FEDERAL DOMAIN NOTED FOR ROUTING</p>}</div>;
  }

  const inputClass = "w-full rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/50 outline-none transition-colors focus:border-primary/50";

  return <form onSubmit={handleSubmit} className="grid gap-4 md:grid-cols-2">
    <label className="space-y-2"><span className="flex items-center gap-2 text-xs font-mono text-muted-foreground"><User className="h-3.5 w-3.5" /> FULL NAME *</span><input className={inputClass} value={name} onChange={(event) => setName(event.target.value)} required placeholder="Your full name" /></label>
    <label className="space-y-2"><span className="flex items-center gap-2 text-xs font-mono text-muted-foreground"><Mail className="h-3.5 w-3.5" /> EMAIL *</span><input className={inputClass} type="email" value={email} onChange={(event) => setEmail(event.target.value)} required placeholder="you@organization.com" /></label>
    <label className="space-y-2"><span className="flex items-center gap-2 text-xs font-mono text-muted-foreground"><Building2 className="h-3.5 w-3.5" /> ORGANIZATION</span><input className={inputClass} value={organization} onChange={(event) => setOrganization(event.target.value)} placeholder="Organization" /></label>
    <label className="space-y-2"><span className="text-xs font-mono text-muted-foreground">ROLE / TITLE</span><input className={inputClass} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Engineering, quality, or IP role" /></label>
    <label className="space-y-2"><span className="text-xs font-mono text-muted-foreground">REQUEST TYPE</span><select className={inputClass} value={requestType} onChange={(event) => setRequestType(event.target.value as typeof requestType)}><option value="demo">Fixed-scope review</option><option value="nda">Controlled technical-data intake</option><option value="partnership">Partner or referral inquiry</option><option value="general">General inquiry</option></select></label>
    <label className="space-y-2 md:col-span-2"><span className="flex items-center gap-2 text-xs font-mono text-muted-foreground"><MessageSquare className="h-3.5 w-3.5" /> WHAT NEEDS TO BE REVIEWED?</span><textarea className={`${inputClass} resize-none`} rows={5} value={message} onChange={(event) => setMessage(event.target.value)} placeholder="For example: design revisions, STL and process-file lineage, inspection records, or a validation packet." /></label>
    <div className="flex flex-wrap items-center gap-4 md:col-span-2"><button type="submit" disabled={submitMutation.isPending || !name.trim() || !email.trim()} className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-3 text-xs font-bold text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50">{submitMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} REQUEST A SCOPE</button>{submitMutation.isError && <span className="text-xs text-red-300">Submission failed. Please try again.</span>}</div>
  </form>;
}

export default function Technology() {
  return <div className="min-h-screen bg-[#0b1117] text-foreground">
    <PublicPageMeta title="Axi-Sovereign services | Evidence-readiness for additive manufacturing" description="Fixed-scope artifact-integrity, design-to-process lineage, validation-readiness, and practitioner handoff services." path="/technology" />
    <PublicSiteHeader />
    <main>
      <section className="border-b border-white/10 bg-[radial-gradient(circle_at_15%_20%,oklch(0.78_0.10_175_/_0.10),transparent_32%)]">
        <div className="container py-20 md:py-28">
          <p className="public-kicker mb-5">Services</p>
          <h1 className="max-w-4xl text-4xl font-black leading-tight tracking-[-0.04em] sm:text-5xl lg:text-6xl">Evidence-readiness for records that carry engineering consequences.</h1>
          <p className="mt-7 max-w-3xl text-base leading-7 text-muted-foreground sm:text-lg">Axi-Sovereign provides fixed-scope, source-bound reviews for additive-manufacturing programs with complex design histories, process records, inspection data, or incomplete validation packages.</p>
          <div className="mt-9 flex flex-wrap gap-3 text-xs text-muted-foreground"><span className="rounded-full border border-primary/25 bg-primary/5 px-3 py-1.5 text-primary">Artifact integrity</span><span className="rounded-full border border-white/10 px-3 py-1.5">Design-to-process lineage</span><span className="rounded-full border border-white/10 px-3 py-1.5">Validation readiness</span><span className="rounded-full border border-white/10 px-3 py-1.5">Practitioner handoff</span></div>
        </div>
      </section>

      <section className="container py-16 md:py-24">
        <div className="grid gap-5 lg:grid-cols-2">
          {serviceDetails.map(({ icon: Icon, label, title, detail, includes }) => <article key={title} className="public-surface rounded-xl p-6 md:p-8"><div className="flex items-start justify-between gap-4"><div className="flex h-11 w-11 items-center justify-center rounded-lg border border-primary/25 bg-primary/10 text-primary"><Icon className="h-5 w-5" /></div><span className="public-kicker">{label}</span></div><h2 className="mt-6 text-2xl font-semibold text-foreground">{title}</h2><p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground">{detail}</p><div className="mt-6 space-y-3 border-t border-white/10 pt-5">{includes.map((item) => <div key={item} className="flex items-start gap-2 text-sm text-foreground/80"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />{item}</div>)}</div></article>)}
        </div>
      </section>

      <section className="border-y border-white/10 bg-[#0e161e]">
        <div className="container grid gap-12 py-16 md:grid-cols-2 md:py-24">
          <div><p className="public-kicker mb-4">Typical intake</p><h2 className="text-3xl font-bold tracking-tight sm:text-4xl">Start with the package you already have.</h2><p className="mt-5 max-w-xl text-sm leading-7 text-muted-foreground">The first review can be scoped around the records already in your program. The goal is to establish identity and lineage before anyone relies on a summary or release statement.</p></div>
          <div className="grid gap-3 sm:grid-cols-2">{["CAD or source geometry", "STL and exported artifacts", "G-code and parameter files", "Build and inspection records", "FEA inputs and outputs", "Physical-validation records", "Source text and technical notes", "Existing manifests and receipts"].map((item) => <div key={item} className="flex items-center gap-3 rounded-lg border border-white/10 bg-white/[0.02] px-4 py-3 text-sm text-foreground/80"><CheckCircle2 className="h-4 w-4 text-primary" />{item}</div>)}</div>
        </div>
      </section>

      <section className="container py-16 md:py-24">
        <div className="grid gap-12 md:grid-cols-[0.9fr_1.1fr]">
          <div><p className="public-kicker mb-4">Professional boundary</p><h2 className="text-3xl font-bold tracking-tight sm:text-4xl">Clear records. Clear ownership of the next decision.</h2><p className="mt-5 text-sm leading-7 text-muted-foreground">The service organizes evidence and exposes gaps so the responsible engineer, quality team, or registered patent practitioner can make the appropriate determination.</p></div>
          <div className="space-y-3"><div className="flex gap-4 rounded-xl border border-primary/20 bg-primary/[0.04] p-5"><Scale className="mt-0.5 h-5 w-5 shrink-0 text-primary" /><p className="text-sm leading-6 text-foreground/80">Axi-Sovereign provides preparation and diligence support. It does not provide certification, engineering sign-off, manufacturing qualification, clinical assessment, or patent advice.</p></div><div className="flex gap-4 rounded-xl border border-white/10 bg-white/[0.02] p-5"><LockKeyhole className="mt-0.5 h-5 w-5 shrink-0 text-primary" /><p className="text-sm leading-6 text-muted-foreground">No public page claims a lattice performance result, FEA pass, physical test, manufacturing qualification, clinical safety, or filing readiness.</p></div></div>
        </div>
      </section>

      <section id="contact" className="border-t border-white/10 bg-primary/[0.04]">
        <div className="container py-16 md:py-24">
          <div className="mb-10 max-w-2xl"><p className="public-kicker mb-4">Request a bounded scope</p><h2 className="text-3xl font-bold tracking-tight sm:text-4xl">Tell us which record needs order.</h2><p className="mt-4 text-sm leading-7 text-muted-foreground">Share the type of package, the review question, and the next gate. We will respond with a defined scope before any engagement begins.</p></div>
          <div className="public-surface rounded-2xl p-6 md:p-8"><ContactForm /></div>
        </div>
      </section>
    </main>
    <PublicSiteFooter />
  </div>;
}
