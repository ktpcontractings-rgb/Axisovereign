import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('./_core/llm', () => ({ invokeLLM: vi.fn() }));
import { invokeLLM } from './_core/llm';
import { runAgentWithApprovedTools } from './agentTools';
const llm = vi.mocked(invokeLLM);
const reply = (content: string | null, finish_reason = 'stop', tool_calls?: unknown[]) => ({ choices: [{ message: { content, ...(tool_calls ? { tool_calls } : {}) }, finish_reason }] });
const input = { agentSlug: 'lattice-engineer', userId: 1, sessionId: 300001, model: 'gpt-5-mini', maxTokens: 650, messages: [{ role: 'user' as const, content: 'Review source evidence' }] };

describe('evidence-preserving agent reply finalization', () => {
  beforeEach(() => llm.mockReset());
  it('answers all declared calls while executing only three operations per round', async () => {
    const calls = Array.from({ length: 5 }, (_, i) => ({ id: `call_${i}`, type: 'function', function: { name: 'analyze_engineering_text', arguments: JSON.stringify({ fileName: 'fixture.stl', content: 'solid test\nendsolid test' }) } }));
    llm.mockResolvedValueOnce(reply(null, 'tool_calls', calls) as any).mockResolvedValueOnce(reply('Complete review') as any);
    await runAgentWithApprovedTools(input);
    const messages = llm.mock.calls[1][0].messages as any[];
    const responses = messages.filter(m => m.role === 'tool');
    expect(responses.map(m => m.tool_call_id)).toEqual(calls.map(c => c.id));
    expect(responses.slice(0, 3).every(m => JSON.parse(m.content).ok)).toBe(true);
    expect(responses.slice(3).every(m => JSON.parse(m.content).error.includes('not executed'))).toBe(true);
  });
  it('retries an empty final reply once using the same tool evidence', async () => {
    const call = { id: 'source_read', type: 'function', function: { name: 'analyze_engineering_text', arguments: JSON.stringify({ fileName: 'fixture.stl', content: 'solid test' }) } };
    llm.mockResolvedValueOnce(reply(null, 'tool_calls', [call]) as any).mockResolvedValueOnce(reply(null, 'length') as any).mockResolvedValueOnce(reply('Complete bounded finding') as any);
    const result = await runAgentWithApprovedTools(input);
    expect(result.choices[0].message.content).toBe('Complete bounded finding');
    expect(llm).toHaveBeenCalledTimes(3);
    const final = llm.mock.calls[2][0];
    expect(final.toolChoice).toBe('none');
    expect(final.maxTokens).toBe(4000);
    expect(final.messages.filter(m => m.role === 'tool')).toHaveLength(1);
    expect((final.messages as any[]).find(m => m.role === 'tool').tool_call_id).toBe('source_read');
  });
  it('does not accept a nonempty but truncated answer as completed work', async () => {
    llm.mockResolvedValueOnce(reply('Incomplete finding', 'length') as any).mockResolvedValueOnce(reply('Completed finding') as any);
    expect((await runAgentWithApprovedTools(input)).choices[0].message.content).toBe('Completed finding');
    expect(llm).toHaveBeenCalledTimes(2);
  });
  it('fails after one retry instead of inventing a response', async () => {
    llm.mockResolvedValue(reply(null, 'length') as any);
    await expect(runAgentWithApprovedTools(input)).rejects.toThrow('after one evidence-preserving retry');
    expect(llm).toHaveBeenCalledTimes(2);
  });
  it('keeps successful quick chat to a single model call', async () => {
    llm.mockResolvedValueOnce(reply('Hello!') as any);
    await runAgentWithApprovedTools({ ...input, messages: [{ role: 'user', content: 'Hey' }] });
    expect(llm).toHaveBeenCalledTimes(1);
    expect(llm.mock.calls[0][0].maxTokens).toBe(650);
  });
});
