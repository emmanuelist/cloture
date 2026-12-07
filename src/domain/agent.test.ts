import { describe, expect, it } from 'vitest';
import { agentActionReply, RULE, summarizeForAgent } from './agent';
import { buildClose, type CloseTask, type LedgerEntry } from './close';
import type { ActionResult, TaskAfter } from './contract';

const END = '2026-11-30';
const TODAY = '2026-12-03'; // WD3
const AMARA = 'acct-amara';
const DANA = 'acct-dana';
const names: Record<string, string> = { [AMARA]: 'Amara Okafor', [DANA]: 'Dana Ruiz' };
const nameOf = (id: string) => names[id] ?? 'someone';
const at = '2026-12-01T09:00:00Z';

const task = (id: string, summary: string, dueDate: string | null, blockedBy: string[] = []): CloseTask => ({
  id,
  key: `MEC-${id}`,
  summary,
  dueDate,
  statusName: 'To Do',
  statusCategory: 'new',
  blockedBy,
  entity: null,
  sample: true,
});

const TASKS = [
  task('6', 'Bank reconciliation UK', '2026-12-01'),
  task('5', 'Bank reconciliation US', '2026-12-01'),
  task('8', 'Intercompany matching', '2026-12-02', ['6', '5']),
  task('10', 'FX revaluation', '2026-12-04', ['8']),
  task('1', 'Payroll accrual', '2026-11-27'),
];
const owners = new Map<string, string | null>([
  ['5', 'Dana Ruiz'],
  ['8', 'Amara Okafor'],
]);

function summary(ledger: Record<string, LedgerEntry>) {
  const close = buildClose({ tasks: TASKS, ledger: new Map(Object.entries(ledger)), periodEnd: END, today: TODAY, nameOf });
  return summarizeForAgent({ project: { key: 'MEC', name: 'Monthly close' }, close, owners, nameOf });
}

describe('summarizeForAgent', () => {
  it('names the next task and what it needs, from the computed close', () => {
    const s = summary({ '6': { prepared: { accountId: AMARA, at }, signedOff: { accountId: DANA, at }, refusals: 1 } });
    expect(s.rule).toBe(RULE);
    expect(s.next).toEqual({ key: 'MEC-5', summary: 'Bank reconciliation US', needs: 'someone to prepare it' });
    expect(s.criticalPath).toEqual(['MEC-5', 'MEC-8', 'MEC-10']); // MEC-5 and MEC-6 tie (same day): the lower key
    expect(s.today.workday).toMatch(/^WD3/);
    expect(s.counts).toMatchObject({ total: 5, signedOff: 1, selfSignOffsRefused: 1 });
    expect(s.tasks.find((t) => t.key === 'MEC-6')).toMatchObject({ preparedBy: 'Amara Okafor', signedOffBy: 'Dana Ruiz', selfSignOffsRefused: 1 });
  });

  it('lists overdue, blocked and awaiting tasks with owners, preparers and who may sign', () => {
    const s = summary({ '5': { prepared: { accountId: AMARA, at } } });
    expect(s.overdue.map((t) => t.key)).toEqual(['MEC-1', 'MEC-5', 'MEC-6', 'MEC-8']);
    expect(s.blocked.map((t) => [t.key, t.waitingOn])).toEqual([
      ['MEC-8', ['MEC-5', 'MEC-6']],
      ['MEC-10', ['MEC-8']],
    ]);
    expect(s.awaitingSignOff).toEqual([
      expect.objectContaining({ key: 'MEC-5', owner: 'Dana Ruiz', preparedBy: 'Amara Okafor', whoCanSignOff: 'anyone except Amara Okafor' }),
    ]);
    expect(s.tasks.find((t) => t.key === 'MEC-8')).toMatchObject({ due: 'WD2 (2026-12-02)', state: 'blocked', owner: 'Amara Okafor' });
  });

  it('says what each task holds up and what a sign-off would free', () => {
    // MEC-6 signed off; MEC-5 awaiting sign-off: its sign-off is MEC-8's last open blocker.
    const s = summary({
      '6': { prepared: { accountId: AMARA, at }, signedOff: { accountId: DANA, at } },
      '5': { prepared: { accountId: AMARA, at } },
    });
    expect(s.tasks.find((t) => t.key === 'MEC-5')?.holdsUp).toEqual(['MEC-8']);
    expect(s.tasks.find((t) => t.key === 'MEC-8')?.holdsUp).toEqual(['MEC-10']);
    expect(s.awaitingSignOff).toEqual([expect.objectContaining({ key: 'MEC-5', freesWhenSignedOff: ['MEC-8'] })]);
  });

  it('a sign-off frees nothing while another blocker is still open', () => {
    const s = summary({ '5': { prepared: { accountId: AMARA, at } } });
    expect(s.tasks.find((t) => t.key === 'MEC-5')?.holdsUp).toEqual(['MEC-8']);
    expect(s.awaitingSignOff).toEqual([expect.objectContaining({ key: 'MEC-5', freesWhenSignedOff: [] })]);
  });

  it('reports an empty close without inventing a next step', () => {
    const close = buildClose({ tasks: [], ledger: new Map(), periodEnd: END, today: TODAY, nameOf });
    const s = summarizeForAgent({ project: { key: 'MEC', name: 'Monthly close' }, close, owners: new Map(), nameOf });
    expect(s.next).toBeNull();
    expect(s.tasks).toEqual([]);
    expect(s.headline).toContain('No close tasks yet.');
  });
});

