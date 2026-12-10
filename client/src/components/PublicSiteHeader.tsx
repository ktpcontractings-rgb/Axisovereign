import { Crown, LogIn, ArrowUpRight } from "lucide-react";
import { useLocation } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";

export default function PublicSiteHeader() {
  const [, setLocation] = useLocation();
  const { isAuthenticated } = useAuth();

  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-[#0b1117]/90 backdrop-blur-xl">
      <div className="container flex min-h-16 items-center justify-between gap-5">
        <button type="button" onClick={() => setLocation("/")} className="flex items-center gap-3 text-left" aria-label="Axi-Sovereign home">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-primary/30 bg-primary/10 text-primary">
            <Crown className="h-4 w-4" />
          </span>
          <span>
            <span className="block text-sm font-black tracking-[0.12em] text-foreground">AXI-SOVEREIGN</span>
            <span className="block text-[9px] font-mono tracking-[0.2em] text-primary/70">EVIDENCE SYSTEMS</span>
          </span>
        </button>

        <nav className="hidden items-center gap-7 md:flex" aria-label="Public navigation">
          <button type="button" onClick={() => setLocation("/technology")} className="text-xs font-medium text-muted-foreground transition-colors hover:text-foreground">Services</button>
          <button type="button" onClick={() => setLocation("/preview")} className="text-xs font-medium text-muted-foreground transition-colors hover:text-foreground">Review method</button>
          <a href="mailto:sovereign@axisovereign.com" className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground">Contact <ArrowUpRight className="h-3 w-3" /></a>
        </nav>

        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => setLocation(isAuthenticated ? "/boardroom" : "/login")}
          className="border-primary/30 bg-transparent font-mono text-[11px] text-primary hover:bg-primary/10 hover:text-primary"
        >
          <LogIn className="mr-1.5 h-3.5 w-3.5" />
          {isAuthenticated ? "CLIENT WORKSPACE" : "CLIENT LOGIN"}
        </Button>
      </div>
    </header>
  );
}
