# Experimental PQC Validation Package v1

**Classification:** INTERNAL-ONLY  
**Author:** Manus AI  
**Status:** Evidence-gated; no acceptance, security approval, or execution result is conveyed.

This package separates an experimental **PQC/cryptology evidence track** from any lattice/materials or physical-engineering track. It contains a concise static-evidence assessment and a machine-readable acceptance checklist in `validation-gaps.json`. It includes neither raw project source nor any key, seed, secret, generated output, measurement log, signature, test execution result, or approval. The current register snapshot is routing metadata only: it identifies three crypto candidates, includes two pending-review records, and omits one under a restricted/withdrawn/physical-file guard. It is explicitly owner-scoped and non-exhaustive; it neither accepts all three candidates nor establishes artifact integrity.

## Current cryptology evidence

The inspected static projection identifies a `balanced_phi_source` with phase **0.175**, bucket mapping **[2, 3, 6, 4]**, and a claimed 100,000-symbol projection. Its listed counts are 24,999 for 2, 25,000 for 3, 25,000 for 4, and 25,001 for 6. On that stated four-symbol distribution, the project records **49.999%** prime density and **1.999999999422922 bits/symbol** Shannon entropy, with a 2-bit ceiling. These are **static code projections and test expectations**, not an execution performed for this package and not an independently reproduced measurement.

The 49.999% number is internally consistent with ordinary primality classification for the displayed mapping: 2 and 3 are prime and account for 49,999 of the 100,000 symbols. The larger **95.11% prime-density** claim is not accepted. Likewise, **2.3964 bits/symbol** is not accepted for this stated output alphabet: an alphabet of four possible symbols cannot exceed \(\log_2 4 = 2\) bits of Shannon entropy per symbol. Near-uniform symbol frequencies can support the roughly 2-bit distributional calculation; they do not establish unpredictability, independence, min-entropy, entropy conditioning, secrecy, resistance to state recovery, or suitability as a cryptographic random source.

The projection itself labels its status research-input-only, its cryptographic qualification not established, its security claims prohibited pending independent review, and its physical validation not performed. The permitted inspected files do not include an executable deterministic-phi generator or an independent measurement log. Therefore, the phrase “deterministic phi source” is a **source claim requiring reproduction**, not a fact newly verified by this report. Any future assessment must document initialization, input domain, numerical precision, phase evolution, rounding and bucket boundaries, symbol mapping, state-recovery model, and the exact population over which primality is calculated.

The source declares owner agent `archimedes`, branch `experimental-crypto-pqc`, and commit `ba072e69901b59a9f2c6e51dd132f09044354502`. Treat all three as **source-provided provenance claims, not newly verified provenance**. This package does not authenticate a remote, signer, branch-to-commit ref, tree, build environment, CI run, protected-review control, or secret-scanning result. The infrastructure reviewer must independently establish those facts before the revision can serve as reproducible evidence.

## HKDF and seed boundary

The inspected educational harness implements Extract as HMAC-SHA-256 over salt and input keying material, then Expand as the chained HMAC construction using `T(n-1) || info || counter`. It rejects output length above 255 times the SHA-256 digest size. Those choices match the core RFC 5869 construction: Extract yields `PRK = HMAC-Hash(salt, IKM)` and Expand uses one-octet counters with output length no larger than `255 * HashLen`. [1] The package makes **no conformance finding** because no test was run.

A required independent test must compare Extract and Expand against RFC 5869 Appendix A SHA-256 vectors, including the published basic-case PRK and 42-octet OKM. [1] It must also cover empty-salt behavior, application-info/domain-separation encoding, boundary output lengths, and rejection over the RFC limit. Passing those tests would establish only implementation conformance for those inputs. It would not validate the deterministic source as an entropy source or establish protocol security.

The harness default is a fixed 32-byte **public test vector**. It is appropriate only for reproducible test data and must never be treated as a private key, production seed, or confidential audit material. Although the harness exposes a fresh-random-seed option, this package did not exercise it and makes no claim about OS CSPRNG quality, seed handling, permissions, logs, persistence, or destruction. A future live audit needs infrastructure-reviewed entropy provenance and a non-secret audit identifier or fingerprint; it must not deposit raw seed or secret material in this package.

## Toy LWE/Kannan evidence and PQC boundary

The harness describes itself as an educational toy LWE/Kannan-embedding audit, not a PQC implementation or security proof. Its static defaults are `n=64`, `m=128`, `q=3329`, embedding scale 1, and a 193-dimensional embedding. Matrix elements are derived by rejection sampling of 16-bit words modulo `q`. Secret and error values use a two-bit mapped centered-binomial-style sampler on support {-1, 0, +1}; the source mapping gives probabilities 1/4, 1/2, and 1/4 respectively. Those source properties still need independently logged distribution testing, including predeclared sample size, acceptance bounds, rejection behavior, and comparison to the target protocol’s actual sampler.

The code builds a Kannan embedding and defines recovery narrowly: a reduced-basis row must have the required embedding coordinate, match the planted secret exactly, and yield a bounded centered residual. That is a useful toy-instance predicate, but there is **no result in this package**. It cannot support a statement that a secret was recovered, that recovery failed, that any parameter is hard, or that a real scheme is secure. Any authorized future run must retain environment and dependency hashes, public parameter record, seed-handling record, elapsed time, candidate count, and outcome without disclosing the seed or planted secret.

The inspected implementation imports and invokes **LLL only**. There is no BKZ import, configuration, invocation, output, or comparison. Accordingly, all reduction evidence is LLL-only and BKZ evidence is absent. A future BKZ study is a separate item: it needs code review, explicit block-size and stopping policy, dependency/version capture, seed policy, independently reproducible runs, and separately reported outcomes. Neither LLL nor BKZ experiments provide a general security proof.

FIPS 203 standardizes ML-KEM, a key-encapsulation mechanism with ML-KEM-512, ML-KEM-768, and ML-KEM-1024 parameter sets. Its security discussion is tied to the Module Learning with Errors problem. [2] Matching a modulus, using HKDF, manipulating lattices, or running a toy LWE embedding is **not** ML-KEM implementation or FIPS 203 conformance. No claim may label this construction quantum-secure, impenetrable, maximum-entropy, a private key, or a qualified LWE/PQC construction until independent cryptographic review addresses the actual algorithm, interfaces, parameterization, side channels, security assumptions, and deployment scope.

## Acceptance and separation

`validation-gaps.json` is the controlling structured checklist. **@archimedes** is the primary reviewer target for deterministic-source reproduction, entropy/prime-density calculations, HKDF-vector behavior, sampler analysis, Kannan predicate review, and any separately proposed BKZ protocol. **Infrastructure** is the primary reviewer target for revision provenance, protected review/CI/dependency/secret-scanning evidence, secure live-seed controls, artifact retention, and PQC-versus-materials separation. An independent cryptography reviewer must approve any ML-KEM or PQC designation. Each remains open until the stated evidence is independently reviewed and recorded in a dated written approval.

No lattice/materials, geometry, manufacturing, Dynamic Root, flight, or physical-validation evidence was read, copied, or relied on. Such material belongs in a separately scoped package and cannot be cross-credited toward PQC acceptance. The source schedule’s no-merge and non-security limitations remain in force.

**References**

[1]: https://www.rfc-editor.org/rfc/rfc5869.html "RFC 5869 HMAC-based Extract-and-Expand Key Derivation Function"

[2]: https://csrc.nist.gov/pubs/fips/203/final "FIPS 203 Module-Lattice-Based Key-Encapsulation Mechanism Standard"
