import { ArrowRight, CheckCircle2, FileCheck2, GitBranch, Hash, LockKeyhole, Search, ShieldCheck } from "lucide-react";
import { useLocation } from "wouter";
import PublicPageMeta from "@/components/PublicPageMeta";
import PublicSiteFooter from "@/components/PublicSiteFooter";
import PublicSiteHeader from "@/components/PublicSiteHeader";
import { Button } from "@/components/ui/button";

const packetSections = [
  { icon: Search, title: "Source inventory", detail: "A bounded index of filenames, source IDs, revisions, timestamps, and available metadata." },
  { icon: Hash, title: "Artifact receipts", detail: "SHA-256 fingerprints and custody notes that identify the reviewed bytes without changing the originals." },
  { icon: GitBranch, title: "Lineage map", detail: "A relationship map across source design, exported geometry, process records, build records, and inspection evidence." },
  { icon: FileCheck2, title: "Evidence matrix", detail: "A plain classification of verified records, supplied assertions, missing inputs, and unresolved questions." },
];

const exampleRows = [
  ["Source design", "design-rev-07.step", "Recorded", "Identity and revision captured"],
  ["Exported geometry", "geometry-rev-07.stl", "Matched", "Hash linked to source review"],
  ["Process file", "parameter-set-04.csv", "Open gap", "Controlling revision not identified"],
  ["Inspection record", "inspection-summary.pdf", "Needs source", "Summary supplied without raw record"],
];

export default function InvestorPreview() {
  const [, setLocation] = useLocation();

  return <div className="min-h-screen bg-[#0b1117] text-foreground">
    <PublicPageMeta title="Axi-Sovereign review method | Illustrative evidence packet" description="See how Axi-Sovereign structures a source-bound evidence packet for additive-manufacturing review." path="/preview" />
    <PublicSiteHeader />
    <main>
      <section className="border-b border-white/10 bg-[radial-gradient(circle_at_75%_15%,oklch(0.78_0.10_175_/_0.10),transparent_34%)]">
        <div className="container py-20 md:py-28">
          <p className="public-kicker mb-5">Review method</p>
          <h1 className="max-w-4xl text-4xl font-black leading-tight tracking-[-0.04em] sm:text-5xl lg:text-6xl">A clean path from scattered records to a usable handoff.</h1>
          <p className="mt-7 max-w-3xl text-base leading-7 text-muted-foreground sm:text-lg">This page shows an illustrative packet structure. It contains no client data and does not represent a qualification result, a live manufacturing record, or an engineering approval.</p>
        </div>
      </section>

      <section className="container py-16 md:py-24">
        <div className="grid gap-4 md:grid-cols-2">
          {packetSections.map(({ icon: Icon, title, detail }) => <div key={title} className="public-surface rounded-xl p-6"><div className="flex h-10 w-10 items-center justify-center rounded-lg border border-primary/25 bg-primary/10 text-primary"><Icon className="h-5 w-5" /></div><h2 className="mt-5 text-lg font-semibold">{title}</h2><p className="mt-2 text-sm leading-6 text-muted-foreground">{detail}</p></div>)}
        </div>
      </section>

      <section className="border-y border-white/10 bg-[#0e161e]">
        <div className="container py-16 md:py-24">
          <div className="mb-9 flex flex-col gap-4 md:flex-row md:items-end md:justify-between"><div><p className="public-kicker mb-4">Illustrative evidence matrix</p><h2 className="text-3xl font-bold tracking-tight sm:text-4xl">Each row answers a review question.</h2></div><span className="w-fit rounded-full border border-amber-400/25 bg-amber-400/5 px-3 py-1.5 text-[10px] font-mono text-amber-300">SAMPLE STRUCTURE · NOT A LIVE RECORD</span></div>
          <div className="overflow-hidden rounded-xl border border-white/10 bg-[#0b1117]
          ">
            <div className="hidden grid-cols-[1.1fr_1.2fr_0.7fr_1.5fr] gap-4 border-b border-white/10 px-5 py-3 text-[10px] font-mono uppercase tracking-[0.12em] text-muted-foreground md:grid"><span>Record type</span><span>Reference</span><span>Status</span><span>Review note</span></div>
            {exampleRows.map(([type, reference, status, note]) => <div key={type} className="grid gap-2 border-b border-white/10 px-5 py-4 last:border-0 md:grid-cols-[1.1fr_1.2fr_0.7fr_1.5fr] md:items-center md:gap-4"><div><p className="text-sm text-foreground">{type}</p><p className="mt-1 text-[10px] font-mono text-muted-foreground md:hidden">{reference}</p></div><p className="hidden break-all text-xs font-mono text-muted-foreground md:block">{reference}</p><span className={`w-fit rounded-full px-2 py-1 text-[10px] font-mono ${status === "Matched" || status === "Recorded" ? "bg-primary/10 text-primary" : "bg-amber-400/10 text-amber-300"}`}>{status}</span><p className="text-xs leading-5 text-muted-foreground">{note}</p></div>)}
          </div>
        </div>
      </section>

      <section className="container py-16 md:py-24">
        <div className="grid gap-12 md:grid-cols-2 md:items-start">
          <div><p className="public-kicker mb-4">What this changes</p><h2 className="text-3xl font-bold tracking-tight sm:text-4xl">The next reviewer starts with the same record.</h2><p className="mt-5 text-sm leading-7 text-muted-foreground">A source-bound packet reduces the time spent asking which file is controlling, which revision changed, and whether a statement is supported by a record or only repeated in a summary.</p></div>
          <div className="space-y-3"><div className="flex gap-4 rounded-xl border border-primary/20 bg-primary/[0.04] p-5"><ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" /><p className="text-sm leading-6 text-foreground/80">The work makes evidence easier to review. It does not certify the design or decide whether a technical claim is true.</p></div><div className="flex gap-4 rounded-xl border border-white/10 bg-white/[0.02] p-5"><LockKeyhole className="mt-0.5 h-5 w-5 shrink-0 text-primary" /><p className="text-sm leading-6 text-muted-foreground">The review begins with a written scope and access boundary. Private or controlled records stay within the authorized handoff.</p></div><div className="flex gap-4 rounded-xl border border-white/10 bg-white/[0.02] p-5"><CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-primary" /><p className="text-sm leading-6 text-muted-foreground">Outputs are prepared for the responsible engineer, quality team, or registered practitioner to review.</p></div></div>
        </div>
      </section>

      <section className="border-t border-white/10 bg-primary/[0.04]"><div className="container py-16 text-center md:py-20"><p className="public-kicker mb-4">Next step</p><h2 className="text-3xl font-bold tracking-tight sm:text-4xl">Request a packet scope for one representative package.</h2><p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-muted-foreground">We will define the records, questions, boundaries, and deliverables before any review begins.</p><Button type="button" size="lg" onClick={() => setLocation("/technology#contact")} className="mt-8 bg-primary px-6 text-primary-foreground hover:bg-primary/90">Request a bounded scope <ArrowRight className="ml-2 h-4 w-4" /></Button></div></section>
    </main>
    <PublicSiteFooter />
  </div>;
}
