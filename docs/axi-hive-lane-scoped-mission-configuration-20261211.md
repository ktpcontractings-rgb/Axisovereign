# Axi-Sovereign lane-scoped Hive mission configuration

**Status:** Draft for implementation review

**Date:** 2026-12-11

**Purpose:** Increase useful parallel R&D work while keeping every specialist inside the technical, legal, assurance, infrastructure, or command lane supported by that agent's role.

This configuration separates lane work from cross-domain synthesis. Specialists produce independent packets inside their own domains. Department leaders reconcile packets within their departments. SIGMA coordinates the cross-domain pass and records disagreements, dependencies, and the next bounded internal action.

This document is a configuration draft. It does not change the active scheduler, worker code, database, Vault records, or mission state.

## Operating principles

1. A specialist may analyze only material within the specialist's assigned lane.
2. A specialist may identify a dependency outside the lane, but may not answer that dependency as if qualified in the other domain.
3. A lane lead owns the technical coherence of that lane's packet.
4. SIGMA may compare lane outputs, identify conflicts, and assign bounded follow-up work. SIGMA may not convert exploratory output into engineering qualification, legal clearance, safety approval, patent filing readiness, manufacturing approval, or release authorization.
5. Rocky retrieves owner-scoped source material. The Vault record and verified managed bytes are the canonical source references for generated artifacts and archived documents.
6. Lattice and drone work remain separate missions, evidence namespaces, artifact prefixes, and acceptance decisions.
7. Legal and compliance agents review legal, IP, confidentiality, contract, regulatory, export-control, and disclosure questions. They do not perform engineering calculations.
8. Engineering agents review geometry, materials, manufacturing, simulation, metrology, process, welding, robotics, and inspection questions. They do not issue legal conclusions.
9. External communication, filing, payment, fabrication, machine operation, public release, and production release remain separately authorized actions.
10. Any active agent may be summoned into a SIGMA or Boardroom session on demand. Summoning an agent does not change that agent's lane or grant authority outside it.

## Mission separation

| Mission key | Scope | Required evidence namespace | Forbidden cross-credit |
|---|---|---|---|
| `LATTICE-RND` | New-design lattice definition, geometry basis, AM planning, simulation preparation, metrology planning | `axi:lattice:<mission-id>:<run-id>` | No drone, weld, flight, legal, or commercial evidence is imported as lattice engineering evidence |
| `DRONE-WELD-RND` | Drone/UAS weld inspection, sensing, calibration, registration, defect-detection planning, and inspection evidence | `axi:drone-weld:<mission-id>:<run-id>` | No lattice, EOSPRINT, implant, or legal evidence is imported as drone inspection evidence |
| `AMIL-QRLS-LEGAL` | Patent-preparation and docket-reconciliation support for AMIL and QRLS | `axi:patent-prep:<matter-id>:<run-id>` | No technical qualification or filing conclusion is inferred from engineering packets |
| `BUSINESS-OUTREACH` | Internal commercial, licensing, outreach, and website preparation | `axi:commercial:<mission-id>:<run-id>` | No unvalidated engineering or legal claim is used as a customer promise |

A SIGMA synthesis may link these namespaces as dependencies. It may not merge them into one evidence register or treat one mission's result as acceptance evidence for another mission.

## Lane roster

### Engineering lane

**Primary lattice group:**

- `lattice-engineer` — topology, lattice definition, coordinate and boundary contracts.
- `lattice-engineering-agent` — structured lattice parameterization and geometry specification support.
- `additive-manufacturing-engineer` — metal-AM manufacturability, supports, recoater access, powder evacuation, and process prerequisites.
- `fea-simulation-engineer` — solver-input completeness, boundary conditions, mesh plans, and simulation-method review. This agent may prepare or inspect inputs but may not claim that FEA passed without an actual solver result.
- `computational-am-scientist` — process-structure-property reasoning and digital-twin planning.
- `metrology-qa-engineer` — measurement definitions, tolerances, inspection plans, and quality records.
- `molecular-engineer` — materials and chemistry analysis within the supplied evidence.
- `quantum-materials-integrator` — computational materials and quantum-materials hypotheses.
- `refractory-metallurgy-lead` — metallurgy, build integrity, and heat/material interactions.
- `dr-victor-okafor` — process engineering and process-window structure.
- `dr-aris-thorne` — process development and manufacturing process planning.
- `thermal-cfd-engineer` — thermal assumptions and computational fluid/thermal analysis.
- `systems-architect-mbse` — requirements traceability, interfaces, and system decomposition.
- `robotics-automation-engineer` — automation and machine-interface analysis when explicitly relevant.
- `structural-welding-engineer` — weld metallurgy and structural welding questions for the drone-weld mission only unless explicitly assigned to another engineering matter.
- `visual-metrology-oversight-lead` — remote visual inspection and visual-metrology planning.
- `drone-uas-specialist` — UAS, navigation, flight, sensing, and inspection architecture for the drone-weld mission.
- `electromagnetics-rf-engineer` — RF and electromagnetic sensing or communications questions.
- `stealth-materials` and `dr-lyra-chen` — computational materials hypotheses within the assigned material question.
- `cyrus-blackwell` — security controls, threat boundaries, and secure system design. Cyrus does not substitute for legal or engineering review.
- `patent-illustrator` — source-first patent figure drafting and discrepancy logging only. No patentability or filing conclusion.

