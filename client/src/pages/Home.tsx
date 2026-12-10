import { ArrowRight, CheckCircle2, ClipboardCheck, FileCheck2, GitBranch, LockKeyhole, Scale, ShieldCheck, Workflow } from "lucide-react";
import { useLocation } from "wouter";
import PublicPageMeta from "@/components/PublicPageMeta";
import PublicSiteFooter from "@/components/PublicSiteFooter";
import PublicSiteHeader from "@/components/PublicSiteHeader";
import { Button } from "@/components/ui/button";

const services = [
  {
    number: "01",
    icon: ClipboardCheck,
    title: "Artifact-integrity triage",
    description: "Establish a controlled inventory for a bounded set of design, process, inspection, and validation records.",
    outputs: ["Source inventory", "SHA-256 artifact manifest", "Custody notes", "Priority gap list"],
  },
  {
    number: "02",
    icon: GitBranch,
    title: "Design-to-process lineage review",
    description: "Reconcile the relationship between source design, exported geometry, process files, build records, and inspection evidence.",
    outputs: ["Revision map", "Source-to-output reconciliation", "Discrepancy log", "Release-gate recommendation"],
  },
  {
    number: "03",
    icon: ShieldCheck,
    title: "Validation-readiness packet",
    description: "Review the records behind FEA or physical-validation statements and separate completed work from planned or missing work.",
    outputs: ["Evidence matrix", "Input and output register", "Calibration and raw-data gaps", "Closure plan"],
  },
  {
    number: "04",
    icon: FileCheck2,
    title: "Practitioner handoff packet",
    description: "Prepare stable source IDs, exact references, evidence classifications, and an open-issues register for the responsible professional.",
    outputs: ["Source-reference index", "Claim-support classifications", "Client-supplied docket cross-references", "Open-issues register"],
  },
];

const reviewSteps = [
  { label: "Scope", detail: "Define the package, file limit, access boundary, and delivery date." },
  { label: "Preserve", detail: "Record source identities and generate byte-level receipts without changing originals." },
  { label: "Reconcile", detail: "Map revisions and outputs, then classify verified, asserted, missing, and unresolved items." },
  { label: "Handoff", detail: "Return a practical evidence packet for engineering, quality, or practitioner review." },
];

