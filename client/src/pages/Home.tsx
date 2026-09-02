import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { useLocation } from "wouter";
import { useState, useEffect, useRef } from "react";
import {
  Crown, Shield, Database, BookOpen, Users, ChevronRight, Globe,
  FlaskConical, Hexagon, Zap, Lock, Eye, Cpu, Layers, ArrowRight,
  Activity, Fingerprint, Radio, Atom, BarChart3, FileCheck,
} from "lucide-react";

/* --- Animated Lattice Canvas Background ----------------------------------- */
function LatticeCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId: number;
    let time = 0;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener("resize", resize);

    const nodes: { x: number; y: number; vx: number; vy: number }[] = [];
    for (let i = 0; i < 60; i++) {
      nodes.push({
        x: Math.random() * 2000,
        y: Math.random() * 1200,
        vx: (Math.random() - 0.5) * 0.3,
        vy: (Math.random() - 0.5) * 0.3,
      });
    }

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      time += 0.002;

      // Move nodes
      nodes.forEach((n) => {
        n.x += n.vx;
        n.y += n.vy;
        if (n.x < 0 || n.x > canvas.width) n.vx *= -1;
        if (n.y < 0 || n.y > canvas.height) n.vy *= -1;
      });

      // Draw connections
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const dx = nodes[i].x - nodes[j].x;
          const dy = nodes[i].y - nodes[j].y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < 200) {
            const alpha = (1 - dist / 200) * 0.15;
            ctx.strokeStyle = `rgba(0, 255, 136, ${alpha})`;
            ctx.lineWidth = 0.5;
            ctx.beginPath();
            ctx.moveTo(nodes[i].x, nodes[i].y);
            ctx.lineTo(nodes[j].x, nodes[j].y);
            ctx.stroke();
          }
        }
      }

      // Draw nodes
      nodes.forEach((n, i) => {
        const pulse = Math.sin(time * 3 + i) * 0.5 + 0.5;
        const radius = 1.5 + pulse * 1.5;
        ctx.fillStyle = `rgba(0, 255, 136, ${0.3 + pulse * 0.4})`;
        ctx.beginPath();
        ctx.arc(n.x, n.y, radius, 0, Math.PI * 2);
        ctx.fill();
      });

      // Scan line
      const scanY = (Math.sin(time * 0.5) * 0.5 + 0.5) * canvas.height;
      const gradient = ctx.createLinearGradient(0, scanY - 30, 0, scanY + 30);
      gradient.addColorStop(0, "rgba(0, 255, 136, 0)");
      gradient.addColorStop(0.5, "rgba(0, 255, 136, 0.04)");
      gradient.addColorStop(1, "rgba(0, 255, 136, 0)");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, scanY - 30, canvas.width, 60);

      animId = requestAnimationFrame(draw);
    };
    draw();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full"
      style={{ opacity: 0.6 }}
    />
  );
}

/* --- Animated Counter ----------------------------------------------------- */
function AnimCounter({ target, suffix = "" }: { target: number; suffix?: string }) {
  const [count, setCount] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const started = useRef(false);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !started.current) {
          started.current = true;
          let start = 0;
          const step = Math.max(1, Math.floor(target / 40));
          const interval = setInterval(() => {
            start += step;
            if (start >= target) {
              setCount(target);
              clearInterval(interval);
            } else {
              setCount(start);
            }
          }, 30);
        }
      },
      { threshold: 0.3 }
    );
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, [target]);

  return (
    <div ref={ref} className="text-3xl md:text-4xl font-black font-mono text-primary">
      {count.toLocaleString()}{suffix}
    </div>
  );
}

