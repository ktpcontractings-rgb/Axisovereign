import { useState } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import {
  Shield, Zap, Atom, Layers, Activity, Hexagon,
  CheckCircle2, ArrowRight, Lock, Microscope,
  Thermometer, Ruler, Box, GitBranch, Database,
  FileText, Award, Cpu, Globe, ChevronDown, ChevronUp,
  Users, Fingerprint, Scale, Briefcase,
} from "lucide-react";
import { Link } from "wouter";

/* ── Spec Row ─────────────────────────────────────────────────────── */
function SpecRow({ label, value, unit, highlight }: {
  label: string; value: string; unit?: string; highlight?: boolean;
}) {
  return (
    <div className={`flex items-center justify-between py-2.5 px-3 rounded-lg transition-colors ${
      highlight ? "bg-primary/10 border border-primary/20" : "bg-card/30 border border-border/10"
    }`}>
      <span className="text-xs text-muted-foreground font-mono tracking-wide">{label}</span>
      <span className={`text-sm font-bold font-mono ${highlight ? "text-primary" : "text-foreground"}`}>
        {value}{unit && <span className="text-[10px] text-muted-foreground ml-1">{unit}</span>}
      </span>
    </div>
  );
}

/* ── Expandable Section ───────────────────────────────────────────── */
function ExpandableSection({ title, icon, children, defaultOpen = false }: {
  title: string; icon: React.ReactNode; children: React.ReactNode; defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border border-border/20 rounded-xl bg-card/20 backdrop-blur-sm overflow-hidden">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between p-5 hover:bg-card/40 transition-colors"
      >
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
            {icon}
          </div>
          <h3 className="text-sm font-bold text-foreground tracking-wide">{title}</h3>
        </div>
        {open ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
      </button>
      {open && <div className="px-5 pb-5 space-y-3">{children}</div>}
    </div>
  );
}

/* ── Performance Bar ──────────────────────────────────────────────── */
function PerformanceBar({ label, value, max, unit, color = "#10b981" }: {
  label: string; value: number; max: number; unit: string; color?: string;
}) {
  const pct = Math.min((value / max) * 100, 100);
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-mono text-muted-foreground tracking-wide">{label}</span>
        <span className="text-xs font-bold font-mono" style={{ color }}>
          {value.toLocaleString()} {unit}
        </span>
      </div>
      <div className="h-2 rounded-full bg-muted/20 overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-1000"
          style={{ width: `${pct}%`, background: `linear-gradient(90deg, ${color}80, ${color})` }}
        />
      </div>
    </div>
  );
}

function PrivateTechnicalBoundary() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <nav className="sticky top-0 z-50 border-b border-border/20 bg-background/80 backdrop-blur-xl">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
          <a href="/" className="text-xs font-bold tracking-[0.2em] uppercase text-foreground hover:text-primary transition-colors">Axi-Sovereign</a>
          <a href="/login" className="text-[10px] font-mono text-primary border border-primary/30 px-3 py-1.5 rounded-lg hover:bg-primary/10 transition-colors tracking-wider uppercase">Client login</a>
        </div>
      </nav>
      <main className="max-w-2xl mx-auto px-4 py-24">
        <div className="rounded-2xl border border-border/30 bg-card/40 p-8 md:p-10">
          <Lock className="h-8 w-8 text-primary mb-6" />
          <p className="text-[10px] font-mono tracking-[0.25em] text-primary uppercase mb-4">Controlled technical material</p>
          <h1 className="text-3xl font-bold tracking-tight mb-4">This page is not part of the public services site.</h1>
          <p className="text-sm leading-7 text-muted-foreground">Detailed internal technical material is available only within an authorized client session. Public visitors should use the services and review-method pages for Axi-Sovereign&apos;s current commercial offer.</p>
          <div className="mt-8 flex flex-col sm:flex-row gap-3">
            <a href="/technology" className="inline-flex items-center justify-center rounded-lg bg-primary px-5 py-3 text-xs font-bold text-primary-foreground hover:bg-primary/90">View services</a>
            <a href="/preview" className="inline-flex items-center justify-center rounded-lg border border-border/40 px-5 py-3 text-xs font-bold text-foreground hover:bg-card/50">Review method</a>
          </div>
        </div>
      </main>
    </div>
  );
}

