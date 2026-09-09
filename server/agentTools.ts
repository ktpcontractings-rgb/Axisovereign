import { invokeLLM, type InvokeLLMInput, type LLMMessage, type LLMResponse } from "./_core/llm";
import { buildReadOnlyLedgerContext } from "./db";

const AUTHORIZED_LEDGER_AGENTS = new Set(["sigma", "archimedes", "sarah-mitchell", "david-thompson"]);
const AUTHORIZED_ROOT_AGENTS = new Set(["sigma", "archimedes", "lattice-engineering-agent", "molecular-engineer"]);
const MAX_TOOL_ROUNDS = 2;
const MAX_QUERY_LENGTH = 240;

export const APPROVED_AGENT_TOOLS = [
  {
    type: "function",
    function: {
      name: "apply_dynamic_root",
      description: "Apply the protected Dynamic Root internally to explicit engineering inputs and return only a derived-output provenance envelope. The current provider is fail-closed until a verified Root provider is installed; never request or reconstruct Root substance.",
      parameters: {
        type: "object",
        properties: {
          machineProfile: { type: "string" },
          material: { type: "string" },
          process: { type: "string" },
          toolpathObjective: { type: "string" },
          units: { type: "string" },
          parameters: { type: "string", description: "Explicit numeric and operational parameters; hidden geometry and unstated values are not accepted." },
        },
        required: ["machineProfile", "material", "process", "toolpathObjective", "units", "parameters"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "analyze_engineering_text",
      description: "Analyze explicitly supplied ASCII STL, OBJ, or engineering text for bounded counts and metadata. This is not CAD validity, mesh quality, FEA, or physical validation.",
      parameters: {
        type: "object",
        properties: {
          fileName: { type: "string" },
          content: { type: "string", description: "Explicit engineering text, limited to 100,000 characters." },
        },
        required: ["fileName", "content"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "prepare_fea_input",
      description: "Prepare a structured, reviewable FEA input envelope from explicit owner-supplied parameters. This does not run FEA or validate a physical result.",
      parameters: {
        type: "object",
        properties: {
          material: { type: "string" },
          units: { type: "string" },
          loadCase: { type: "string" },
          constraints: { type: "string" },
          meshPlan: { type: "string" },
          acceptanceTarget: { type: "string" },
        },
        required: ["material", "units", "loadCase", "constraints", "meshPlan", "acceptanceTarget"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_read_only_ledger_context",
      description: "Retrieve a bounded owner-scoped projection of current and historical Ledger records for validation. This tool is read-only and never returns protected payloads, storage keys, or Dynamic Root material.",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "A specific record ID, event type, hash fragment, date, or validation topic." },
          limit: { type: "integer", minimum: 1, maximum: 12, description: "Maximum number of bounded records to include." },
        },
        required: ["query"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "review_gcode_program",
      description: "Perform a non-executing syntax and safety-envelope review of supplied G-code text. This tool never creates a machine connection, runs a program, exports a production file, or claims physical validation.",
      parameters: {
        type: "object",
        properties: {
          gcode: { type: "string", description: "G-code text to review, limited to 50,000 characters." },
          machineProfile: { type: "string", description: "Optional machine/profile label supplied for review context only." },
        },
        required: ["gcode"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "generate_reviewable_gcode_draft",
      description: "Generate a bounded review-only G-code draft from explicitly supplied machine, material, process, and toolpath parameters. Never use hidden geometry, Dynamic Root substance, or unstated machine assumptions; never export, execute, or hand off the result.",
      parameters: {
        type: "object",
        properties: {
          machineProfile: { type: "string" },
          material: { type: "string" },
          process: { type: "string" },
          toolpathObjective: { type: "string" },
          parameters: { type: "string", description: "Explicit numeric and operational parameters; do not omit unknowns." },
        },
        required: ["machineProfile", "material", "process", "toolpathObjective", "parameters"],
        additionalProperties: false,
      },
    },
  },
] as const;

type ToolCall = { id?: string; function?: { name?: string; arguments?: string } };
type ToolAwareMessage = LLMMessage & { tool_calls?: ToolCall[]; tool_call_id?: string };
type ToolAwareResponse = LLMResponse & { choices: Array<{ message: { content: string | null; tool_calls?: ToolCall[] } }> };

function safeQuery(value: unknown) {
  return typeof value === "string" ? value.trim().slice(0, MAX_QUERY_LENGTH) : "";
}

function safeLimit(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? Math.max(1, Math.min(12, Math.floor(value))) : 8;
}

export function generateReviewableGcodeDraft(input: { machineProfile: string; material: string; process: string; toolpathObjective: string; parameters: string }) {
  const fields = [input.machineProfile, input.material, input.process, input.toolpathObjective, input.parameters].map(value => value.trim().slice(0, 600));
  if (fields.some(value => !value)) return { reviewOnly: true, status: "blocked-missing-input", gcode: "", unresolved: ["machineProfile", "material", "process", "toolpathObjective", "parameters"], approvalRequired: true };
  const [machineProfile, material, process, toolpathObjective, parameters] = fields;
  const gcode = [
    `; Axi-Sovereign review-only G-code draft`,
    `; Machine profile: ${machineProfile}`,
    `; Material: ${material}`,
    `; Process: ${process}`,
    `; Objective: ${toolpathObjective}`,
    `; Explicit parameters: ${parameters}`,
    `; STATUS: DRAFT ONLY - qualified post-processing and owner approval required`,
    `; SAFETY: not executed, not exported, not physically validated`,
    `G21 ; units must be confirmed for the target machine`,
    `G90 ; absolute positioning must be confirmed for the target machine`,
    `M5 ; spindle/laser/tool output off at draft boundary`,
    `M30 ; program end marker; do not send to a machine without qualified review`,
  ].join("\\n");
  return { reviewOnly: true, status: "draft-generated-requires-qualified-review", gcode, provenance: { machineProfile, material, process, toolpathObjective }, approvalRequired: true, physicalValidation: "not-performed" };
}

export function analyzeEngineeringText(fileName: string, content: string) {
  const name = fileName.trim().slice(0, 160);
  const text = content.slice(0, 100_000);
  const extension = name.toLowerCase().split(".").pop() || "unknown";
  const vertexCount = (text.match(/^\s*v(?:\s|$)/gim) || []).length;
  const faceCount = (text.match(/^\s*f(?:\s|$)/gim) || []).length;
  const facetCount = (text.match(/^\s*facet\s+normal/gim) || []).length;
  const bounds = [...text.matchAll(/\b([XYZ])\s*[-+]?\d+(?:\.\d+)?/gi)].map(match => match[1]?.toUpperCase()).filter(Boolean);
  return {
    reviewOnly: true,
    fileName: name,
    extension,
    characterCount: text.length,
    vertexCount,
    faceCount,
    facetCount,
    coordinateAxesMentioned: [...new Set(bounds)],
    status: "metadata-screen-only",
    evidenceBoundary: "No CAD validity, manifoldness, mesh quality, FEA result, manufacturing readiness, or physical validation was performed.",
  };
}

export function prepareFeaInput(input: { material: string; units: string; loadCase: string; constraints: string; meshPlan: string; acceptanceTarget: string }) {
  const values = Object.values(input).map(value => value.trim().slice(0, 600));
  if (values.some(value => !value)) return { status: "blocked-missing-input", reviewOnly: true, unresolved: Object.keys(input), physicalValidation: "not-performed" };
  return {
    status: "prepared-for-qualified-review",
    reviewOnly: true,
    material: input.material.trim().slice(0, 600),
    units: input.units.trim().slice(0, 120),
    loadCase: input.loadCase.trim().slice(0, 600),
    constraints: input.constraints.trim().slice(0, 600),
    meshPlan: input.meshPlan.trim().slice(0, 600),
    acceptanceTarget: input.acceptanceTarget.trim().slice(0, 600),
    physicalValidation: "not-performed",
    nextAction: "Qualified analyst must confirm units, boundary conditions, mesh convergence, solver settings, and acceptance criteria before running or relying on results.",
  };
}

export function reviewGcodeProgram(gcode: string, machineProfile = "unspecified") {
  const normalized = gcode.replace(/\r/g, "").slice(0, 50_000);
  const lines = normalized.split("\n");
  const commands = lines.filter(line => /^\s*[GMTFSEXYZIJKR]/i.test(line) && !/^\s*[;(]/.test(line));
  const forbiddenPatterns = [
    /\bM(?:3|4|5|6|7|8|9|30)\b/i,
    /\bG(0|1|2|3|28|29|30|31|32|92)\b/i,
  ];
  const flaggedLines = lines.reduce<number[]>((result, line, index) => {
    if (forbiddenPatterns.some(pattern => pattern.test(line))) result.push(index + 1);
    return result;
  }, []).slice(0, 100);
  return {
    reviewOnly: true,
    machineProfile: machineProfile.trim().slice(0, 120) || "unspecified",
    lineCount: lines.length,
    commandLineCount: commands.length,
    flaggedLineNumbers: flaggedLines,
    status: flaggedLines.length ? "requires-qualified-review" : "syntax-only-screen-passed",
    evidenceBoundary: "Textual screening only; no machine, material, toolpath, or physical validation was performed.",
    nextAction: flaggedLines.length ? "Have a qualified operator review the flagged lines and machine-specific envelope before any export." : "Run a machine-specific post-processor and qualified review before any export or handoff.",
  };
}

async function executeApprovedTool(agentSlug: string, userId: number, call: ToolCall) {
  const name = call.function?.name;
  if (name === "apply_dynamic_root") {
    if (!AUTHORIZED_ROOT_AGENTS.has(agentSlug.toLowerCase())) return { ok: false, error: "Tool denied: this agent is not authorized for the restricted Root-backed operation." };
    let args: Record<string, unknown> = {};
    try { args = JSON.parse(call.function?.arguments || "{}"); } catch { return { ok: false, error: "Tool denied: malformed Root operation arguments." }; }
    const required = ["machineProfile", "material", "process", "toolpathObjective", "units", "parameters"] as const;
    if (required.some(key => typeof args[key] !== "string" || !(args[key] as string).trim())) return { ok: false, error: "Tool denied: all explicit Root operation inputs are required; hidden geometry and unstated parameters are not accepted." };
    return { ok: false, tool: name, authorization: "restricted-server-side-only", status: "root_provider_unavailable", message: "No verified server-side Dynamic Root provider is installed in the recovered project. No geometry, G-code, validation result, or substitute hash was produced." };
  }
  if (name === "analyze_engineering_text") {
    let args: Record<string, unknown> = {};
    try { args = JSON.parse(call.function?.arguments || "{}"); } catch { return { ok: false, error: "Tool denied: malformed engineering-file arguments." }; }
    if (typeof args.fileName !== "string" || typeof args.content !== "string" || !args.fileName.trim() || !args.content.trim()) return { ok: false, error: "Tool denied: explicit fileName and content are required." };
    return { ok: true, tool: name, authorization: "owner-scoped-review-only", result: analyzeEngineeringText(args.fileName, args.content) };
  }
  if (name === "prepare_fea_input") {
    let args: Record<string, unknown> = {};
    try { args = JSON.parse(call.function?.arguments || "{}"); } catch { return { ok: false, error: "Tool denied: malformed FEA-input arguments." }; }
    const keys = ["material", "units", "loadCase", "constraints", "meshPlan", "acceptanceTarget"] as const;
    if (keys.some(key => typeof args[key] !== "string" || !(args[key] as string).trim())) return { ok: false, error: "Tool denied: all explicit FEA input fields are required." };
    return { ok: true, tool: name, authorization: "review-only-no-solver-access", result: prepareFeaInput({ material: args.material as string, units: args.units as string, loadCase: args.loadCase as string, constraints: args.constraints as string, meshPlan: args.meshPlan as string, acceptanceTarget: args.acceptanceTarget as string }) };
  }
  if (name === "generate_reviewable_gcode_draft") {
    let args: Record<string, unknown> = {};
    try { args = JSON.parse(call.function?.arguments || "{}"); } catch { return { ok: false, error: "Tool denied: malformed tool arguments." }; }
    const required = ["machineProfile", "material", "process", "toolpathObjective", "parameters"] as const;
    if (required.some(key => typeof args[key] !== "string" || !(args[key] as string).trim())) return { ok: false, error: "Tool denied: all explicit generation inputs are required; hidden geometry and unstated parameters are not accepted." };
    return { ok: true, tool: name, authorization: "review-only-owner-approval-required", result: generateReviewableGcodeDraft({ machineProfile: args.machineProfile as string, material: args.material as string, process: args.process as string, toolpathObjective: args.toolpathObjective as string, parameters: args.parameters as string }) };
  }
  if (name === "review_gcode_program") {
    let args: Record<string, unknown> = {};
    try {
      args = JSON.parse(call.function?.arguments || "{}");
    } catch {
      return { ok: false, error: "Tool denied: malformed tool arguments." };
    }
    const gcode = typeof args.gcode === "string" ? args.gcode.slice(0, 50_000) : "";
    if (!gcode.trim()) return { ok: false, error: "Tool denied: non-empty G-code text is required." };
    return { ok: true, tool: name, authorization: "review-only-no-machine-access", result: reviewGcodeProgram(gcode, typeof args.machineProfile === "string" ? args.machineProfile : "unspecified") };
  }
  if (name !== "get_read_only_ledger_context") {
    return { ok: false, error: "Tool denied: the requested tool is not approved for this Boardroom." };
  }
  if (!AUTHORIZED_LEDGER_AGENTS.has(agentSlug.toLowerCase())) {
    return { ok: false, error: "Tool denied: this agent is not authorized for read-only Ledger context." };
  }
  let args: Record<string, unknown> = {};
  try {
    args = JSON.parse(call.function?.arguments || "{}");
  } catch {
    return { ok: false, error: "Tool denied: malformed tool arguments." };
  }
  const query = safeQuery(args.query);
  if (!query) return { ok: false, error: "Tool denied: a non-empty Ledger validation query is required." };
  const context = await buildReadOnlyLedgerContext(userId, agentSlug, query, safeLimit(args.limit));
  return {
    ok: true,
    tool: name,
    authorization: "owner-scoped-read-only",
    evidence_status: "stored-record-projection; artifact-digest-not-recomputed",
    context,
  };
}

export async function runAgentWithApprovedTools(input: {
  agentSlug: string;
  userId: number;
  model?: string;
  maxTokens?: number;
  messages: LLMMessage[];
}) {
  let messages: ToolAwareMessage[] = [...input.messages];
  let lastResponse: ToolAwareResponse | null = null;
  for (let round = 0; round <= MAX_TOOL_ROUNDS; round += 1) {
    const request: InvokeLLMInput = {
      model: input.model,
      maxTokens: input.maxTokens,
      messages,
      tools: APPROVED_AGENT_TOOLS as unknown as unknown[],
      toolChoice: "auto",
    };
    lastResponse = await invokeLLM(request) as ToolAwareResponse;
    const message = lastResponse.choices[0]?.message;
    const toolCalls = message?.tool_calls ?? [];
    if (!toolCalls.length || round === MAX_TOOL_ROUNDS) return lastResponse;
    messages.push({ role: "assistant", content: message.content ?? "", tool_calls: toolCalls });
    for (const call of toolCalls.slice(0, 3)) {
      const result = await executeApprovedTool(input.agentSlug, input.userId, call);
      messages.push({ role: "tool", tool_call_id: call.id, content: JSON.stringify(result) });
    }
  }
  if (!lastResponse) throw new Error("Managed LLM returned no response");
  return lastResponse;
}

export function isLedgerToolAuthorized(agentSlug: string) {
  return AUTHORIZED_LEDGER_AGENTS.has(agentSlug.toLowerCase());
}

export function isRootToolAuthorized(agentSlug: string) {
  return AUTHORIZED_ROOT_AGENTS.has(agentSlug.toLowerCase());
}
