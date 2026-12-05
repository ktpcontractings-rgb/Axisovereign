import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { trpc } from "@/lib/trpc";
import { useLocation } from "wouter";
import { useState, useEffect, useRef, useMemo } from "react";
import { SOURCE_BACKED_AGENT_PROFILES } from "@shared/axi";
import {
  Crown,
  Shield,
  Lock,
  Eye,
  ChevronRight,
  ArrowRight,
  Hexagon,
  Zap,
  Users,
  Atom,
  Fingerprint,
  Activity,
  Layers,
  Radio,
  Cpu,
  BarChart3,
  Globe,
  FlaskConical,
  Play,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Mic,
  Volume2,
  Microscope,
  Scale,
} from "lucide-react";

/* --- Animated Vibration Mitigation Display -------------------------------- */
function VibrationDisplay() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    canvas.width = canvas.offsetWidth * 2;
    canvas.height = canvas.offsetHeight * 2;
    ctx.scale(2, 2);

    let time = 0;
    let animId: number;

    const draw = () => {
      const w = canvas.offsetWidth;
      const h = canvas.offsetHeight;
      ctx.clearRect(0, 0, w, h);
      time += 0.03;

      // Draw waveform
      const amplitude = 20 + Math.sin(time * 0.5) * 15;
      const frequency = 0.04;

      ctx.beginPath();
      ctx.strokeStyle = "rgba(255, 180, 0, 0.6)";
      ctx.lineWidth = 2;

      for (let x = 0; x < w; x++) {
        const y =
          h / 2 +
          Math.sin(x * frequency + time) *
            amplitude *
            Math.sin(x * 0.005 + time * 0.3);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Second harmonic
      ctx.beginPath();
      ctx.strokeStyle = "rgba(255, 100, 0, 0.2)";
      ctx.lineWidth = 1;
      for (let x = 0; x < w; x++) {
        const y =
          h / 2 + Math.sin(x * frequency * 2.5 + time * 1.5) * amplitude * 0.4;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      animId = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(animId);
  }, []);

  return (
    <div className="rounded-xl border border-border/30 bg-card/40 backdrop-blur-sm overflow-hidden">
      <div className="px-4 py-3 border-b border-border/20 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-primary" />
          <span className="text-xs font-mono text-primary tracking-wider">
            VIBRATION MITIGATION ANALYSIS
          </span>
        </div>
        <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-mono bg-amber-500/10 text-amber-400 border border-amber-500/20">
          <>
            <div className="h-2 w-2 rounded-full bg-amber-400" />
            ILLUSTRATIVE
          </>
        </div>
      </div>
      <div className="relative h-32 md:h-40">
        <canvas ref={canvasRef} className="w-full h-full" />
        {/* Grid overlay */}
        <div
          className="absolute inset-0 opacity-10"
          style={{
            backgroundImage: `linear-gradient(oklch(0.72 0.19 155) 1px, transparent 1px), linear-gradient(90deg, oklch(0.72 0.19 155) 1px, transparent 1px)`,
            backgroundSize: "40px 40px",
          }}
        />
      </div>
      <div className="px-4 py-3 border-t border-border/20 flex items-center justify-between text-[10px] font-mono text-muted-foreground">
        <span>ARCHIVE-REPORTED: 2.4 kHz &middot; 0.003 mm</span>
        <span>REFERENCE: TPMS GYROID &middot; W-AM</span>
      </div>
    </div>
  );
}

/* --- Lattice Node Animation ----------------------------------------------- */
function LatticeNodeGrid() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    canvas.width = 400;
    canvas.height = 300;
    let time = 0;
    let animId: number;

    const draw = () => {
      ctx.clearRect(0, 0, 400, 300);
      time += 0.01;

      const cols = 8;
      const rows = 6;
      const spacingX = 400 / (cols + 1);
      const spacingY = 300 / (rows + 1);

      const nodes: { x: number; y: number }[] = [];

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const baseX = spacingX * (c + 1);
          const baseY = spacingY * (r + 1);
          const offsetX = Math.sin(time * 2 + r * 0.5 + c * 0.3) * 4;
          const offsetY = Math.cos(time * 1.5 + r * 0.3 + c * 0.5) * 4;
          nodes.push({ x: baseX + offsetX, y: baseY + offsetY });
        }
      }

      // Draw connections
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const dx = nodes[i].x - nodes[j].x;
          const dy = nodes[i].y - nodes[j].y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < 80) {
            const alpha = (1 - dist / 80) * 0.3;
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
        const pulse = Math.sin(time * 3 + i * 0.2) * 0.5 + 0.5;
        ctx.fillStyle = `rgba(0, 255, 136, ${0.4 + pulse * 0.5})`;
        ctx.beginPath();
        ctx.arc(n.x, n.y, 2 + pulse * 2, 0, Math.PI * 2);
        ctx.fill();
      });

      animId = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(animId);
  }, []);

  return <canvas ref={canvasRef} className="w-full h-full" />;
}

