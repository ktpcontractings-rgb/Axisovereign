import { Crown, Mail } from "lucide-react";

export default function PublicSiteFooter() {
  return (
    <footer className="border-t border-white/10 bg-[#080d12]">
      <div className="container py-10">
        <div className="flex flex-col gap-7 md:flex-row md:items-end md:justify-between">
          <div className="max-w-md">
            <div className="mb-3 flex items-center gap-2 text-sm font-black tracking-[0.12em] text-foreground">
              <Crown className="h-4 w-4 text-primary" /> AXI-SOVEREIGN
            </div>
            <p className="text-sm leading-6 text-muted-foreground">Artifact integrity and engineering-evidence readiness for high-consequence additive manufacturing.</p>
          </div>
          <a href="mailto:sovereign@axisovereign.com" className="inline-flex items-center gap-2 text-sm text-primary transition-colors hover:text-primary/80">
            <Mail className="h-4 w-4" /> sovereign@axisovereign.com
          </a>
        </div>
        <div className="mt-8 border-t border-white/10 pt-5 text-[11px] leading-5 text-muted-foreground/60">
          Axi-Sovereign provides preparation and diligence support. Services do not constitute certification, engineering sign-off, manufacturing qualification, clinical assessment, patent advice, or a substitute for qualified professionals.
        </div>
        <div className="mt-4 text-[10px] font-mono uppercase tracking-[0.16em] text-muted-foreground/40">© 2026 Axi-Sovereign, LLC</div>
      </div>
    </footer>
  );
}
