# Schedule Split Validation Gates

**Status:** Evidence-gated architecture record

The pasted directive is preserved as an owner-provided project instruction: the physical engineering baseline remains on `main`, while `experimental-crypto-pqc` remains isolated and headless. No geometry, manufacturing files, flight software, production secrets, or React presentation components may cross that boundary.

## Current repository facts

The repository currently contains two named branches. `main` points to the physical Axi Sovereign baseline. `experimental-crypto-pqc` is a separate headless branch containing `server/dynamic-root/LatticeMatrix.ts`, a reproducible measurement script, tests, a dependency lockfile, and documentation. The experimental branch removes the Dynamic Root React presentation components. These facts are repository observations, not proof of cryptographic security or production readiness.

The matrix implementation reproduces the requested deterministic parameters—phase `0.175` and bucket mapping `(2, 3, 6, 4)`—as a research test-vector generator. Its own tests measure rather than assume the output statistics. The branch documentation records that a four-symbol alphabet has a theoretical Shannon ceiling of 2 bits per symbol and that the claimed 95.11% prime density and 2.3964-bit entropy are not accepted as validation results. The generator is not a private-key generator, entropy source, LWE error sampler, or post-quantum security claim.

## Required delivery gates

| Gate | Required evidence | Status |
|---|---|---|
| Cryptology validation | Reproduce the balanced-phi sequence; independently measure density and entropy; analyze predictability, distinguishability, state recovery, and any legitimate LWE/PQC role | **Open** |
| Infrastructure implementation | Isolated branch, protected review path, dependency lock, secret scanning, reproducible CI, commit identity, test logs, and artifact hashes | **Partially evidenced**: isolated branch, lockfile, tests, and commit identity exist; protected review/CI/secret-scanning evidence is not established in this sandbox |
| Independent acceptance | Archimedes review, infrastructure/provenance review, reproducible artifacts, and written security limitations | **Open** |

## Prohibited completion claims

Until the gates above are independently accepted, the system must not describe the construction as **impenetrable**, **maximum entropy**, a **private key**, **quantum-secure**, or a qualified **LWE/PQC** construction. It may be used only as deterministic research input for measurement and load-testing experiments, with results labeled as non-security evidence.

## Boundary and next action

No merge into the physical branch is authorized by this record. The next responsible action is a cryptology review package based on the reproducible generator and measurement logs, followed by independent infrastructure and security review. The target dates in the pasted directive are planning targets, not completion evidence.

**Source classification:** owner-pasted directive and repository-observed implementation facts. This document does not authenticate claims contained in the pasted text and does not expose Dynamic Root substance or protected credentials.

_Last updated: 2026-09-23_

## Evidence references

- `experimental-crypto-pqc:server/dynamic-root/LatticeMatrix.ts`
- `experimental-crypto-pqc:server/latticeMatrix.test.ts`
- `experimental-crypto-pqc:scripts/measure-lattice-matrix.ts`
- `experimental-crypto-pqc:docs/experimental-crypto-pqc.md`
- `experimental-crypto-pqc` commit `ba072e69901b59a9f2c6e51dd132f09044354502`

## Non-claim

The existence of code, tests, a commit, or a measured statistic does not independently establish cryptographic validity, security, physical performance, manufacturing readiness, or legal status.