function iconForAgentDivision(division: string) {
  return division === "command"
    ? Shield
    : division === "legal" || division === "assurance"
      ? Scale
      : division === "infrastructure"
        ? Cpu
        : Atom;
}

/* --- Source-backed fallback roster ----------------------------------------- */
const PREVIEW_AGENTS = SOURCE_BACKED_AGENT_PROFILES.map((agent) => ({
  slug: agent.slug,
  name: agent.name,
  role: agent.specialty,
  division: agent.division,
  color: agent.accent,
  icon: iconForAgentDivision(agent.division),
}));

/* --- Main Component ------------------------------------------------------- */
export default function InvestorPreview() {
  const { isAuthenticated } = useAuth();
  const [, setLocation] = useLocation();
  const [expandedSection, setExpandedSection] = useState<string | null>(
    "simulation",
  );
  const agentRosterQuery = trpc.agents.publicList.useQuery();
  const previewAgents = useMemo(() => {
    if (!agentRosterQuery.data?.length) return PREVIEW_AGENTS;
    return agentRosterQuery.data.map((agent) => ({
      slug: agent.slug,
      name: agent.name,
      role: agent.specialty,
      division: agent.division,
      color: agent.accent,
      icon: iconForAgentDivision(agent.division),
    }));
  }, [agentRosterQuery.data]);

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Header */}
      <header className="border-b border-border/20 backdrop-blur-md bg-background/60 sticky top-0 z-50">
        <div className="container flex h-14 items-center justify-between">
          <button
            onClick={() => setLocation("/")}
            className="flex items-center gap-2"
          >
            <Crown className="h-4 w-4 text-primary" />
            <span className="font-bold text-xs tracking-tight">
              AXI-SOVEREIGN
            </span>
          </button>
          <div className="flex items-center gap-2">
            <Badge
              variant="outline"
              className="text-[9px] font-mono border-primary/30 text-primary"
            >
              <Eye className="h-2.5 w-2.5 mr-1" />
              INVESTOR PREVIEW
            </Badge>
            {isAuthenticated ? (
              <Button
                size="sm"
                onClick={() => setLocation("/boardroom")}
                className="bg-primary text-primary-foreground font-mono text-xs h-8"
              >
                FULL ACCESS <ChevronRight className="ml-1 h-3 w-3" />
              </Button>
            ) : (
              <Button
                size="sm"
                onClick={() => setLocation("/login")}
                className="bg-primary text-primary-foreground font-mono text-xs h-8"
              >
                <Lock className="mr-1 h-3 w-3" /> AUTHENTICATE
              </Button>
            )}
          </div>
        </div>
      </header>

      <div className="container py-8 md:py-12 max-w-6xl mx-auto space-y-8">
        {/* Title */}
        <div className="text-center mb-8">
          <h1 className="text-3xl md:text-4xl font-black tracking-tight mb-3">
            Technology <span className="text-primary">Preview</span>
          </h1>
          <p className="text-muted-foreground text-sm max-w-lg mx-auto">
            Public demonstration of the Axi-Sovereign platform capabilities.
            Full access to the Command Center requires authenticated clearance.
          </p>
        </div>

        {/* ── SECTION 1: Live Simulation ─────────────────────────────── */}
        <div className="space-y-4">
          <button
            onClick={() =>
              setExpandedSection(
                expandedSection === "simulation" ? null : "simulation",
              )
            }
            className="w-full flex items-center justify-between p-4 rounded-xl border border-border/30 bg-card/30 hover:bg-card/50 transition-all"
          >
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center">
                <Activity className="h-5 w-5 text-primary" />
              </div>
              <div className="text-left">
                <h2 className="font-bold text-sm tracking-wider font-mono">
                  ILLUSTRATIVE REFERENCE TERMINAL
                </h2>
                <p className="text-[10px] text-muted-foreground font-mono">
                  Illustrative display &middot; Archive-reported reference
                  values
                </p>
              </div>
            </div>
            {expandedSection === "simulation" ? (
              <ChevronUp className="h-4 w-4 text-muted-foreground" />
            ) : (
              <ChevronDown className="h-4 w-4 text-muted-foreground" />
            )}
          </button>

          {expandedSection === "simulation" && (
            <div className="space-y-4 animate-fade-in-up">
              <VibrationDisplay />

              <div className="grid md:grid-cols-2 gap-4">
                {/* Lattice Node Visualization */}
                <div className="rounded-xl border border-border/30 bg-card/40 overflow-hidden">
                  <div className="px-4 py-3 border-b border-border/20 flex items-center gap-2">
                    <Hexagon className="h-4 w-4 text-primary" />
                    <span className="text-xs font-mono text-primary tracking-wider">
                      LATTICE NODE ARRAY
                    </span>
                  </div>
                  <div className="h-48 md:h-56 relative">
                    <LatticeNodeGrid />
                    <div className="absolute bottom-2 left-3 text-[9px] font-mono text-muted-foreground/50">
                      ILLUSTRATIVE 8x6 NODE ARRAY &middot; W-AM REFERENCE
                    </div>
                  </div>
                </div>

                {/* Material Properties */}
                <div className="rounded-xl border border-border/30 bg-card/40 p-4 space-y-3">
                  <div className="flex items-center gap-2 mb-2">
                    <Zap className="h-4 w-4 text-amber-400" />
                    <span className="text-xs font-mono text-amber-400 tracking-wider">
                      ARCHIVE-REPORTED REFERENCE VALUES
                    </span>
                  </div>
                  {[
                    { param: "Melting Point", value: "3,422°C", bar: 95 },
                    { param: "Density", value: "19.3 g/cm³", bar: 85 },
                    { param: "Young's Modulus", value: "411 GPa", bar: 90 },
                    { param: "Yield Strength", value: "15,000 PSI", bar: 78 },
                    {
                      param: "Thermal Conductivity",
                      value: "173 W/m·K",
                      bar: 72,
                    },
                    { param: "Poisson's Ratio", value: "0.28", bar: 28 },
                  ].map((prop) => (
                    <div key={prop.param} className="space-y-1">
                      <div className="flex justify-between text-[10px] font-mono">
                        <span className="text-muted-foreground">
                          {prop.param}
                        </span>
                        <span className="text-foreground font-bold">
                          {prop.value}
                        </span>
                      </div>
                      <div className="h-1 rounded-full bg-border/30 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-primary/60 to-primary transition-all duration-1000"
                          style={{ width: `${prop.bar}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Gated content notice */}
              <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-4 flex items-start gap-3">
                <Lock className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-mono text-amber-400 mb-1">
                    CLASSIFIED: HARMONIC FREQUENCY MATHEMATICS
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Detailed harmonic frequency calculations, recursive fold
                    constants, and proprietary synthesis parameters require
                    Sovereign NDA clearance. Contact us to request access.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ── SECTION 2: Agent Roster ────────────────────────────────── */}
        <div className="space-y-4">
          <button
            onClick={() =>
              setExpandedSection(expandedSection === "agents" ? null : "agents")
            }
            className="w-full flex items-center justify-between p-4 rounded-xl border border-border/30 bg-card/30 hover:bg-card/50 transition-all"
          >
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-[oklch(0.60_0.20_260)]/10 border border-[oklch(0.60_0.20_260)]/20 flex items-center justify-center">
                <Users
                  className="h-5 w-5"
                  style={{ color: "oklch(0.60 0.20 260)" }}
                />
              </div>
              <div className="text-left">
                <h2 className="font-bold text-sm tracking-wider font-mono">
                  AI AGENT ROSTER
                </h2>
                <p className="text-[10px] text-muted-foreground font-mono">
                  {previewAgents.length} Source-Backed Profiles &middot;
                  Cross-Domain Routing &middot; Evidence Scope
                </p>
              </div>
            </div>
            {expandedSection === "agents" ? (
              <ChevronUp className="h-4 w-4 text-muted-foreground" />
            ) : (
              <ChevronDown className="h-4 w-4 text-muted-foreground" />
            )}
          </button>

          {expandedSection === "agents" && (
            <div className="animate-fade-in-up">
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {previewAgents.map((agent) => (
                  <div
                    key={agent.slug}
                    className="rounded-lg border border-border/30 bg-card/30 p-4 hover:bg-card/50 transition-all"
                  >
                    <div className="flex items-center gap-3 mb-2">
                      <div
                        className="h-9 w-9 rounded-lg flex items-center justify-center border"
                        style={{
                          background: agent.color + "12",
                          borderColor: agent.color + "30",
                          color: agent.color,
                        }}
                      >
                        <agent.icon className="h-4 w-4" />
                      </div>
                      <div>
                        <h3
                          className="font-bold text-sm"
                          style={{ color: agent.color }}
                        >
                          {agent.name}
                        </h3>
                        <p className="text-[9px] font-mono text-muted-foreground">
                          {(agent.division || "unknown").toUpperCase()} DIVISION
                          · @{agent.slug}
                        </p>
                      </div>
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      {agent.role}
                    </p>
                  </div>
                ))}
              </div>
              <div className="mt-3 text-center">
                <p className="text-[10px] font-mono text-muted-foreground/50">
                  {agentRosterQuery.isLoading
                    ? "Loading source-backed roster…"
                    : `Showing ${previewAgents.length} source-backed profiles · each retains its domain identity for cross-agent referral and routing`}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* ── SECTION 3: Vault & Security ────────────────────────────── */}
        <div className="space-y-4">
          <button
            onClick={() =>
              setExpandedSection(expandedSection === "vault" ? null : "vault")
            }
            className="w-full flex items-center justify-between p-4 rounded-xl border border-border/30 bg-card/30 hover:bg-card/50 transition-all"
          >
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-[oklch(0.78_0.15_85)]/10 border border-[oklch(0.78_0.15_85)]/20 flex items-center justify-center">
                <Fingerprint
                  className="h-5 w-5"
                  style={{ color: "oklch(0.78 0.15 85)" }}
                />
              </div>
              <div className="text-left">
                <h2 className="font-bold text-sm tracking-wider font-mono">
                  CRYPTOGRAPHIC VAULT
                </h2>
                <p className="text-[10px] text-muted-foreground font-mono">
                  SHA-256 &middot; Chain of Custody &middot; Security scope
                  disclosed
                </p>
              </div>
            </div>
            {expandedSection === "vault" ? (
              <ChevronUp className="h-4 w-4 text-muted-foreground" />
            ) : (
              <ChevronDown className="h-4 w-4 text-muted-foreground" />
            )}
          </button>

          {expandedSection === "vault" && (
            <div className="animate-fade-in-up rounded-xl border border-border/30 bg-card/30 p-6 space-y-6">
              <div className="grid md:grid-cols-3 gap-4">
                {[
                  {
                    icon: Fingerprint,
                    title: "SHA-256 Fingerprinting",
                    desc: "Every document uploaded to the vault receives a unique cryptographic hash. Any modification — even a single bit — produces a completely different fingerprint.",
                  },
                  {
                    icon: Layers,
                    title: "Chain of Custody",
                    desc: "The governed workflow records timestamped review and custody events with hash-linked references. It does not by itself prove immutability or certification.",
                  },
                  {
                    icon: Shield,
                    title: "Security boundary",
                    desc: "This preview demonstrates SHA-256 evidence receipts only. Post-quantum cryptography and future-proof security are not claimed by this deployment.",
                  },
                ].map((feature) => (
                  <div key={feature.title} className="space-y-2">
                    <feature.icon className="h-6 w-6 text-[oklch(0.78_0.15_85)]" />
                    <h3 className="text-sm font-bold">{feature.title}</h3>
                    <p className="text-[11px] text-muted-foreground leading-relaxed">
                      {feature.desc}
                    </p>
                  </div>
                ))}
              </div>

              {/* Sample hash display */}
              <div className="rounded-lg bg-background/50 border border-border/20 p-4 font-mono text-[10px] space-y-2">
                <div className="flex items-center gap-2 text-primary mb-2">
                  <Lock className="h-3 w-3" />
                  <span className="tracking-wider">SAMPLE VAULT ENTRY</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Document:</span>
                  <span className="text-foreground">
                    lattice_simulation_v3.2.pdf
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">SHA-256:</span>
                  <span className="text-primary/80 break-all">
                    a7f3e8d2c1b4...
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Chain ID:</span>
                  <span className="text-foreground">#00247</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Status:</span>
                  <span className="text-amber-300">
                    ILLUSTRATIVE ONLY · NOT A LIVE RECORD
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ── SECTION 4: Voice & Communication ───────────────────────── */}
        <div className="space-y-4">
          <button
            onClick={() =>
              setExpandedSection(expandedSection === "voice" ? null : "voice")
            }
            className="w-full flex items-center justify-between p-4 rounded-xl border border-border/30 bg-card/30 hover:bg-card/50 transition-all"
          >
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-[oklch(0.55_0.22_310)]/10 border border-[oklch(0.55_0.22_310)]/20 flex items-center justify-center">
                <Radio
                  className="h-5 w-5"
                  style={{ color: "oklch(0.55 0.22 310)" }}
                />
              </div>
              <div className="text-left">
                <h2 className="font-bold text-sm tracking-wider font-mono">
                  VOICE SYNTHESIS & INPUT
                </h2>
                <p className="text-[10px] text-muted-foreground font-mono">
                  ElevenLabs TTS &middot; Whisper STT &middot; Natural Dialogue
                </p>
              </div>
            </div>
            {expandedSection === "voice" ? (
              <ChevronUp className="h-4 w-4 text-muted-foreground" />
            ) : (
              <ChevronDown className="h-4 w-4 text-muted-foreground" />
            )}
          </button>

          {expandedSection === "voice" && (
            <div className="animate-fade-in-up rounded-xl border border-border/30 bg-card/30 p-6">
              <div className="grid md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <Volume2 className="h-4 w-4 text-primary" />
                    <span className="text-xs font-mono text-primary tracking-wider">
                      AGENT VOICES
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    SIGMA speaks with a deep, commanding voice. Archimedes
                    responds with precise, analytical clarity. Each agent has a
                    distinct vocal identity powered by ElevenLabs neural TTS.
                  </p>
                  <div className="space-y-2">
                    <div className="flex items-center gap-3 p-3 rounded-lg bg-background/50 border border-border/20">
                      <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center">
                        <Volume2 className="h-4 w-4 text-primary" />
                      </div>
                      <div>
                        <p className="text-xs font-bold">SIGMA</p>
                        <p className="text-[10px] text-muted-foreground">
                          Deep, commanding &middot; Adam voice profile
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 p-3 rounded-lg bg-background/50 border border-border/20">
                      <div className="h-8 w-8 rounded-full bg-amber-500/10 flex items-center justify-center">
                        <Volume2 className="h-4 w-4 text-amber-400" />
                      </div>
                      <div>
                        <p className="text-xs font-bold">Archimedes</p>
                        <p className="text-[10px] text-muted-foreground">
                          Precise, analytical &middot; Daniel voice profile
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <Mic className="h-4 w-4 text-primary" />
                    <span className="text-xs font-mono text-primary tracking-wider">
                      VOICE INPUT
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Speak directly to the agents. Voice commands are captured
                    via MediaRecorder, uploaded to secure storage, and
                    transcribed in real-time by OpenAI Whisper.
                  </p>
                  <div className="p-4 rounded-lg bg-background/50 border border-border/20 text-center">
                    <Mic className="h-8 w-8 text-muted-foreground/30 mx-auto mb-2" />
                    <p className="text-[10px] font-mono text-muted-foreground/50">
                      Voice input available in authenticated Boardroom sessions
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ── CTA ────────────────────────────────────────────────────── */}
        <div className="rounded-xl border border-primary/20 bg-primary/[0.03] p-8 md:p-10 text-center relative overflow-hidden">
          <div className="absolute top-0 left-0 w-12 h-12 border-t-2 border-l-2 border-primary/30 rounded-tl-xl" />
          <div className="absolute bottom-0 right-0 w-12 h-12 border-b-2 border-r-2 border-primary/30 rounded-br-xl" />

          <h2 className="text-xl md:text-2xl font-black tracking-tight mb-3">
            Ready for Full Access?
          </h2>
          <p className="text-sm text-muted-foreground mb-6 max-w-md mx-auto">
            Authenticate to enter the Command Center, interact with the
            source-backed roster, and access the full lattice engineering
            knowledge base. Or request a live demo through our Technology page.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            {isAuthenticated ? (
              <Button
                size="lg"
                onClick={() => setLocation("/boardroom")}
                className="bg-primary text-primary-foreground font-mono text-sm sovereign-glow"
              >
                <Shield className="mr-2 h-4 w-4" />
                ENTER COMMAND CENTER
              </Button>
            ) : (
              <Button
                size="lg"
                onClick={() => setLocation("/login")}
                className="bg-primary text-primary-foreground font-mono text-sm sovereign-glow"
              >
                <Lock className="mr-2 h-4 w-4" />
                AUTHENTICATE
              </Button>
            )}
            <Button
              size="lg"
              variant="outline"
              onClick={() => setLocation("/technology#contact")}
              className="font-mono text-sm border-border/50"
            >
              REQUEST NDA ACCESS
            </Button>
            <Button
              size="lg"
              variant="outline"
              onClick={() => setLocation("/technology")}
              className="font-mono text-sm border-border/50"
            >
              <FlaskConical className="mr-2 h-4 w-4" />
              VIEW TECHNOLOGY
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