describe('agentActionReply', () => {
  const after = (over: Partial<TaskAfter> = {}): TaskAfter => ({
    id: '5',
    key: 'MEC-5',
    statusName: 'To Do',
    statusCategory: 'new',
    prepared: { accountId: AMARA, at },
    signedOff: null,
    ...over,
  });

  it('a self sign-off is "refused" with the ledger’s reason, never "done"', () => {
    const r: ActionResult = { ok: false, code: 'PREPARER_CANNOT_SIGN_OFF', message: 'You prepared this task, so someone else has to sign it off.' };
    expect(agentActionReply('signOff', r, nameOf)).toEqual({ outcome: 'refused', message: r.message });
  });

  it('open dependencies are a refusal too', () => {
    const r: ActionResult = { ok: false, code: 'DEPENDENCIES_OPEN', message: 'MEC-8 waits on MEC-6.' };
    expect(agentActionReply('signOff', r, nameOf).outcome).toBe('refused');
  });

  it('a Jira or permission failure is "not done"', () => {
    for (const code of ['JIRA_ERROR', 'NO_PERMISSION', 'NOT_FOUND', 'NOT_IN_CLOSE', 'NOT_SET_UP'] as const) {
      expect(agentActionReply('prepare', { ok: false, code, message: 'x' }, nameOf).outcome).toBe('not done');
    }
  });

  it('a sign-off reports the re-read status and who signed', () => {
    const r: ActionResult = {
      ok: true,
      task: after({ statusName: 'Done', statusCategory: 'done', signedOff: { accountId: DANA, at } }),
      jiraMoved: true,
      note: null,
    };
    expect(agentActionReply('signOff', r, nameOf)).toEqual({
      outcome: 'done',
      message: 'MEC-5 is signed off by Dana Ruiz. Jira moved it to Done.',
      task: { key: 'MEC-5', jiraStatus: 'Done', preparedBy: 'Amara Okafor', signedOffBy: 'Dana Ruiz' },
    });
  });

  it('passes on the ledger’s note when Jira could not move the task', () => {
    const note = "Signed off. Jira didn't move MEC-5 to done (500); move it in Jira when you can.";
    const r: ActionResult = { ok: true, task: after({ signedOff: { accountId: DANA, at } }), jiraMoved: false, note };
    expect(agentActionReply('signOff', r, nameOf)).toMatchObject({ outcome: 'done', message: note, task: { jiraStatus: 'To Do' } });
  });

  it('a prepare says someone else must sign off', () => {
    const r: ActionResult = { ok: true, task: after(), jiraMoved: false, note: null };
    expect(agentActionReply('prepare', r, nameOf).message).toBe('MEC-5 is marked prepared by Amara Okafor. Someone else must sign it off.');
  });
});
