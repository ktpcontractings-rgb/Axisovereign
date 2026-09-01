# Axi Sovereign Boardroom Voice Integration

**Status:** Implemented and locally verified on 2026-09-01  
**Provider:** ElevenLabs  
**Credential boundary:** `ELEVENLABS_API_KEY` is a protected server-side environment variable. It is not present in client code, committed source, test output, or API responses.

## Verified provider state

The protected credential authenticated successfully against `GET /v2/voices`. The account returned **34 available voices**, including **13 account-owned Axi-oriented voices**. The full non-secret metadata snapshot is preserved in `docs/elevenlabs_voice_catalog.json`.

## Activated exact mappings

Only exact mappings supported by an ElevenLabs `agent` label or an exact account-owned voice name are active. No premade voice was assigned by guesswork.

| Active Boardroom agent | ElevenLabs voice | Voice ID | Mapping basis |
|---|---|---|---|
| SIGMA | SIGMA - AXI Commander | `JmoAGDRrwEBQW7QensGJ` | ElevenLabs agent label |
| Archimedes | Archimedes - AXI Validator | `7y9VRogXap2cgSUQhjkl` | ElevenLabs agent label |
| Dr. Cassandra Voss | Cassandra Voss - AXI Strategist | `MQbmeCfRiLMF4PATt8B8` | ElevenLabs agent label |
| Dr. Elena Vasquez | Elena Vasquez - AXI Physicist | `rXvYWwe7OWq4K0QcMtGK` | ElevenLabs agent label |
| Sarah Mitchell | Sarah Mitchell - AXI Solicitor | `A8VgSUJkaaqHDh5A3XDS` | ElevenLabs agent label |
| Lattice Engineer | Lattice Engineer - AXI Structural Design | `xIqmr37wVAGATnW8N45R` | Exact account-owned voice name |
| Lattice Engineering Agent | Lattice Engineer - AXI Structural Design | `xIqmr37wVAGATnW8N45R` | Exact bounded role match |

The remaining active Boardroom profiles stay silent until the owner explicitly approves a mapping or a matching Axi voice is recovered. This prevents accidental identity substitution.

## Runtime behavior

An authenticated user can request speech for an attributed assistant message in that user’s own Boardroom session. The server retrieves the message through an ownership-checked database join, resolves the attributed active agent, enforces the approved mapping allowlist, strips transcript/Markdown display markers, limits speech input to 6,000 characters, and calls ElevenLabs. The browser receives generated audio only; it never receives the provider credential or arbitrary voice IDs.

Speech is **on demand** rather than automatic. This avoids unexpected ElevenLabs usage and prevents internal Boardroom text from being transmitted to the provider without an intentional playback request.

## Verification

The SIGMA voice generated a real short MP3 using the existing account-owned voice. The provider returned a request identifier and reported a 48-character cost. The resulting artifact is stored outside the project at `/home/ubuntu/webdev-static-assets/axi-sigma-boardroom-voice-smoke.mp3`.

Validation completed:

| Check | Result |
|---|---|
| Live ElevenLabs credential test | Passed |
| Existing voice catalog retrieval | 34 voices retrieved |
| Exact active-agent allowlist | 7 mappings |
| Anonymous route rejection | Passed |
| Cross-room message access boundary | Enforced by ownership-checked query |
| Text-length limit | 6,000 characters |
| Client credential exclusion | Passed |
| Provider-error redaction | Implemented |
| Complete Vitest suite | 44 tests passed |
| TypeScript validation | Passed |
| Production build | Passed |

## External communication boundary

This feature does not contact Siemens or any other business recipient. ElevenLabs receives message text only when an authenticated user intentionally requests speech playback for that message.
