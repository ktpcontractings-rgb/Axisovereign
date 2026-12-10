# Axi-Sovereign public services alignment

## Public services landing page

- Present Axi-Sovereign as an artifact-integrity and engineering-evidence-readiness service for advanced additive manufacturing.
- Lead with a clear buyer outcome and use concrete service outputs.
- Provide four fixed-scope service paths: artifact-integrity triage, design-to-process lineage review, validation-readiness packet, and practitioner handoff packet.
- Provide a clear engagement sequence from scope definition through reviewer-ready handoff.
- Keep public navigation limited to services, method, contact, and client login.

## Public claim boundary

- Do not claim that the lattice achieved 15,000 PSI.
- Do not claim that FEA passed, physical testing occurred, or manufacturing was qualified.
- Do not claim clinical safety, implantability, patentability, ownership, priority, filing readiness, USPTO acceptance, or cured QRLS/AMIL status.
- Keep Boardroom, Hive, private docket, agent, voice, clinical, and unresolved lattice material out of public commercial pages.
- State that the service is not certification, an engineering sign-off, a patent opinion, manufacturing qualification, or a clinical assessment.

## Public route and metadata hygiene

- Recast `/technology` as the services and intake page.
- Recast `/preview` as an illustrative evidence-review method page.
- Add shared public header/footer and route-level page metadata.
- Add and maintain `client/public/manus-routes.json`.
- Preserve the existing contact mutation, auth route, production database wiring, private routes, secrets, and DNS.

## Validation

- Run TypeScript checks and the production build.
- Run git diff whitespace checks.
- Inspect the final diff for unsupported performance, patent, clinical, and qualification claims.
- Verify that no outreach is sent and no external communication is performed.