export default function Home() {
  const [, setLocation] = useLocation();

  return (
    <div className="min-h-screen bg-[#0b1117] text-foreground">
      <PublicPageMeta
        title="Axi-Sovereign | Make the engineering record reviewable"
        description="Fixed-scope artifact-integrity and engineering-evidence-readiness services for high-consequence additive manufacturing."
        path="/"
      />
      <PublicSiteHeader />

      <main>
        <section className="relative overflow-hidden border-b border-white/10">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_75%_15%,oklch(0.78_0.10_175_/_0.13),transparent_34%),linear-gradient(180deg,rgba(11,17,23,0.3),rgba(11,17,23,0.96))]" />
          <div className="container relative grid gap-14 py-20 md:grid-cols-[1.1fr_0.9fr] md:items-center md:py-28 lg:py-36">
            <div className="max-w-3xl">
              <p className="public-kicker mb-5">Evidence-readiness for advanced manufacturing</p>
              <h1 className="max-w-3xl text-4xl font-black leading-[1.04] tracking-[-0.045em] text-foreground sm:text-5xl lg:text-7xl">
                Make the engineering record <span className="text-primary">reviewable.</span>
              </h1>
              <p className="mt-7 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">
                Axi-Sovereign helps high-consequence additive-manufacturing teams turn scattered design, process, inspection, and validation records into a controlled evidence packet.
              </p>
              <div className="mt-9 flex flex-col gap-3 sm:flex-row">
                <Button type="button" size="lg" onClick={() => setLocation("/technology")} className="bg-primary px-6 font-medium text-primary-foreground hover:bg-primary/90">
                  View services <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
                <Button type="button" size="lg" variant="outline" onClick={() => { window.location.href = "mailto:sovereign@axisovereign.com?subject=Request%20a%20bounded%20scope"; }} className="border-white/15 bg-transparent px-6 text-foreground hover:bg-white/5">
                  Request a bounded scope
                </Button>
              </div>
              <div className="mt-9 flex flex-wrap gap-x-6 gap-y-3 text-xs text-muted-foreground">
                {["Read-only first engagement", "Source-bound records", "Clear evidence boundaries"].map((item) => (
                  <span key={item} className="inline-flex items-center gap-2"><CheckCircle2 className="h-3.5 w-3.5 text-primary" />{item}</span>
                ))}
              </div>
            </div>

            <div className="public-surface relative overflow-hidden rounded-2xl p-6 shadow-2xl shadow-black/20 md:p-8">
              <div className="absolute right-0 top-0 h-40 w-40 rounded-full bg-primary/10 blur-3xl" />
              <div className="relative">
                <div className="flex items-center justify-between border-b border-white/10 pb-4">
                  <div>
                    <p className="public-kicker">Review packet</p>
                    <p className="mt-1 text-sm font-semibold text-foreground">One source-bound record</p>
                  </div>
                  <span className="rounded-full border border-primary/25 bg-primary/10 px-2.5 py-1 text-[10px] font-mono text-primary">ILLUSTRATIVE</span>
                </div>
                <div className="my-7 space-y-5">
                  {[
                    ["Source design", "revision-07 / controlled"],
                    ["Exported artifact", "geometry-07.stl / matched"],
                    ["Process record", "parameter-set / open gap"],
                    ["Validation record", "reviewer input / pending"],
                  ].map(([label, value], index) => (
                    <div key={label} className="grid grid-cols-[1fr_auto] items-center gap-4">
                      <div>
                        <p className="text-sm text-foreground">{label}</p>
                        <p className="mt-1 text-[11px] font-mono text-muted-foreground">{value}</p>
                      </div>
                      <span className={`h-2.5 w-2.5 rounded-full ${index < 2 ? "bg-primary" : "bg-amber-400"}`} aria-label={index < 2 ? "recorded" : "open gap"} />
                    </div>
                  ))}
                </div>
                <div className="border-t border-white/10 pt-4 text-xs leading-5 text-muted-foreground">
                  The packet makes the record easier to review. It does not turn an open gap into a qualification result.
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="container py-16 md:py-24">
          <div className="grid gap-10 md:grid-cols-[0.8fr_1.2fr] md:items-end">
            <div>
              <p className="public-kicker mb-4">The problem we solve</p>
              <h2 className="max-w-md text-3xl font-bold tracking-tight sm:text-4xl">When the files exist but the story does not.</h2>
            </div>
            <p className="max-w-2xl text-sm leading-7 text-muted-foreground sm:text-base">
              Engineering programs often carry multiple revisions, exported geometries, process files, inspection records, and summaries across different tools. Axi-Sovereign creates a bounded record of what is present, what connects, what changed, and what still needs a responsible professional&apos;s decision.
            </p>
          </div>
          <div className="mt-12 grid gap-4 md:grid-cols-4">
            {reviewSteps.map((step, index) => (
              <div key={step.label} className="public-rule pt-4">
                <p className="text-xs font-mono text-primary">0{index + 1}</p>
                <h3 className="mt-3 text-lg font-semibold text-foreground">{step.label}</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{step.detail}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="border-y border-white/10 bg-[#0e161e]">
          <div className="container py-16 md:py-24">
            <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
              <div>
                <p className="public-kicker mb-4">Fixed-scope service paths</p>
                <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">Choose the record that needs order.</h2>
              </div>
              <p className="max-w-md text-sm leading-6 text-muted-foreground">Each engagement has a written scope, file-count limit, delivery date, fee, and explicit exclusions before acceptance.</p>
            </div>
            <div className="mt-10 grid gap-4 lg:grid-cols-2">
              {services.map((service) => {
                const Icon = service.icon;
                return (
                  <article key={service.title} className="public-surface rounded-xl p-6 md:p-7">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-primary/25 bg-primary/10 text-primary"><Icon className="h-5 w-5" /></div>
                      <span className="font-mono text-xs text-muted-foreground/60">{service.number}</span>
                    </div>
                    <h3 className="mt-6 text-xl font-semibold text-foreground">{service.title}</h3>
                    <p className="mt-3 text-sm leading-6 text-muted-foreground">{service.description}</p>
                    <div className="mt-6 grid gap-2 sm:grid-cols-2">
                      {service.outputs.map((output) => <span key={output} className="inline-flex items-center gap-2 text-xs text-foreground/80"><CheckCircle2 className="h-3.5 w-3.5 text-primary" />{output}</span>)}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <section className="container py-16 md:py-24">
          <div className="grid gap-10 md:grid-cols-2 md:items-start">
            <div>
              <p className="public-kicker mb-4">What the client receives</p>
              <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">A practical handoff for the next decision.</h2>
              <p className="mt-5 max-w-xl text-sm leading-7 text-muted-foreground">The deliverable is designed for the engineer, quality lead, or registered practitioner who must decide what can move forward and what evidence must be closed first.</p>
            </div>
            <div className="grid gap-3">
              {[
                { icon: Workflow, title: "Controlled evidence inventory", detail: "A stable list of source files, records, versions, and custody events." },
                { icon: Scale, title: "Facts separated from assertions", detail: "Evidence classifications that keep summaries, plans, and measured results distinct." },
                { icon: LockKeyhole, title: "Explicit access boundary", detail: "Read-only review first, with authorization and confidentiality terms defined up front." },
              ].map(({ icon: Icon, title, detail }) => <div key={title} className="flex gap-4 rounded-xl border border-white/10 bg-white/[0.02] p-5"><Icon className="mt-0.5 h-5 w-5 shrink-0 text-primary" /><div><h3 className="text-sm font-semibold text-foreground">{title}</h3><p className="mt-1 text-sm leading-6 text-muted-foreground">{detail}</p></div></div>)}
            </div>
          </div>
        </section>

        <section className="border-t border-white/10 bg-primary/[0.04]">
          <div className="container py-16 md:py-20">
            <div className="mx-auto max-w-3xl text-center">
              <p className="public-kicker mb-4">Start with one representative package</p>
              <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">Make the next review faster to trust.</h2>
              <p className="mx-auto mt-5 max-w-2xl text-sm leading-7 text-muted-foreground">Tell us what records exist, where the lineage is uncertain, and which next gate matters. We will return a bounded scope before any engagement begins.</p>
              <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
                <Button type="button" size="lg" onClick={() => setLocation("/technology#contact")} className="bg-primary px-6 text-primary-foreground hover:bg-primary/90">Request a scope <ArrowRight className="ml-2 h-4 w-4" /></Button>
                <Button type="button" size="lg" variant="outline" onClick={() => setLocation("/preview")} className="border-white/15 bg-transparent hover:bg-white/5">See the review method</Button>
              </div>
            </div>
          </div>
        </section>
      </main>

      <PublicSiteFooter />
    </div>
  );
}
