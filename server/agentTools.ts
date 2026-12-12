import { createHash, randomUUID } from "node:crypto";
import { invokeLLM, type InvokeLLMInput, type LLMMessage, type LLMResponse } from "./_core/llm";
import { buildReadOnlyLedgerContext, completeRockyFileHandoff, createAgentCollaborationHandoff, getHiveWorkerJobByOwner, getOwnedSession, getRecoveredAgents, recordLicensingInteraction, recomputeLedgerArtifactHashes } from "./db";
import { CHIEF_SLUG, createChiefMission, requestsExternalAction } from "./autonomyChief";
import { runTdaSequenceAnalysis } from "./tda/sequenceAnalysis";
import { DynamicRootMonolith } from "./dynamic-root/dynamicRootMonolith";
import { CalibrationEngine } from "./dynamic-root/Calibration";
import { indexManagedVaultArchive, searchOwnedVaultArchive } from "./vaultArchiveSearch";
import { appendLedgerAccessAudit, consumeLedgerRateLimit } from "./ledgerCapabilities";
import { evidenceExcerpt, searchRockyDatabaseEvidence } from "./rockyEvidenceSearch";
import { searchOnlinePhones } from "./phoneRelay";
import { RockyArtifactError, reviewOwnedVaultArtifact } from "./rockyArtifactReview";
import { importPhoneArtifact, validPhoneRelativePath } from "./phoneArtifactRelay";
import { MER_APPROVED_FIELDS, readMasterEvidenceForAgent, type MerApprovedField } from "./masterEvidenceReadCapability";
import { TRPCError } from "@trpc/server";
import { assertLegacyOnly, type MatterRequestContext } from "./matterLegacyAccess";

const AUTHORIZED_LEDGER_AGENTS = new Set(["sigma", "archimedes", "sarah-mitchell", "david-thompson"]);
const AUTHORIZED_ROOT_AGENTS = new Set(["sigma", "archimedes", "lattice-engineering-agent", "lattice-engineer", "molecular-engineer", "quantum-materials-integrator", "additive-manufacturing-engineer", "fea-simulation-engineer", "computational-am-scientist", "systems-architect-mbse"]);
const AUTHORIZED_TDA_AGENTS = new Set(["molecular-engineer", "lattice-engineer", "lattice-engineering-agent", "sigma", "archimedes"]);
const AUTHORIZED_ARCHIVE_AGENTS = new Set(["research-retrieval-agent", "sigma", "archimedes", "sarah-mitchell", "david-thompson"]);
const MAX_TOOL_ROUNDS = 2;
const MAX_LICENSE_TEXT = 4_000;
const MAX_QUERY_LENGTH = 240;

/**
 * A scheduled owner Hive cycle has a durable Boardroom session, but the
 * Chairman does not need to keep the visible Boardroom page open. This is
 * not a general bypass: the existing active worker, owner scope, caller
 * identity, rate limits, and audit writes still gate every Rocky operation.
 */
async function hasOwnerHiveRelay(userId: number, session: { id: number } | null | undefined) {
  if (!session) return false;
  const worker = await getHiveWorkerJobByOwner(userId);
  return worker?.ownerId === userId && worker.status === "active" && Boolean(worker.scheduleCronTaskUid);
}

