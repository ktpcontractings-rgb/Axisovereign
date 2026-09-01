import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { invokeLLM } from "../server/_core/llm";
import { RECOVERED_AGENT_PROFILE_LOOKUP } from "../shared/axi";

const model = "claude-haiku-4-5";
const prompt = "In exactly two concise sentences, explain why a SHA-256 hash establishes artifact identity and integrity rather than technical validity, then name one internal evidence-review action. Do not claim a physical test, external communication, or Dynamic Root disclosure.";
const sigma = RECOVERED_AGENT_PROFILE_LOOKUP.sigma;
if (!sigma) throw new Error("SIGMA source-backed profile is unavailable");

const startedAt = new Date();
const started = performance.now();
const response = await invokeLLM({
  model,
  maxTokens: 180,
  messages: [
    { role: "system", content: sigma.instruction },
    { role: "user", content: prompt },
  ],
});
const completedAt = new Date();
const latencyMs = Math.round(performance.now() - started);
const content = response.choices[0]?.message?.content;
if (typeof content !== "string" || !content.trim()) throw new Error("Managed model returned no response content");

const record = {
  validationType: "fresh_nonsensitive_managed_agent_response",
  profile: { slug: sigma.slug, name: sigma.name },
  model,
  providerPath: "BUILT_IN_FORGE_API_URL/v1/chat/completions",
  startedAt: startedAt.toISOString(),
  completedAt: completedAt.toISOString(),
  latencyMs,
  prompt,
  response: content.trim(),
  responseSha256: createHash("sha256").update(content.trim()).digest("hex"),
  generatedResponseObserved: true,
  externalActionPerformed: false,
  boardroomRecordCreated: false,
};

await mkdir("docs/validation", { recursive: true });
await writeFile("docs/validation/managed-boardroom-response-2026-09-01.json", JSON.stringify(record, null, 2));
console.log(JSON.stringify({ model, latencyMs, responseSha256: record.responseSha256, generatedResponseObserved: true }));
