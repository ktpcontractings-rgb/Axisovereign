# Axi-Sovereign public services alignment

## Purpose

Align the existing Axi-Sovereign public surface with the fixed-scope evidence-readiness services used in current outreach. The public site will present Axi-Sovereign as an artifact-integrity and engineering-evidence-readiness service for high-consequence additive-manufacturing work.

## Implementation approach

- Keep the existing React, Vite, Express/tRPC, authentication, and managed database structure.
- Keep the existing public contact mutation and routing address.
- Replace the public homepage with a clear service-led landing page.
- Recast `/technology` as the services and intake page.
- Recast `/preview` as an illustrative review-method page with no internal agent, voice, lattice, clinical, docket, or private-project material.
- Keep authenticated Boardroom, Hive, evidence, research, and workspace routes available to the existing application without linking them from public commercial navigation.
- Add a shared public header/footer and route-level client metadata.
- Add the required public route manifest and update the HTML shell metadata.

## Design

### Design movement

- Technical editorial / industrial documentation: 0.06 probability.
- Quiet aerospace consultancy: 0.05 probability.
- Dark command-center interface: 0.04 probability.

Chosen movement: **technical editorial / industrial documentation**.

### Core principles

1. Lead with the buyer's problem: scattered technical records that are difficult to review.
2. Show concrete outputs instead of unsupported performance claims.
3. Use measured language and visible scope boundaries.
4. Keep the visual system dark, calm, and structured without command-center clutter.

### Color philosophy

Retain the existing navy foundation and green accent as a recognizable Axi-Sovereign signature. Reduce glow, animation, and diagnostic-style labels so the accent reads as a quality marker rather than a live-system status.

### Layout paradigm

Use a left-aligned editorial flow with a compact evidence-method panel beside the hero. Sections use generous whitespace, short paragraphs, and service cards rather than dashboard widgets.

### Signature elements

- A small source-to-handoff line that shows the review sequence.
- Evidence-status chips for illustrative records.
- Thin ruled dividers and restrained green verification marks.

### Interaction philosophy

Public interactions should answer a buyer's next question: what is included, how the review runs, and how to request a bounded scope. Internal controls stay behind authenticated routes and are not presented as sales features.

### Animation

Use no continuously running hero canvas or live simulation. Keep only short hover and reduced-motion-safe transitions.

### Typography system

Use the existing Inter and JetBrains Mono pairing. Use Inter for readable service copy and JetBrains Mono only for labels, evidence states, and file-type details.

### Brand essence

Axi-Sovereign turns complex additive-manufacturing records into a source-bound evidence packet that engineers, quality teams, and registered practitioners can review. Personality: exact, measured, useful.

### Brand voice

Headlines are direct and outcome-led. CTAs name the next action.

- “Make the engineering record reviewable.”
- “Request a bounded scope.”

### Wordmark and signature color

Keep the existing crown mark and AXI-SOVEREIGN wordmark. Use the existing green primary as the signature verification color, with restrained opacity and no status-blink treatment on public content.

## Project structure

- `client/src/components/PublicSiteHeader.tsx`: shared public navigation and buyer-facing CTA.
- `client/src/components/PublicSiteFooter.tsx`: shared public footer and contact boundary.
- `client/src/components/PublicPageMeta.tsx`: route-level browser metadata for public pages.
- `client/src/pages/Home.tsx`: service-led landing page.
- `client/src/pages/Technology.tsx`: service detail, intake context, and contact form.
- `client/src/pages/InvestorPreview.tsx`: illustrative review method and sample packet structure.
- `client/index.html`: crawler-visible shell title, description, and sharing metadata.
- `client/public/manus-routes.json`: source route manifest for the web project.
- `docs/axi-150001-public-messaging-and-information-architecture-plan-20261210.md`: public messaging boundary and page map.

## Boundaries

The public pages will not claim that the lattice achieved 15,000 PSI, passed FEA, completed physical testing, reached manufacturing qualification, is clinically safe or implantable, or is patent-ready. They will not state patentability, ownership, priority, USPTO acceptance, or docket status. They will not disclose private Boardroom, Hive, agent, clinical, or unresolved technical records.
