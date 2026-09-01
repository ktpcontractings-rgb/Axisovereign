from __future__ import annotations

import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "docs" / "recovered-roundtables" / "axi_engineering_restart_roundtable.json"
DIRECTIVE = ROOT / "docs" / "recovered-roundtables" / "axi_engineering_directorate_restart.md"
OUT = ROOT / "drizzle" / "roundtable_restore_queries"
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


def text_expr(value: str) -> str:
    data = value.encode("utf-8")
    chunks = [data[index:index + 900] for index in range(0, len(data), 900)]
    literals = ",\n  ".join(f"0x{chunk.hex()}" for chunk in chunks)
    if len(chunks) == 1:
        return f"CONVERT({literals} USING utf8mb4)"
    return f"CONVERT(CONCAT(\n  {literals}\n) USING utf8mb4)"


def canonical_json(value: object) -> str:
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":"))


def insert_message(agent_id: int | None, user_id: int | None, role: str, content: str, created_at: str, guard: str) -> str:
    agent_sql = "NULL" if agent_id is None else str(agent_id)
    user_sql = "NULL" if user_id is None else str(user_id)
    return (
        "INSERT INTO boardroom_messages (sessionId, agentId, userId, role, content, createdAt)\n"
        f"SELECT {SESSION_ID}, {agent_sql}, {user_sql}, '{role}',\n"
        f"{text_expr(content)}, {created_at}\n"
        f"WHERE NOT EXISTS (SELECT 1 FROM boardroom_messages WHERE sessionId = {SESSION_ID} "
        f"AND content LIKE {text_expr(guard)});"
    )


def main() -> None:
    payload = json.loads(SOURCE.read_text(encoding="utf-8"))
    directive = DIRECTIVE.read_text(encoding="utf-8").strip()
    responses = [entry["output"] for entry in payload["results"]]
    slugs = [item["agent_slug"] for item in responses]
    sprint_basis = {
        "title": "LPBF Physical Validation Staging — Siemens Integration (Internal Restart Sprint)",
        "objective": "Consolidate the five-profile internal engineering restart round and retrieve the exact geometry, LPBF machine, powder, simulation, and validation artifacts needed for human-reviewed R&D.",
        "ownerId": OWNER_ID,
        "sessionId": SESSION_ID,
        "agentSlugs": slugs,
        "source": "docs/recovered-roundtables/axi_engineering_restart_roundtable.json",
    }
    sprint_hash = hashlib.sha256(canonical_json(sprint_basis).encode("utf-8")).hexdigest()
    manifest = json.dumps([
        {"type": "recovered_internal_roundtable", "source": "docs/recovered-roundtables/axi_engineering_restart_roundtable.json", "status": "owner-supplied_generated_internal_record"},
        {"type": "internal_directive", "source": "docs/recovered-roundtables/axi_engineering_directorate_restart.md", "status": "internal_only"},
        {"type": "boardroom_session", "sessionId": SESSION_ID},
        {"type": "agent_slugs", "values": slugs},
        {"type": "external_transmission", "value": False},
    ], ensure_ascii=False, separators=(",", ":"))
    title = "LPBF Physical Validation Staging — Siemens Integration (Internal Restart Sprint)"
    hypothesis = "The recovered internal engineering roundtable can identify an evidence-backed path from owner-supplied digital work to a reproducible LPBF physical-validation program; no validation is claimed by this record."
    objective = sprint_basis["objective"]
    constraints = "Internal R&D only; no external transmission; no Dynamic Root substance, legal conclusion, physical execution, financial commitment, or unsupported performance claim is produced by this record."
    completion = "Open internal R&D work item; completion requires located artifacts, technical review, and an evidence-linked outcome. This record is not a validated engineering result."
    sprint = (
        "INSERT INTO research_sprints (title, hypothesis, objective, constraints, evidenceManifest, researchSprintReviewState, completionStatement, accountableOwnerId, leadAgentId, sprintHash, createdBy, createdAt, updatedAt)\n"
        f"SELECT {text_expr(title)}, {text_expr(hypothesis)}, {text_expr(objective)}, {text_expr(constraints)}, {text_expr(manifest)}, 'proposed', {text_expr(completion)}, {OWNER_ID}, {AGENT_IDS['lattice-engineering-agent']}, {text_expr(sprint_hash)}, {OWNER_ID}, NOW(), NOW()\n"
        f"WHERE NOT EXISTS (SELECT 1 FROM research_sprints WHERE sprintHash = {text_expr(sprint_hash)});"
    )
    queries = [sprint]
    chairman = f"[restored-roundtable:{MARKER}][chairman]\nInternal Axi Sovereign Engineering Directorate restart directive.\n\n{directive}"
    queries.append(insert_message(None, OWNER_ID, "user", chairman, "NOW()", f"%[restored-roundtable:{MARKER}][chairman]%"))
    system = f"[restored-roundtable:{MARKER}][system]\nInternal roundtable restored from the attributed five-profile engineering response record. No external transmission occurred. Research sprint hash: {sprint_hash}."
    queries.append(insert_message(None, None, "system", system, "DATE_ADD(NOW(), INTERVAL 1 SECOND)", f"%[restored-roundtable:{MARKER}][system]%"))
    for index, response in enumerate(responses, start=2):
        slug = response["agent_slug"]
        content = f"[restored-roundtable:{MARKER}][{slug}] {response['agent_name']}\n\n{response['response']}\n\nEvidence requested: {response['evidence_needed']}\nImmediate internal action: {response['recommended_next_action']}"
        queries.append(insert_message(AGENT_IDS[slug], None, "assistant", content, f"DATE_ADD(NOW(), INTERVAL {index} SECOND)", f"%[restored-roundtable:{MARKER}][{slug}]%"))
    synthesis = (
        f"[restored-roundtable:{MARKER}][sigma-synthesis] SIGMA · internal handoff\n\n"
        "The five-profile restart round is recorded as internal planning dialogue. The shared blocker is artifact recovery: exact lattice geometry, LPBF machine and powder information, the complete nonlinear FEA package behind the owner-supplied 15,000 PSI target, and the cited baseline references. The next sprint is to locate and hash those artifacts, draft a machine-specific parameter-development matrix and staged specimen hierarchy without issuing a fixed recipe, define the physical meaning and test protocol for the target, and reconcile the results under human technical review. No performance, printability, Siemens approval, patent, revenue, or physical-test claim is established by this restored record."
    )
    queries.append(insert_message(AGENT_IDS["sigma"], None, "assistant", synthesis, "DATE_ADD(NOW(), INTERVAL 8 SECOND)", f"%[restored-roundtable:{MARKER}][sigma-synthesis]%"))
    OUT.mkdir(parents=True, exist_ok=True)
    for index, query in enumerate(queries, start=1):
        (OUT / f"query_{index:02d}.sql").write_text(query + "\n", encoding="utf-8")
    print(f"wrote {len(queries)} query files to {OUT}")
    print(f"sprint_hash={sprint_hash}")


if __name__ == "__main__":
    main()
