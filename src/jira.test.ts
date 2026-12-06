import { describe, expect, it, vi } from 'vitest';
vi.mock('@forge/api', () => ({ route: (s: TemplateStringsArray, ...v: unknown[]) => ({ value: String.raw(s, ...v) }) }));
const { linkBlocks, getLinkTypes } = await import('./jira');

const reply = (status: number, body: string) => ({ requestJira: vi.fn().mockResolvedValue(new Response(body || null, { status })) });

describe('Jira responses', () => {
  it('accepts a 201 with an empty body (POST /issueLink)', async () => {
    await expect(linkBlocks(reply(201, ''), '10000', 'MEC-1', 'MEC-2')).resolves.toBeUndefined();
  });
  it('still parses JSON bodies', async () => {
    const types = [{ id: '1', name: 'Blocks', inward: 'is blocked by', outward: 'blocks' }];
    expect(await getLinkTypes(reply(200, JSON.stringify({ issueLinkTypes: types })))).toEqual(types);
  });
  it('turns a Jira error into a JiraError with the status', async () => {
    await expect(getLinkTypes(reply(403, 'nope'))).rejects.toThrow(/403/);
  });
});
