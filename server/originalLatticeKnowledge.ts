/**
 * Server-only excerpt of the canonical original Lattice Engineering knowledge base.
 *
 * This deliberately excludes Dynamic Routing descriptors and any Dynamic Root
 * substance. It is repository-backed domain context, not current verification.
 */

type KnowledgeEntry = {
  key: string;
  terms: string[];
  text: string;
};

const ENTRIES: KnowledgeEntry[] = [
  {
    key: "architectures",
    terms: ["lattice", "architecture", "beam", "plate", "tpms", "stochastic", "fractal", "gyroid", "octet", "kelvin"],
    text: "Canonical architecture families: Beam-Based (Kelvin cell, Octet-Truss, BCC, FCC, Diamond) for lightweight structural engineering; Plate-Based for closed-cell containment and stiffness-to-weight; TPMS for mathematically defined interwoven channels including Gyroid, Schwarz P, Diamond, Neovius, and Lidinoid; Stochastic for Voronoi and biomimetic structures; Fractal/Recursive for self-similar multi-scale hierarchies.",
  },
  {
    key: "tungsten-am",
    terms: ["tungsten", "am", "additive", "manufacturing", "pbf", "ebm", "melting", "dbtt", "heat", "overhang", "pore"],
    text: "Canonical tungsten additive-manufacturing constants: tungsten melting point 3422 °C; DBTT greater than 400 °C (variable and process-dependent); thermal conductivity 133–170 W·m⁻¹·K⁻¹ at room temperature; self-supporting overhang angle greater than 45 degrees; fusion PFC heat-flux design value up to 20 MW/m²; osseointegration pore-size reference 300–900 μm. These are repository knowledge references, not validated project results.",
  },
  {
    key: "recursive-folding",
    terms: ["recursive", "fractal", "fold", "surface", "dimension", "iteration", "feature", "scale"],
    text: "Canonical recursive-folding references: fractal dimension greater than 2 and less than 3 for space-filling 3D fractals; typical recursive-fold iteration count 2–5; surface-area enhancement factor 2^n for n iterations; Baker transformation factor 2 or 0.5; minimum feature scale described as sub-micron through recursive design and process-aware dithering.",
  },
  {
    key: "domain-applications",
    terms: ["fusion", "medical", "implant", "bone", "aerospace", "defense", "impact", "radiation", "thermal", "stiffness"],
    text: "Canonical application domains: nuclear-fusion PFC and CPS design using 3D-printed tungsten lattices; medical-device lattice design for osseointegration and topology-optimized stiffness matching; aerospace and defense lightweight structural lattices for load-bearing, energy absorption, thermal management, and radiation-shielding research. These describe intended application domains, not completed validation.",
  },
  {
    key: "software-integrations",
    terms: ["ntop", "ntopology", "hyperganic", "comsol", "ansys", "pinn", "simulation", "fea", "topology", "optimization"],
    text: "Canonical software references: nTop for implicit modeling and field-driven lattice generation; Hyperganic for algorithmic design and voxel-based geometry; COMSOL Multiphysics for coupled thermal, mechanical, and radiation analysis; Ansys for FEA, topology optimization, fatigue-life prediction, and additive-process simulation; Physics-Informed Neural Networks for physics-constrained design iteration and inverse design.",
  },
  {
    key: "engineering-outputs",
    terms: ["g-code", "gcode", "stl", "3mf", "mesh", "material", "property", "map", "handshake", "output"],
    text: "Canonical engineering output formats: G-Code/CLI for additive-machine instructions; STL/3MF for visualization and downstream processing; FEA-ready meshes for COMSOL or Ansys simulation; and material-property maps for spatially varying or functionally graded structures. Availability of a format in the knowledge base does not mean a corresponding artifact exists in recovered storage.",
  },
  {
    key: "references",
    terms: ["reference", "citation", "research", "paper", "mdpi", "science", "lattice structures"],
    text: "The canonical repository also carries academic and industry reference links covering lattice design, additive manufacturing, tungsten, fractal structuring, biomedical lattices, nTop, Hyperganic, impact optimization, and process-aware design. The links are source references from the original repository and are not independently re-verified by this continuity layer.",
  },
];

function normalize(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function queryTerms(query: string) {
  return new Set(normalize(query).split(/\s+/).filter(term => term.length >= 3));
}

/**
 * Return the smallest relevant source-backed context for a lattice-domain agent.
 * The result is server-side prompt context only and is never returned to the browser.
 */
export function buildOriginalLatticeKnowledgeContext(query: string, maxChars = 6200) {
  const terms = queryTerms(query);
  const ranked = ENTRIES.map(entry => ({
    entry,
    score: entry.terms.reduce((score, term) => score + (terms.has(normalize(term)) ? 2 : 0), 0),
  })).sort((a, b) => b.score - a.score || a.entry.key.localeCompare(b.entry.key));
  const selected = ranked.filter(item => item.score > 0).map(item => item.entry);
  const entries = selected.length ? selected : ENTRIES.slice(0, 3);
  const body = entries.reduce((text, entry) => {
    const next = `${text}${text ? "\n\n" : ""}[${entry.key}] ${entry.text}`;
    return next.length <= maxChars ? next : text;
  }, "");
  return `Canonical original-repository lattice knowledge context. Historical/source context only; do not treat it as current validation, physical evidence, legal status, licensing approval, or a substitute for recovered artifacts.\n${body}`.slice(0, maxChars);
}

export function isLatticeDomainAgent(agent: { slug?: string | null; title?: string | null; domains?: string[] | null }) {
  const haystack = [agent.slug, agent.title, ...(agent.domains ?? [])].filter(Boolean).join(" ").toLowerCase();
  return haystack.includes("lattice") || haystack.includes("additive manufacturing") || haystack.includes("materials");
}

export const ORIGINAL_LATTICE_KNOWLEDGE_ENTRY_COUNT = ENTRIES.length;