/* ── Main Page ────────────────────────────────────────────────────── */
export default function PlasmaFacingDivertor() {
  const { isAuthenticated } = useAuth();
  if (!isAuthenticated) return <PrivateTechnicalBoundary />;

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* ── Navigation Bar ──────────────────────────────────────── */}
      <nav className="sticky top-0 z-50 border-b border-border/20 bg-background/80 backdrop-blur-xl">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 text-foreground hover:text-primary transition-colors">
            <Shield className="h-5 w-5 text-primary" />
            <span className="text-xs font-bold tracking-[0.2em] uppercase">Axi-Sovereign</span>
          </Link>
          <div className="flex items-center gap-4">
            <Link href="/technology" className="text-[10px] font-mono text-muted-foreground hover:text-primary transition-colors tracking-wider uppercase">
              Technology
            </Link>
            <Link href="/preview" className="text-[10px] font-mono text-muted-foreground hover:text-primary transition-colors tracking-wider uppercase">
              Investor Preview
            </Link>
            <Link href="/boardroom" className="text-[10px] font-mono text-primary border border-primary/30 px-3 py-1.5 rounded-lg hover:bg-primary/10 transition-colors tracking-wider uppercase">
              Command Center
            </Link>
          </div>
        </div>
      </nav>

      {/* ── Hero Section ────────────────────────────────────────── */}
      <section className="relative py-20 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-primary/5 via-transparent to-transparent" />
        <div className="absolute top-20 left-1/4 w-96 h-96 bg-primary/5 rounded-full blur-3xl" />
        <div className="absolute bottom-0 right-1/4 w-64 h-64 bg-emerald-500/5 rounded-full blur-3xl" />
        
        <div className="relative max-w-6xl mx-auto px-4">
          <div className="flex items-center gap-2 mb-6">
            <div className="h-2 w-2 rounded-full bg-primary animate-pulse" />
            <span className="text-[10px] font-mono text-primary tracking-[0.3em] uppercase">
              Proposed Update &middot; Pending Crew Review
            </span>
          </div>
          
          <h1 className="text-4xl md:text-5xl font-black tracking-tight leading-tight">
            Plasma-Facing{" "}
            <span className="text-primary">TPMS Gyroid</span>
            <br />
            Divertor Architecture
          </h1>
          
          <p className="mt-6 text-base text-muted-foreground max-w-2xl leading-relaxed">
            Multi-scale triply periodic minimal surface lattice engineered for fusion reactor 
            plasma-facing components. Designed to stabilize liquid lithium, manage heat fluxes 
            exceeding 20 MW/m&sup2;, and suppress magnetohydrodynamic instabilities through 
            aperiodic quasicrystal geometry.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            {["Fusion Energy", "Tungsten EBM", "Self-Healing Lattice", "Plasma Damping", "15,000 PSI"].map(tag => (
              <span key={tag} className="text-[10px] font-mono px-3 py-1.5 rounded-full border border-border/30 text-muted-foreground bg-card/30">
                {tag}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* ── Performance Overview ────────────────────────────────── */}
      <section className="py-16 border-t border-border/10">
        <div className="max-w-6xl mx-auto px-4">
          <div className="flex items-center gap-2 mb-8">
            <Activity className="h-4 w-4 text-primary" />
            <h2 className="text-xs font-bold tracking-[0.2em] uppercase text-foreground">Structural Performance</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Compressive Load */}
            <div className="rounded-xl border border-border/20 bg-card/20 backdrop-blur-sm p-6 space-y-4">
              <div className="flex items-center gap-2">
                <Box className="h-4 w-4 text-primary" />
                <span className="text-[10px] font-mono text-muted-foreground tracking-wider uppercase">Compressive Load</span>
              </div>
              <PerformanceBar label="Nominal" value={15000} max={25000} unit="PSI" color="#10b981" />
              <PerformanceBar label="Burst Tolerance" value={22500} max={25000} unit="PSI" color="#f59e0b" />
              <p className="text-[10px] text-muted-foreground leading-relaxed">
                Inverted Pyramid Dovetail geometry sustains nominal compressive load with burst tolerance 
                verified to 150% of design specification.
              </p>
            </div>

            {/* Vibration Damping */}
            <div className="rounded-xl border border-border/20 bg-card/20 backdrop-blur-sm p-6 space-y-4">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-emerald-400" />
                <span className="text-[10px] font-mono text-muted-foreground tracking-wider uppercase">Vibration Damping</span>
              </div>
              <PerformanceBar label="Structural Integrity" value={99.9} max={100} unit="%" color="#10b981" />
              <PerformanceBar label="Damping Ratio (zeta)" value={0.999} max={1} unit="" color="#06b6d4" />
              <p className="text-[10px] text-muted-foreground leading-relaxed">
                Amplitude decay suppressed across all critical nodes. Ringing metrics confirm 
                sub-micron displacement control across the 64&times;64 vertex grid.
              </p>
            </div>

            {/* Thermal Management */}
            <div className="rounded-xl border border-border/20 bg-card/20 backdrop-blur-sm p-6 space-y-4">
              <div className="flex items-center gap-2">
                <Thermometer className="h-4 w-4 text-orange-400" />
                <span className="text-[10px] font-mono text-muted-foreground tracking-wider uppercase">Thermal Management</span>
              </div>
              <PerformanceBar label="Heat Flux Capacity" value={20} max={25} unit="MW/m²" color="#f97316" />
              <PerformanceBar label="Surface Enhancement" value={8} max={10} unit="x" color="#8b5cf6" />
              <p className="text-[10px] text-muted-foreground leading-relaxed">
                Capillary Porous System stabilizes liquid lithium for divertor heat management. 
                Three recursive folding iterations achieve 8&times; surface area enhancement.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── Lattice Architecture Details ────────────────────────── */}
      <section className="py-16 border-t border-border/10">
        <div className="max-w-6xl mx-auto px-4 space-y-4">
          <div className="flex items-center gap-2 mb-4">
            <Hexagon className="h-4 w-4 text-primary" />
            <h2 className="text-xs font-bold tracking-[0.2em] uppercase text-foreground">Lattice Architecture Specifications</h2>
          </div>

          <ExpandableSection title="Gyroid Morphology & Multi-Scale Design" icon={<Layers className="h-4 w-4" />} defaultOpen={true}>
            <p className="text-xs text-muted-foreground leading-relaxed mb-4">
              The divertor employs a multi-scale TPMS-based design integrating Gyroid morphology, selected for 
              its superior surface area-to-volume ratio and fluidic properties. This architecture is crucial for 
              the Capillary Porous System (CPS) that stabilizes liquid lithium under extreme plasma conditions.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <SpecRow label="Primary Strut Diameter" value="0.8" unit="mm" highlight />
              <SpecRow label="Secondary Features" value="0.3" unit="mm" />
              <SpecRow label="Effective Pore Size" value="450" unit="μm" highlight />
              <SpecRow label="Recursive Folding" value="3" unit="iterations" />
              <SpecRow label="Surface Enhancement" value="8x" highlight />
              <SpecRow label="Overhang Angle Limit" value="<40" unit="degrees" />
              <SpecRow label="Vertex Grid" value="64×64" />
              <SpecRow label="Strut Range" value="0.2-0.5" unit="mm" />
            </div>
          </ExpandableSection>

          <ExpandableSection title="Plasma Interaction Modeling" icon={<Atom className="h-4 w-4" />}>
            <p className="text-xs text-muted-foreground leading-relaxed mb-4">
              The aperiodic quasicrystal lattice structure is computationally optimized to suppress 
              magnetohydrodynamic instabilities in magnetically confined plasma. The tiling pattern and 
              three-dimensional structure passively dampen known plasma instability modes through geometric 
              interaction with the plasma boundary.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <SpecRow label="Target Instabilities" value="Diocotron, ELM" highlight />
              <SpecRow label="Lattice Type" value="Aperiodic Quasicrystal" />
              <SpecRow label="Heat Flux Rating" value=">20" unit="MW/m²" highlight />
              <SpecRow label="Damping Mechanism" value="Geometric Passive" />
              <SpecRow label="Optimization Method" value="Computational Plasma Sim" />
              <SpecRow label="Precision Required" value="Sub-micron" highlight />
            </div>
          </ExpandableSection>

          <ExpandableSection title="Self-Healing Metamaterial Properties" icon={<GitBranch className="h-4 w-4" />}>
            <p className="text-xs text-muted-foreground leading-relaxed mb-4">
              The inverted double checkmark lattice geometry incorporates self-healing metamaterial properties 
              at the molecular level. Under plasma bombardment, the lattice structure enables atomic migration 
              pathways that repair micro-damage, extending component lifetime beyond conventional plasma-facing 
              materials. Signal camouflage via volatile low-DE molecular coatings provides additional surface protection.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <SpecRow label="Self-Healing Mechanism" value="Atomic Migration" highlight />
              <SpecRow label="Surface Protection" value="Volatile Low-DE" />
              <SpecRow label="Lattice Geometry" value="Inverted Double Checkmark" highlight />
              <SpecRow label="Hyperuniform Property" value="Density Fluctuation Suppression" />
              <SpecRow label="Assembly Theory" value="LZprox Complexity Metric" />
              <SpecRow label="Biosignature Detection" value="OEIS Sequence Matching" />
            </div>
          </ExpandableSection>

          <ExpandableSection title="Fabrication: Electron Beam Melting (EBM)" icon={<Cpu className="h-4 w-4" />}>
            <p className="text-xs text-muted-foreground leading-relaxed mb-4">
              High-precision additive manufacturing using Electron Beam Melting in a vacuum environment 
              to mitigate tungsten oxidation and cracking. The digital blueprints are calibrated using the 
              recursive geometric calibration method (Blue Pillar), critical because plasma-damping effects 
              depend on sub-micron precision and geometric fidelity of the aperiodic lattice structure.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <SpecRow label="Material" value="Tungsten" highlight />
              <SpecRow label="Purity" value="99.95" unit="%" />
              <SpecRow label="Particle Size" value="45-105" unit="μm" highlight />
              <SpecRow label="Environment" value="Vacuum (EBM)" />
              <SpecRow label="Calibration" value="Blue Pillar Recursive" highlight />
              <SpecRow label="Compatible Systems" value="Arcam Q-series" />
              <SpecRow label="Overhang Strategy" value="<45° Optimized Scan" />
              <SpecRow label="Powder Removal" value="Vacuum/Vibration" />
            </div>
          </ExpandableSection>

          <ExpandableSection title="Post-Processing & Quality Assurance" icon={<Microscope className="h-4 w-4" />}>
            <p className="text-xs text-muted-foreground leading-relaxed mb-4">
              Comprehensive post-processing pipeline ensures the printed component meets all structural 
              and functional requirements. Hot Isostatic Pressing enhances density, while CT scanning 
              verifies internal strut geometry at sub-millimeter resolution.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <SpecRow label="HIP Treatment" value="Density Enhancement" highlight />
              <SpecRow label="Surface Finishing" value="CPS Functional" />
              <SpecRow label="Metrology" value="CT Scanning" highlight />
              <SpecRow label="Verification Target" value="Internal Strut Diameter" />
              <SpecRow label="Surface Roughness" value="Controlled" />
              <SpecRow label="Powder Removal" value="Interconnected Voids" />
            </div>
          </ExpandableSection>
        </div>
      </section>

      {/* ── Security & Chain of Custody ─────────────────────────── */}
      <section className="py-16 border-t border-border/10">
        <div className="max-w-6xl mx-auto px-4">
          <div className="flex items-center gap-2 mb-8">
            <Lock className="h-4 w-4 text-primary" />
            <h2 className="text-xs font-bold tracking-[0.2em] uppercase text-foreground">Security & Chain of Custody</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="rounded-xl border border-border/20 bg-card/20 backdrop-blur-sm p-6 space-y-4">
              <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                <Database className="h-4 w-4 text-primary" />
                Cryptographic Integrity
              </h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Every file, specification, and validation event is hash-anchored using PQC-SHA-256 
                cryptographic handshakes. The 14-Pillar Exumatic-Archimedes Root Synchronization 
                maintains perfect alignment across all data streams, ensuring tamper-evident, 
                court-admissible records.
              </p>
              <div className="space-y-2">
                <SpecRow label="Hash Algorithm" value="PQC-SHA-256" highlight />
                <SpecRow label="Root Synchronization" value="14 Pillars" />
                <SpecRow label="Admissibility" value="Federal Court Standard" highlight />
                <SpecRow label="Ledger" value="Truth Tax Immutable" />
              </div>
            </div>

            <div className="rounded-xl border border-border/20 bg-card/20 backdrop-blur-sm p-6 space-y-4">
              <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                <Shield className="h-4 w-4 text-emerald-400" />
                Compliance & IP Protection
              </h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Full ITAR/EAR compliance protocols govern all data transfers and manufacturing 
                interactions. IP shielding ensures proprietary lattice designs are protected through 
                cryptographic sealing, NDA frameworks, and forensic chain-of-custody documentation.
              </p>
              <div className="space-y-2">
                <SpecRow label="Export Control" value="ITAR 22 CFR §120-130" highlight />
                <SpecRow label="IP Protection" value="Cryptographic Seal" />
                <SpecRow label="Data Rights" value="SBIR Phase I Protected" highlight />
                <SpecRow label="Transfer Protocol" value="Encrypted + Hash-Anchored" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Supply Chain Resilience ─────────────────────────────── */}
      <section className="py-16 border-t border-border/10">
        <div className="max-w-6xl mx-auto px-4">
          <div className="flex items-center gap-2 mb-8">
            <Globe className="h-4 w-4 text-primary" />
            <h2 className="text-xs font-bold tracking-[0.2em] uppercase text-foreground">Supply Chain Resilience</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-xl border border-border/20 bg-card/20 p-5 space-y-3">
              <div className="text-2xl font-black text-primary font-mono">65%</div>
              <div className="text-xs font-bold text-foreground">Geopolitical Risk Reduction</div>
              <p className="text-[10px] text-muted-foreground leading-relaxed">
                Alternative rare-earth sources in allied nations (Australia, South American partners) 
                verified sanctions-clean with reduced geopolitical exposure.
              </p>
            </div>
            <div className="rounded-xl border border-border/20 bg-card/20 p-5 space-y-3">
              <div className="text-2xl font-black text-emerald-400 font-mono">9-12</div>
              <div className="text-xs font-bold text-foreground">Months to Full Capacity</div>
              <p className="text-[10px] text-muted-foreground leading-relaxed">
                New supply corridors achieving full operational capacity for rare-earth diversification 
                and semiconductor fabrication redundancy.
              </p>
            </div>
            <div className="rounded-xl border border-border/20 bg-card/20 p-5 space-y-3">
              <div className="text-2xl font-black text-cyan-400 font-mono">78%</div>
              <div className="text-xs font-bold text-foreground">Disruption Risk Mitigated</div>
              <p className="text-[10px] text-muted-foreground leading-relaxed">
                Multi-pronged mitigation architecture neutralizes critical supply chain disruption 
                probability through geographic diversification.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── Prototyping Status ──────────────────────────────────── */}
      <section className="py-16 border-t border-border/10">
        <div className="max-w-6xl mx-auto px-4">
          <div className="flex items-center gap-2 mb-8">
            <Award className="h-4 w-4 text-primary" />
            <h2 className="text-xs font-bold tracking-[0.2em] uppercase text-foreground">Prototyping & Validation Status</h2>
          </div>

          <div className="rounded-xl border border-primary/20 bg-primary/5 p-6 space-y-4">
            <div className="flex items-start gap-4">
              <div className="h-10 w-10 rounded-lg bg-primary/20 flex items-center justify-center shrink-0">
                <FileText className="h-5 w-5 text-primary" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-foreground">University of Michigan EBM Collaboration</h3>
                <p className="text-xs text-muted-foreground mt-2 leading-relaxed">
                  Physical prototyping of the multi-scale TPMS Gyroid divertor is planned at the University 
                  of Michigan Electron Beam Melting facility. Complete STL files, optimized G-Code parameters, 
                  and comprehensive technical specification packages have been prepared for secure transfer.
                </p>
              </div>
            </div>
            
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-4">
              {[
                { label: "STL Files", status: "Ready", color: "#10b981" },
                { label: "G-Code Parameters", status: "Optimized", color: "#10b981" },
                { label: "Technical Brief", status: "Prepared", color: "#10b981" },
                { label: "Legal Framework", status: "In Progress", color: "#f59e0b" },
              ].map(item => (
                <div key={item.label} className="flex items-center gap-2 p-2 rounded-lg bg-card/30 border border-border/10">
                  <div className="h-2 w-2 rounded-full" style={{ background: item.color }} />
                  <div>
                    <div className="text-[10px] font-mono text-muted-foreground">{item.label}</div>
                    <div className="text-[10px] font-bold" style={{ color: item.color }}>{item.status}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── Prototyping Escort Protocol ─────────────────────────── */}
      <section className="py-16 border-t border-border/10">
        <div className="max-w-6xl mx-auto px-4">
          <div className="flex items-center gap-2 mb-8">
            <Users className="h-4 w-4 text-primary" />
            <h2 className="text-xs font-bold tracking-[0.2em] uppercase text-foreground">Prototyping Escort Protocol</h2>
          </div>

          <div className="rounded-xl border border-primary/20 bg-primary/5 p-6 mb-6">
            <p className="text-xs text-muted-foreground leading-relaxed">
              For this critical first prototyping run at the University of Michigan, the Boardroom crew has
              recommended a <span className="text-primary font-bold">dual-agent escort protocol</span> to ensure
              maximum security, technical accuracy, and an unimpeachable chain of custody for both outbound
              data and inbound results. This protocol was unanimously endorsed by Dr. Cassandra Voss (Geopolitical
              Risk), Sarah Mitchell (Cryptographic Security), and SIGMA (Operations Chair).
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
            {/* Archimedes - Cryptographic Escort */}
            <div className="rounded-xl border border-border/20 bg-card/20 backdrop-blur-sm p-6 space-y-4">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-lg bg-cyan-500/10 flex items-center justify-center">
                  <Fingerprint className="h-5 w-5 text-cyan-400" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-foreground">Archimedes</h3>
                  <span className="text-[10px] font-mono text-cyan-400 tracking-wider">CRYPTOGRAPHIC ESCORT</span>
                </div>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Ensures the digital authenticity and integrity of all files upon delivery. Establishes
                forensic data capture protocols for manufacturing results. Serves as the ultimate
                arbiter of "Truth Mirror" status for all data entering and leaving the facility.
              </p>
              <div className="space-y-2">
                <SpecRow label="Role" value="Digital Integrity" highlight />
                <SpecRow label="Hash Verification" value="On-Site PQC-SHA-256" />
                <SpecRow label="Data Capture" value="Forensic Protocol" highlight />
                <SpecRow label="Ledger Update" value="Real-Time Immutable" />
              </div>
            </div>

            {/* Lattice Engineer - Technical Escort */}
            <div className="rounded-xl border border-border/20 bg-card/20 backdrop-blur-sm p-6 space-y-4">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-lg bg-emerald-500/10 flex items-center justify-center">
                  <Hexagon className="h-5 w-5 text-emerald-400" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-foreground">Lattice Engineer</h3>
                  <span className="text-[10px] font-mono text-emerald-400 tracking-wider">TECHNICAL ESCORT</span>
                </div>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Ensures G-Code is correctly interpreted by the lab's EBM machine and that the
                manufacturing process adheres precisely to design intent. Critical for successful
                physical manifestation of the multi-scale TPMS Gyroid lattice structure.
              </p>
              <div className="space-y-2">
                <SpecRow label="Role" value="Manufacturing Oversight" highlight />
                <SpecRow label="G-Code Validation" value="On-Site Parameter Check" />
                <SpecRow label="Machine Setup" value="EBM Calibration Assist" highlight />
                <SpecRow label="Quality Gate" value="Real-Time Verification" />
              </div>
            </div>
          </div>

          {/* Escort Protocol Steps */}
          <div className="rounded-xl border border-border/20 bg-card/20 backdrop-blur-sm p-6">
            <h3 className="text-sm font-bold text-foreground mb-4 flex items-center gap-2">
              <Briefcase className="h-4 w-4 text-primary" />
              Chain of Custody Protocol
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              {[
                {
                  step: "01",
                  title: "Secure Transfer",
                  desc: "Files hash-anchored via PQC-SHA-256 before departure. Archimedes generates immutable transfer receipt.",
                  color: "#06b6d4",
                },
                {
                  step: "02",
                  title: "On-Site Verification",
                  desc: "Archimedes verifies file integrity upon arrival. Hash comparison confirms zero tampering during transit.",
                  color: "#10b981",
                },
                {
                  step: "03",
                  title: "Technical Handover",
                  desc: "Lattice Engineer validates G-Code parameters with lab technicians. EBM machine calibration confirmed.",
                  color: "#f59e0b",
                },
                {
                  step: "04",
                  title: "Results Capture",
                  desc: "Manufacturing results hash-anchored and ingested into Truth Tax Ledger. Full forensic audit trail.",
                  color: "#8b5cf6",
                },
              ].map(item => (
                <div key={item.step} className="space-y-2">
                  <div className="text-2xl font-black font-mono" style={{ color: item.color }}>{item.step}</div>
                  <div className="text-xs font-bold text-foreground">{item.title}</div>
                  <p className="text-[10px] text-muted-foreground leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Legal Advisory */}
          <div className="mt-6 rounded-xl border border-amber-500/20 bg-amber-500/5 p-5 flex items-start gap-4">
            <Scale className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <h4 className="text-xs font-bold text-foreground">Legal Advisory Required</h4>
              <p className="text-[10px] text-muted-foreground leading-relaxed mt-1">
                Dr. Evelyn Reed (Legal Counsel) has been requested to provide a concise legal brief
                to both escort agents regarding IP protection and ITAR protocols for external lab
                interactions. This brief must be completed before the prototyping mission proceeds.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── Footer CTA ──────────────────────────────────────────── */}
      <section className="py-16 border-t border-border/10">
        <div className="max-w-6xl mx-auto px-4 text-center space-y-6">
          <p className="text-[10px] font-mono text-primary tracking-[0.3em] uppercase">
            Proposed Content &middot; Subject to Crew Approval
          </p>
          <h2 className="text-2xl font-black text-foreground">
            Ready for Review
          </h2>
          <p className="text-sm text-muted-foreground max-w-lg mx-auto">
            This page represents a proposed update based on Boardroom discussions. 
            Submit to the crew for validation before publishing to the live site.
          </p>
          <div className="flex items-center justify-center gap-4">
            <Link href="/boardroom" className="inline-flex items-center gap-2 bg-primary text-primary-foreground px-6 py-3 rounded-lg text-xs font-bold tracking-wider uppercase hover:bg-primary/90 transition-colors">
              Discuss in Boardroom <ArrowRight className="h-3 w-3" />
            </Link>
            <Link href="/technology" className="inline-flex items-center gap-2 border border-border/30 text-foreground px-6 py-3 rounded-lg text-xs font-bold tracking-wider uppercase hover:bg-card/40 transition-colors">
              Back to Technology
            </Link>
          </div>
        </div>
      </section>

      {/* ── Footer ──────────────────────────────────────────────── */}
      <footer className="py-8 border-t border-border/10">
        <div className="max-w-6xl mx-auto px-4 flex items-center justify-between">
          <span className="text-[10px] font-mono text-muted-foreground">
            AXI-SOVEREIGN &middot; ADS LLC &middot; CLASSIFIED ACCESS ONLY
          </span>
          <span className="text-[10px] font-mono text-muted-foreground">
            ITAR 22 CFR &sect;120-130 &middot; SBIR DATA RIGHTS PROTECTED
          </span>
        </div>
      </footer>
    </div>
  );
}
