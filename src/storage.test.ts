import { beforeEach, describe, expect, it, vi } from 'vitest';

const batchGet = vi.fn();
vi.mock('@forge/kvs', () => ({ kvs: { batchGet, get: vi.fn(), set: vi.fn() } }));

const { getLedger, getLedgerEntry } = await import('./storage');

const notFound = (key: string) => ({ key, error: { code: 'KEY_NOT_FOUND', message: 'not found' } });
const stamp = { accountId: 'a1', at: '2026-12-06T10:00:00Z' };

describe('getLedger', () => {
  beforeEach(() => batchGet.mockReset());

  it('treats keys that were never written as an empty entry', async () => {
    batchGet.mockResolvedValue({
      successfulKeys: [],
      failedKeys: ['prepared-100', 'signedoff-100', 'refusals-100'].map(notFound),
    });
    expect(await getLedgerEntry('100')).toEqual({});
  });

  it('keeps the stamps that exist beside keys that do not', async () => {
    batchGet.mockResolvedValue({
      successfulKeys: [
        { key: 'prepared-100', value: stamp },
        { key: 'refusals-100', value: 2 },
      ],
      failedKeys: [notFound('signedoff-100')],
    });
    expect((await getLedger(['100'])).get('100')).toEqual({ prepared: stamp, refusals: 2 });
  });

  it('fails on any other storage error rather than reporting a task as unsigned', async () => {
    batchGet.mockResolvedValue({
      successfulKeys: [],
      failedKeys: [{ key: 'prepared-100', error: { code: 'INTERNAL_ERROR', message: 'boom' } }],
    });
    await expect(getLedger(['100'])).rejects.toThrow(/INTERNAL_ERROR/);
  });
});
