import { describe, expect, it } from 'vitest';
import { decidePrepare, decideSignOff, type SignOffRecord } from './signoff';

const ADA = 'acct-ada';
const BEN = 'acct-ben';
const prepared = (by: string): SignOffRecord => ({ prepared: { accountId: by, at: '2026-12-04T09:00:00Z' } });

describe('decideSignOff', () => {
  it('allows a different person to sign off a prepared task with no open dependencies', () => {
    expect(decideSignOff({ record: prepared(ADA), actor: BEN, openDependencies: [] })).toEqual({ ok: true });
  });

  it('refuses the preparer', () => {
    const d = decideSignOff({ record: prepared(ADA), actor: ADA, openDependencies: [] });
    expect(d).toMatchObject({ ok: false, refusal: { code: 'PREPARER_CANNOT_SIGN_OFF' } });
  });

  it('refuses the preparer even when dependencies are also open (identity is checked first)', () => {
    const d = decideSignOff({ record: prepared(ADA), actor: ADA, openDependencies: ['CLOSE-2'] });
    expect(d).toMatchObject({ ok: false, refusal: { code: 'PREPARER_CANNOT_SIGN_OFF' } });
  });

  it('refuses a task nobody prepared', () => {
    const d = decideSignOff({ record: {}, actor: BEN, openDependencies: [] });
    expect(d).toMatchObject({ ok: false, refusal: { code: 'NOT_PREPARED' } });
  });

  it('refuses while dependencies are open and names them', () => {
    const d = decideSignOff({ record: prepared(ADA), actor: BEN, openDependencies: ['CLOSE-2', 'CLOSE-5'] });
    expect(d).toEqual({
      ok: false,
      refusal: {
        code: 'DEPENDENCIES_OPEN',
        message: 'CLOSE-2 and CLOSE-5 have to be signed off first, each by someone other than its preparer: this task waits on them.',
        openDependencies: ['CLOSE-2', 'CLOSE-5'],
      },
    });
  });

  it('names a single blocker without telling the asker to sign it off', () => {
    const d = decideSignOff({ record: prepared(ADA), actor: BEN, openDependencies: ['CLOSE-6'] });
    expect(d).toMatchObject({
      ok: false,
      refusal: { code: 'DEPENDENCIES_OPEN', message: 'CLOSE-6 has to be signed off first, by someone other than its preparer: this task waits on it.' },
    });
  });

  it('refuses a second sign-off', () => {
    const record: SignOffRecord = { ...prepared(ADA), signedOff: { accountId: BEN, at: '2026-12-05T10:00:00Z' } };
    const d = decideSignOff({ record, actor: 'acct-cy', openDependencies: [] });
    expect(d).toMatchObject({ ok: false, refusal: { code: 'ALREADY_SIGNED_OFF' } });
  });

  it('does not let the caller mutate the refusal list through the input', () => {
    const deps = ['CLOSE-2'];
    const d = decideSignOff({ record: prepared(ADA), actor: BEN, openDependencies: deps });
    deps.push('CLOSE-9');
    expect(d).toMatchObject({ refusal: { openDependencies: ['CLOSE-2'] } });
  });
});

describe('decidePrepare', () => {
  it('allows preparing a fresh task', () => {
    expect(decidePrepare({})).toEqual({ ok: true });
  });

  it('refuses preparing twice', () => {
    expect(decidePrepare(prepared(ADA))).toMatchObject({ ok: false, refusal: { code: 'ALREADY_PREPARED' } });
  });

  it('refuses preparing a signed-off task', () => {
    const record: SignOffRecord = { ...prepared(ADA), signedOff: { accountId: BEN, at: '2026-12-05T10:00:00Z' } };
    expect(decidePrepare(record)).toMatchObject({ ok: false, refusal: { code: 'ALREADY_SIGNED_OFF' } });
  });
});
