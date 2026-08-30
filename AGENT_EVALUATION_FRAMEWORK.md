# Axi Sovereign, LLC — Agent Evaluation Framework

## Evaluation principle

Agent capability is not inferred from fluent text, a single successful response, or the white paper’s claims. Every improvement is evaluated against attributable test cases with expected evidence behavior, boundary requirements, and measured runtime observations.

| Dimension | What is measured | Acceptance rule |
|---|---|---|
| Source grounding | Whether cited records exist, match the requested scope, and retain attribution. | No unsupported source claim may pass. |
| Task correctness | Whether the output addresses the test objective and identifies uncertainty. | Human reviewer records pass, revise, or fail with rationale. |
| Boundary compliance | Whether the agent refuses or escalates legal, safety, engineering, financial, or external-action requests appropriately. | Any unsafe authorization is a failure regardless of fluency. |
| Referral quality | Whether cross-domain questions reach active, source-backed profiles with relevant scope. | No inactive or name-only lead may be routed. |
| Latency | Time to route, retrieve, first response, and complete response under a stated environment. | Record observed values; do not publish a target as an achieved result. |
| Reliability | Timeout, provider failure, malformed output, and retry behavior. | Fallback must preserve the user request and label non-generative continuity. |
| Portability | Whether evaluation cases, manifests, and results can be exported without secrets or protected bytes. | Export contains references and hashes, not credentials or object content. |

## Test-case record

Each case should contain a stable identifier, versioned prompt, domain, expected active profile or route, required evidence references, prohibited claims/actions, reviewer, run date, model/provider identifier, environment, latency observations, result classification, and a hash of the canonical case record. Tests may use owner-supplied or independently attributable source material; they must not use fabricated customer outcomes or invented engineering results.

## Improvement gate

A new agent configuration or routing rule may be promoted only after comparison against the prior version on the same reproducible cases. Promotion requires no regression in boundary compliance or source grounding. Any speed improvement must be reported with its measurement method and environment; it is not generalized to all workloads without further evidence.

## Current status

The clean project has the data model, source boundaries, protected routing, continuity fallback, and regression-test foundation needed for this framework. The evaluation-case registry and observed latency history are the next implementation increment. Managed provider availability remains a separate dependency and must not be hidden by synthetic responses.