/* --- Main Home Component -------------------------------------------------- */
export default function Home() {
  const { user, isAuthenticated } = useAuth();
  const [, setLocation] = useLocation();

  return (
    <div className="min-h-screen bg-background text-foreground relative overflow-hidden">
      {/* Animated lattice background */}
      <LatticeCanvas />

      {/* Hex pattern overlay */}
      <div className="absolute inset-0 hex-pattern opacity-40" />

      {/* Radial gradient overlay */}
      <div
        className="absolute inset-0"
        style={{
          background: "radial-gradient(ellipse at 50% 0%, oklch(0.72 0.19 155 / 0.08) 0%, transparent 60%)",
        }}
      />

      <div className="relative z-10">
        {/* ── HEADER ────────────────────────────────────────────────── */}
        <header className="border-b border-border/20 backdrop-blur-md bg-background/60 sticky top-0 z-50">
          <div className="container flex h-16 items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center sovereign-glow">
                <Crown className="h-4 w-4 text-primary" />
              </div>
              <div className="flex flex-col">
                <span className="font-black tracking-tight text-sm leading-none">AXI-SOVEREIGN</span>
                <span className="text-[9px] font-mono text-primary/60 tracking-[0.2em]">DEFENSE SYSTEMS</span>
              </div>
              {/* God Mode trigger */}
              <div
                className="h-2 w-2 rounded-full bg-red-600/80 cursor-default opacity-0 hover:opacity-100 transition-opacity duration-500"
                onClick={() => {
                  if (user?.role === "admin") setLocation("/boardroom?godmode=true");
                }}
              />
            </div>
            <nav className="hidden md:flex items-center gap-6">
              <button onClick={() => setLocation("/technology")} className="text-xs font-mono text-muted-foreground hover:text-primary transition-colors tracking-wider">TECHNOLOGY</button>
              <button onClick={() => setLocation("/preview")} className="text-xs font-mono text-muted-foreground hover:text-primary transition-colors tracking-wider">CAPABILITIES</button>
              <a href="https://www.axiomatictruths.com" target="_blank" rel="noopener noreferrer" className="text-xs font-mono text-muted-foreground hover:text-primary transition-colors tracking-wider">RESEARCH</a>
            </nav>
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setLocation("/preview")}
                className="font-mono text-xs border-primary/30 text-primary hover:bg-primary/10 hidden sm:flex"
              >
                <Eye className="mr-1.5 h-3 w-3" />
                INVESTOR PREVIEW
              </Button>
              {isAuthenticated ? (
                <Button
                  size="sm"
                  onClick={() => setLocation("/boardroom")}
                  className="bg-primary text-primary-foreground font-mono text-xs sovereign-glow"
                >
                  COMMAND CENTER
                  <ChevronRight className="ml-1 h-3 w-3" />
                </Button>
              ) : (
                <Button
                  size="sm"
                  onClick={() => setLocation("/login")}
                  className="bg-primary text-primary-foreground font-mono text-xs sovereign-glow"
                >
                  AUTHENTICATE
                </Button>
              )}
            </div>
          </div>
        </header>

        {/* ── HERO ──────────────────────────────────────────────────── */}
        <section className="relative py-24 md:py-36 lg:py-44">
          {/* Horizontal scan line */}
          <div className="absolute left-0 right-0 top-1/2 h-px overflow-hidden">
            <div className="h-full w-32 bg-gradient-to-r from-transparent via-primary/40 to-transparent line-sweep" />
          </div>

          <div className="container">
            <div className="max-w-4xl mx-auto text-center">
              {/* Status badge */}
              <div className="animate-fade-in-up inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-primary/20 bg-primary/5 backdrop-blur-sm mb-8">
                <div className="h-1.5 w-1.5 rounded-full bg-primary status-blink" />
                <span className="text-[10px] font-mono text-primary tracking-[0.25em]">POST-QUANTUM SECURE &middot; SBIR PHASE I READY</span>
              </div>

              {/* Main heading */}
              <h1 className="animate-fade-in-up animate-delay-100 text-5xl md:text-7xl lg:text-8xl font-black tracking-tighter mb-4 leading-[0.9]">
                <span className="text-glow">AXI-SOVEREIGN</span>
              </h1>
              <h2 className="animate-fade-in-up animate-delay-200 text-2xl md:text-3xl lg:text-4xl font-black tracking-tight mb-8 text-primary text-glow">
                INVERTED PYRAMID LATTICE SYSTEMS
              </h2>

              {/* Sub-heading */}
              <p className="animate-fade-in-up animate-delay-300 text-muted-foreground text-base md:text-lg max-w-2xl mx-auto mb-6 leading-relaxed">
                Advanced material synthesis platform for <strong className="text-foreground">15,000 PSI tungsten lattice structures</strong>. 
                Real-time physics simulation, forensic auditing, and AI-driven structural analysis 
                for defense and infrastructure hardening applications.
              </p>

              {/* Tech tags */}
              <div className="animate-fade-in-up animate-delay-400 flex flex-wrap items-center justify-center gap-2 mb-10">
                {[
                  "Post-Quantum Cryptography",
                  "Tungsten AM",
                  "15,000 PSI",
                  "TPMS Gyroid",
                  "SHA-256 Chain of Custody",
                  "DoD Structural",
                ].map((tag) => (
                  <span
                    key={tag}
                    className="px-3 py-1 rounded-full text-[10px] font-mono tracking-wider border border-border/40 bg-card/30 backdrop-blur-sm text-muted-foreground"
                  >
                    {tag}
                  </span>
                ))}
              </div>

              {/* CTA buttons */}
              <div className="animate-fade-in-up animate-delay-500 flex flex-col sm:flex-row gap-4 justify-center">
                <Button
                  size="lg"
                  onClick={() => setLocation("/preview")}
                  className="bg-primary text-primary-foreground font-mono text-sm sovereign-glow group"
                >
                  <Eye className="mr-2 h-4 w-4" />
                  VIEW LIVE SIMULATION
                  <ArrowRight className="ml-2 h-4 w-4 group-hover:translate-x-1 transition-transform" />
                </Button>
                {isAuthenticated ? (
                  <Button
                    size="lg"
                    variant="outline"
                    onClick={() => setLocation("/boardroom")}
                    className="font-mono text-sm border-border/50 hover:border-primary/50 hover:bg-primary/5"
                  >
                    <Shield className="mr-2 h-4 w-4" />
                    ENTER COMMAND CENTER
                  </Button>
                ) : (
                  <Button
                    size="lg"
                    variant="outline"
                    onClick={() => setLocation("/login")}
                    className="font-mono text-sm border-border/50 hover:border-primary/50 hover:bg-primary/5"
                  >
                    <Lock className="mr-2 h-4 w-4" />
                    CLASSIFIED ACCESS
                  </Button>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* ── METRICS BAR ───────────────────────────────────────────── */}
        <section className="border-y border-border/20 bg-card/20 backdrop-blur-sm py-12">
          <div className="container">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-8 max-w-4xl mx-auto text-center">
              {[
                { value: 15000, suffix: " PSI", label: "Material Synthesis Target" },
                { value: 16, suffix: "", label: "AI Legacy Agents" },
                { value: 256, suffix: "-bit", label: "SHA Cryptographic Chain" },
                { value: 5, suffix: "", label: "Lattice Architecture Families" },
              ].map((metric) => (
                <div key={metric.label} className="space-y-1">
                  <AnimCounter target={metric.value} suffix={metric.suffix} />
                  <div className="text-[10px] font-mono text-muted-foreground tracking-wider uppercase">
                    {metric.label}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── CAPABILITY MATRIX ─────────────────────────────────────── */}
        <section className="py-20 md:py-28">
          <div className="container">
            <div className="text-center mb-16">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-primary/20 bg-primary/5 mb-4">
                <Cpu className="h-3 w-3 text-primary" />
                <span className="text-[10px] font-mono text-primary tracking-[0.2em]">PLATFORM CAPABILITIES</span>
              </div>
              <h2 className="text-3xl md:text-4xl font-black tracking-tight mb-4">
                Defense-Grade Engineering Platform
              </h2>
              <p className="text-muted-foreground max-w-xl mx-auto text-sm">
                Integrated AI command, material science simulation, and forensic auditing — 
                purpose-built for infrastructure hardening and sub-surface analysis.
              </p>
            </div>

            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4 max-w-6xl mx-auto">
              {[
                {
                  icon: Shield,
                  title: "SIGMA COMMAND",
                  subtitle: "AI Lattice Lead",
                  desc: "Real-time strategy sessions with SIGMA — the high-pressure physicist AI that orchestrates all lattice engineering operations and cross-agent coordination.",
                  color: "oklch(0.72 0.19 155)",
                  path: "/boardroom",
                },
                {
                  icon: Atom,
                  title: "LATTICE SIMULATION",
                  subtitle: "3D Physics Engine",
                  desc: "Interactive TPMS Gyroid, Octet-truss, and Voronoi lattice visualizations. Real-time vibration mitigation analysis with tungsten AM constants.",
                  color: "oklch(0.65 0.20 200)",
                  path: "/preview",
                },
                {
                  icon: Fingerprint,
                  title: "FORENSIC VAULT",
                  subtitle: "SHA-256 Chain of Custody",
                  desc: "Every document, simulation result, and agent interaction is cryptographically fingerprinted with immutable chain-of-custody tracking.",
                  color: "oklch(0.78 0.15 85)",
                  path: "/vault",
                },
                {
                  icon: Users,
                  title: "16 LEGACY AGENTS",
                  subtitle: "Double-Masters Expertise",
                  desc: "Specialized AI agents spanning material science, forensic accounting, structural engineering, and strategic operations — each with distinct expertise.",
                  color: "oklch(0.60 0.20 260)",
                  path: "/agents",
                },
                {
                  icon: BarChart3,
                  title: "TRUTH TAX LEDGER",
                  subtitle: "Forensic Revenue Tracking",
                  desc: "Automated royalty computation and forensic monitoring cost analysis. Full audit trail for every financial transaction and service estimate.",
                  color: "oklch(0.65 0.18 30)",
                  path: "/ledger",
                },
                {
                  icon: Radio,
                  title: "VOICE SYNTHESIS",
                  subtitle: "ElevenLabs Integration",
                  desc: "SIGMA and Archimedes speak with distinct, natural voices via ElevenLabs TTS. Voice-activated input via Whisper transcription for hands-free operation.",
                  color: "oklch(0.55 0.22 310)",
                  path: "/boardroom",
                },
              ].map((cap) => (
                <button
                  key={cap.title}
                  onClick={() => isAuthenticated ? setLocation(cap.path) : setLocation("/preview")}
                  className="group relative p-6 rounded-xl border border-border/30 bg-card/30 backdrop-blur-sm hover:bg-card/60 hover:border-primary/30 transition-all duration-500 text-left overflow-hidden"
                >
                  {/* Hover glow */}
                  <div
                    className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500"
                    style={{
                      background: `radial-gradient(circle at 50% 50%, ${cap.color.replace(")", " / 0.05)")}, transparent 70%)`,
                    }}
                  />
                  <div className="relative z-10">
                    <div
                      className="h-11 w-11 rounded-lg flex items-center justify-center mb-4 border"
                      style={{
                        background: cap.color.replace(")", " / 0.08)"),
                        borderColor: cap.color.replace(")", " / 0.2)"),
                        color: cap.color,
                      }}
                    >
                      <cap.icon className="h-5 w-5" />
                    </div>
                    <h3 className="font-bold text-sm tracking-wider mb-0.5 font-mono">{cap.title}</h3>
                    <p className="text-[10px] font-mono text-primary/60 tracking-wider mb-3">{cap.subtitle}</p>
                    <p className="text-xs text-muted-foreground leading-relaxed">{cap.desc}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* ── SBIR / DEFENSE NARRATIVE ──────────────────────────────── */}
        <section className="py-20 md:py-28 border-t border-border/20 relative">
          <div className="absolute inset-0 bg-gradient-to-b from-primary/[0.02] to-transparent" />
          <div className="container relative">
            <div className="max-w-5xl mx-auto">
              <div className="grid md:grid-cols-2 gap-12 items-center">
                {/* Left: narrative */}
                <div>
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-primary/20 bg-primary/5 mb-6">
                    <FileCheck className="h-3 w-3 text-primary" />
                    <span className="text-[10px] font-mono text-primary tracking-[0.2em]">SBIR PHASE I</span>
                  </div>
                  <h2 className="text-3xl md:text-4xl font-black tracking-tight mb-6 leading-tight">
                    Validating the <span className="text-primary text-glow">Super Bond</span> Lattice for DoD Applications
                  </h2>
                  <p className="text-muted-foreground text-sm leading-relaxed mb-6">
                    The Axi-Sovereign platform targets SBIR Phase I validation of an Inverted Pyramid 
                    Tungsten Lattice architecture capable of 15,000 PSI material synthesis. Our approach 
                    combines post-quantum secure cryptographic auditing with real-time physics simulation 
                    to deliver verifiable structural analysis for defense infrastructure hardening.
                  </p>
                  <div className="space-y-3">
                    {[
                      "Sub-surface forensic auditing with immutable chain of custody",
                      "Post-Quantum Cryptographic (PQC) architecture for classified data",
                      "Real-time lattice vibration mitigation simulation",
                      "AI-driven structural analysis with 19 specialized agents",
                    ].map((item) => (
                      <div key={item} className="flex items-start gap-3">
                        <div className="h-5 w-5 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0 mt-0.5">
                          <Zap className="h-2.5 w-2.5 text-primary" />
                        </div>
                        <span className="text-sm text-foreground/80">{item}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Right: tech specs card */}
                <div className="rounded-xl border border-border/30 bg-card/40 backdrop-blur-sm p-6 space-y-4">
                  <div className="flex items-center gap-2 mb-4">
                    <Activity className="h-4 w-4 text-primary" />
                    <span className="text-xs font-mono text-primary tracking-wider">TECHNICAL SPECIFICATIONS</span>
                  </div>
                  {[
                    { label: "Target Strength", value: "15,000 PSI", detail: "Tungsten Lattice Synthesis" },
                    { label: "Lattice Type", value: "Inverted Pyramid", detail: "TPMS Gyroid Architecture" },
                    { label: "Encryption", value: "Post-Quantum", detail: "SHA-256 + PQC Hybrid" },
                    { label: "AI Agents", value: "16 Active", detail: "Double-Masters Expertise" },
                    { label: "Audit Trail", value: "Immutable", detail: "Cryptographic Chain of Custody" },
                    { label: "Simulation", value: "Real-Time", detail: "3D Lattice Physics Engine" },
                  ].map((spec) => (
                    <div key={spec.label} className="flex items-center justify-between py-2 border-b border-border/20 last:border-0">
                      <div>
                        <div className="text-xs font-mono text-muted-foreground">{spec.label}</div>
                        <div className="text-[10px] text-muted-foreground/50">{spec.detail}</div>
                      </div>
                      <div className="text-sm font-bold font-mono text-foreground">{spec.value}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── INVESTOR CTA ──────────────────────────────────────────── */}
        <section className="py-20 md:py-28 border-t border-border/20">
          <div className="container">
            <div className="max-w-3xl mx-auto text-center">
              <div className="rounded-2xl border border-primary/20 bg-primary/[0.03] backdrop-blur-sm p-10 md:p-14 relative overflow-hidden">
                {/* Corner accents */}
                <div className="absolute top-0 left-0 w-16 h-16 border-t-2 border-l-2 border-primary/30 rounded-tl-2xl" />
                <div className="absolute bottom-0 right-0 w-16 h-16 border-b-2 border-r-2 border-primary/30 rounded-br-2xl" />

                <Hexagon className="h-10 w-10 text-primary/40 mx-auto mb-6" />
                <h2 className="text-2xl md:text-3xl font-black tracking-tight mb-4">
                  See the Physics in Action
                </h2>
                <p className="text-muted-foreground text-sm mb-8 max-w-lg mx-auto">
                  Access the live simulation terminal, explore the lattice engineering knowledge base, 
                  and meet the AI agents powering the Axi-Sovereign Hive.
                </p>
                <div className="flex flex-col sm:flex-row gap-4 justify-center">
                  <Button
                    size="lg"
                    onClick={() => setLocation("/preview")}
                    className="bg-primary text-primary-foreground font-mono text-sm sovereign-glow group"
                  >
                    <Layers className="mr-2 h-4 w-4" />
                    INVESTOR PREVIEW
                    <ArrowRight className="ml-2 h-4 w-4 group-hover:translate-x-1 transition-transform" />
                  </Button>
                  <Button
                    size="lg"
                    variant="outline"
                    onClick={() => window.open("mailto:contact@axisovereign.com", "_blank")}
                    className="font-mono text-sm border-border/50 hover:border-primary/50"
                  >
                    REQUEST NDA ACCESS
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── FOOTER ────────────────────────────────────────────────── */}
        <footer className="border-t border-border/20 py-10 bg-card/20 backdrop-blur-sm">
          <div className="container">
            <div className="max-w-5xl mx-auto">
              <div className="flex flex-col md:flex-row items-center justify-between gap-6">
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center">
                    <Crown className="h-3.5 w-3.5 text-primary" />
                  </div>
                  <div>
                    <span className="font-bold text-xs tracking-tight">AXI-SOVEREIGN</span>
                    <p className="text-[9px] font-mono text-muted-foreground/50">Post-Quantum Defense Systems</p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <a href="https://www.axisovereign.com" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-[10px] font-mono text-muted-foreground/50 hover:text-primary/70 transition-colors">
                    <Globe className="h-3 w-3" />
                    axisovereign.com
                  </a>
                  <span className="text-muted-foreground/20">|</span>
                  <a href="https://www.axiomatictruths.com" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-[10px] font-mono text-muted-foreground/50 hover:text-primary/70 transition-colors">
                    <FlaskConical className="h-3 w-3" />
                    axiomatictruths.com
                  </a>
                </div>
              </div>
              <div className="mt-6 pt-6 border-t border-border/10 text-center">
                <p className="text-[9px] text-muted-foreground/30 font-mono tracking-wider">
                  &copy; 2025 AXI-SOVEREIGN &middot; CLASSIFIED &middot; ALL RIGHTS RESERVED &middot; POST-QUANTUM SECURE
                </p>
              </div>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
