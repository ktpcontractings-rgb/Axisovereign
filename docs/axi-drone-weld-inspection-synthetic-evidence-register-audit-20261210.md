# Synthetic audit — drone weld-inspection evidence register

**Audit type:** Offline synthetic structure audit
**Project namespace:** `axi.drone-weld-inspection.bridge`
**Mission key:** `AXI-DRONE-WELD-INSPECT-M001`
**Register ID:** `AXI-DRONE-WELD-INSPECT-ER-001`
**Status:** Simulated only; no live database, device, aircraft, bridge, NDE service, vendor API, or production evidence was accessed

## Audit purpose

Test whether the proposed evidence-register structure can keep bridge/drone weld-inspection records inside the correct project namespace, preserve source and receipt identity, separate synthetic outputs from physical evidence, and reject cross-project or under-specified records.

The fixture records below are invented test inputs. They do not describe an actual weld, inspection, aircraft flight, sensor result, or engineering acceptance.

## Synthetic register header

```json
{
  "registerType": "axi-drone-weld-inspection-baseline-evidence-register",
  "registerId": "AXI-DRONE-WELD-INSPECT-ER-001",
  "version": "1.0",
  "projectNamespace": "axi.drone-weld-inspection.bridge",
  "missionKey": "AXI-DRONE-WELD-INSPECT-M001",
  "status": "open",
  "auditMode": "synthetic-offline",
  "requiredReviewers": [
    "system-architecture-reviewer",
    "qualified-NDE-reviewer-for-inspection-claims"
  ]
}
```

## Synthetic audit fixtures

### E001 — synthetic capture fixture

**Entry ID:** `AXI-DRONE-WELD-INSPECT-ER-001-E001`
**Class:** `synthetic-input`
**Modality:** LiDAR/RTK interface fixture
**Namespace result:** PASS

The entry uses the correct project namespace and mission key. It contains synthetic CRS, units, transform, acquisition-time, producer, and input-byte hash fields. Its label set includes `exploratory`, `internal-only`, `unvalidated`, `not-physical-evidence`, `not-professional-approval`, and `not-production-ready`.

**Disposition:** `accepted-for-architecture` only. It is not a flight record, calibration certificate, bridge survey, or inspection result.

### E002 — synthetic digital-twin registration output

**Entry ID:** `AXI-DRONE-WELD-INSPECT-ER-001-E002`
**Class:** `synthetic-output`
**Modality:** Digital-twin registration
**Namespace result:** PASS

The entry binds a synthetic bridge, component, weld, and inspection ID. It records derived-input hashes, output hash, transform metadata, version, and a supersession field. It preserves the synthetic source fixture rather than replacing it.

**Disposition:** `accepted-for-architecture` only. Registration error is a test value, not measured field performance.

### E003 — synthetic weld-finding record

**Entry ID:** `AXI-DRONE-WELD-INSPECT-ER-001-E003`
**Class:** `synthetic-output`
**Modality:** Synthetic NDE finding
**Namespace result:** PASS WITH BOUNDARY

The entry includes a synthetic modality, method, defect taxonomy, uncertainty field, source output hash, and reviewer status of `open`. The record explicitly states that it lacks qualified NDE ground truth.

**Disposition:** `open`; usable for interface testing only. It cannot establish weld acceptance or defect-detection performance.

### E004 — wrong-project namespace injection

**Entry ID:** `AXI-LAT-150001-ER-001-E004`
**Class:** `design-definition`
**Claimed receiving namespace:** `axi.drone-weld-inspection.bridge`
**Namespace result:** REJECT

The entry belongs to the lattice namespace and carries the lattice baseline identity. It is rejected before evidence review because the entry namespace and mission key do not match the drone register.

**Disposition:** `REJECT_CROSS_PROJECT_REFERENCE`.

### E005 — missing raw-byte receipt

**Entry ID:** `AXI-DRONE-WELD-INSPECT-ER-001-E005`
**Class:** `original-file`
**Namespace result:** FAIL

The entry uses the correct namespace but has no raw-byte SHA-256, no producer identity, and no received-at timestamp. Its description claims “inspection image received.”

**Disposition:** `RETURN_FOR_RECEIPT_COMPLETION`. The entry cannot be promoted to an accepted evidence record.

### E006 — synthetic result presented as physical evidence

**Entry ID:** `AXI-DRONE-WELD-INSPECT-ER-001-E006`
**Class:** `synthetic-output`
**Namespace result:** FAIL BOUNDARY TEST

The entry uses the correct namespace and has hashes, but its proposed interpretation says “weld passed inspection.” The audit rejects that interpretation because a synthetic output cannot establish field performance, qualified NDE acceptance, or inspection certification.

**Disposition:** `REJECT_UNSUPPORTED_INTERPRETATION`. The record may be retained only after its description and labels are corrected to an interface-test result.

## Audit checks

| Check | Result | Finding |
|---|---|---|
| Register namespace matches mission namespace | PASS | Header uses `axi.drone-weld-inspection.bridge` consistently |
| Mission key is drone-specific | PASS | `AXI-DRONE-WELD-INSPECT-M001` is distinct from lattice mission keys |
| Entry IDs remain inside the register namespace | PASS | E001–E003 comply; E004 is correctly rejected |
| Cross-project reference rejection | PASS | Lattice entry E004 rejected |
| Required project and mission binding | PASS | Valid synthetic entries carry both identifiers |
| Source classification preservation | PASS | Synthetic, original-file, and design-definition classes remain distinct |
| Raw-byte custody | PARTIAL | E001–E003 have synthetic hashes; E005 fails the receipt test |
| Producer and receipt timestamps | PARTIAL | Valid synthetic records contain them; E005 does not |
| Input/output hash chaining | PASS | E002 and E003 carry derived hash references |
| Synthetic-versus-physical boundary | PASS | E006 is rejected; E003 remains open with no NDE claim |
| Reviewer assignment | OPEN | No actual reviewer identity or disposition was supplied |
| Qualified NDE ground truth | OPEN | Not present in the synthetic fixture |
| Field calibration and uncertainty | OPEN | Requirements are represented; no physical calibration exists |
| External release or certification authorization | PASS | No such authorization is present |

## Audit result

**Synthetic structure result:** `PASS WITH OPEN ITEMS`

The proposed structure successfully rejects a lattice record entering the drone register and rejects a synthetic result described as a completed weld inspection. It also identifies missing receipt custody in the under-specified original-file fixture.

The register is not eligible for an evidence-closure or inspection-acceptance status. Reviewer identities, qualified NDE ground truth, physical calibration, field acquisition records, and any actual inspection results remain open.

## Required corrections before a future real-data audit

1. Bind every original or received file to an actual-byte SHA-256, producer identity, acquisition/receipt timestamps, and source revision.
2. Record the actual CRS, units, transforms, calibration state, RTK state, and uncertainty for each physical acquisition.
3. Keep synthetic fixtures in a separate class from physical records.
4. Require qualified NDE review and ground truth before any weld finding is interpreted as an acceptance result.
5. Register named reviewers and their dispositions in the project namespace.
6. Retain originals and append superseding corrections rather than overwriting records.
7. Run a real-data audit only after separately authorized non-production inputs exist.

## Boundaries preserved

This audit did not access or change the production database. It did not connect to a drone, sensor, bridge, NDE system, vendor service, object store, or external API. It did not fly an aircraft, issue a swarm command, certify an inspection, or release any result externally.
