import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { useLocation } from "wouter";
import { useState, useEffect, useRef } from "react";
import {
  Crown, Shield, Database, BookOpen, Users, ChevronRight, Globe,
  FlaskConical, Hexagon, Zap, Lock, Eye, Cpu, Layers, ArrowRight,
  Activity, Fingerprint, Radio, Atom, BarChart3, FileCheck, Mail,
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
    let lastFrame = 0;
    let isVisible = true;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isMobile = window.matchMedia("(max-width: 639px)").matches;
    const frameInterval = reducedMotion ? Infinity : isMobile ? 1000 / 30 : 1000 / 45;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 1.5);

    const resize = () => {
      const width = window.innerWidth;
      const height = window.innerHeight;
      canvas.width = Math.floor(width * pixelRatio);
      canvas.height = Math.floor(height * pixelRatio);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const nodes: { x: number; y: number; vx: number; vy: number }[] = [];
    const nodeCount = reducedMotion ? 18 : isMobile ? 28 : 48;
    for (let i = 0; i < nodeCount; i++) {
      nodes.push({
        x: Math.random() * window.innerWidth,
        y: Math.random() * window.innerHeight,
        vx: (Math.random() - 0.5) * (isMobile ? 0.18 : 0.3),
        vy: (Math.random() - 0.5) * (isMobile ? 0.18 : 0.3),
      });
    }

    const draw = (timestamp: number) => {
      if (timestamp - lastFrame < frameInterval) {
        animId = requestAnimationFrame(draw);
        return;
      }
      lastFrame = timestamp;
      const width = window.innerWidth;
      const height = window.innerHeight;
      ctx.clearRect(0, 0, width, height);
      time += 0.002;

      // Move nodes
      nodes.forEach((n) => {
        n.x += n.vx;
        n.y += n.vy;
        if (n.x < 0 || n.x > width) n.vx *= -1;
        if (n.y < 0 || n.y > height) n.vy *= -1;
      });

      // Draw connections
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const dx = nodes[i].x - nodes[j].x;
          const dy = nodes[i].y - nodes[j].y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          const connectionDistance = isMobile ? 150 : 200;
          if (dist < connectionDistance) {
            const alpha = (1 - dist / connectionDistance) * 0.15;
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
      const scanY = (Math.sin(time * 0.5) * 0.5 + 0.5) * height;
      const gradient = ctx.createLinearGradient(0, scanY - 30, 0, scanY + 30);
      gradient.addColorStop(0, "rgba(0, 255, 136, 0)");
      gradient.addColorStop(0.5, "rgba(0, 255, 136, 0.04)");
      gradient.addColorStop(1, "rgba(0, 255, 136, 0)");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, scanY - 30, width, 60);

      if (isVisible && !reducedMotion) animId = requestAnimationFrame(draw);
    };
    const visibilityObserver = new IntersectionObserver(([entry]) => {
      isVisible = entry.isIntersecting;
      if (isVisible && !reducedMotion) animId = requestAnimationFrame(draw);
      else cancelAnimationFrame(animId);
    }, { threshold: 0 });
    visibilityObserver.observe(canvas);
    if (!reducedMotion) animId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", resize);
      visibilityObserver.disconnect();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 w-full h-full"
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

      {/* Technical blueprint and brushed-metal overlay */}
      <div className="absolute inset-0 blueprint-grid opacity-35" />

      {/* Radial gradient overlay */}
      <div
        className="absolute inset-0"
        style={{
          background: "radial-gradient(ellipse at 50% 0%, oklch(0.78 0.10 175 / 0.08) 0%, transparent 60%)",
        }}
      />

      <div className="relative z-10">
        {/* ── HEADER ────────────────────────────────────────────────── */}
        <header className="border-b border-border/20 backdrop-blur-md bg-background/60 sticky top-0 z-50">
          <div className="container flex h-14 sm:h-16 items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center sovereign-glow">
                <Crown className="h-4 w-4 text-primary" />
              </div>
              <div className="flex flex-col">
                <span className="font-black tracking-tight text-sm leading-none">AXI-SOVEREIGN</span>
                <span className="text-[8px] sm:text-[9px] font-mono text-primary/60 tracking-[0.16em] sm:tracking-[0.2em]">DEFENSE SYSTEMS</span>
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
        <section className="relative py-16 sm:py-24 md:py-36 lg:py-44">
          {/* Horizontal scan line */}
          <div className="absolute left-0 right-0 top-1/2 h-px overflow-hidden">
            <div className="h-full w-32 bg-gradient-to-r from-transparent via-primary/40 to-transparent line-sweep" />
          </div>

          <div className="container">
            <div className="max-w-4xl mx-auto text-center">
              {/* Status badge */}
              <div className="animate-fade-in-up inline-flex max-w-full items-center gap-2 px-3 sm:px-4 py-1.5 rounded-full border border-primary/20 bg-primary/5 backdrop-blur-sm mb-6 sm:mb-8">
                <div className="h-1.5 w-1.5 rounded-full bg-primary status-blink" />
                <span className="text-[9px] sm:text-[10px] font-mono text-primary tracking-[0.12em] sm:tracking-[0.25em]">EVIDENCE-LED &middot; QUALIFICATION-READINESS REVIEW</span>
              </div>

              {/* Main heading */}
              <h1 className="animate-fade-in-up animate-delay-100 text-4xl sm:text-5xl md:text-7xl lg:text-8xl font-black tracking-[-0.07em] sm:tracking-tighter mb-4 leading-[0.9]">
                <span className="text-glow">AXI-SOVEREIGN</span>
              </h1>
              <h2 className="animate-fade-in-up animate-delay-200 text-xl sm:text-2xl md:text-3xl lg:text-4xl font-black tracking-tight mb-6 sm:mb-8 text-primary text-glow">
                TRACEABILITY FOR HIGH-STAKES ENGINEERING
              </h2>

              {/* Sub-heading */}
              <p className="animate-fade-in-up animate-delay-300 text-muted-foreground text-sm sm:text-base md:text-lg max-w-2xl mx-auto mb-6 leading-relaxed">
                A controlled evidence layer for <strong className="text-foreground">advanced manufacturing and technical data</strong>.
                Hash source files, reconcile revisions, expose evidence gaps, and prepare reviewer-ready lineage packages
                without changing the client’s original artifacts.
              </p>

              {/* Tech tags */}
              <div className="animate-fade-in-up animate-delay-400 flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 mb-8 sm:mb-10">
                {[
                  "Artifact Integrity",
                  "AM Digital Thread",
                  "Qualification Readiness",
                  "SHA-256 Chain of Custody",
                  "Read-Only Evidence Review",
                  "Internal Engineering Tracks",
                ].map((tag) => (
                  <span
                    key={tag}
                    className="px-2.5 sm:px-3 py-1 rounded-full text-[9px] sm:text-[10px] font-mono tracking-wider border border-border/40 bg-card/30 backdrop-blur-sm text-muted-foreground"
                  >
                    {tag}
                  </span>
                ))}
              </div>

              {/* CTA buttons */}
              <div className="animate-fade-in-up animate-delay-500 flex flex-col sm:flex-row gap-3 sm:gap-4 justify-center">
                <Button
                  size="lg"
                  onClick={() => setLocation("/preview")}
                  className="w-full sm:w-auto bg-primary text-primary-foreground font-mono text-xs sm:text-sm sovereign-glow group"
                >
                  <Eye className="mr-2 h-4 w-4" />
                  VIEW PLATFORM CAPABILITIES
                  <ArrowRight className="ml-2 h-4 w-4 group-hover:translate-x-1 transition-transform" />
                </Button>
                {isAuthenticated ? (
                  <Button
                    size="lg"
                    variant="outline"
                    onClick={() => window.open("mailto:sovereign@axisovereign.com?subject=Paid%20forensic%20lineage%20review", "_blank")}
                    className="w-full sm:w-auto font-mono text-xs sm:text-sm border-border/50 hover:border-primary/50 hover:bg-primary/5"
                  >
                    <FileCheck className="mr-2 h-4 w-4" />
                    REQUEST FORENSIC REVIEW
                  </Button>
                ) : (
                  <Button
                    size="lg"
                    variant="outline"
                    onClick={() => setLocation("/login")}
                    className="w-full sm:w-auto font-mono text-xs sm:text-sm border-border/50 hover:border-primary/50 hover:bg-primary/5"
                  >
                    <Lock className="mr-2 h-4 w-4" />
                    REQUEST NDA ACCESS
                  </Button>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* ── METRICS BAR ───────────────────────────────────────────── */}
        <section className="border-y border-border/20 bg-card/20 backdrop-blur-sm py-8 sm:py-12">
          <div className="container">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-x-4 gap-y-6 sm:gap-8 max-w-4xl mx-auto text-center">
              {[
                { value: 12500, suffix: "", label: "Starting Review Fee ($)" },
                { value: 2, suffix: "–4 wks", label: "Typical Review Window" },
                { value: 256, suffix: "-bit", label: "SHA Evidence Fingerprint" },
                { value: 1, suffix: " package", label: "Bounded Pilot Scope" },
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
                  subtitle: "Governed Review Workspace",
                  desc: "A controlled Boardroom for technical handoffs, reviewer decisions, evidence gaps, and internal engineering work orders.",
                  color: "oklch(0.78 0.10 175)",
                  path: "/boardroom",
                },
                {
                  icon: Atom,
                  title: "LATTICE SIMULATION",
                  subtitle: "Internal Engineering Track",
                  desc: "Interactive lattice concepts and export tooling for internal review. Geometry, FEA, and physical performance remain gated until independently validated.",
                  color: "oklch(0.70 0.08 220)",
                  path: "/preview",
                },
                {
                  icon: Fingerprint,
                  title: "FORENSIC VAULT",
                  subtitle: "SHA-256 Chain of Custody",
                  desc: "Hash source files, receipts, and review records to create a bounded chain of custody without altering original client artifacts.",
                  color: "oklch(0.76 0.12 85)",
                  path: "/vault",
                },
                {
                  icon: Users,
                  title: "SPECIALIST REVIEW",
                  subtitle: "Human-Governed Handoffs",
                  desc: "Route technical, quality, legal, and commercial questions to bounded reviewers with visible ownership and review history.",
                  color: "oklch(0.70 0.08 220)",
                  path: "/agents",
                },
                {
                  icon: BarChart3,
                  title: "EVIDENCE PACKAGES",
                  subtitle: "Qualification-Readiness Output",
                  desc: "Produce evidence matrices, gap registers, and reviewer-ready exports that separate verified facts from assumptions and unresolved sources.",
                  color: "oklch(0.67 0.12 45)",
                  path: "/ledger",
                },
                {
                  icon: Radio,
                  title: "SECURE INTAKE",
                  subtitle: "Controlled Client Workflow",
                  desc: "Begin with a bounded intake manifest, authorization scope, and read-only review path before any sensitive technical package is accepted.",
                  color: "oklch(0.69 0.10 285)",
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
                    <span className="text-[10px] font-mono text-primary tracking-[0.2em]">COMMERCIAL OFFERING 01</span>
                  </div>
                  <h2 className="text-3xl md:text-4xl font-black tracking-tight mb-6 leading-tight">
                    Paid <span className="text-primary text-glow">Forensic Lineage</span> Review
                  </h2>
                  <p className="text-muted-foreground text-sm leading-relaxed mb-6">
                    Axi Sovereign helps engineering and manufacturing teams determine whether one representative
                    artifact package can be traced from source design through build, material, inspection, and supporting records.
                    The first engagement is a fixed-scope, read-only review that produces a cryptographic manifest, evidence matrix,
                    and clear gap disposition.
                  </p>
                  <div className="space-y-3">
                    {[
                      "SHA-256 source and receipt hashing without modifying original files",
                      "Revision, filename, manifest, and source-lineage reconciliation",
                      "Missing, duplicate, metadata-only, and authorization-gated evidence classification",
                      "Reviewer-ready evidence matrix and qualification-readiness gap report",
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
                    <span className="text-xs font-mono text-primary tracking-wider">OFFERING SPECIFICATIONS</span>
                  </div>
                    {[
                    { label: "Starting fee", value: "$12,500", detail: "One representative package" },
                    { label: "Delivery", value: "2–4 weeks", detail: "From authorized intake" },
                    { label: "Hashing", value: "SHA-256", detail: "Byte-level evidence fingerprint" },
                    { label: "Scope", value: "Up to 50 files", detail: "Additional files quoted separately" },
                    { label: "Output", value: "Evidence matrix", detail: "Facts, claims, and gaps separated" },
                    { label: "Boundary", value: "Read-only", detail: "No certification or FEA claim" },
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
                  Make the Evidence Reviewable
                </h2>
                <p className="text-muted-foreground text-sm mb-8 max-w-lg mx-auto">
                  Start with one representative engineering or manufacturing package. We will define the data boundary,
                  hash the submitted records, reconcile the lineage, and return a reviewer-ready gap report.
                </p>
                <div className="flex flex-col sm:flex-row gap-4 justify-center">
                  <Button
                    size="lg"
                    onClick={() => setLocation("/preview")}
                    className="bg-primary text-primary-foreground font-mono text-sm sovereign-glow group"
                  >
                    <Layers className="mr-2 h-4 w-4" />
                    REVIEW PLATFORM CAPABILITIES
                    <ArrowRight className="ml-2 h-4 w-4 group-hover:translate-x-1 transition-transform" />
                  </Button>
                  <Button
                    size="lg"
                    variant="outline"
                    onClick={() => window.open("mailto:sovereign@axisovereign.com?subject=Paid%20forensic%20lineage%20review", "_blank")}
                    className="font-mono text-sm border-border/50 hover:border-primary/50"
                  >
                    REQUEST A PAID REVIEW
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
                    <p className="text-[9px] font-mono text-muted-foreground/50">Engineering Traceability &amp; Evidence Systems</p>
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
                  <span className="text-muted-foreground/20">|</span>
                  <a href="mailto:sovereign@axisovereign.com" className="inline-flex items-center gap-1.5 text-[10px] font-mono text-muted-foreground/50 hover:text-primary/70 transition-colors">
                    <Mail className="h-3 w-3" />
                    sovereign@axisovereign.com
                  </a>
                </div>
              </div>
              <div className="mt-6 pt-6 border-t border-border/10 text-center">
                <p className="text-[9px] text-muted-foreground/30 font-mono tracking-wider">
                  &copy; 2026 AXI-SOVEREIGN &middot; INTERNAL REVIEW BOUNDARIES APPLY &middot; ALL RIGHTS RESERVED
                </p>
              </div>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
