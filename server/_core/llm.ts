import { ENV } from "./env";
export type LLMMessage = { role: "system" | "user" | "assistant" | "tool"; content: unknown };
export type InvokeLLMInput = { messages: LLMMessage[]; model?: string; maxTokens?: number; response_format?: unknown; outputSchema?: unknown; output_schema?: unknown; tools?: unknown[]; toolChoice?: unknown; thinking?: unknown; reasoning?: unknown; [key: string]: unknown };
export type LLMResponse = { choices: Array<{ message: { content: string | null } }>; [key: string]: unknown };
export async function invokeLLM(input: InvokeLLMInput): Promise<LLMResponse> {
  if (!ENV.forgeApiUrl || !ENV.forgeApiKey) throw new Error("Managed LLM service is not configured");
  const { maxTokens, toolChoice, outputSchema, output_schema, ...rest } = input;
  const body = { ...rest, ...(maxTokens === undefined ? {} : { max_tokens: maxTokens }), ...(toolChoice === undefined ? {} : { tool_choice: toolChoice }), ...(input.response_format ? {} : outputSchema || output_schema ? { response_format: { type: "json_schema", json_schema: outputSchema ?? output_schema } } : {}) };
  const response = await fetch(`${ENV.forgeApiUrl.replace(/\/$/, "")}/v1/chat/completions`, { method: "POST", headers: { authorization: `Bearer ${ENV.forgeApiKey}`, "content-type": "application/json" }, body: JSON.stringify(body) });
  if (!response.ok) throw new Error(`Managed LLM request failed (${response.status})`);
  return await response.json() as LLMResponse;
}
export async function listLLMModels() {
  if (!ENV.forgeApiUrl || !ENV.forgeApiKey) throw new Error("Managed LLM service is not configured");
  const response = await fetch(`${ENV.forgeApiUrl.replace(/\/$/, "")}/v1/models`, { headers: { authorization: `Bearer ${ENV.forgeApiKey}` } });
  if (!response.ok) throw new Error(`Model catalog request failed (${response.status})`);
  return await response.json() as { data: Array<{ id: string; [key: string]: unknown }> };
}
