# Dynamic Root-backed engineering operation

The engineering team requires a way to apply the protected Dynamic Root to explicit manufacturing and analysis inputs without receiving the Root substance in prompts, browser state, portability exports, or ordinary tool arguments. The application therefore treats the Root as a server-side restricted capability, not as ordinary agent context.

## Operation contract

An authorized agent may request `apply_dynamic_root` with a bounded machine profile, material, process, toolpath objective, units, and explicit numeric parameters. The server must validate that all required inputs are present, reject hidden or implicit parameters, and bind the request to the owner, agent, Boardroom session, and request timestamp. The operation may return only derived outputs: an output artifact reference, output hash, normalized parameters, warnings, unresolved inputs, integrity status, and evidence classification. It must never return Root geometry, formulas, protected prompts, storage credentials, or a reconstructable Root representation.

## Fail-closed rule

The current recovered project contains policy and metadata references to Dynamic Root but no verified Root object bytes or executable Root provider. Until the owner supplies or authorizes a verified server-side provider, `apply_dynamic_root` must return `root_provider_unavailable` and must not fabricate geometry, G-code, validation results, or hashes. A successful interface without a real provider would create false engineering evidence.

## Validation boundary

A derived-output result can be marked `root-backed-derived-output` only when the provider returns a verifiable output hash and provenance envelope. It cannot be marked physically validated without qualified simulation or physical test artifacts. G-code generation remains review-only until machine-specific post-processing, qualified operator review, owner approval, and any required physical validation are recorded.

## Authorization boundary

The operation is limited to explicitly authorized engineering agents and the owner’s Boardroom session. Read-only Ledger/Vault tools remain separate. No tool may send data to Siemens, a machine controller, an external recipient, or an external model. Any future limited release of Root substance requires a separate qualified-review decision and is not implied by this interface.
