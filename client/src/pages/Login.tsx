import { Button } from "@/components/ui/button";
import { startLogin } from "@/const";
import { Crown, Lock, Shield, ArrowLeft } from "lucide-react";
import { useLocation } from "wouter";

export default function Login() {
  const [, setLocation] = useLocation();
  return (
    <main className="min-h-screen bg-background text-foreground relative overflow-hidden flex items-center justify-center px-6">
      <div className="absolute inset-0 hex-pattern opacity-40" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_20%,oklch(0.72_0.19_155_/_0.1),transparent_60%)]" />
      <button onClick={() => setLocation("/")} className="absolute left-6 top-6 inline-flex items-center gap-2 text-xs font-mono text-muted-foreground hover:text-primary">
        <ArrowLeft className="h-4 w-4" /> RETURN TO AXI-SOVEREIGN
      </button>
      <section className="relative z-10 w-full max-w-md rounded-2xl border border-primary/20 bg-card/40 backdrop-blur-xl p-8 text-center sovereign-glow">
        <div className="mx-auto mb-6 h-14 w-14 rounded-xl border border-primary/30 bg-primary/10 flex items-center justify-center">
          <Crown className="h-6 w-6 text-primary" />
        </div>
        <div className="text-[10px] font-mono tracking-[0.24em] text-primary mb-3">SOVEREIGN ACCESS CONTROL</div>
        <h1 className="text-3xl font-black tracking-tight mb-3">AXI-SOVEREIGN</h1>
        <p className="text-sm text-muted-foreground leading-relaxed mb-8">Authenticate to enter the original shared Boardroom, speak with SIGMA and Archimedes, and access the source-backed team and archives.</p>
        <Button onClick={startLogin} className="w-full bg-primary text-primary-foreground font-mono sovereign-glow">
          <Shield className="mr-2 h-4 w-4" /> AUTHENTICATE <Lock className="ml-2 h-3.5 w-3.5" />
        </Button>
        <p className="mt-5 text-[9px] font-mono tracking-wider text-muted-foreground/50">MANAGED OAUTH · ENCRYPTED SESSION · OWNER-GOVERNED</p>
      </section>
    </main>
  );
}
