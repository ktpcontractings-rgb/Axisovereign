import { useMemo, useState } from "react";
import { Link } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import { startLogin } from "@/const";
import { trpc } from "@/lib/trpc";
import {
  Shield, Zap, Cpu, Hexagon, Lock, ArrowRight, CheckCircle2,
  Layers, Activity, Database, Eye, GitBranch, Server, Globe,
  FileText, Award, Building2, Atom, Microscope, Rocket, Download, SlidersHorizontal, Ruler, AlertTriangle,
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

type STLPoint = [number, number, number];

function stlNormal(a: STLPoint, b: STLPoint, c: STLPoint): STLPoint {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
  const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  const length = Math.hypot(nx, ny, nz) || 1;
  return [nx / length, ny / length, nz / length];
}

function facet(a: STLPoint, b: STLPoint, c: STLPoint): string {
  const [nx, ny, nz] = stlNormal(a, b, c);
  return `facet normal ${nx.toFixed(7)} ${ny.toFixed(7)} ${nz.toFixed(7)}\n outer loop\n  vertex ${a[0].toFixed(5)} ${a[1].toFixed(5)} ${a[2].toFixed(5)}\n  vertex ${b[0].toFixed(5)} ${b[1].toFixed(5)} ${b[2].toFixed(5)}\n  vertex ${c[0].toFixed(5)} ${c[1].toFixed(5)} ${c[2].toFixed(5)}\n endloop\nendfacet\n`;
}

type PrinterPreset = {
  id: string;
  label: string;
  material: string;
  minimumWallMm: number;
  note: string;
};

const PRINTER_PRESETS: PrinterPreset[] = [
  { id: "fdm-petg", label: "FDM / PETG", material: "PETG", minimumWallMm: 1.4, note: "Starter threshold; verify nozzle and process sheet." },
  { id: "fdm-pla", label: "FDM / PLA", material: "PLA", minimumWallMm: 1.2, note: "Starter threshold; verify nozzle and process sheet." },
  { id: "sla-tough-resin", label: "SLA / Tough Resin", material: "Tough resin", minimumWallMm: 0.8, note: "Starter threshold; verify resin and cure profile." },
  { id: "ebm-ti64", label: "EBM / Ti-6Al-4V", material: "Ti-6Al-4V", minimumWallMm: 0.8, note: "Planning threshold only; verify machine qualification." },
];

function browserSurfacePoint(u: number, v: number, scalePercent: number): STLPoint {
  const scale = scalePercent / 100;
  const width = 50 * scale;
  const depth = 50 * scale;
  const height = 25 * scale;
  const engagement = 3 * 0.5 * (1 + Math.cos(2 * Math.PI * 2 * (u + v))) * Math.cos(15 * Math.PI / 180);
  const y = -Math.max(0, Math.sin(Math.PI * u) * Math.sin(Math.PI * v)) * height - 0.2 + engagement * 0.35;
  return [(u - 0.5) * width, y, (v - 0.5) * depth];
}

function buildBrowserSTL(scalePercent: number, wallThicknessMm: number): string {
  const resolution = 24;
  const top: STLPoint[] = [];
  for (let z = 0; z < resolution; z += 1) {
    for (let x = 0; x < resolution; x += 1) top.push(browserSurfacePoint(x / (resolution - 1), z / (resolution - 1), scalePercent));
  }
  const bottomY = Math.min(...top.map((p) => p[1])) - wallThicknessMm;
  const bottom = top.map(([x, _y, z]) => [x, bottomY, z] as STLPoint);
  const triangles: string[] = [];
  for (let z = 0; z < resolution - 1; z += 1) {
    for (let x = 0; x < resolution - 1; x += 1) {
      const a = z * resolution + x, b = a + 1, c = a + resolution, d = c + 1;
      triangles.push(facet(top[a], top[c], top[b]), facet(top[b], top[c], top[d]));
      triangles.push(facet(bottom[a], bottom[b], bottom[c]), facet(bottom[b], bottom[d], bottom[c]));
    }
  }
  for (let x = 0; x < resolution - 1; x += 1) {
    let a = x, b = x + 1;
    triangles.push(facet(top[a], bottom[a], top[b]), facet(top[b], bottom[a], bottom[b]));
    a = (resolution - 1) * resolution + x; b = a + 1;
    triangles.push(facet(top[a], top[b], bottom[a]), facet(top[b], bottom[b], bottom[a]));
  }
  for (let z = 0; z < resolution - 1; z += 1) {
    let a = z * resolution, b = (z + 1) * resolution;
    triangles.push(facet(top[a], top[b], bottom[a]), facet(top[b], bottom[b], bottom[a]));
    a = z * resolution + resolution - 1; b = (z + 1) * resolution + resolution - 1;
    triangles.push(facet(top[a], bottom[a], top[b]), facet(top[b], bottom[a], bottom[b]));
  }
  return `solid axi_coupled_contact_coupon\n${triangles.join("")}endsolid axi_coupled_contact_coupon\n`;
}

async function sha256Hex(contents: string): Promise<string> {
  const bytes = new TextEncoder().encode(contents);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (value) => value.toString(16).padStart(2, "0")).join("");
}

