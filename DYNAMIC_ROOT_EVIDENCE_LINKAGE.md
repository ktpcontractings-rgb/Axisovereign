# Dynamic Root Evidence Linkage Contract

## Purpose

This contract defines how evidence may be linked to a confidential Dynamic Root record without storing the secret content in general application pages, public repositories, or conversational records.

## Required artifact roles

| Artifact role | Minimum metadata | Evidence status |
|---|---|---|
| Confidential source package | Opaque identifier, encrypted-storage locator, SHA-256, owner, version, intake timestamp | Source received |
| Context of use | Defined decision or research purpose, boundaries, accountable owner, revision | Scope recorded |
| Model or method configuration | Tool/version, dependencies, parameter manifest hash, environment digest | Reproducibility record |
| Simulation record | Input hashes, solver/version, mesh, material data, boundary conditions, output hashes, convergence/uncertainty record | Simulation completed or reviewed |
| Physical-test record | Independent originator, method, equipment, material/sample identifier, measurement data hash, result file hash | Physical test received |
| Qualified review | Reviewer identity/role, scope, findings, caveats, approval or rejection, timestamp | Reviewed |
| Release authorization | Authorized decision-maker, approved audience, permitted statement, expiry/revocation state | Approved for stated release only |

## Storage and access requirements

The confidential source package must remain encrypted in controlled storage. Application pages should retain only opaque identifiers, content hashes, classification, lifecycle status, and access events. Every evidence link must preserve its source organization, submitter, timestamp, version relationship, and original checksum. A reviewed simulation or physical test does not authorize public release unless a separate release authorization exists.

## Claim gate

A Dynamic Root statement can be shown outside restricted internal records only when the statement is linked to a release authorization and the underlying evidence supports the exact wording. A public claim about performance, novelty, legal status, manufacturing, certification, safety, or commercial outcome requires separate qualified review and release approval.
