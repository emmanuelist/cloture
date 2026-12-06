import { describe, expect, it } from 'vitest';
import { decideOnDone, findStatusChange, type StatusChange } from './enforcement';

const toDone: StatusChange = { fromId: '10001', fromName: 'In Progress', toId: '10002', toName: 'Done' };
const stamp = (accountId: string) => ({ accountId, at: '2026-12-04T09:00:00Z' });

describe('findStatusChange', () => {
  it('reads the status item from a changelog', () => {
    expect(
      findStatusChange([
        { field: 'assignee', from: 'a', to: 'b' },
        { field: 'status', fieldId: 'status', from: '10001', fromString: 'In Progress', to: '10002', toString: 'Done' },
      ]),
    ).toEqual(toDone);
  });

  it('returns null when status did not change', () => {
    expect(findStatusChange([{ field: 'summary', from: 'x', to: 'y' }])).toBeNull();
  });

  it('returns null for a missing or empty changelog', () => {
    expect(findStatusChange(undefined)).toBeNull();
    expect(findStatusChange([])).toBeNull();
  });

  it('returns null when ids are missing', () => {
    expect(findStatusChange([{ fieldId: 'status', from: null, to: '10002' }])).toBeNull();
  });

  it('falls back to ids when display names are missing', () => {
    expect(findStatusChange([{ fieldId: 'status', from: '1', to: '2' }])).toEqual({
      fromId: '1',
      fromName: '1',
      toId: '2',
      toName: '2',
    });
  });
});

describe('decideOnDone', () => {
  it('allows a task that has been signed off', () => {
    const record = { prepared: stamp('ada'), signedOff: stamp('ben') };
    expect(decideOnDone({ change: toDone, record, movedBy: 'ada' })).toEqual({ action: 'allow', why: 'SIGNED_OFF' });
  });

  it('reverts a task nobody prepared, back to where it came from', () => {
    const d = decideOnDone({ change: toDone, record: {}, movedBy: 'ada' });
    expect(d).toMatchObject({ action: 'revert', toStatusId: '10001', toStatusName: 'In Progress' });
    expect(d.action === 'revert' && d.comment).toContain('nobody has marked it prepared');
  });

  it('reverts and names the reason when the preparer moves it to done', () => {
    const d = decideOnDone({ change: toDone, record: { prepared: stamp('ada') }, movedBy: 'ada' });
    expect(d.action === 'revert' && d.comment).toContain('the person who prepared it moved it to done');
  });

  it('reverts a prepared task moved by someone else without a sign-off', () => {
    const d = decideOnDone({ change: toDone, record: { prepared: stamp('ada') }, movedBy: 'ben' });
    expect(d.action === 'revert' && d.comment).toContain('nobody else has signed it off');
  });

  it('reverts when the actor is unknown (automation, system)', () => {
    const d = decideOnDone({ change: toDone, record: { prepared: stamp('ada') }, movedBy: undefined });
    expect(d).toMatchObject({ action: 'revert' });
  });
});
