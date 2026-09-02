import { useState } from "react";
import { Link } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import { startLogin } from "@/const";
import { trpc } from "@/lib/trpc";
import {
  Shield, Zap, Cpu, Hexagon, Lock, ArrowRight, CheckCircle2,
  Layers, Activity, Database, Eye, GitBranch, Server, Globe,
  FileText, Award, Building2, Atom, Microscope, Rocket,
  Send, Loader2, Mail, User, Building, MessageSquare,
} from "lucide-react";

/* ── Capability Card ──────────────────────────────────────────────── */
function CapabilityCard({ icon, title, description, specs, color }: {
  icon: React.ReactNode;
  title: string;
  description: string;
  specs: string[];
  color: string;
}) {
  const [hovered, setHovered] = useState(false);
  return (
    <div
      className="rounded-xl border border-border/30 bg-card/40 backdrop-blur-sm p-5 transition-all duration-300 hover:border-primary/30 hover:shadow-lg hover:shadow-primary/5 group"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <div className="flex items-start gap-4">
        <div
          className="h-11 w-11 rounded-lg flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-110"
          style={{ background: `${color}18`, color }}
        >
          {icon}
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-bold text-foreground tracking-wide">{title}</h3>
          <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{description}</p>
          <div className={`mt-3 space-y-1 transition-all duration-300 ${hovered ? "opacity-100 max-h-40" : "opacity-60 max-h-40"}`}>
            {specs.map((spec, i) => (
              <div key={i} className="flex items-center gap-2 text-[10px] font-mono text-muted-foreground">
                <CheckCircle2 className="h-3 w-3 shrink-0" style={{ color }} />
                {spec}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── TRL Meter ────────────────────────────────────────────────────── */
function TRLMeter({ level, label }: { level: number; label: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="text-[10px] font-mono text-muted-foreground w-32 shrink-0">{label}</span>
      <div className="flex-1 flex gap-0.5">
        {Array.from({ length: 9 }).map((_, i) => (
          <div
            key={i}
            className={`h-3 flex-1 rounded-sm transition-all ${
              i < level
                ? "bg-primary shadow-sm shadow-primary/30"
                : "bg-muted/20"
            }`}
          />
        ))}
      </div>
      <span className="text-[10px] font-mono text-primary font-bold w-12 text-right">TRL {level}</span>
    </div>
  );
}

/* ── Contact Form ────────────────────────────────────────────────── */
function ContactForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [organization, setOrganization] = useState("");
  const [title, setTitle] = useState("");
  const [requestType, setRequestType] = useState<"demo" | "nda" | "partnership" | "sbir" | "general">("demo");
  const [message, setMessage] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [isFederal, setIsFederal] = useState(false);

  const submitMutation = trpc.contact.submit.useMutation({
    onSuccess: (data) => {
      setSubmitted(true);
      setIsFederal(data.isFederal);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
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
    return (
      <div className="rounded-xl border border-primary/20 bg-primary/5 p-8 text-center">
        <CheckCircle2 className="h-12 w-12 text-primary mx-auto mb-4" />
        <h3 className="text-lg font-bold text-foreground mb-2">Request Received</h3>
        <p className="text-sm text-muted-foreground max-w-md mx-auto mb-4">
          Thank you for your interest in Axi-Sovereign. Our team will review your request
          and respond within 24 hours.
        </p>
        {isFederal && (
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-[10px] font-mono text-amber-400">
            <Shield className="h-3 w-3" />
            FEDERAL DOMAIN DETECTED — PRIORITY ROUTING
          </div>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="grid md:grid-cols-2 gap-4 max-w-3xl">
      <div className="space-y-1.5">
        <label className="text-[10px] font-mono text-muted-foreground tracking-wider flex items-center gap-1.5">
          <User className="h-3 w-3" /> FULL NAME *
        </label>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          className="w-full px-3 py-2.5 rounded-lg border border-border/30 bg-card/40 text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/20 transition-colors"
          placeholder="Your full name"
        />
      </div>

      <div className="space-y-1.5">
        <label className="text-[10px] font-mono text-muted-foreground tracking-wider flex items-center gap-1.5">
          <Mail className="h-3 w-3" /> EMAIL ADDRESS *
        </label>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          className="w-full px-3 py-2.5 rounded-lg border border-border/30 bg-card/40 text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/20 transition-colors"
          placeholder="you@organization.gov"
        />
      </div>

      <div className="space-y-1.5">
        <label className="text-[10px] font-mono text-muted-foreground tracking-wider flex items-center gap-1.5">
          <Building className="h-3 w-3" /> ORGANIZATION
        </label>
        <input
          type="text"
          value={organization}
          onChange={(e) => setOrganization(e.target.value)}
          className="w-full px-3 py-2.5 rounded-lg border border-border/30 bg-card/40 text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/20 transition-colors"
          placeholder="Department of Defense, MDOT, etc."
        />
      </div>

      <div className="space-y-1.5">
        <label className="text-[10px] font-mono text-muted-foreground tracking-wider flex items-center gap-1.5">
          <FileText className="h-3 w-3" /> REQUEST TYPE
        </label>
        <select
          value={requestType}
          onChange={(e) => setRequestType(e.target.value as typeof requestType)}
          className="w-full px-3 py-2.5 rounded-lg border border-border/30 bg-card/40 text-sm text-foreground focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/20 transition-colors"
        >
          <option value="demo">Live Demo Request</option>
          <option value="nda">NDA / Technical Data Access</option>
          <option value="partnership">Partnership Inquiry</option>
          <option value="sbir">SBIR Collaboration</option>
          <option value="general">General Inquiry</option>
        </select>
      </div>

      <div className="md:col-span-2 space-y-1.5">
        <label className="text-[10px] font-mono text-muted-foreground tracking-wider flex items-center gap-1.5">
          <MessageSquare className="h-3 w-3" /> MESSAGE
        </label>
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          rows={4}
          className="w-full px-3 py-2.5 rounded-lg border border-border/30 bg-card/40 text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/20 transition-colors resize-none"
          placeholder="Tell us about your application, requirements, or questions..."
        />
      </div>

      <div className="md:col-span-2 flex items-center gap-4">
        <button
          type="submit"
          disabled={submitMutation.isPending || !name.trim() || !email.trim()}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-primary text-primary-foreground font-mono text-xs font-bold hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {submitMutation.isPending ? (
            <><Loader2 className="h-4 w-4 animate-spin" /> SUBMITTING...</>
          ) : (
            <><Send className="h-4 w-4" /> SUBMIT REQUEST</>
          )}
        </button>
        {submitMutation.isError && (
          <span className="text-xs text-red-400 font-mono">
            Submission failed. Please try again.
          </span>
        )}
      </div>
    </form>
  );
}

/* ── Main Page ────────────────────────────────────────────────────── */
export default function Technology() {
  const { isAuthenticated } = useAuth();
  const [showNDAGate, setShowNDAGate] = useState(false);

  return (
    <div className="min-h-screen bg-background">
      {/* ── Hero Section ──────────────────────────────────────── */}
      <div className="relative overflow-hidden">
        <div className="absolute inset-0 opacity-[0.03]" style={{
          backgroundImage: `linear-gradient(oklch(0.72 0.19 155) 1px, transparent 1px), linear-gradient(90deg, oklch(0.72 0.19 155) 1px, transparent 1px)`,
          backgroundSize: '40px 40px'
        }} />
        <div className="max-w-6xl mx-auto px-6 py-16 relative">
          <div className="flex items-center gap-2 mb-6">
            <div className="h-2 w-2 rounded-full bg-primary status-blink" />
            <span className="text-[10px] font-mono text-primary tracking-[0.3em]">TECHNOLOGY OVERVIEW</span>
          </div>

          <h1 className="text-4xl sm:text-5xl font-black tracking-tight text-foreground mb-4">
            Post-Quantum Secure
            <br />
            <span className="text-primary">Material Synthesis</span>
          </h1>

          <p className="text-lg text-muted-foreground max-w-2xl leading-relaxed mb-8">
            Axi-Sovereign develops advanced <strong className="text-foreground">15,000 PSI tungsten lattice structures</strong> using
            proprietary Inverted Pyramid geometry, validated through real-time AI-driven physics simulation
            and forensic chain-of-custody auditing.
          </p>

          <div className="flex flex-wrap gap-3">
            <span className="px-3 py-1 rounded-full border border-primary/30 text-[10px] font-mono text-primary bg-primary/5">SBIR Phase I Ready</span>
            <span className="px-3 py-1 rounded-full border border-border/30 text-[10px] font-mono text-muted-foreground">DoD Structural Applications</span>
            <span className="px-3 py-1 rounded-full border border-border/30 text-[10px] font-mono text-muted-foreground">Infrastructure Hardening</span>
            <span className="px-3 py-1 rounded-full border border-border/30 text-[10px] font-mono text-muted-foreground">Sub-Surface Forensic Auditing</span>
          </div>
        </div>
      </div>

      {/* ── Problem Statement ─────────────────────────────────── */}
      <div className="max-w-6xl mx-auto px-6 py-12">
        <div className="grid md:grid-cols-2 gap-8">
          <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-6">
            <h2 className="text-sm font-bold text-red-400 font-mono tracking-wider mb-4 flex items-center gap-2">
              <Activity className="h-4 w-4" />
              THE PROBLEM
            </h2>
            <div className="space-y-3 text-sm text-foreground/80 leading-relaxed">
              <p>
                Critical infrastructure — bridges, tunnels, and defense installations — faces accelerating
                degradation from harmonic vibration, sub-surface erosion, and material fatigue.
              </p>
              <p>
                Traditional inspection methods are reactive, expensive, and unable to detect micro-fractures
                before catastrophic failure. Current materials lack the compressive strength required for
                next-generation structural hardening.
              </p>
              <div className="mt-4 p-3 rounded-lg bg-red-500/5 border border-red-500/10">
                <p className="text-[10px] font-mono text-red-400">
                  MICHIGAN DOT CASE STUDY: 1,200+ bridges rated "structurally deficient" — $4.2B estimated repair cost
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-primary/20 bg-primary/5 p-6">
            <h2 className="text-sm font-bold text-primary font-mono tracking-wider mb-4 flex items-center gap-2">
              <Zap className="h-4 w-4" />
              THE SOLUTION
            </h2>
            <div className="space-y-3 text-sm text-foreground/80 leading-relaxed">
              <p>
                Axi-Sovereign's <strong className="text-foreground">Inverted Pyramid Tungsten Lattice</strong> achieves
                15,000 PSI compressive strength through TPMS Gyroid geometry and a proprietary process —
                3x stronger than conventional reinforcement.
              </p>
              <p>
                Our AI-driven simulation platform validates structural integrity in real-time, while the
                forensic vault maintains SHA-256 chain-of-custody for every material test, simulation run,
                and inspection report.
              </p>
              <div className="mt-4 p-3 rounded-lg bg-primary/5 border border-primary/10">
                <p className="text-[10px] font-mono text-primary">
                  LIVE SIMULATION: Real-time vibration mitigation analysis available at axisovereign.com/preview
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── Capabilities Matrix ───────────────────────────────── */}
      <div className="max-w-6xl mx-auto px-6 py-12">
        <div className="flex items-center gap-2 mb-2">
          <div className="h-2 w-2 rounded-full bg-primary" />
          <span className="text-[10px] font-mono text-primary tracking-[0.3em]">CAPABILITIES</span>
        </div>
        <h2 className="text-2xl font-bold text-foreground mb-8">Core Technology Stack</h2>

        <div className="grid md:grid-cols-2 gap-4">
          <CapabilityCard
            icon={<Atom className="h-5 w-5" />}
            title="INVERTED PYRAMID LATTICE"
            description="Proprietary tungsten additive manufacturing geometry achieving unprecedented compressive strength through a proprietary process."
            specs={[
              "15,000 PSI target compressive strength",
              "TPMS Gyroid unit cell architecture",
              "Electron Beam Melting (EBM) fabrication",
              "0.3mm minimum wall thickness",
            ]}
            color="#00ff88"
          />
          <CapabilityCard
            icon={<Activity className="h-5 w-5" />}
            title="VIBRATION MITIGATION ENGINE"
            description="Real-time harmonic frequency analysis with AI-driven structural response prediction and automated mitigation protocols."
            specs={[
              "Sub-millisecond frequency detection",
              "Multi-modal harmonic decomposition",
              "Predictive fatigue modeling",
              "Automated alert thresholds",
            ]}
            color="#00d4ff"
          />
          <CapabilityCard
            icon={<Shield className="h-5 w-5" />}
            title="FORENSIC VAULT"
            description="Post-quantum secure document management with SHA-256 chain-of-custody, ensuring every test result and inspection report is immutable."
            specs={[
              "SHA-256 document fingerprinting",
              "CRYSTALS-Kyber PQC encryption",
              "Immutable forensic audit trail",
              "Classification-level access control",
            ]}
            color="#ff6b35"
          />
          <CapabilityCard
            icon={<Cpu className="h-5 w-5" />}
            title="AI COMMAND ARCHITECTURE"
            description="Multi-agent AI system with specialized roles — SIGMA (Lattice Lead), Archimedes (Forensic Lead), Dr. Cassandra Voss (Geopolitical Risk), Dr. Elena Vasquez (Materials Forensics), and Adaeze Okonkwo (Human Rights) — providing real-time engineering, forensic, and strategic analysis."
            specs={[
              "19 specialized AI agents",
              "Natural language engineering queries",
              "Cross-domain referral routing",
              "Voice-activated command interface",
            ]}
            color="#a855f7"
          />
          <CapabilityCard
            icon={<Microscope className="h-5 w-5" />}
            title="SUB-SURFACE AUDITING"
            description="Non-destructive evaluation protocols for detecting micro-fractures, delamination, and structural anomalies below the surface."
            specs={[
              "Ground-penetrating radar integration",
              "Acoustic emission monitoring",
              "Thermal imaging correlation",
              "AI-driven anomaly classification",
            ]}
            color="#eab308"
          />
          <CapabilityCard
            icon={<Globe className="h-5 w-5" />}
            title="INFRASTRUCTURE HARDENING"
            description="End-to-end structural reinforcement solutions for bridges, tunnels, and defense installations using advanced lattice composites."
            specs={[
              "Bridge deck reinforcement",
              "Tunnel lining optimization",
              "Blast-resistant panel design",
              "Seismic isolation systems",
            ]}
            color="#ef4444"
          />
        </div>
      </div>

      {/* ── Technology Readiness Levels ────────────────────────── */}
      <div className="max-w-6xl mx-auto px-6 py-12">
        <div className="rounded-xl border border-border/30 bg-card/40 backdrop-blur-sm p-6">
          <h2 className="text-sm font-bold text-foreground font-mono tracking-wider mb-6 flex items-center gap-2">
            <Rocket className="h-4 w-4 text-primary" />
            TECHNOLOGY READINESS ASSESSMENT
          </h2>
          <div className="space-y-3">
            <TRLMeter level={6} label="Lattice Design" />
            <TRLMeter level={5} label="Tungsten AM" />
            <TRLMeter level={7} label="AI Simulation" />
            <TRLMeter level={7} label="Forensic Vault" />
            <TRLMeter level={4} label="Vibration Mitigation" />
            <TRLMeter level={3} label="Field Deployment" />
          </div>
          <p className="text-[10px] font-mono text-muted-foreground/60 mt-4">
            TRL scale: 1 = Basic Research &middot; 5 = Component Validation &middot; 9 = Operational Deployment
          </p>
        </div>
      </div>

      {/* ── Plasma Divertor Deep Dive CTA ────────────────────── */}
      <div className="max-w-6xl mx-auto px-6 py-8">
        <Link href="/plasma-divertor">
          <div className="rounded-xl border border-primary/30 bg-primary/5 p-6 hover:bg-primary/10 transition-all cursor-pointer group">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="h-12 w-12 rounded-lg bg-primary/20 flex items-center justify-center">
                  <Atom className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <div className="text-[10px] font-mono text-primary tracking-[0.3em] uppercase mb-1">Technology Deep Dive</div>
                  <h3 className="text-lg font-bold text-foreground">Plasma-Facing TPMS Gyroid Divertor</h3>
                  <p className="text-xs text-muted-foreground mt-1">Multi-scale aperiodic quasicrystal lattice for fusion reactor components. View full specifications, performance metrics, and prototyping status.</p>
                </div>
              </div>
              <ArrowRight className="h-5 w-5 text-primary group-hover:translate-x-1 transition-transform" />
            </div>
          </div>
        </Link>
      </div>

      {/* ── SBIR Alignment ────────────────────────────────────── */}
      <div className="max-w-6xl mx-auto px-6 py-12">
        <div className="flex items-center gap-2 mb-2">
          <div className="h-2 w-2 rounded-full bg-primary" />
          <span className="text-[10px] font-mono text-primary tracking-[0.3em]">SBIR ALIGNMENT</span>
        </div>
        <h2 className="text-2xl font-bold text-foreground mb-8">Federal Funding Pathway</h2>

        <div className="grid md:grid-cols-3 gap-4">
          <div className="rounded-xl border border-primary/20 bg-primary/5 p-5 relative overflow-hidden">
            <div className="absolute top-0 right-0 px-3 py-1 bg-primary text-primary-foreground text-[9px] font-mono font-bold rounded-bl-lg">
              CURRENT
            </div>
            <Award className="h-8 w-8 text-primary mb-3" />
            <h3 className="text-sm font-bold text-foreground mb-2">Phase I — Feasibility</h3>
            <p className="text-xs text-muted-foreground leading-relaxed mb-3">
              Validate the Inverted Pyramid Lattice concept for DoD structural applications.
              Demonstrate 15,000 PSI target through simulation and initial fabrication.
            </p>
            <div className="space-y-1">
              <div className="text-[10px] font-mono text-primary">$150K — 6 months</div>
              <div className="text-[10px] font-mono text-muted-foreground">DoD Topic: Advanced Materials</div>
            </div>
          </div>

          <div className="rounded-xl border border-border/30 bg-card/40 p-5 opacity-80">
            <Building2 className="h-8 w-8 text-muted-foreground mb-3" />
            <h3 className="text-sm font-bold text-foreground mb-2">Phase II — Development</h3>
            <p className="text-xs text-muted-foreground leading-relaxed mb-3">
              Full-scale prototype fabrication, field testing on Michigan DOT bridge structures,
              and integration with existing inspection workflows.
            </p>
            <div className="space-y-1">
              <div className="text-[10px] font-mono text-muted-foreground">$1M — 24 months</div>
              <div className="text-[10px] font-mono text-muted-foreground">Bridge deck pilot program</div>
            </div>
          </div>

          <div className="rounded-xl border border-border/30 bg-card/40 p-5 opacity-60">
            <Globe className="h-8 w-8 text-muted-foreground mb-3" />
            <h3 className="text-sm font-bold text-foreground mb-2">Phase III — Commercialization</h3>
            <p className="text-xs text-muted-foreground leading-relaxed mb-3">
              Production-scale manufacturing, DoD procurement contracts, and expansion to
              civilian infrastructure markets nationwide.
            </p>
            <div className="space-y-1">
              <div className="text-[10px] font-mono text-muted-foreground">$5M+ — Ongoing</div>
              <div className="text-[10px] font-mono text-muted-foreground">National infrastructure deployment</div>
            </div>
          </div>
        </div>
      </div>

      {/* ── NDA Gate / Deep Access ─────────────────────────────── */}
      <div className="max-w-6xl mx-auto px-6 py-12">
        <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-8 text-center">
          <Lock className="h-10 w-10 text-amber-400 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-foreground mb-2">Classified Technical Data</h2>
          <p className="text-sm text-muted-foreground max-w-lg mx-auto mb-6">
            Detailed harmonic frequency mathematics and proprietary process parameters are available
            under Sovereign NDA clearance.
          </p>

          {!isAuthenticated ? (
            <div className="flex flex-col items-center gap-3">
              <button
                type="button"
                onClick={startLogin}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-primary text-primary-foreground font-mono text-xs font-bold hover:bg-primary/90 transition-colors"
              >
                <Shield className="h-4 w-4" />
                AUTHENTICATE FOR ACCESS
                <ArrowRight className="h-4 w-4" />
              </button>
              <p className="text-[10px] text-muted-foreground font-mono">
                Requires Sovereign clearance level
              </p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3">
              {!showNDAGate ? (
                <button
                  onClick={() => setShowNDAGate(true)}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-amber-500/10 text-amber-400 border border-amber-500/30 font-mono text-xs font-bold hover:bg-amber-500/20 transition-colors"
                >
                  <FileText className="h-4 w-4" />
                  REQUEST NDA ACCESS
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <div className="rounded-lg border border-primary/20 bg-card/60 p-6 max-w-md w-full text-left">
                  <h3 className="text-sm font-bold text-foreground mb-3">Sovereign NDA Agreement</h3>
                  <div className="text-[10px] text-muted-foreground space-y-2 mb-4">
                    <p>By proceeding, you acknowledge that all technical data, harmonic frequency calculations,
                    proprietary process parameters, and synthesis data disclosed are trade secrets
                    of Axi-Sovereign and subject to non-disclosure obligations.</p>
                    <p>Unauthorized disclosure, reproduction, or use of this information is strictly prohibited
                    and may result in legal action.</p>
                  </div>
                  <div className="flex gap-2">
                    <a
                      href="/lattice"
                      className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground font-mono text-xs font-bold hover:bg-primary/90 transition-colors"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      I AGREE — VIEW DATA
                    </a>
                    <button
                      onClick={() => setShowNDAGate(false)}
                      className="px-4 py-2 rounded-lg border border-border/30 text-xs font-mono text-muted-foreground hover:text-foreground transition-colors"
                    >
                      CANCEL
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ── Contact / Demo Request Form ─────────────────────── */}
      <div className="max-w-6xl mx-auto px-6 py-12" id="contact">
        <div className="flex items-center gap-2 mb-2">
          <div className="h-2 w-2 rounded-full bg-primary" />
          <span className="text-[10px] font-mono text-primary tracking-[0.3em]">GET IN TOUCH</span>
        </div>
        <h2 className="text-2xl font-bold text-foreground mb-2">Request a Demo or Partnership</h2>
        <p className="text-sm text-muted-foreground mb-8 max-w-xl">
          Interested in our technology for defense, infrastructure, or research applications?
          Submit a request and our team will respond within 24 hours.
        </p>
        <ContactForm />
      </div>

      {/* ── Footer ────────────────────────────────────────────── */}
      <div className="max-w-6xl mx-auto px-6 py-8 border-t border-border/10">
        <div className="flex items-center justify-between text-[9px] font-mono text-muted-foreground/40">
          <span>AXI-SOVEREIGN DEFENSE SYSTEMS</span>
          <span>PROPRIETARY &amp; CONFIDENTIAL</span>
        </div>
      </div>
    </div>
  );
}