function downloadTextFile(filename: string, contents: string, type: string) {
  const url = URL.createObjectURL(new Blob([contents], { type }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function CoupledContactSTLConfigurator() {
  const [scalePercent, setScalePercent] = useState(100);
  const [wallThicknessMm, setWallThicknessMm] = useState(3);
  const [presetId, setPresetId] = useState("fdm-petg");
  const [downloaded, setDownloaded] = useState(false);
  const [receiptHash, setReceiptHash] = useState<string | null>(null);
  const [receiptFileHash, setReceiptFileHash] = useState<string | null>(null);
  const [registrationStatus, setRegistrationStatus] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const getOrCreateSession = trpc.boardroom.getOrCreateSession.useMutation();
  const recordStlGeneration = trpc.engineering.recordStlGeneration.useMutation();
  const preset = PRINTER_PRESETS.find((item) => item.id === presetId) ?? PRINTER_PRESETS[0];
  const wallPasses = wallThicknessMm >= preset.minimumWallMm;
  const preview = useMemo(() => ({
    width: (50 * scalePercent / 100).toFixed(1),
    depth: (50 * scalePercent / 100).toFixed(1),
    height: (25 * scalePercent / 100).toFixed(1),
    triangles: 2 * (24 - 1) * (24 - 1) * 2 + 4 * (24 - 1) * 2,
  }), [scalePercent]);
  const previewLines = useMemo(() => {
    const grid = 8;
    const project = (point: STLPoint) => ({ x: 150 + point[0] * 2.25 + point[2] * 0.72, y: 100 + point[1] * 2.15 - point[2] * 0.72 });
    const lines: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
    for (let z = 0; z < grid; z += 1) {
      for (let x = 0; x < grid - 1; x += 1) {
        const a = project(browserSurfacePoint(x / (grid - 1), z / (grid - 1), scalePercent));
        const b = project(browserSurfacePoint((x + 1) / (grid - 1), z / (grid - 1), scalePercent));
        lines.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y });
      }
    }
    for (let x = 0; x < grid; x += 1) {
      for (let z = 0; z < grid - 1; z += 1) {
        const a = project(browserSurfacePoint(x / (grid - 1), z / (grid - 1), scalePercent));
        const b = project(browserSurfacePoint(x / (grid - 1), (z + 1) / (grid - 1), scalePercent));
        lines.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y });
      }
    }
    return lines;
  }, [scalePercent]);

  const downloadSTL = async () => {
    if (!wallPasses) return;
    setExportError(null);
    setReceiptHash(null);
    setReceiptFileHash(null);
    setRegistrationStatus(null);
    const contents = buildBrowserSTL(scalePercent, wallThicknessMm);
    try {
      const artifactSha256 = await sha256Hex(contents);
      const filename = `axi-coupled-contact-${scalePercent}pct-wall-${wallThicknessMm.toFixed(1)}mm.stl`;
      const receipt = {
        artifactType: "browser_generated_coupled_contact_stl",
        filename,
        generatedAt: new Date().toISOString(),
        printerPreset: preset.label,
        material: preset.material,
        scalePercent,
        wallThicknessMm,
        dimensionsMm: { width: Number(preview.width), height: Number(preview.height), depth: Number(preview.depth) },
        triangleCount: preview.triangles,
        byteLengthUtf8: new TextEncoder().encode(contents).byteLength,
        sha256: artifactSha256,
        claimsBoundary: "Internal specimen only; no FEA, pressure rating, manufacturing qualification, or physical-performance claim established.",
      };
      const receiptFilename = filename.replace(/\.stl$/, ".receipt.json");
      const receiptContents = JSON.stringify(receipt, null, 2);
      const receiptSha256 = await sha256Hex(receiptContents);
      downloadTextFile(filename, contents, "model/stl");
      downloadTextFile(receiptFilename, receiptContents, "application/json");
      const session = await getOrCreateSession.mutateAsync();
      const registration = await recordStlGeneration.mutateAsync({
        sessionId: session.id,
        artifactFileName: filename,
        artifactSha256Hash: artifactSha256,
        receiptFileName: receiptFilename,
        receiptSha256Hash: receiptSha256,
        generatedAt: new Date(receipt.generatedAt),
        metadata: { artifactType: receipt.artifactType, printerPreset: receipt.printerPreset, material: receipt.material, scalePercent, wallThicknessMm, dimensionsMm: receipt.dimensionsMm, triangleCount: receipt.triangleCount, byteLengthUtf8: receipt.byteLengthUtf8, claimsBoundary: receipt.claimsBoundary },
      });
      setReceiptHash(artifactSha256);
      setReceiptFileHash(receiptSha256);
      setRegistrationStatus(registration.idempotent ? "Already registered in Boardroom + Master Evidence Register" : `Registered: MER records ${registration.registerRecordIds.join(" and ")}`);
      setDownloaded(true);
    } catch (error) {
      setExportError(error instanceof Error ? error.message : "Could not generate or register the SHA-256 receipt.");
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-6 py-12">
      <div className="rounded-xl border border-primary/25 bg-primary/5 p-6 md:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
          <div>
            <div className="flex items-center gap-2 mb-2"><SlidersHorizontal className="h-4 w-4 text-primary" /><span className="text-[10px] font-mono text-primary tracking-[0.3em]">CONTROLLED EXPORT</span></div>
            <h2 className="text-2xl font-bold text-foreground">Coupled-Contact STL Lab</h2>
            <p className="text-sm text-muted-foreground mt-2 max-w-2xl">Adjust the closed test-coupon envelope before generating an STL for slicer inspection. The browser export is an internal specimen, not a pressure-rated design.</p>
          </div>
          <span className="px-3 py-1 rounded-full border border-amber-500/30 bg-amber-500/10 text-[10px] font-mono text-amber-300">INTERNAL TEST SPECIMEN</span>
        </div>

        <div className="grid lg:grid-cols-[1fr_1fr_280px] gap-6 items-end">
          <label className="space-y-3">
            <span className="flex items-center justify-between text-xs font-mono text-muted-foreground"><span className="flex items-center gap-2"><Ruler className="h-3.5 w-3.5 text-primary" /> WALL THICKNESS</span><strong className="text-foreground">{wallThicknessMm.toFixed(1)} mm</strong></span>
            <input aria-label="Wall thickness in millimeters" type="range" min="0.5" max="8" step="0.1" value={wallThicknessMm} onChange={(event) => setWallThicknessMm(Number(event.target.value))} className="w-full accent-primary" />
            <span className="flex justify-between text-[10px] font-mono text-muted-foreground/70"><span>0.5 mm</span><span>8.0 mm</span></span>
          </label>
          <label className="space-y-3">
            <span className="flex items-center justify-between text-xs font-mono text-muted-foreground"><span className="flex items-center gap-2"><SlidersHorizontal className="h-3.5 w-3.5 text-primary" /> OVERALL SCALE</span><strong className="text-foreground">{scalePercent}%</strong></span>
            <input aria-label="Overall scale percentage" type="range" min="50" max="150" step="5" value={scalePercent} onChange={(event) => setScalePercent(Number(event.target.value))} className="w-full accent-primary" />
            <span className="flex justify-between text-[10px] font-mono text-muted-foreground/70"><span>50%</span><span>150%</span></span>
          </label>
          <label className="space-y-2 lg:col-span-2">
            <span className="text-xs font-mono text-muted-foreground">PRINTER / MATERIAL PRESET</span>
            <select aria-label="Printer and material preset" value={presetId} onChange={(event) => setPresetId(event.target.value)} className="w-full rounded-lg border border-border/30 bg-background/40 px-3 py-2.5 text-xs text-foreground focus:outline-none focus:border-primary/50">
              {PRINTER_PRESETS.map((item) => <option key={item.id} value={item.id}>{item.label} · minimum wall {item.minimumWallMm.toFixed(1)} mm</option>)}
            </select>
            <span className="text-[10px] text-muted-foreground/70">{preset.note}</span>
          </label>
          <div className="rounded-lg border border-border/30 bg-background/30 p-4 font-mono text-[10px] space-y-2">
            <div className="text-primary tracking-widest">PREVIEW ENVELOPE</div>
            <div className="text-muted-foreground">{preview.width} × {preview.height} × {preview.depth} mm</div>
            <div className="text-muted-foreground">{preview.triangles.toLocaleString()} triangles</div>
            <div className="text-muted-foreground">Coupled phase: u + v</div>
          </div>
        </div>

        <div className="mt-6 grid lg:grid-cols-[1fr_280px] gap-6 items-center">
          <div className="rounded-lg border border-border/30 bg-[#06110d]/80 p-3">
            <div className="flex items-center justify-between mb-2"><span className="text-[10px] font-mono tracking-widest text-primary">LIVE MESH PREVIEW</span><span className="text-[10px] font-mono text-muted-foreground">wireframe · {scalePercent}%</span></div>
            <svg viewBox="0 0 300 200" className="w-full h-52 rounded-md bg-black/20" role="img" aria-label="Coupled-contact lattice wireframe preview">
              {previewLines.map((line, index) => <line key={index} {...line} stroke="currentColor" strokeWidth="0.65" opacity="0.72" className="text-primary" />)}
            </svg>
          </div>
          <div className={`rounded-lg border p-4 text-xs ${wallPasses ? "border-primary/25 bg-primary/5" : "border-red-500/30 bg-red-500/5"}`}>
            <div className="font-mono tracking-widest text-[10px] text-muted-foreground mb-2">MINIMUM-WALL GATE</div>
            <div className={`font-bold ${wallPasses ? "text-primary" : "text-red-300"}`}>{wallPasses ? "PASS — export enabled" : "BLOCKED — increase wall thickness"}</div>
            <div className="mt-2 text-[10px] text-muted-foreground">Selected: {wallThicknessMm.toFixed(1)} mm · Required: {preset.minimumWallMm.toFixed(1)} mm</div>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button type="button" onClick={downloadSTL} disabled={!wallPasses || getOrCreateSession.isPending || recordStlGeneration.isPending} className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-primary text-primary-foreground font-mono text-xs font-bold hover:bg-primary/90 transition-colors disabled:cursor-not-allowed disabled:opacity-40">{getOrCreateSession.isPending || recordStlGeneration.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} GENERATE STL + RECEIPT</button>
          {downloaded && <span className="text-xs font-mono text-primary">STL and metadata receipt generated locally.</span>}
          {receiptHash && <span className="w-full break-all text-[10px] font-mono text-muted-foreground">STL SHA-256: {receiptHash}<br />Receipt SHA-256: {receiptFileHash}{registrationStatus && <><br /><span className="text-emerald-300">{registrationStatus}</span></>}</span>}
          {exportError && <span className="text-xs text-red-300">{exportError}</span>}
        </div>
        <div className="mt-5 flex gap-2 items-start text-[10px] leading-relaxed text-amber-300/80"><AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" /><span>Scale and wall thickness change the specimen envelope only. This browser export does not establish FEA correlation, manufacturing qualification, or 15,000 PSI performance.</span></div>
      </div>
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
      const subject = `${requestType.toUpperCase()} inquiry from ${name.trim()}`;
      const body = [
        `Name: ${name.trim()}`,
        `Email: ${email.trim()}`,
        `Organization: ${organization.trim() || "Not provided"}`,
        `Title: ${title.trim() || "Not provided"}`,
        `Request type: ${requestType}`,
        "",
        message.trim() || "No message provided.",
        "",
        `Axi-Sovereign intake record: ${data.id}`,
      ].join("\n");
      window.location.href = `mailto:${data.routingAddress}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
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
          Thank you for your interest in Axi-Sovereign. Your intake record has been saved and
          the submission is addressed to sovereign@axisovereign.com for review.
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

      <CoupledContactSTLConfigurator />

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
