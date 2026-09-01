import { invokeLLM } from "../server/_core/llm.ts";

try {
  const startedAt = new Date().toISOString();
  const response = await invokeLLM({
    model: "claude-haiku-4-5",
    maxTokens: 80,
    messages: [
      { role: "system", content: "Return a short status acknowledgement. Do not provide advice, claims, or analysis." },
      { role: "user", content: "Reply with exactly: managed probe acknowledged" },
    ],
  });
  const content = response.choices?.[0]?.message?.content;
  console.log(JSON.stringify({ status: "success", model: "claude-haiku-4-5", startedAt, contentType: typeof content, content: typeof content === "string" ? content.slice(0, 120) : null }));
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  console.log(JSON.stringify({ status: "failure", model: "claude-haiku-4-5", error: message.slice(0, 240) }));
  process.exitCode = 0;
}