The engineering lane is subdivided by mission. A lattice mission may summon the lattice, AM, materials, simulation, thermal, process, systems, and metrology groups. A drone-weld mission may summon the UAS, robotics, visual-metrology, welding, systems, RF, and metrology groups. A specialist is not assigned merely because a keyword matches if the task is outside that specialist's declared scope.

### Legal and compliance lane

- `sarah-mitchell` — senior legal counsel and primary legal reviewer.
- `robert-davis` — general counsel and risk management.
- `dr-marcus-washington` — constitutional and civil-rights questions when applicable.
- `nathan-brooks` — tax and financial compliance.
- `david-thompson` — compliance and regulatory controls.
- `legal-ops-director` — legal/IP operations and docket coordination.
- `defense-contracts-director` — defense contracts and applicable mil-spec integration.
- `defense-capture-director` — capture and proposal strategy.
- `patent-illustrator` may receive a technical drawing task, but legal agents remain the owners of legal conclusions and patent-preparation determinations.

Legal agents may review technical claims for support, wording, confidentiality, disclosure, contract, export-control, and docket implications. They may request technical evidence from engineering, but they do not invent missing technical support.

### Assurance and evidence lane

- `research-retrieval-agent` / Rocky — owner-scoped retrieval, Vault lookup, managed-byte access, hash recomputation, and source-location receipts.
- `archimedes` — cryptographic evidence, Truth Ledger, hash-chain, and provenance review.
- `cyrus-blackwell` — security and access-control review where assigned.
- `metrology-qa-engineer` — engineering measurement and QA review, not legal evidence custody.

Rocky and Archimedes may report that bytes, hashes, ownership, or custody were verified. They may not declare the engineering content true or qualified.

### Command and coordination lane

- `chief-of-autonomy` / Rowan — work-order lifecycle, assignments, leases, retries, and next-action accountability.
- Department leaders — synthesize packets within their department.
- `sigma` — cross-domain reconciliation and final internal synthesis.
- `sigma-2` — collaboration and systems-synthesis support when explicitly assigned.
- `elena-vasquez` — operations and project-management coordination.
- `dr-evelyn-reed`, `dr-zade-sterling`, `corporate-ops`, and other management agents may propose internal priorities and decisions within their roles. They do not silently override evidence gates or specialist boundaries.

## Standard cycle composition

The current eight-hour scheduler remains the base cadence until a reliable multi-phase implementation is deployed. Each cycle should contain parallel lane work rather than one generic specialist assignment.

### Phase A: source and scope binding

Rowan creates or resumes one mission-specific work order. Rocky resolves the exact owner-scoped Vault document IDs and retrieval references. The worker records the SHA-256, byte count, owner scope, and source references before assigning substantive review.

If the required bytes cannot be retrieved, the cycle records a retrieval blocker and assigns no speculative technical conclusion. The mission may still perform a bounded planning task using verified local/Vault bytes already available to the worker.

### Phase B: parallel lane packets

For a lattice cycle, assign up to four engineering specialists selected from distinct required subdomains. A normal packet should use:

1. one lattice/topology specialist;
2. one AM/process specialist;
3. one simulation or computational specialist;
4. one metrology/materials/thermal specialist selected by the objective.

For a drone-weld cycle, assign up to four specialists selected from:

1. UAS/navigation or robotics;
2. welding/metallurgy;
3. visual metrology or QA;
4. systems/RF/inspection architecture.

For a legal or patent-preparation cycle, assign legal agents together with assurance or engineering only when the task contains a defined legal-to-technical dependency. The engineering agent supplies technical facts. The legal agent evaluates legal or disclosure implications.

Every assignment must contain an exact slug, lane, department leader, evidence references, bounded question, expected packet fields, and forbidden conclusions.

### Phase C: department review

Each department leader receives only the packets assigned to that department. The leader records:

- supported observations;
- disagreements;
- missing evidence;
- referrals to another lane;
- one bounded next action;
- a lane disposition of `OPEN`, `REVISE`, or `READY_FOR_SIGMA_RECONCILIATION`.

`READY_FOR_SIGMA_RECONCILIATION` means the lane packet is internally coherent enough for comparison. It does not mean engineering qualification, legal approval, or release readiness.

### Phase D: SIGMA cross-domain pass

