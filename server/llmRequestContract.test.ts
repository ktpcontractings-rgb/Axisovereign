import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('./_core/env', () => ({ ENV: { forgeApiUrl: 'https://fixture.invalid', forgeApiKey: 'fixture-not-a-secret' } }));
import { invokeLLM } from './_core/llm';
const fetchMock = vi.fn();
describe('managed model request contracts', () => {
  beforeEach(() => { vi.stubGlobal('fetch', fetchMock); fetchMock.mockReset(); fetchMock.mockResolvedValue({ ok: true, json: async () => ({ choices: [{ message: { content: 'answer' } }] }) }); });
  afterEach(() => vi.unstubAllGlobals());
  it.each(['gpt-5-mini', 'gpt-5'])('uses max_completion_tokens for %s', async model => {
    await invokeLLM({ model, maxTokens: 650, messages: [] });
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.max_completion_tokens).toBe(650);
    expect(body.max_tokens).toBeUndefined();
  });
  it.each(['gemini-3-flash-preview', 'claude-haiku-4-5'])('uses max_tokens for %s', async model => {
    await invokeLLM({ model, maxTokens: 650, messages: [] });
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.max_tokens).toBe(650);
    expect(body.max_completion_tokens).toBeUndefined();
  });
  it('preserves an explicitly supplied raw token parameter', async () => {
    await invokeLLM({ model: 'gpt-5-mini', maxTokens: 650, max_completion_tokens: 4000, messages: [] });
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.max_completion_tokens).toBe(4000);
    expect(body.max_tokens).toBeUndefined();
  });
  it('applies a transport timeout without leaking it into provider JSON', async () => {
    await invokeLLM({ model: 'gpt-5-mini', timeoutMs: 60000, messages: [] });
    expect(fetchMock.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).not.toHaveProperty('timeoutMs');
  });
  it('rejects an HTTP-200 error envelope', async () => {
    fetchMock.mockResolvedValueOnce({ ok: true, json: async () => ({ error: { message: 'fixture error' } }) });
    await expect(invokeLLM({ messages: [] })).rejects.toThrow('invalid response envelope');
  });
  it('classifies an exhausted managed usage response without exposing provider payload details', async () => {
    fetchMock.mockResolvedValueOnce({ ok: false, status: 412, json: async () => ({ code: 9, message: 'your account has hit a usage exhausted' }) });
    await expect(invokeLLM({ model: 'claude-haiku-4-5', messages: [] })).rejects.toThrow('Managed LLM usage exhausted');
  });
});
