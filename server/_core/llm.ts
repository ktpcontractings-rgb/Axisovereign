import { ENV } from "./env";
export type LLMMessage = { role: "system" | "user" | "assistant" | "tool"; content: unknown };
export type InvokeLLMInput = { messages: LLMMessage[]; model?: string; maxTokens?: number; response_format?: unknown; outputSchema?: unknown; output_schema?: unknown; tools?: unknown[]; toolChoice?: unknown; thinking?: unknown; reasoning?: unknown; [key: string]: unknown };
export type LLMResponse = { choices: Array<{ message: { content: string | null } }>; [key: string]: unknown };
export async function invokeLLM(input: InvokeLLMInput): Promise<LLMResponse> {
  if (!ENV.forgeApiUrl || !ENV.forgeApiKey) throw new Error("Managed LLM service is not configured");
  const { maxTokens, toolChoice, outputSchema, output_schema, timeoutMs, ...rest } = input;
  // GPT reasoning and Gemini/Claude use different output-budget parameters.
  // Explicit raw token parameters remain authoritative for existing callers.
  const explicitBudget = input.max_tokens !== undefined || input.max_completion_tokens !== undefined;
  const budget = maxTokens === undefined || explicitBudget ? {} : /^gpt-/i.test(input.model ?? "") ? { max_completion_tokens: maxTokens } : { max_tokens: maxTokens };
  const body = { ...rest, ...budget, ...(toolChoice === undefined ? {} : { tool_choice: toolChoice }), ...(input.response_format ? {} : outputSchema || output_schema ? { response_format: { type: "json_schema", json_schema: outputSchema ?? output_schema } } : {}) };
  const response = await fetch(`${ENV.forgeApiUrl.replace(/\/$/, "")}/v1/chat/completions`, { method: "POST", headers: { authorization: `Bearer ${ENV.forgeApiKey}`, "content-type": "application/json" }, body: JSON.stringify(body), ...(typeof timeoutMs === 'number' ? { signal: AbortSignal.timeout(Math.min(Math.max(timeoutMs, 1000), 90000)) } : {}) });
  if (!response.ok) {
    let providerMessage = "";
    try {
      const payload = await response.json() as { message?: unknown };
      providerMessage = typeof payload.message === "string" ? payload.message : "";
    } catch {
      // Keep the provider response opaque when it is not JSON.
    }
    if (response.status === 412 && /usage\s+exhausted/i.test(providerMessage)) throw new Error("Managed LLM usage exhausted");
    throw new Error(`Managed LLM request failed (${response.status})`);
  }
  const result = await response.json() as LLMResponse;
  if (result.error || !Array.isArray(result.choices)) throw new Error("Managed LLM returned a service error or invalid response envelope");
  return result;
}
export async function listLLMModels(timeoutMs?: number) {
  if (!ENV.forgeApiUrl || !ENV.forgeApiKey) throw new Error("Managed LLM service is not configured");
  const response = await fetch(`${ENV.forgeApiUrl.replace(/\/$/, "")}/v1/models`, { headers: { authorization: `Bearer ${ENV.forgeApiKey}` }, ...(timeoutMs === undefined ? {} : { signal: AbortSignal.timeout(timeoutMs) }) });
  if (!response.ok) throw new Error(`Model catalog request failed (${response.status})`);
  return await response.json() as { data: Array<{ id: string; [key: string]: unknown }> };
}