SIGMA receives the department packets, the source manifest, Vault retrieval references, and tool receipts. SIGMA must preserve the lane boundaries and produce:

- agreements across lanes;
- contradictions across lanes;
- dependencies that require another lane;
- evidence status for each material statement;
- named owners for the next actions;
- a bounded next-cycle work order;
- a final status of `CONTINUE`, `OPEN`, `BLOCKED`, or `REVIEW_REQUIRED`.

SIGMA may summon any active agent to a follow-up session. A summon must state the reason, lane, exact question, expected output, and source references. Summoning remains an internal coordination action.

## Assignment and referral rules

The scheduler and Chief must reject an assignment when any of the following is true:

- the specialist slug is not active;
- the specialist's declared division or specialty does not match the task lane;
- the task asks a legal agent to perform engineering analysis;
- the task asks an engineering agent to issue legal clearance;
- the task asks an assurance agent to certify engineering content;
- the task mixes lattice and drone outputs without separate mission IDs and evidence references;
- the task asks for an external action, fabrication, machine operation, filing, or release;
- the task lacks owner-scoped source references for a source-dependent review;
- the task's required output is outside the assigned agent's authority.

A referral is required when a packet identifies an out-of-lane dependency. The referring specialist records the question and the evidence needed. The receiving specialist returns a separate packet. The originating specialist does not answer the referred question on the receiving specialist's behalf.

## Required packet schema

Every specialist packet should include:

```json
{
  "missionKey": "LATTICE-RND",
  "missionId": "owner-scoped mission id",
  "runId": "worker run hash or id",
  "lane": "engineering",
  "subdomain": "lattice-topology",
  "agentSlug": "lattice-engineer",
  "departmentLeader": "engineering leader slug",
  "sourceReferences": [
    {"type": "vault", "documentId": 123, "retrievalReference": "vault:123", "sha256": "..."}
  ],
  "observations": [],
  "calculationsOrMethods": [],
  "uncertainties": [],
  "referrals": [],
  "forbiddenConclusionsPreserved": [],
  "nextBoundedAction": "",
  "disposition": "OPEN"
}
```

The packet must distinguish a verified byte/hash check from a verified engineering result. A successful preparation receipt is not a solver result. A planning value is not a measured value. A source-backed legal review is not a legal filing or professional opinion unless separately performed by an appropriately authorized professional.

## Utilization target

The target is not to activate every agent on every cycle. The target is to use the right agents in parallel for the active mission.

For each eight-hour cycle:

- one lattice or drone mission is selected as the primary technical mission;
- four specialists work in parallel inside that mission's engineering sublanes;
- the relevant department leader reviews those packets;
- one assurance or retrieval packet is added when source custody is a dependency;
- SIGMA performs the cross-domain reconciliation;
- legal and commercial agents are summoned only when the work order contains a legal, disclosure, contract, regulatory, or commercial question;
- the next bounded internal action is queued automatically when no review gate is reached.

This creates up to three meaningful cycles per day under the current schedule. It uses multiple agents per cycle without asking unrelated specialists to perform work outside their lanes.

## Acceptance criteria for implementation

The configuration is ready to implement when the runtime can demonstrate all of the following in focused tests:

1. A lattice mission assigns only approved lattice engineering subdomains and preserves the `LATTICE-RND` namespace.
2. A drone-weld mission assigns only approved UAS, welding, metrology, robotics, systems, or related engineering subdomains and preserves the `DRONE-WELD-RND` namespace.
3. A legal mission assigns legal/compliance agents for legal questions and rejects engineering conclusions from legal packets.
4. Multiple specialists execute concurrently within one lane and their packets retain exact agent slugs and source references.
5. Department leaders receive only their department's packets.
6. SIGMA receives all department outputs, preserves disagreements, and creates referrals instead of silently answering out-of-lane questions.
7. Any active agent can be summoned on demand with a lane, reason, question, and source references.
8. Vault document IDs, retrieval references, SHA-256 hashes, and byte counts remain attached to source-dependent packets.
9. Missing Vault bytes cause an explicit retrieval blocker rather than repeated unsupported claims.
10. Scheduled execution records specialist count, lane count, leader reports, SIGMA status, referrals, blockers, and the next action.
11. No test or runtime path claims FEA, physical testing, qualification, clinical safety, patent filing readiness, manufacturing qualification, or release without the separate required evidence and authorization.

## Current implementation gap

The current worker has the basic specialist-to-leader-to-SIGMA structure, but scheduled callbacks intentionally skip department leaders and SIGMA under the two-minute platform execution limit. The current scheduler also uses a maximum of four specialist assignments and the latest observed mission used one specialist. Implementing this draft requires a bounded two-phase or persisted continuation design so specialist packets are stored first, department leaders review them in a later callback, and SIGMA reconciles the leader packets after that. The existing single callback must not be stretched until it times out.