export const APPROVED_AGENT_TOOLS = [
  {
    type: "function",
    function: {
      name: "apply_dynamic_root",
      description: "Apply the protected restored Dynamic Root monolith internally to explicit engineering inputs. Returns bounded derived sequence-space point-cloud geometry, review-only non-energizing G-code, calibration metadata, and provenance without exposing the Root implementation. Parameters must include sequenceLength, xScale, yScale, zScale, and targetPsi.",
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
      name: "run_tda_sequence_analysis",
      description: "Run the owner-supplied TDA/sequence-analysis module over bounded drone, infrastructure, bridge-inspection, weld-inspection, or metal-inspection research inputs. Returns metrics and provenance only; this is not a scanner, digital-twin generator, NDE instrument, weld acceptance system, engineering Dynamic Root, flight-control system, structural validation, or physical validation.",
      parameters: {
        type: "object",
        properties: {
          workstream: { type: "string", enum: ["drone-infrastructure", "infrastructure", "drone", "bridge-inspection", "weld-inspection", "metal-inspection"] },
          surfaceResolutionMicrons: { type: "number", minimum: 0.01, maximum: 1000, description: "Measurement target to carry as metadata; 0.5 represents the requested bridge surface-inspection target and is not verified by this module." },
          n: { type: "integer", minimum: 32, maximum: 10000 },
          seed: { type: "integer", minimum: -1000000, maximum: 1000000 },
          source: { type: "string", enum: ["sin", "tan", "phi", "powered", "prime"] },
          extension: { type: "string", enum: ["phi_mult", "bitflip", "e_growth", "loop_mod", "void_abs"] },
        },
        required: ["workstream"],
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
      name: "request_agent_collaboration_handoff",
      description: "Persist an owner-scoped bounded collaboration packet for another Axi Sovereign agent. This records a proposed handoff, challenge, synthesis, escalation, or summon; it does not grant authority, expose protected material, or perform external actions.",
      parameters: {
        type: "object",
        properties: {
          toAgentSlug: { type: "string", description: "Target active agent slug." },
          collaborationType: { type: "string", enum: ["handoff", "challenge", "synthesis", "escalation", "summon"] },
          objective: { type: "string", description: "Bounded objective for the receiving agent." },
          packet: { type: "string", description: "Evidence-labeled handoff packet; never include Dynamic Root substance, credentials, or hidden system prompts." },
          sessionId: { type: "integer", minimum: 1 },
        },
        required: ["toAgentSlug", "collaborationType", "objective", "packet"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "request_rocky_file_search",
      description: "Ask Rocky to find a company file by filename keyword or explicit Vault ID (for example 540002 or vault:540002), or search filenames on a paired online phone. Persist reciprocal bounded metadata handoffs. A managed Vault hit includes documentId and nextTool request_rocky_artifact_review for actual byte hashing and bounded content. Metadata-only records do not imply retrievable files. No direct database/phone or Ledger privileges are granted.",
      parameters: {
        type: "object",
        properties: {
          keyword: { type: "string", description: "Known document title, distinctive phrase, or filename keyword; exact filename is not required. 2–160 characters." },
          source: { type: "string", enum: ["vault", "phone"] },
          reason: { type: "string", description: "Why the file is required, without credentials or protected contents." },
        },
        required: ["keyword", "source", "reason"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "request_rocky_database_research",
      description: "Ask Rocky to search owner-owned Boardroom discussion, restored agent memory, managed Vault metadata, and indexed archive entries for a specific research need. Rocky returns up to 12 short provenance-labeled leads via reciprocal internal handoffs; this does not grant the requesting agent direct database or Ledger access. For actual managed file bytes, separately request_rocky_artifact_review with a Vault ID.",
      parameters: {
        type: "object",
        properties: {
          keyword: { type: "string", description: "Specific topic, artifact title, or distinctive research term; 2–160 characters." },
          reason: { type: "string", description: "The requesting agent's internal evidence need, 5–400 characters, without secrets." },
        },
        required: ["keyword", "reason"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "queue_internal_chief_mission",
      description: "Chief of Autonomy only. Record a bounded internal research work order for the existing scheduled Hive. Returns a queued ID, never an executed result; cannot authorize external actions.",
      parameters: { type: "object", properties: {
        objective: { type: "string", description: "Specific owner-requested internal R&D objective, 20–2500 characters." },
        constraints: { type: "string", description: "Evidence and approval constraints, at most 1500 characters." },
      }, required: ["objective", "constraints"], additionalProperties: false },
    },
  },
  {
    type: "function",
    function: {
      name: "request_rocky_artifact_review",
      description: "Ask Rocky to retrieve an owner-managed Vault document by numeric ID, recompute SHA-256 from actual bytes and return a bounded PDF page or repeatable text/DOCX chunk, local STL geometry metrics, or ZIP inventory with member hashes and bounded local member reviews. ZIP contents are never executed or extracted to the filesystem; nested archives and protected contents stay withheld. These results do not establish units, design mapping, printability, FEA or performance qualification. First use file search if the ID is unknown.",
      parameters: { type: "object", properties: {
        documentId: { type: "integer", minimum: 1 },
        page: { type: "integer", minimum: 1, maximum: 1000 },
        chunk: { type: "integer", minimum: 1, maximum: 64, description: "For text or DOCX only: 1-based bounded content chunk. Repeat requests to cover a larger artifact." },
        chunkSize: { type: "integer", minimum: 600, maximum: 3500, description: "For text or DOCX only: bounded characters per returned chunk; use a smaller value when the receiving packet has a tight response budget." },
        reason: { type: "string", description: "The internal team's specific evidence need, without secrets." },
      }, required: ["documentId", "reason"], additionalProperties: false },
    },
  },
  {
    type: "function",
    function: {
      name: "retrieve_vault_artifact",
      description: "Rocky only: retrieve actual owner-managed Vault bytes server-side, recompute SHA-256, and return bounded PDF/DOCX/text excerpts (with repeatable text chunks), STL geometry metrics or ZIP member inventory/hashes with bounded local reviews. ZIP input/expanded bytes and member count are bounded; no filesystem extraction, code execution or nested expansion. No raw mesh coordinates, storage keys, URLs or raw bytes are returned. Units, design identity and qualification remain separate; historical metadata-only records cannot be retrieved.",
      parameters: { type: "object", properties: {
          documentId: { type: "integer", minimum: 1 }, page: { type: "integer", minimum: 1, maximum: 1000 }, chunk: { type: "integer", minimum: 1, maximum: 64 }, chunkSize: { type: "integer", minimum: 600, maximum: 3500 },
      }, required: ["documentId"], additionalProperties: false },
    },
  },
  {
    type: "function",
    function: {
      name: "request_rocky_phone_artifact",
      description: "Request one accessible indexed file on an online owner-paired Android phone by device ID and exact relative path returned by phone search. Rocky imports that one file (maximum 5 MB) into the private owner Vault, recomputes SHA-256 and returns a bounded content review. This does not upload the phone index or claim physical validation; older companions cannot answer.",
      parameters: { type: "object", properties: {
        deviceId: { type: "integer", minimum: 1 }, relativePath: { type: "string", maxLength: 512 },
        page: { type: "integer", minimum: 1, maximum: 1000 }, reason: { type: "string" },
      }, required: ["deviceId", "relativePath", "reason"], additionalProperties: false },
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
      name: "read_master_evidence_record",
      description: "Read exactly one owner-scoped Master Evidence Register record through the caller's domain binding. This tool is strictly read-only: agents cannot create, update, delete, or change MER status. The projection contains only approved metadata fields; cross-domain requests are denied with an internal referral.",
      parameters: {
        type: "object",
        properties: {
          recordId: { type: "integer", minimum: 1, description: "Exact Master Evidence Register record ID; no free-text search is accepted." },
          historicalOriginalRecordId: { type: "string", minLength: 1, maxLength: 128 },
          historicalClaimType: { type: "string", enum: ["current_record", "historical_import"] },
          sourceOccurredOn: { type: "string", pattern: "^20\\d{2}-\\d{2}-\\d{2}$" },
          requestedFields: { type: "array", minItems: 1, maxItems: MER_APPROVED_FIELDS.length, items: { type: "string", enum: [...MER_APPROVED_FIELDS] } },
        },
        required: ["recordId"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "recompute_ledger_artifact_hashes",
      description: "For authorized chain-of-custody agents, retrieve a bounded owner-scoped Ledger slice and recompute SHA-256 only for linked managed artifact bytes that the server can securely retrieve. Returns hashes and match status, never bytes or storage references; historical metadata-only records remain not recomputed.",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "A date such as yesterday or YYYY-MM-DD, a record/event query, or a bounded validation topic." },
          limit: { type: "integer", minimum: 1, maximum: 12 },
        },
        required: ["query"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "index_vault_archive",
      description: "Index a Chairman-owned managed Slack export already stored in the Axi-Sovereign Vault. The operation is read-only, bounded, SHA-256 checked, and stores only searchable derived message entries; it never exposes storage keys or sends data externally.",
      parameters: {
        type: "object",
        properties: {
          vaultDocumentId: { type: "integer", minimum: 1 },
        },
        required: ["vaultDocumentId"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "search_vault_archive",
      description: "Search the Chairman-owned indexed Slack archive by keyword and/or UTC date range. Returns bounded message excerpts with channel, author, timestamp, source path, and content hash; never returns storage URLs, keys, raw archive bytes, or unrelated owners’ records.",
      parameters: {
        type: "object",
        properties: {
          vaultDocumentId: { type: "integer", minimum: 1 },
          keyword: { type: "string", description: "Keyword, channel, or author search term; maximum 160 characters." },
          from: { type: "string", description: "Optional inclusive UTC ISO date/time." },
          to: { type: "string", description: "Optional inclusive UTC ISO date/time." },
          limit: { type: "integer", minimum: 1, maximum: 25 },
        },
        required: ["keyword"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "search_company_database",
      description: "For Rocky only, search bounded owner-owned Boardroom messages, historical agent memory, Vault file metadata, indexed archive entries, and Ledger evidence by keyword. Returns source references, short redacted excerpts, and carefully labeled hashes; never raw file bytes, credentials, SQL, or Dynamic Root source. Phone storage is NOT included.",
      parameters: {
        type: "object",
        properties: {
          keyword: { type: "string", description: "Two or more characters; a specific artifact name, hash fragment, claim, or research term." },
          limitPerSource: { type: "integer", minimum: 1, maximum: 5 },
        },
        required: ["keyword"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "search_phone_files",
      description: "For Rocky only, ask the owner's paired and currently active Android companion to search its LOCAL file-name index. The site holds only the short-lived query and at most 20 matching file metadata records per phone, never the full index or file contents. If offline, state that the phone cannot be searched. Results are location clues, not validation.",
      parameters: {
        type: "object",
        properties: { keyword: { type: "string", description: "Specific file-name keyword, 2–160 characters." }, deviceId: { type: "integer", minimum: 1 } },
        required: ["keyword"],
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
  {
    type: "function",
    function: {
      name: "build_licensing_diligence_brief",
      description: "Build an internal, evidence-bound licensing diligence brief from explicit inputs. Separates verified facts, source-provided claims, evidence gaps, required artifacts, and Chairman approvals. Never contacts a counterparty or represents a partnership as agreed.",
      parameters: {
        type: "object",
        properties: {
          target: { type: "string" },
          offering: { type: "string" },
          evidenceSummary: { type: "string" },
          requestedOutcome: { type: "string" },
        },
        required: ["target", "offering", "evidenceSummary", "requestedOutcome"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "plan_licensing_next_steps",
      description: "Create a staged internal licensing plan with technical, legal, security, commercial, and approval gates. It may assign work to specialists but cannot send messages or execute external actions.",
      parameters: {
        type: "object",
        properties: {
          target: { type: "string" },
          objective: { type: "string" },
          evidenceStatus: { type: "string" },
          constraints: { type: "string" },
        },
        required: ["target", "objective", "evidenceStatus", "constraints"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "route_licensing_workstream",
      description: "Route a licensing objective to specialist agents and define internal handoffs without contacting external parties or assigning authority to an agent outside its domain.",
      parameters: {
        type: "object",
        properties: {
          objective: { type: "string" },
          evidenceStatus: { type: "string" },
          constraints: { type: "string" },
        },
        required: ["objective", "evidenceStatus", "constraints"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "build_nonconfidential_data_room_index",
      description: "Build an internal index of materials suitable for a non-confidential licensing pre-screen, labeling each item by evidence status and whether counsel approval is required before disclosure.",
      parameters: {
        type: "object",
        properties: {
          materials: { type: "string", description: "One material per line with its current evidence status." },
          target: { type: "string" },
        },
        required: ["materials", "target"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "record_licensing_interaction",
      description: "Persist an owner-scoped summary of an inbound licensing response or an outbound draft for audit and follow-up. The application always records externalActionPerformed=false and never sends the communication.",
      parameters: {
        type: "object",
        properties: {
          counterparty: { type: "string" },
          direction: { type: "string", enum: ["inbound", "outbound_draft"] },
          subject: { type: "string" },
          summary: { type: "string" },
          classification: { type: "string", enum: ["interest_or_discovery", "diligence_or_confidentiality", "commercial_discussion", "unclassified_inbound", "draft_only"] },
          status: { type: "string", enum: ["received", "drafted", "chairman_review", "archived"] },
          sourceReference: { type: "string" },
        },
        required: ["counterparty", "direction", "summary", "classification", "status"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "classify_licensing_response",
      description: "Classify an explicit inbound licensing or partnership response and produce internal next actions. Never sends a reply or treats interest as an agreement.",
      parameters: {
        type: "object",
        properties: {
          responseText: { type: "string" },
          counterparty: { type: "string" },
        },
        required: ["responseText", "counterparty"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "draft_licensing_outreach",
      description: "Prepare a non-binding, non-confidential licensing outreach draft from explicit inputs. The result is draft-only, requires Chairman approval and human review, and cannot be sent, emailed, or represented as an external communication.",
      parameters: {
        type: "object",
        properties: {
          recipient: { type: "string" },
          subject: { type: "string" },
          offering: { type: "string" },
          supportedClaims: { type: "string" },
          requestedMeeting: { type: "string" },
        },
        required: ["recipient", "subject", "offering", "supportedClaims", "requestedMeeting"],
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

export type DynamicRootOperationInput = {
  machineProfile: string;
  material: string;
  process: string;
  toolpathObjective: string;
  units: string;
  parameters: string;
};

function parseDynamicRootNumericParameter(parameters: string, names: string[], fallback: number, minimum: number, maximum: number) {
  for (const name of names) {
    const match = parameters.match(new RegExp(`(?:^|[;,\\s])${name}\\s*[=:]\\s*(-?\\d+(?:\\.\\d+)?)`, "i"));
    if (!match) continue;
    const value = Number(match[1]);
    if (Number.isFinite(value)) return Math.max(minimum, Math.min(maximum, value));
  }
  return fallback;
}

export function buildDynamicRootOperationEnvelope(input: DynamicRootOperationInput) {
  const fields = Object.entries(input).map(([key, value]) => [key, value.trim().slice(0, 600)] as const);
  const normalized = Object.fromEntries(fields) as DynamicRootOperationInput;
  const missing = fields.filter(([, value]) => !value).map(([key]) => key);
  if (missing.length) {
    return {
      reviewOnly: true,
      status: "blocked-missing-input" as const,
      authorization: "restricted-server-side-only" as const,
      unresolved: missing,
      approvalRequired: true,
      derivedOutput: null,
      physicalValidation: "not-performed" as const,
    };
  }
  const inputManifestHash = createHash("sha256").update(JSON.stringify(normalized)).digest("hex");
  const sequenceLength = Math.trunc(parseDynamicRootNumericParameter(normalized.parameters, ["sequenceLength", "samples", "n"], 64, 8, 256));
  const xScale = parseDynamicRootNumericParameter(normalized.parameters, ["xScale", "x_scale"], 1, 0.000001, 1_000_000);
  const yScale = parseDynamicRootNumericParameter(normalized.parameters, ["yScale", "y_scale", "spacing"], 1, 0.000001, 1_000_000);
  const zScale = parseDynamicRootNumericParameter(normalized.parameters, ["zScale", "z_scale"], 0.01, 0.000001, 1_000_000);
  const targetPsi = parseDynamicRootNumericParameter(normalized.parameters, ["targetPsi", "target_psi"], 15_000, 1, 10_000_000);
  const rootOutput = new DynamicRootMonolith(sequenceLength).runPipeline();
  const derivedGeometry = rootOutput.pointCloud.map(([x, y, z], index) => ({
    index,
    x: Number((x * xScale).toFixed(6)),
    y: Number((y * yScale).toFixed(6)),
    z: Number((z * zScale).toFixed(6)),
  }));
  const calibration = CalibrationEngine.analyzeLatticeIntegrity(rootOutput.pointCloud, targetPsi);
  const derivedGeometryHash = createHash("sha256").update(JSON.stringify(derivedGeometry)).digest("hex");
  const gcode = [
    "; Axi-Sovereign Dynamic Root derived coordinate path",
    `; Input manifest SHA-256: ${inputManifestHash}`,
    `; Derived geometry SHA-256: ${derivedGeometryHash}`,
    `; Machine profile: ${normalized.machineProfile}`,
    `; Material: ${normalized.material}`,
    `; Process: ${normalized.process}`,
    `; Objective: ${normalized.toolpathObjective}`,
    `; Units: ${normalized.units}`,
    "; REVIEW ONLY — non-energizing coordinate path; qualified post-processing and Chairman approval required",
    "; No physical validation, manufacturing qualification, or machine compatibility is claimed",
    "G21 ; millimetre coordinate convention; confirm against declared units",
    "G90 ; absolute positioning",
    "M5 ; energy/tool output forced OFF",
    ...derivedGeometry.map(point => `G0 X${point.x.toFixed(6)} Y${point.y.toFixed(6)} Z${point.z.toFixed(6)} ; ROOT_DERIVED_${point.index}`),
    "M5 ; energy/tool output remains OFF",
    "M30 ; review-only end marker",
  ].join("\n");
  const gcodeHash = createHash("sha256").update(gcode).digest("hex");
  return {
    reviewOnly: true,
    status: "derived-output-generated-requires-qualified-review" as const,
    authorization: "restricted-server-side-only" as const,
    provider: "restored-dynamic-root-monolith",
    providerVersion: "code1-pdf-baseline-2026-09-22",
    inputManifestHash,
    provenance: {
      operation: "dynamic-root-derived-output",
      inputManifestHash,
      derivedGeometryHash,
      gcodeHash,
      rootSubstanceExposed: false,
      externalTransmission: false,
      machineExecution: false,
    },
    derivedOutput: {
      sequenceLength: rootOutput.sequenceLength,
      primeDensityPercent: Number(rootOutput.primeDensity.toFixed(6)),
      maxPersistenceHeight: Number(rootOutput.maxPersistenceHeight.toFixed(6)),
      calibration,
    },
    geometry: {
      format: "indexed-point-cloud-v1",
      units: normalized.units,
      pointCount: derivedGeometry.length,
      points: derivedGeometry,
      sha256: derivedGeometryHash,
    },
    gcode: { format: "review-only-gcode-coordinate-path-v1", content: gcode, sha256: gcodeHash },
    unresolved: ["machine-postprocessor", "machine-origin-and-travel-limits", "material-process-qualification", "scanner-or-metrology-correlation", "qualified-fea", "physical-test-validation"],
    approvalRequired: true,
    physicalValidation: "not-performed" as const,
    message: "The restored Dynamic Root ran server-side and produced bounded derived geometry plus a non-energizing review-only coordinate path. The Root implementation was not returned. Qualified engineering review, machine-specific post-processing, and physical validation remain required.",
  };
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

export function buildLicensingDiligenceBrief(input: { target: string; offering: string; evidenceSummary: string; requestedOutcome: string }) {
  const values = Object.values(input).map(value => value.trim().slice(0, MAX_LICENSE_TEXT));
  if (values.some(value => !value)) return { status: "blocked-missing-input", reviewOnly: true, unresolved: Object.keys(input), externalAction: "not-performed" };
  return {
    status: "internal-diligence-brief",
    reviewOnly: true,
    target: values[0],
    offering: values[1],
    evidenceClassification: ["verified-fact", "source-provided-claim", "hypothesis", "evidence-gap"],
    suppliedEvidence: values[2],
    requestedOutcome: values[3],
    requiredArtifacts: ["ownership and chain-of-title records", "technical evidence package", "security/confidentiality controls", "commercial model and licensing scope", "counterparty-specific diligence answers"],
    approvalGates: ["Chairman approval of claims", "counsel review of IP/confidentiality language", "technical lead review", "Chairman approval before any external transmission"],
    externalAction: "not-performed",
  };
}

export function planLicensingNextSteps(input: { target: string; objective: string; evidenceStatus: string; constraints: string }) {
  const values = Object.values(input).map(value => value.trim().slice(0, MAX_LICENSE_TEXT));
  if (values.some(value => !value)) return { status: "blocked-missing-input", reviewOnly: true, unresolved: Object.keys(input), externalAction: "not-performed" };
  return {
    status: "internal-licensing-plan",
    reviewOnly: true,
    target: values[0],
    objective: values[1],
    evidenceStatus: values[2],
    constraints: values[3],
    stages: [
      { stage: "evidence", owner: "SIGMA + Legal/Evidence", output: "claim register, source links, hash/provenance status, evidence gaps" },
      { stage: "technical", owner: "Archimedes + engineering specialists", output: "non-confidential capability brief, test plan, unresolved parameters" },
      { stage: "commercial", owner: "Commercial/Finance", output: "licensing model, pilot scope, pricing assumptions, counterparties" },
      { stage: "outreach", owner: "Chairman + counsel", output: "approved draft and recipient-specific package" },
      { stage: "follow-up", owner: "SIGMA coordinator", output: "response classification, next-task assignments, audit record" },
    ],
    prohibitions: ["no external send", "no claim of partnership or validation", "no disclosure of protected Root substance", "no commitment, pricing, or legal representation without approval"],
    externalAction: "not-performed",
  };
}

export function routeLicensingWorkstream(input: { objective: string; evidenceStatus: string; constraints: string }) {
  const values = Object.values(input).map(value => value.trim().slice(0, MAX_LICENSE_TEXT));
  if (values.some(value => !value)) return { status: "blocked-missing-input", reviewOnly: true, unresolved: Object.keys(input), externalAction: "not-performed" };
  return {
    status: "internal-specialist-routing",
    reviewOnly: true,
    objective: values[0],
    evidenceStatus: values[1],
    constraints: values[2],
    referrals: [
      { specialist: "SIGMA", responsibility: "coordinate evidence, dependencies, and final synthesis" },
      { specialist: "Archimedes", responsibility: "technical architecture, reproducibility, and engineering evidence" },
      { specialist: "Sarah Mitchell", responsibility: "IP chain, confidentiality, legal-risk triage, and document boundaries" },
      { specialist: "Finance/Commercial lead", responsibility: "licensing model, pricing assumptions, counterparties, and milestones" },
      { specialist: "Security/Operations lead", responsibility: "deployment, access controls, vendor diligence, and operational readiness" },
    ],
    handoffProtocol: ["each specialist labels facts versus claims", "unresolved dependencies become tasks", "SIGMA consolidates without upgrading evidence status", "Chairman approves any external action"],
    externalAction: "not-performed",
  };
}

export function buildNonconfidentialDataRoomIndex(input: { materials: string; target: string }) {
  const materials = input.materials.trim().slice(0, MAX_LICENSE_TEXT);
  const target = input.target.trim().slice(0, 300);
  if (!materials || !target) return { status: "blocked-missing-input", reviewOnly: true, unresolved: ["materials", "target"], externalAction: "not-performed" };
  const entries = materials.split(/\r?\n/).map(line => line.trim()).filter(Boolean).slice(0, 40).map((line, index) => ({ id: `NCDR-${String(index + 1).padStart(3, "0")}`, material: line.slice(0, 500), disclosureStatus: /secret|root|confidential|protected/i.test(line) ? "counsel-review-required" : "candidate-for-nonconfidential-summary" }));
  return { status: "internal-data-room-index", reviewOnly: true, target, entries, exclusions: ["Dynamic Root substance", "raw trade-secret geometry", "credentials", "unrecomputed hashes presented as verified", "unredacted personal or third-party confidential information"], externalAction: "not-performed" };
}

export function classifyLicensingResponse(input: { responseText: string; counterparty: string }) {
  const responseText = input.responseText.trim().slice(0, MAX_LICENSE_TEXT);
  const counterparty = input.counterparty.trim().slice(0, 300);
  if (!responseText || !counterparty) return { status: "blocked-missing-input", reviewOnly: true, unresolved: ["responseText", "counterparty"], externalAction: "not-performed" };
  const lower = responseText.toLowerCase();
  const category = /meeting|call|discuss|interest|learn more/.test(lower) ? "interest-or-discovery" : /nda|confidential|diligence|security review/.test(lower) ? "diligence-or-confidentiality" : /proposal|term|license|pricing|pilot/.test(lower) ? "commercial-discussion" : "unclassified-inbound";
  return { status: "internal-response-classification", reviewOnly: true, counterparty, category, responseText, nextActions: ["preserve the original message and metadata", "route to SIGMA and the relevant legal/technical/commercial specialists", "verify every factual assumption", "draft a response for Chairman and counsel review", "do not treat the message as agreement or authorization"], externalAction: "not-performed" };
}

export function draftLicensingOutreach(input: { recipient: string; subject: string; offering: string; supportedClaims: string; requestedMeeting: string }) {
  const values = Object.values(input).map(value => value.trim().slice(0, MAX_LICENSE_TEXT));
  if (values.some(value => !value)) return { status: "blocked-missing-input", reviewOnly: true, unresolved: Object.keys(input), draft: "", externalAction: "not-performed" };
  const [recipient, subject, offering, supportedClaims, requestedMeeting] = values;
  return {
    status: "draft-only-chairman-review-required",
    reviewOnly: true,
    recipient,
    subject,
    draft: `Dear ${recipient},\n\nAxi-Sovereign is exploring a confidential discussion regarding ${offering}. The current materials support only the following description: ${supportedClaims}. We would welcome an introductory discussion focused on a narrowly defined evaluation or pilot scope, subject to appropriate confidentiality, technical diligence, and mutually agreed terms.\n\nRequested meeting purpose: ${requestedMeeting}.\n\nThis draft is not an offer, license, partnership confirmation, technical certification, or external communication.\n\nSincerely,\nAxi-Sovereign`,
    requiredReview: ["verify recipient and channel", "confirm every factual claim", "counsel review", "Chairman approval", "record final sent version and response"],
    externalAction: "not-performed",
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

function assertAgentLegacyExecution(userId: number, ctx?: MatterRequestContext): void {
  // Omitted context preserves the explicitly non-canonical deployment baseline.
  if (ctx === undefined) return;
  assertLegacyOnly(ctx);
  if (userId !== ctx.user!.id) {
    throw new TRPCError({ code: "FORBIDDEN", message: "Agent execution user does not match the authenticated request user." });
  }
}

export async function executeApprovedTool(agentSlug: string, userId: number, call: ToolCall, sessionId?: number, ctx?: MatterRequestContext) {
  assertAgentLegacyExecution(userId, ctx);
  const name = call.function?.name;
  if (name === "apply_dynamic_root") {
    if (!AUTHORIZED_ROOT_AGENTS.has(agentSlug.toLowerCase())) return { ok: false, error: "Tool denied: this agent is not authorized for the restricted Root-backed operation." };
    let args: Record<string, unknown> = {};
    try { args = JSON.parse(call.function?.arguments || "{}"); } catch { return { ok: false, error: "Tool denied: malformed Root operation arguments." }; }
    const required = ["machineProfile", "material", "process", "toolpathObjective", "units", "parameters"] as const;
    if (required.some(key => typeof args[key] !== "string" || !(args[key] as string).trim())) return { ok: false, error: "Tool denied: all explicit Root operation inputs are required; hidden geometry and unstated parameters are not accepted." };
    const result = buildDynamicRootOperationEnvelope({
      machineProfile: args.machineProfile as string,
      material: args.material as string,
      process: args.process as string,
      toolpathObjective: args.toolpathObjective as string,
      units: args.units as string,
      parameters: args.parameters as string,
    });
    return { ok: result.status === "derived-output-generated-requires-qualified-review", tool: name, ...result };
  }
  if (name === "analyze_engineering_text") {
    let args: Record<string, unknown> = {};
    try { args = JSON.parse(call.function?.arguments || "{}"); } catch { return { ok: false, error: "Tool denied: malformed engineering-file arguments." }; }
    if (typeof args.fileName !== "string" || typeof args.content !== "string" || !args.fileName.trim() || !args.content.trim()) return { ok: false, error: "Tool denied: explicit fileName and content are required." };
    return { ok: true, tool: name, authorization: "owner-scoped-review-only", result: analyzeEngineeringText(args.fileName, args.content) };
  }
  if (name === "run_tda_sequence_analysis") {
    if (!AUTHORIZED_TDA_AGENTS.has(agentSlug.toLowerCase())) return { ok: false, error: "Tool denied: the TDA proxy is restricted to authorized materials, lattice, continuity, and chain-of-custody agents." };
    let args: Record<string, unknown> = {};
    try { args = JSON.parse(call.function?.arguments || "{}"); } catch { return { ok: false, error: "Tool denied: malformed TDA analysis arguments." }; }
    const workstreams = new Set(["drone-infrastructure", "infrastructure", "drone", "bridge-inspection", "weld-inspection", "metal-inspection"]);
    if (typeof args.workstream !== "string" || !workstreams.has(args.workstream)) return { ok: false, error: "Tool denied: a supported drone or infrastructure workstream is required." };
    try {
      return { ok: true, tool: name, authorization: "server-side-research-only", result: await runTdaSequenceAnalysis({
        workstream: args.workstream as "drone-infrastructure" | "infrastructure" | "drone" | "bridge-inspection" | "weld-inspection" | "metal-inspection",
        surfaceResolutionMicrons: args.surfaceResolutionMicrons as number | undefined,
        n: args.n as number | undefined,
        seed: args.seed as number | undefined,
        source: args.source as string | undefined,
        extension: args.extension as string | undefined,
      }) };
    } catch (error) {
      const detail = error instanceof Error ? error.message.slice(0, 180) : "TDA analyzer execution failed.";
      return { ok: false, tool: name, authorization: "server-side-research-only", status: "tda_analysis_unavailable", error: detail };
    }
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
  if (name === "build_licensing_diligence_brief") {
    let args: Record<string, unknown> = {};
    try { args = JSON.parse(call.function?.arguments || "{}"); } catch { return { ok: false, error: "Tool denied: malformed licensing-brief arguments." }; }
    const keys = ["target", "offering", "evidenceSummary", "requestedOutcome"] as const;
    if (keys.some(key => typeof args[key] !== "string" || !(args[key] as string).trim())) return { ok: false, error: "Tool denied: all licensing-brief inputs are required." };
    return { ok: true, tool: name, authorization: "internal-review-only-chairman-gated", result: buildLicensingDiligenceBrief({ target: args.target as string, offering: args.offering as string, evidenceSummary: args.evidenceSummary as string, requestedOutcome: args.requestedOutcome as string }) };
  }
  if (name === "plan_licensing_next_steps") {
    let args: Record<string, unknown> = {};
    try { args = JSON.parse(call.function?.arguments || "{}"); } catch { return { ok: false, error: "Tool denied: malformed licensing-plan arguments." }; }
    const keys = ["target", "objective", "evidenceStatus", "constraints"] as const;
    if (keys.some(key => typeof args[key] !== "string" || !(args[key] as string).trim())) return { ok: false, error: "Tool denied: all licensing-plan inputs are required." };
    return { ok: true, tool: name, authorization: "internal-orchestration-only", result: planLicensingNextSteps({ target: args.target as string, objective: args.objective as string, evidenceStatus: args.evidenceStatus as string, constraints: args.constraints as string }) };
  }
  if (name === "route_licensing_workstream") {
    let args: Record<string, unknown> = {};
    try { args = JSON.parse(call.function?.arguments || "{}"); } catch { return { ok: false, error: "Tool denied: malformed specialist-routing arguments." }; }
    const keys = ["objective", "evidenceStatus", "constraints"] as const;
    if (keys.some(key => typeof args[key] !== "string" || !(args[key] as string).trim())) return { ok: false, error: "Tool denied: all specialist-routing inputs are required." };
    return { ok: true, tool: name, authorization: "internal-routing-only", result: routeLicensingWorkstream({ objective: args.objective as string, evidenceStatus: args.evidenceStatus as string, constraints: args.constraints as string }) };
  }
  if (name === "build_nonconfidential_data_room_index") {
    let args: Record<string, unknown> = {};
    try { args = JSON.parse(call.function?.arguments || "{}"); } catch { return { ok: false, error: "Tool denied: malformed data-room arguments." }; }
    if (typeof args.materials !== "string" || typeof args.target !== "string" || !args.materials.trim() || !args.target.trim()) return { ok: false, error: "Tool denied: materials and target are required." };
    return { ok: true, tool: name, authorization: "internal-counsel-gated", result: buildNonconfidentialDataRoomIndex({ materials: args.materials, target: args.target }) };
  }
  if (name === "request_agent_collaboration_handoff") {
    let args: Record<string, unknown> = {};
    try { args = JSON.parse(call.function?.arguments || "{}"); } catch { return { ok: false, error: "Tool denied: malformed collaboration-handoff arguments." }; }
    const required = ["toAgentSlug", "collaborationType", "objective", "packet"] as const;
    if (required.some(key => typeof args[key] !== "string" || !(args[key] as string).trim())) return { ok: false, error: "Tool denied: target, type, objective, and packet are required." };
    const toAgentSlug = (args.toAgentSlug as string).trim().toLowerCase().slice(0, 64);
    if (!/^[a-z0-9-]+$/.test(toAgentSlug) || toAgentSlug === agentSlug.toLowerCase()) return { ok: false, error: "Tool denied: target must be a different valid agent slug." };
    const targetAgent = (await getRecoveredAgents()).find(agent => agent.slug === toAgentSlug && agent.status === "active");
    if (!targetAgent) return { ok: false, error: "Tool denied: target agent is not an active recovered profile." };
    const collaborationType = args.collaborationType as "handoff" | "challenge" | "synthesis" | "escalation" | "summon";
    if (!["handoff", "challenge", "synthesis", "escalation", "summon"].includes(collaborationType)) return { ok: false, error: "Tool denied: unsupported collaboration type." };
    const objective = (args.objective as string).trim().slice(0, 1000);
    const packet = (args.packet as string).trim().slice(0, 6000);
    if (/dynamic\s+root|system\s+prompt|api[_ -]?key|private[_ -]?key|secret/i.test(packet)) return { ok: false, error: "Tool denied: protected Root, prompt, credential, or secret material is not permitted in a handoff packet." };
    const sessionId = Number.isInteger(args.sessionId) ? args.sessionId as number : null;
    if (sessionId !== null && !await getOwnedSession(sessionId, userId)) return { ok: false, error: "Tool denied: session is not owned by the current Chairman." };
    const handoffHash = createHash("sha256").update(JSON.stringify({ ownerId: userId, fromAgentSlug: agentSlug, toAgentSlug, collaborationType, objective, packet })).digest("hex");
    const handoffId = await createAgentCollaborationHandoff({
      ownerId: userId,
      sessionId,
      fromAgentSlug: agentSlug.toLowerCase().slice(0, 64),
      toAgentSlug,
      collaborationType,
      objective,
      packet,
      status: "proposed",
      handoffHash,
      sourceRef: "boardroom-agent-tool",
    });
    return { ok: true, tool: name, authorization: "owner-scoped-persistent-handoff", handoffId, handoffHash, status: "proposed", authority: "none" };
  }
  if (name === "queue_internal_chief_mission") {
    if (agentSlug !== CHIEF_SLUG || userId !== 1 || !sessionId || !await getOwnedSession(sessionId, userId)) {
      return { ok: false, tool: name, error: "Only the owner-bound Chief may queue internal missions in an owned session." };
    }
    let args: Record<string, unknown>;
    try { args = JSON.parse(call.function?.arguments || "{}"); } catch { return { ok: false, tool: name, error: "Malformed mission request." }; }
    const objective = typeof args.objective === "string" ? args.objective.trim() : "";
    const constraints = typeof args.constraints === "string" ? args.constraints.trim() : "";
    if (objective.length < 20 || objective.length > 2500 || constraints.length > 1500 || requestsExternalAction(objective)) {
      return { ok: false, tool: name, error: "Use a bounded internal objective; external actions require the Chairman's separate approval." };
    }
    const job = await getHiveWorkerJobByOwner(userId);
    if (!job || job.status !== "active" || !job.scheduleCronTaskUid) return { ok: false, tool: name, error: "The scheduled Hive is inactive; no mission was queued." };
    const missionId = await createChiefMission({ ownerId: userId, workerId: job.id, sessionId, createdBy: userId, objective,
      constraints: constraints || "Internal R&D only; evidence and Chairman approval gates apply.", dedupeKey: `conversation:${sessionId}:${randomUUID()}` });
    return { ok: true, tool: name, missionId, status: "queued", executed: false, externalActionPerformed: false,
      nextExecution: "existing-hive-schedule", cronExpression: job.cronExpression };
  }
  if (name === "request_rocky_phone_artifact") {
    let args: Record<string, unknown>;
    try { args = JSON.parse(call.function?.arguments || "{}"); } catch { return { ok: false, tool: name, error: "Invalid phone artifact request." }; }
    const deviceId = args.deviceId;
    const reason = typeof args.reason === "string" ? args.reason.trim() : "";
    const page = args.page;
    let relativePath: string;
    try { relativePath = validPhoneRelativePath(args.relativePath); } catch { return { ok: false, tool: name, error: "Invalid indexed relative path." }; }
    if (!Number.isSafeInteger(deviceId) || (deviceId as number) <= 0 || reason.length < 5 || reason.length > 400 ||
        /dynamic\s+root|api[_ -]?key|private[_ -]?key|secret/i.test(reason) ||
        (page !== undefined && (!Number.isSafeInteger(page) || (page as number) < 1 || (page as number) > 1000)))
      return { ok: false, tool: name, error: "Provide a device, exact indexed path, valid page, and non-protected reason." };
    const session = Number.isSafeInteger(sessionId) && sessionId! > 0 ? await getOwnedSession(sessionId!, userId) : null;
    const caller = (await getRecoveredAgents()).find(agent => agent.slug === agentSlug && agent.status === "active");
    const persistentRelay = await hasOwnerHiveRelay(userId, session);
    if (!session || (!session.isActive && !persistentRelay) || !caller) return { ok: false, tool: name, error: "Active owner consultation or an authorized Hive relay is required." };
    const delegated = agentSlug !== "research-retrieval-agent";
    let requestHandoffId: number | null = null;
    if (delegated) {
      const packet = JSON.stringify({ deviceId, relativePath, reason, boundary: "one-online-phone-file-max-5MB" });
      requestHandoffId = await createAgentCollaborationHandoff({ ownerId: userId, sessionId: session.id,
        fromAgentSlug: agentSlug, toAgentSlug: "research-retrieval-agent", collaborationType: "handoff",
        objective: `Retrieve one indexed phone file from device ${deviceId}`, packet, status: "proposed",
        handoffHash: createHash("sha256").update(packet).digest("hex"), sourceRef: `rocky-phone-artifact-request:boardroom-session:${session.id}` });
    }
    let result: Record<string, unknown>;
    let status: "completed" | "blocked" = "blocked";
    try {
      const imported = await importPhoneArtifact(userId, deviceId as number, relativePath);
      if (imported.status === "imported" && imported.vaultDocumentId) {
        const review = await reviewOwnedVaultArtifact({ ownerId: userId, sessionId: session.id,
          agentSlug: "research-retrieval-agent", documentId: imported.vaultDocumentId, page: page as number | undefined });
        result = { ok: true, tool: name, status: "imported", vaultDocumentId: imported.vaultDocumentId, review };
        status = "completed";
      } else result = { ok: false, tool: name, status: imported.status, error: "Phone is offline, old companion cannot answer, or one-file import failed. No bytes were reviewed." };
    } catch { result = { ok: false, tool: name, status: "unavailable", error: "Phone retrieval or audit failed; no file content was released." }; }
    if (requestHandoffId !== null) {
      const responsePacket = JSON.stringify(result);
      await createAgentCollaborationHandoff({ ownerId: userId, sessionId: session.id,
        fromAgentSlug: "research-retrieval-agent", toAgentSlug: agentSlug, collaborationType: "handoff",
        objective: `Rocky one-file phone review from device ${deviceId}`, packet: responsePacket, status,
        handoffHash: createHash("sha256").update(responsePacket).digest("hex"), sourceRef: `rocky-phone-artifact-reply:request:${requestHandoffId}` });
      await completeRockyFileHandoff(userId, requestHandoffId, status);
    }
    return result;
  }
  if (name === "retrieve_vault_artifact" || name === "request_rocky_artifact_review") {
    let args: Record<string, unknown>;
    try { args = JSON.parse(call.function?.arguments || "{}"); } catch { return { ok: false, tool: name, error: "Malformed artifact review request." }; }
    const documentId = args.documentId;
    const page = args.page;
    const chunk = args.chunk;
    const chunkSize = args.chunkSize;
    const reason = typeof args.reason === "string" ? args.reason.trim() : "";
    const delegated = name === "request_rocky_artifact_review";
    if (!Number.isSafeInteger(documentId) || (documentId as number) < 1 ||
        (page !== undefined && (!Number.isSafeInteger(page) || (page as number) < 1 || (page as number) > 1000)) ||
        (chunk !== undefined && (!Number.isSafeInteger(chunk) || (chunk as number) < 1 || (chunk as number) > 64)) ||
        (chunkSize !== undefined && (!Number.isSafeInteger(chunkSize) || (chunkSize as number) < 600 || (chunkSize as number) > 3500)) ||
        (delegated && (reason.length < 5 || reason.length > 400 || /dynamic\s+root|api[_ -]?key|private[_ -]?key|secret/i.test(reason))))
      return { ok: false, tool: name, error: "Provide a valid Vault document ID, PDF page, and bounded non-protected reason." };
    const session = Number.isSafeInteger(sessionId) && sessionId! > 0 ? await getOwnedSession(sessionId!, userId) : null;
    const caller = delegated ? (await getRecoveredAgents()).find(agent => agent.slug === agentSlug && agent.status === "active") : null;
    const persistentRelay = await hasOwnerHiveRelay(userId, session);
    if (!session || ((!session.isActive && !persistentRelay)) || (delegated ? !caller || agentSlug === "research-retrieval-agent" : agentSlug !== "research-retrieval-agent"))
      return { ok: false, tool: name, error: "Only Rocky or an active agent asking Rocky within an owner consultation can inspect a Vault object." };
    let requestHandoffId: number | null = null;
    if (delegated) {
      const packet = JSON.stringify({ documentId, page: page ?? 1, chunk: chunk ?? 1, chunkSize: chunkSize ?? 3500, reason, boundary: "managed-owner-vault-bytes-only" });
      requestHandoffId = await createAgentCollaborationHandoff({ ownerId: userId, sessionId: session.id,
        fromAgentSlug: agentSlug, toAgentSlug: "research-retrieval-agent", collaborationType: "handoff",
        objective: `Inspect managed Vault artifact ${documentId}`, packet, status: "proposed",
        handoffHash: createHash("sha256").update(packet).digest("hex"), sourceRef: `rocky-artifact-request:boardroom-session:${session.id}` });
    }
    let result: Record<string, unknown>;
    let handoffStatus: "completed" | "blocked" = "blocked";
    try {
      result = { ok: true, tool: name, authorization: "owner-scoped-audited-rocky-byte-review",
        review: await reviewOwnedVaultArtifact({ ownerId: userId, sessionId: session.id, agentSlug: "research-retrieval-agent",
          documentId: documentId as number, page: page as number | undefined, chunk: chunk as number | undefined, chunkSize: chunkSize as number | undefined }) };
      handoffStatus = "completed";
    } catch (error) {
      result = { ok: false, tool: name, documentId, page: page ?? 1,
        error: error instanceof RockyArtifactError ? error.message : "Managed artifact retrieval or audit failed; no contents were released." };
    }
    if (requestHandoffId !== null) {
      const responsePacket = JSON.stringify(result);
      await createAgentCollaborationHandoff({ ownerId: userId, sessionId: session.id,
        fromAgentSlug: "research-retrieval-agent", toAgentSlug: agentSlug, collaborationType: "handoff",
        objective: `Rocky artifact review for Vault ${documentId}`, packet: responsePacket, status: handoffStatus,
        handoffHash: createHash("sha256").update(responsePacket).digest("hex"), sourceRef: `rocky-artifact-reply:request:${requestHandoffId}` });
      await completeRockyFileHandoff(userId, requestHandoffId, handoffStatus);
    }
    return result;
  }
  if (name === "request_rocky_file_search") {
    let args: Record<string, unknown>;
    try { args = JSON.parse(call.function?.arguments || "{}"); } catch { return { ok: false, tool: name, error: "Invalid Rocky request." }; }
    const keyword = typeof args.keyword === "string" ? args.keyword.trim() : "";
    const reason = typeof args.reason === "string" ? args.reason.trim() : "";
    const source = args.source;
    if (keyword.length < 2 || keyword.length > 160 || !["vault", "phone"].includes(String(source)) || !reason || reason.length > 400 ||
        /dynamic\s+root|system\s+prompt|api[_ -]?key|private[_ -]?key|secret/i.test(reason)) {
      return { ok: false, tool: name, error: "Provide a specific filename keyword, source, and non-protected reason." };
    }
    const session = Number.isSafeInteger(sessionId) && sessionId! > 0 ? await getOwnedSession(sessionId!, userId) : null;
    const caller = (await getRecoveredAgents()).find(agent => agent.slug === agentSlug && agent.status === "active");
    if (!session?.isActive || !caller || agentSlug === "research-retrieval-agent" || !consumeLedgerRateLimit(userId, agentSlug)) {
      return { ok: false, tool: name, error: "An active owner consultation and another active agent are required." };
    }
    const requestPacket = JSON.stringify({ keyword, source, reason, boundary: "filename-location-only-no-file-bytes" });
    const requestId = await createAgentCollaborationHandoff({ ownerId: userId, sessionId: session.id,
      fromAgentSlug: agentSlug, toAgentSlug: "research-retrieval-agent", collaborationType: "handoff",
      objective: `Find ${source} file matching ${keyword}`, packet: requestPacket, status: "proposed",
      handoffHash: createHash("sha256").update(requestPacket).digest("hex"), sourceRef: `rocky-file-request:boardroom-session:${session.id}` });
    const startedAt = Date.now();
    let status: "completed" | "blocked" = "blocked";
    let findings: Array<Record<string, unknown>> = [];
    let reasonCode = "unavailable";
    try {
      if (source === "phone") {
        const reply = await searchOnlinePhones(userId, keyword);
        reasonCode = reply.status;
        status = reply.status === "answered" ? "completed" : "blocked";
        findings = reply.matches.slice(0, 10).map(hit => ({ source: "paired_online_phone", device: hit.deviceName, deviceId: hit.deviceId,
          name: evidenceExcerpt(hit.name), path: evidenceExcerpt(hit.relativePath), sizeBytes: hit.sizeBytes,
          modifiedAt: hit.modifiedAt, evidenceStatus: "location-only-not-validated" }));
      } else {
        const reply = await searchRockyDatabaseEvidence(userId, keyword, 5);
        findings = reply.records.filter(record => record.source === "vault_document" || record.source === "archive_entry" || record.source === "historical_agent_memory")
          .slice(0, 10).map(record => ({ source: record.source, reference: evidenceExcerpt(record.ref),
            name: evidenceExcerpt(record.title), hashStatus: record.hashStatus,
            ...(record.source === "vault_document" ? { documentId: Number(record.ref.slice("vault:".length)),
              availability: record.availability, intakeStatus: record.intakeStatus, classification: record.classification,
              nextTool: record.availability === "managed" ? "request_rocky_artifact_review" : null } : {}),
            evidenceStatus: record.source === "vault_document" ? (record.availability === "managed" ? "managed-file-metadata-not-validated" : "metadata-only-no-managed-bytes")
              : record.source === "historical_agent_memory" ? "historical-title-lead-no-file-retrieved" : "archive-entry-not-an-underlying-file" }));
        status = findings.some(hit => hit.source === "vault_document" && hit.availability === "managed") ? "completed" : "blocked";
        reasonCode = status === "completed" ? "vault_metadata_found"
          : findings.length ? "historical-or-archive-leads-only-no-managed-file" : "no_matching_managed_file_or_historical_lead";
      }
    } catch { reasonCode = "rocky_search_unavailable"; }
    const response = { requestId, status, source, keyword, findings, reasonCode,
      evidenceBoundary: "Rocky returned only bounded managed-file metadata or historical title leads. A memory/archive title is not proof of an underlying file; no file bytes, hash validity, or engineering claim was verified." };
    const responsePacket = JSON.stringify(response);
    await createAgentCollaborationHandoff({ ownerId: userId, sessionId: session.id,
      fromAgentSlug: "research-retrieval-agent", toAgentSlug: agentSlug, collaborationType: "handoff",
      objective: `Rocky file-location reply for ${keyword}`, packet: responsePacket, status,
      handoffHash: createHash("sha256").update(responsePacket).digest("hex"), sourceRef: `rocky-file-reply:request:${requestId}` });
    await completeRockyFileHandoff(userId, requestId, status);
    await appendLedgerAccessAudit({ requestId: randomUUID(), userId, conversationId: session.id,
      agentSlug: "research-retrieval-agent", operation: "research.file.handoff.search", targetRecordId: null, targetArtifactId: null,
      decision: status === "completed" ? "allowed" : "error", reasonCode,
      retrievedCount: findings.length, latencyMs: Date.now() - startedAt });
    return { ok: status === "completed", tool: name, authorization: "owner-scoped-rocky-reciprocal-handoff", ...response };
  }
  if (name === "request_rocky_database_research") {
    let args: Record<string, unknown>;
    try { args = JSON.parse(call.function?.arguments || "{}"); } catch { return { ok: false, tool: name, error: "Malformed Rocky research request." }; }
    const keyword = typeof args.keyword === "string" ? args.keyword.trim() : "";
    const reason = typeof args.reason === "string" ? args.reason.trim() : "";
    if (keyword.length < 2 || keyword.length > 160 || reason.length < 5 || reason.length > 400 ||
        /dynamic[\s_-]*root|system\s+prompt|api[_ -]?key|private[_ -]?key|secret|-----BEGIN/i.test(`${keyword} ${reason}`))
      return { ok: false, tool: name, error: "Provide a specific research keyword and bounded non-protected reason." };
    const session = Number.isSafeInteger(sessionId) && sessionId! > 0 ? await getOwnedSession(sessionId!, userId) : null;
    const caller = (await getRecoveredAgents()).find(agent => agent.slug === agentSlug && agent.status === "active");
    const persistentRelay = await hasOwnerHiveRelay(userId, session);
    if (!session || (!session.isActive && !persistentRelay) || !caller || agentSlug === "research-retrieval-agent" ||
        !consumeLedgerRateLimit(userId, agentSlug) || !consumeLedgerRateLimit(userId, "research-retrieval-agent"))
      return { ok: false, tool: name, error: "Only another active agent in an owner consultation may ask Rocky for bounded research." };
    const requestPacket = JSON.stringify({ keyword, reason, boundary: "bounded-owner-database-leads-no-ledger-or-direct-permission" });
    const requestId = await createAgentCollaborationHandoff({ ownerId: userId, sessionId: session.id,
      fromAgentSlug: agentSlug, toAgentSlug: "research-retrieval-agent", collaborationType: "handoff",
      objective: `Find internal research evidence for ${keyword}`, packet: requestPacket, status: "proposed",
      handoffHash: createHash("sha256").update(requestPacket).digest("hex"), sourceRef: `rocky-database-request:boardroom-session:${session.id}` });
    const startedAt = Date.now();
    let findings: Array<Record<string, unknown>> = [];
    let reasonCode = "no_matching_research_record";
    try {
      const reply = await searchRockyDatabaseEvidence(userId, keyword, 3);
      findings = reply.records.filter(record =>
        ["boardroom_message", "historical_agent_memory", "vault_document", "archive_entry"].includes(record.source))
        .slice(0, 12).map(record => ({ source: record.source, reference: record.ref,
          title: record.source === "vault_document" && record.classification === "restricted"
            ? "[Restricted Vault document]" : evidenceExcerpt(record.title)?.slice(0, 160),
          excerpt: record.source === "vault_document" ? null : evidenceExcerpt(record.excerpt)?.slice(0, 350),
          hashStatus: record.hashStatus, timestamp: record.timestamp,
          evidenceStatus: record.source === "vault_document" ? "managed-metadata-byte-review-separate"
            : record.source === "historical_agent_memory" ? "historical-memory-not-artifact-proof"
              : record.source === "archive_entry" ? "derived-archive-entry-not-underlying-file" : "current-boardroom-text" }));
      reasonCode = findings.length ? "research_leads_found" : "no_matching_research_record";
    } catch { reasonCode = "rocky_database_unavailable"; }
    const status: "completed" | "blocked" = findings.length ? "completed" : "blocked";
    const response = { requestId, status, keyword, findings, reasonCode,
      evidenceBoundary: "Owner-scoped internal research leads only. Stored hashes and excerpts do not validate claims or grant Ledger permission; actual managed bytes require a separate Rocky artifact review." };
    // Fail closed: do not hand the findings to another agent if the audit receipt cannot be recorded.
    await appendLedgerAccessAudit({ requestId: randomUUID(), userId, conversationId: session.id,
      agentSlug: "research-retrieval-agent", operation: "research.database.handoff.search", targetRecordId: null, targetArtifactId: null,
      decision: reasonCode === "rocky_database_unavailable" ? "error" : "allowed", reasonCode,
      retrievedCount: findings.length, latencyMs: Date.now() - startedAt });
    const responsePacket = JSON.stringify(response);
    await createAgentCollaborationHandoff({ ownerId: userId, sessionId: session.id,
      fromAgentSlug: "research-retrieval-agent", toAgentSlug: agentSlug, collaborationType: "handoff",
      objective: `Rocky internal research reply for ${keyword}`, packet: responsePacket, status,
      handoffHash: createHash("sha256").update(responsePacket).digest("hex"), sourceRef: `rocky-database-reply:request:${requestId}` });
    await completeRockyFileHandoff(userId, requestId, status);
    return { ok: status === "completed", tool: name, authorization: "owner-scoped-rocky-reciprocal-handoff", ...response };
  }
  if (name === "record_licensing_interaction") {
    let args: Record<string, unknown> = {};
    try { args = JSON.parse(call.function?.arguments || "{}"); } catch { return { ok: false, error: "Tool denied: malformed interaction-record arguments." }; }
    const required = ["counterparty", "direction", "summary", "classification", "status"] as const;
    if (required.some(key => typeof args[key] !== "string" || !(args[key] as string).trim())) return { ok: false, error: "Tool denied: counterparty, direction, summary, classification, and status are required." };
    if (!["inbound", "outbound_draft"].includes(args.direction as string)) return { ok: false, error: "Tool denied: unsupported interaction direction." };
    if (!["interest_or_discovery", "diligence_or_confidentiality", "commercial_discussion", "unclassified_inbound", "draft_only"].includes(args.classification as string)) return { ok: false, error: "Tool denied: unsupported interaction classification." };
    if (!["received", "drafted", "chairman_review", "archived"].includes(args.status as string)) return { ok: false, error: "Tool denied: unsupported interaction status." };
    const summary = (args.summary as string).trim().slice(0, MAX_LICENSE_TEXT);
    const contentHash = createHash("sha256").update(JSON.stringify({ counterparty: args.counterparty, direction: args.direction, subject: args.subject ?? null, summary })).digest("hex");
    const interactionId = await recordLicensingInteraction({
      ownerId: userId,
      counterparty: (args.counterparty as string).trim().slice(0, 512),
      direction: args.direction as "inbound" | "outbound_draft",
      subject: typeof args.subject === "string" ? args.subject.trim().slice(0, 512) : null,
      summary,
      contentHash,
      classification: args.classification as "interest_or_discovery" | "diligence_or_confidentiality" | "commercial_discussion" | "unclassified_inbound" | "draft_only",
      status: args.status as "received" | "drafted" | "chairman_review" | "archived",
      externalActionPerformed: false,
      sourceReference: typeof args.sourceReference === "string" ? args.sourceReference.trim().slice(0, 512) : null,
      recordedBy: userId,
    });
    return { ok: true, tool: name, authorization: "owner-scoped-persistent-no-send", interactionId, contentHash, externalActionPerformed: false };
  }
  if (name === "classify_licensing_response") {
    let args: Record<string, unknown> = {};
    try { args = JSON.parse(call.function?.arguments || "{}"); } catch { return { ok: false, error: "Tool denied: malformed response-classification arguments." }; }
    if (typeof args.responseText !== "string" || typeof args.counterparty !== "string" || !args.responseText.trim() || !args.counterparty.trim()) return { ok: false, error: "Tool denied: responseText and counterparty are required." };
    return { ok: true, tool: name, authorization: "internal-review-only-no-reply", result: classifyLicensingResponse({ responseText: args.responseText, counterparty: args.counterparty }) };
  }
  if (name === "draft_licensing_outreach") {
    let args: Record<string, unknown> = {};
    try { args = JSON.parse(call.function?.arguments || "{}"); } catch { return { ok: false, error: "Tool denied: malformed outreach-draft arguments." }; }
    const keys = ["recipient", "subject", "offering", "supportedClaims", "requestedMeeting"] as const;
    if (keys.some(key => typeof args[key] !== "string" || !(args[key] as string).trim())) return { ok: false, error: "Tool denied: all outreach-draft inputs are required." };
    return { ok: true, tool: name, authorization: "draft-only-chairman-approval-required", result: draftLicensingOutreach({ recipient: args.recipient as string, subject: args.subject as string, offering: args.offering as string, supportedClaims: args.supportedClaims as string, requestedMeeting: args.requestedMeeting as string }) };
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
  if (name === "recompute_ledger_artifact_hashes") {
    if (!AUTHORIZED_LEDGER_AGENTS.has(agentSlug.toLowerCase())) return { ok: false, error: "Tool denied: this agent is not authorized for read-only Ledger recomputation." };
    let args: Record<string, unknown> = {};
    try { args = JSON.parse(call.function?.arguments || "{}"); } catch { return { ok: false, error: "Tool denied: malformed recomputation arguments." }; }
    const query = safeQuery(args.query);
    if (!query) return { ok: false, error: "Tool denied: a non-empty Ledger recomputation query is required." };
    const report = await recomputeLedgerArtifactHashes(userId, agentSlug, query, safeLimit(args.limit));
    return { ok: true, tool: name, authorization: "owner-scoped-read-only", evidence_status: "artifact-digest-recomputed-only-when-bytes-available", report };
  }
  if (name === "index_vault_archive") {
    if (!AUTHORIZED_ARCHIVE_AGENTS.has(agentSlug.toLowerCase())) return { ok: false, error: "Tool denied: this agent is not authorized to index Vault archives." };
    let args: Record<string, unknown> = {};
    try { args = JSON.parse(call.function?.arguments || "{}"); } catch { return { ok: false, error: "Tool denied: malformed Vault archive indexing arguments." }; }
    const vaultDocumentId = Number(args.vaultDocumentId);
    if (!Number.isInteger(vaultDocumentId) || vaultDocumentId < 1) return { ok: false, error: "Tool denied: a valid Vault document ID is required." };
    try {
      const result = await indexManagedVaultArchive({ ownerId: userId, vaultDocumentId });
      return { ok: true, tool: name, authorization: "owner-scoped-read-only", provenance: "derived-index-from-integrity-checked-managed-Vault-object", result };
    } catch (error) {
      return { ok: false, tool: name, authorization: "owner-scoped-read-only", error: error instanceof Error ? error.message.slice(0, 240) : "Vault archive indexing failed." };
    }
  }
  if (name === "search_vault_archive") {
    if (!AUTHORIZED_ARCHIVE_AGENTS.has(agentSlug.toLowerCase())) return { ok: false, error: "Tool denied: this agent is not authorized to search Vault archives." };
    let args: Record<string, unknown> = {};
    try { args = JSON.parse(call.function?.arguments || "{}"); } catch { return { ok: false, error: "Tool denied: malformed Vault archive search arguments." }; }
    const keyword = typeof args.keyword === "string" ? args.keyword.trim().slice(0, 160) : "";
    const vaultDocumentId = args.vaultDocumentId === undefined ? undefined : Number(args.vaultDocumentId);
    if (!keyword && !args.from && !args.to) return { ok: false, error: "Tool denied: provide a keyword or date range; unbounded archive dumps are not permitted." };
    if (vaultDocumentId !== undefined && (!Number.isInteger(vaultDocumentId) || vaultDocumentId < 1)) return { ok: false, error: "Tool denied: invalid Vault document ID." };
    const from = typeof args.from === "string" ? new Date(args.from) : undefined;
    const to = typeof args.to === "string" ? new Date(args.to) : undefined;
    if (from && Number.isNaN(from.valueOf())) return { ok: false, error: "Tool denied: invalid from date; use an ISO UTC date/time." };
    if (to && Number.isNaN(to.valueOf())) return { ok: false, error: "Tool denied: invalid to date; use an ISO UTC date/time." };
    if (from && to && from > to) return { ok: false, error: "Tool denied: from date must not be later than to date." };
    const results = await searchOwnedVaultArchive({ ownerId: userId, vaultDocumentId, keyword, from, to, limit: Math.min(Math.max(Number(args.limit) || 25, 1), 25) });
    return { ok: true, tool: name, authorization: "owner-scoped-read-only", provenance: "indexed-derived-managed-archive", results: results.map(row => ({ ...row, content: evidenceExcerpt(row.content) })) };
  }
  if (name === "search_phone_files") {
    const requestId = randomUUID();
    const session = Number.isSafeInteger(sessionId) && sessionId! > 0 ? await getOwnedSession(sessionId!, userId) : null;
    const auditBase = { requestId, userId, conversationId: session?.id ?? 0, agentSlug,
      operation: "phone.search", targetRecordId: null, targetArtifactId: null };
    const persistentRelay = await hasOwnerHiveRelay(userId, session);
    if (agentSlug !== "research-retrieval-agent" || !session || (!session.isActive && !persistentRelay) || !consumeLedgerRateLimit(userId, agentSlug)) {
      await appendLedgerAccessAudit({ ...auditBase, decision: "denied", reasonCode: "rocky_active_owner_session_required", retrievedCount: 0, latencyMs: 0 });
      return { ok: false, tool: name, error: "Phone search requires Rocky, an active owner Boardroom session, and available quota." };
    }
    const startedAt = Date.now();
    try {
      const args = JSON.parse(call.function?.arguments || "{}");
      const results = await searchOnlinePhones(userId, args.keyword, args.deviceId);
      await appendLedgerAccessAudit({ ...auditBase, decision: "allowed", reasonCode: results.status,
        retrievedCount: results.matches.length, latencyMs: Date.now() - startedAt });
      return { ok: true, tool: name, authorization: "owner-paired-online-phone-local-index", results };
    } catch {
      await appendLedgerAccessAudit({ ...auditBase, decision: "error", reasonCode: "phone_search_invalid_or_unavailable",
        retrievedCount: 0, latencyMs: Date.now() - startedAt });
      return { ok: false, tool: name, error: "Phone search could not finish; the phone may be offline or the query invalid." };
    }
  }
  if (name === "search_company_database") {
    const requestId = randomUUID();
    const session = Number.isSafeInteger(sessionId) && sessionId! > 0 ? await getOwnedSession(sessionId!, userId) : null;
    const persistentRelay = await hasOwnerHiveRelay(userId, session);
    const allowed = agentSlug === "research-retrieval-agent" && Boolean(session && (session.isActive || persistentRelay)) && consumeLedgerRateLimit(userId, agentSlug);
    const auditBase = { requestId, userId, conversationId: session?.id ?? 0, agentSlug,
      operation: "research.database.search", targetRecordId: null, targetArtifactId: null };
    if (!allowed) {
      await appendLedgerAccessAudit({ ...auditBase, decision: "denied", reasonCode: "rocky_active_owner_session_required", retrievedCount: 0, latencyMs: 0 });
      return { ok: false, tool: name, error: "Tool denied: Rocky requires an active owner Boardroom session and available search quota." };
    }
    const startedAt = Date.now();
    try {
      const args = JSON.parse(call.function?.arguments || "{}");
      const result = await searchRockyDatabaseEvidence(userId, args.keyword, args.limitPerSource);
      await appendLedgerAccessAudit({ ...auditBase, decision: "allowed", reasonCode: "owner_scoped_database_projection",
        retrievedCount: result.records.length, latencyMs: Date.now() - startedAt });
      return { ok: true, tool: name, result };
    } catch {
      await appendLedgerAccessAudit({ ...auditBase, decision: "error", reasonCode: "search_invalid_or_unavailable",
        retrievedCount: 0, latencyMs: Date.now() - startedAt });
      return { ok: false, tool: name, error: "Database search failed or the search phrase is invalid; no private database details were exposed." };
    }
  }
  if (name === "read_master_evidence_record") {
    let args: Record<string, unknown> = {};
    try { args = JSON.parse(call.function?.arguments || "{}"); } catch {
      return { ok: false, tool: name, error: "Tool denied: malformed MER read arguments." };
    }
    const requestedFields = Array.isArray(args.requestedFields) ? args.requestedFields as MerApprovedField[] : undefined;
    const recordId = Number(args.recordId);
    const result = await readMasterEvidenceForAgent(userId, agentSlug, {
      recordId,
      historicalOriginalRecordId: typeof args.historicalOriginalRecordId === "string" ? args.historicalOriginalRecordId : undefined,
      historicalClaimType: args.historicalClaimType === "current_record" || args.historicalClaimType === "historical_import" ? args.historicalClaimType : undefined,
      sourceOccurredOn: typeof args.sourceOccurredOn === "string" ? args.sourceOccurredOn : undefined,
      requestedFields,
    });
    return result.ok
      ? { ok: true, tool: name, authorization: result.authorization, writeOperation: false, result }
      : { ok: false, tool: name, error: `MER read ${result.error.toLowerCase()}: ${result.message}`, referral: result.referral, writeOperation: false };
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

export type ApprovedToolReceipt = {
  tool: string;
  callId: string;
  executed: boolean;
  ok: boolean;
  argumentsSha256: string;
  resultSha256: string;
  outcome?: "exception-completion-unknown";
};

export async function runAgentWithApprovedTools(input: {
  agentSlug: string;
  userId: number;
  sessionId?: number;
  model?: string;
  maxTokens?: number;
  messages: LLMMessage[];
  requestContext?: MatterRequestContext;
  onToolResult?: (receipt: ApprovedToolReceipt) => void | Promise<void>;
}) {
  assertAgentLegacyExecution(input.userId, input.requestContext);
  let messages: ToolAwareMessage[] = [...input.messages];
  let lastResponse: ToolAwareResponse | null = null;
  for (let round = 0; round <= MAX_TOOL_ROUNDS; round += 1) {
    const request: InvokeLLMInput = {
      model: input.model,
      maxTokens: round === MAX_TOOL_ROUNDS ? Math.max(input.maxTokens ?? 0, 2400) : input.maxTokens,
      messages,
      tools: APPROVED_AGENT_TOOLS as unknown as unknown[],
      // The last allowed round must produce a reply, not an unexecutable
      // tool request that the Boardroom mistakes for an empty response.
      toolChoice: round === MAX_TOOL_ROUNDS ? "none" : "auto",
    };
    lastResponse = await invokeLLM(request) as ToolAwareResponse;
    const message = lastResponse.choices[0]?.message;
    const toolCalls = message?.tool_calls ?? [];
    const finishReason = (lastResponse.choices[0] as unknown as { finish_reason?: string })?.finish_reason;
    if (!toolCalls.length || round === MAX_TOOL_ROUNDS) {
      if (!toolCalls.length && message?.content?.trim() && finishReason !== "length") return lastResponse;
      // Retry finalization once, with the SAME evidence-bearing transcript.
      // Never replay tool side effects or persist an empty/truncated finding.
      console.warn("[Agent reply] finalization retry", { agent: input.agentSlug, model: input.model, round, finishReason, characterCount: message?.content?.length ?? 0 });
      const finalResponse = await invokeLLM({
        model: input.model,
        maxTokens: Math.max(input.maxTokens ?? 0, 4000),
        messages: [...messages, { role: "user", content: "Provide your concise, complete answer now using the evidence already returned above. Attribute retrieval to Rocky; distinguish current results, historical claims and gaps. Do not call more tools, repeat retrieval, or claim unperformed actions. Keep the complete response under 900 words." }],
        tools: APPROVED_AGENT_TOOLS as unknown as unknown[],
        toolChoice: "none",
      }) as ToolAwareResponse;
      const finalChoice = finalResponse.choices[0];
      if (!finalChoice?.message?.content?.trim() || finalChoice.message.tool_calls?.length || (finalChoice as unknown as { finish_reason?: string }).finish_reason === "length") {
        throw new Error("Managed agent finalization failed after one evidence-preserving retry");
      }
      return finalResponse;
    }
    messages.push({ role: "assistant", content: message.content ?? "", tool_calls: toolCalls });
    for (const [index, call] of toolCalls.entries()) {
      // Every declared tool call needs a matching tool response. Limit actual
      // operations to three per round; skipped calls are explicit non-actions.
      let result: Awaited<ReturnType<typeof executeApprovedTool>>;
      try {
        result = index < 3
          ? await executeApprovedTool(input.agentSlug, input.userId, call, input.sessionId, input.requestContext)
          : { ok: false, error: "Tool not executed: per-round execution limit reached. Request this operation in a later allowed round, or report the evidence gap." };
      } catch (error) {
        await input.onToolResult?.({
          tool: call.function?.name || "unknown", callId: call.id ?? "unreported",
          executed: true, ok: false, outcome: "exception-completion-unknown",
          argumentsSha256: createHash("sha256").update(call.function?.arguments || "{}").digest("hex"),
          resultSha256: createHash("sha256").update(JSON.stringify({ outcome: "exception-completion-unknown", error: error instanceof Error ? error.message : String(error) })).digest("hex"),
        });
        throw error; // No automatic replay: the operation may already have persisted a side effect.
      }
      await input.onToolResult?.({
        tool: call.function?.name || "unknown",
        callId: call.id ?? "unreported",
        executed: index < 3,
        ok: result.ok === true,
        argumentsSha256: createHash("sha256").update(call.function?.arguments || "{}").digest("hex"),
        resultSha256: createHash("sha256").update(JSON.stringify(result)).digest("hex"),
      });
      messages.push({ role: "tool", tool_call_id: call.id, content: JSON.stringify(result) });
    }
  }
  if (!lastResponse) throw new Error("Managed LLM returned no response");
  return lastResponse;
}

export function isLedgerToolAuthorized(agentSlug: string) {
  return AUTHORIZED_LEDGER_AGENTS.has(agentSlug.toLowerCase());
}

export function isArchiveToolAuthorized(agentSlug: string) {
  return AUTHORIZED_ARCHIVE_AGENTS.has(agentSlug.toLowerCase());
}

export function isRootToolAuthorized(agentSlug: string) {
  return AUTHORIZED_ROOT_AGENTS.has(agentSlug.toLowerCase());
}

export function isTdaToolAuthorized(agentSlug: string) {
  return AUTHORIZED_TDA_AGENTS.has(agentSlug.toLowerCase());
}
