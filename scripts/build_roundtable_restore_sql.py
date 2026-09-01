from __future__ import annotations

import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "docs" / "recovered-roundtables" / "axi_engineering_restart_roundtable.json"
DIRECTIVE = ROOT / "docs" / "recovered-roundtables" / "axi_engineering_directorate_restart.md"
OUTPUT = ROOT / "drizzle" / "roundtable_restore_20260901.sql"
SESSION_ID = 30001
OWNER_ID = 1
MARKER = "20260901"

AGENT_IDS = {
    "lattice-engineering-agent": 390005,
    "molecular-engineer": 6,
    "dr-patricia-huang": 420025,
    "archimedes": 2,
    "sigma": 1,
}


def sql_string(value: str) -> str:
    value = value.replace("\\", "\\\\").replace("\x00", "")
    return "'" + value.replace("'", "''") + "'"


def canonical_json(value: object) -> str:
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":"))


def main() -> None:
    payload = json.loads(SOURCE.read_text(encoding="utf-8"))
    directive = DIRECTIVE.read_text(encoding="utf-8").strip()
    responses = [entry["output"] for entry in payload["results"]]
    agent_slugs = [item["agent_slug"] for item in responses]

    sprint_basis = {
        "title": "LPBF Physical Validation Staging — Siemens Integration (Internal Restart Sprint)",
        "objective": "Consolidate the five-profile internal engineering restart round and retrieve the exact geometry, LPBF machine, powder, simulation, and validation artifacts needed for human-reviewed R&D.",
        "ownerId": OWNER_ID,
        "sessionId": SESSION_ID,
        "agentSlugs": agent_slugs,
        "source": "docs/recovered-roundtables/axi_engineering_restart_roundtable.json",
    }
    sprint_hash = hashlib.sha256(canonical_json(sprint_basis).encode("utf-8")).hexdigest()
    evidence_manifest = [
        {
            "type": "recovered_internal_roundtable",
            "source": "docs/recovered-roundtables/axi_engineering_restart_roundtable.json",
            "status": "owner-supplied_generated_internal_record",
        },
        {
            "type": "internal_directive",
            "source": "docs/recovered-roundtables/axi_engineering_directorate_restart.md",
            "status": "internal_only",
        },
        {"type": "boardroom_session", "sessionId": SESSION_ID},
        {"type": "agent_slugs", "values": agent_slugs},
        {"type": "external_transmission", "value": False},
    ]
    title = sprint_basis["title"]
    hypothesis = "The recovered internal engineering roundtable can identify an evidence-backed path from owner-supplied digital work to a reproducible LPBF physical-validation program; no validation is claimed by this record."
    objective = sprint_basis["objective"]
    constraints = "Internal R&D only; no external transmission; no Dynamic Root substance, legal conclusion, physical execution, financial commitment, or unsupported performance claim is produced by this record."
    completion = "Open internal R&D work item; completion requires located artifacts, technical review, and an evidence-linked outcome. This record is not a validated engineering result."
    manifest_json = json.dumps(evidence_manifest, ensure_ascii=False, separators=(",", ":"))

    statements: list[str] = []
    statements.append(
        "INSERT INTO research_sprints (title, hypothesis, objective, constraints, evidenceManifest, "
        "researchSprintReviewState, completionStatement, accountableOwnerId, leadAgentId, sprintHash, "
        "createdBy, createdAt, updatedAt)\n"
        f"SELECT {sql_string(title)}, {sql_string(hypothesis)}, {sql_string(objective)}, "
        f"{sql_string(constraints)}, {sql_string(manifest_json)}, 'proposed', {sql_string(completion)}, "
        f"{OWNER_ID}, {AGENT_IDS['lattice-engineering-agent']}, {sql_string(sprint_hash)}, {OWNER_ID}, NOW(), NOW()\n"
        f"WHERE NOT EXISTS (SELECT 1 FROM research_sprints WHERE sprintHash = {sql_string(sprint_hash)});"
    )

    chairman_content = f"[restored-roundtable:{MARKER}][chairman]\nInternal Axi Sovereign Engineering Directorate restart directive.\n\n{directive}"
    statements.append(
        "INSERT INTO boardroom_messages (sessionId, agentId, userId, role, content, createdAt)\n"
        f"SELECT {SESSION_ID}, NULL, {OWNER_ID}, 'user', {sql_string(chairman_content)}, NOW()\n"
        f"WHERE NOT EXISTS (SELECT 1 FROM boardroom_messages WHERE sessionId = {SESSION_ID} "
        f"AND content LIKE {sql_string(f'%[restored-roundtable:{MARKER}][chairman]%')});"
    )

    system_content = (
        f"[restored-roundtable:{MARKER}][system]\nInternal roundtable restored from the attributed "
        f"five-profile engineering response record. No external transmission occurred. "
        f"Research sprint hash: {sprint_hash}."
    )
    statements.append(
        "INSERT INTO boardroom_messages (sessionId, agentId, userId, role, content, createdAt)\n"
        f"SELECT {SESSION_ID}, NULL, NULL, 'system', {sql_string(system_content)}, "
        "DATE_ADD(NOW(), INTERVAL 1 SECOND)\n"
        f"WHERE NOT EXISTS (SELECT 1 FROM boardroom_messages WHERE sessionId = {SESSION_ID} "
        f"AND content LIKE {sql_string(f'%[restored-roundtable:{MARKER}][system]%')});"
    )

    for index, response in enumerate(responses, start=2):
        slug = response["agent_slug"]
        name = response["agent_name"]
        content = (
            f"[restored-roundtable:{MARKER}][{slug}] {name}\n\n{response['response']}\n\n"
            f"Evidence requested: {response['evidence_needed']}\n"
            f"Immediate internal action: {response['recommended_next_action']}"
        )
        guard = f"%[restored-roundtable:{MARKER}][{slug}]%"
        statements.append(
            "INSERT INTO boardroom_messages (sessionId, agentId, userId, role, content, createdAt)\n"
            f"SELECT {SESSION_ID}, {AGENT_IDS[slug]}, NULL, 'assistant', {sql_string(content)}, "
            f"DATE_ADD(NOW(), INTERVAL {index} SECOND)\n"
            f"WHERE NOT EXISTS (SELECT 1 FROM boardroom_messages WHERE sessionId = {SESSION_ID} "
            f"AND content LIKE {sql_string(guard)});"
        )

    synthesis_content = (
        f"[restored-roundtable:{MARKER}][sigma-synthesis] SIGMA · internal handoff\n\n"
        "The five-profile restart round is recorded as internal planning dialogue. The shared blocker is "
        "artifact recovery: exact lattice geometry, LPBF machine and powder information, the complete "
        "nonlinear FEA package behind the owner-supplied 15,000 PSI target, and the cited baseline "
        "references. The next sprint is to locate and hash those artifacts, draft a machine-specific "
        "parameter-development matrix and staged specimen hierarchy without issuing a fixed recipe, "
        "define the physical meaning and test protocol for the target, and reconcile the results under "
        "human technical review. No performance, printability, Siemens approval, patent, revenue, or "
        "physical-test claim is established by this restored record."
    )
    statements.append(
        "INSERT INTO boardroom_messages (sessionId, agentId, userId, role, content, createdAt)\n"
        f"SELECT {SESSION_ID}, {AGENT_IDS['sigma']}, NULL, 'assistant', {sql_string(synthesis_content)}, "
        "DATE_ADD(NOW(), INTERVAL 8 SECOND)\n"
        f"WHERE NOT EXISTS (SELECT 1 FROM boardroom_messages WHERE sessionId = {SESSION_ID} "
        f"AND content LIKE {sql_string(f'%[restored-roundtable:{MARKER}][sigma-synthesis]%')});"
    )

    OUTPUT.write_text(
        "-- Generated from the owner-supplied internal roundtable record.\n"
        "-- Internal Boardroom restore only; no external transmission.\n"
        "-- Idempotent guards prevent duplicate sprint/messages on re-run.\n\n"
        + "\n\n".join(statements)
        + "\n",
        encoding="utf-8",
    )
    print(f"wrote {OUTPUT}")
    print(f"sprint_hash={sprint_hash}")
    print(f"messages={len(responses) + 3}")


if __name__ == "__main__":
    main()
