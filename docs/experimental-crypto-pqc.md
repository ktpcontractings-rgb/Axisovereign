# Experimental Crypto/PQC Branch

This branch is derived from baseline commit `bb2a54bd52b54eb7c12f337dc7317eff2619ff83` for **headless matrix generation and cryptographic load testing**.

The Dynamic Root React presentation layer has been removed from this branch:

- `client/src/components/dynamic-root/Polyhedra.tsx`
- `client/src/components/dynamic-root/Calibration.tsx`
- React Three Fiber, Drei, Three.js, and Three.js type dependencies

The protected server-side mathematical baseline remains under `server/dynamic-root/`. This branch does not claim post-quantum security, cryptographic validation, physical validation, or production readiness. Such claims require defined algorithms, threat models, test vectors, reproducible benchmarks, and qualified review.

## Balanced phi matrix generator

`server/dynamic-root/LatticeMatrix.ts` implements the requested deterministic rotation

`u_n = frac((n + 1)φ + 0.175)`

and maps its four equal-width buckets to `(2, 3, 6, 4)`. It produces a pure row-major numerical matrix for headless load testing and reports measured symbol counts, prime density, and Shannon entropy.

The four-symbol alphabet has an information-theoretic ceiling of `log2(4) = 2` bits per symbol. At 100,000 symbols the balanced rotation is expected to approach 2 bits per symbol and approximately 50% direct prime density because only two mapped symbols (`2` and `3`) are prime. Therefore, `2.3964` bits and `95.11%` prime density are not encoded as validation expectations. The output is deterministic test input—not a private key generator, entropy source, LWE error sampler, or claim of post-quantum security.
