# Experimental Crypto/PQC Branch

This branch is derived from baseline commit `bb2a54bd52b54eb7c12f337dc7317eff2619ff83` for **headless matrix generation and cryptographic load testing**.

The Dynamic Root React presentation layer has been removed from this branch:

- `client/src/components/dynamic-root/Polyhedra.tsx`
- `client/src/components/dynamic-root/Calibration.tsx`
- React Three Fiber, Drei, Three.js, and Three.js type dependencies

The protected server-side mathematical baseline remains under `server/dynamic-root/`. This branch does not claim post-quantum security, cryptographic validation, physical validation, or production readiness. Such claims require defined algorithms, threat models, test vectors, reproducible benchmarks, and qualified review.
