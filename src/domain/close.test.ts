import { describe, expect, it } from 'vitest';
import { buildClose, byKey, headlineName, type CloseTask, type LedgerEntry } from './close';

const END = '2026-11-30';
const TODAY = '2026-12-03'; // WD3
const AMARA = 'acct-amara';
const DANA = 'acct-dana';
const names: Record<string, string> = { [AMARA]: 'Amara Okafor', [DANA]: 'Dana Ruiz' };
const nameOf = (id: string) => names[id] ?? 'someone';
const at = '2026-12-01T09:00:00Z';

const task = (id: string, summary: string, dueDate: string | null, blockedBy: string[] = []): CloseTask => ({
  id,
  key: `CLOSE-${id}`,
  summary,
  dueDate,
  statusName: 'To Do',
  statusCategory: 'new',
  blockedBy,
  entity: null,
  sample: false,
});

// Bank rec (WD1) -> Intercompany (WD2) -> Consolidation (WD4) -> Reporting (WD5); payroll on the side.
const CHAIN = [
  task('8', 'Bank reconciliation', '2026-12-01'),
  task('12', 'Intercompany matching', '2026-12-02', ['8']),
  task('24', 'Consolidation', '2026-12-04', ['12']),
  task('27', 'Reporting pack', '2026-12-07', ['24']),
  task('4', 'Payroll accrual', '2026-11-27'),
];

const build = (tasks: CloseTask[], ledger: Record<string, LedgerEntry> = {}) =>
  buildClose({ tasks, ledger: new Map(Object.entries(ledger)), periodEnd: END, today: TODAY, nameOf });

describe('buildClose', () => {
  it('breaks a tie between equal blockers by key, whatever order Jira lists the links in', () => {
    const tie = (order: string[]) =>
      build([task('5', 'Bank rec, operating', '2026-12-01'), task('6', 'Bank rec, sterling', '2026-12-01'), task('8', 'Intercompany', '2026-12-02', order)]);
    expect(tie(['5', '6']).criticalPath).toEqual(['5', '8']);
    expect(tie(['6', '5']).criticalPath).toEqual(['5', '8']);
  });

  it('lays tasks on workdays and finds the critical path through the Blocks links', () => {
    const v = build(CHAIN);
    expect(v.todayWorkday).toBe(3);
    expect(v.criticalPath).toEqual(['8', '12', '24', '27']);
    expect(v.tasks.map((t) => [t.key, t.workday])).toEqual([
      ['CLOSE-4', -2],
      ['CLOSE-8', 1],
      ['CLOSE-12', 2],
      ['CLOSE-24', 4],
      ['CLOSE-27', 5],
    ]);
    expect(v.days.map((d) => d.workday)).toEqual([-2, -1, 1, 2, 3, 4, 5]);
  });

  it('derives each state from the ledger and the links', () => {
    const v = build(CHAIN, { '4': { prepared: { accountId: AMARA, at }, signedOff: { accountId: DANA, at } }, '8': { prepared: { accountId: AMARA, at } } });
    const state = Object.fromEntries(v.tasks.map((t) => [t.key, t.state]));
    expect(state).toEqual({
      'CLOSE-4': 'signed-off',
      'CLOSE-8': 'awaiting-signoff',
      'CLOSE-12': 'blocked',
      'CLOSE-24': 'blocked',
      'CLOSE-27': 'blocked',
    });
    expect(v.counts).toMatchObject({ signedOff: 1, awaiting: 1, blocked: 3, ready: 0 });
  });

  it('names what blocks the next step, and who may sign it off', () => {
    const v = build(CHAIN, { '8': { prepared: { accountId: AMARA, at } } });
    expect(v.frontId).toBe('8');
    expect(v.headline.title).toBe("Bank reconciliation needs someone else's sign-off.");
    expect(v.headline.detail).toBe(
      "Amara Okafor prepared CLOSE-8, so anyone else can sign it off. Until it's signed off, Intercompany matching can't start, nor 2 more tasks after it.",
    );
  });

  it('speaks to the preparer as "you"', () => {
    const v = buildClose({
      tasks: CHAIN,
      ledger: new Map([['8', { prepared: { accountId: AMARA, at } }]]),
      periodEnd: END,
      today: TODAY,
      nameOf,
      viewer: AMARA,
    });
    expect(v.headline.detail).toMatch(/^You prepared CLOSE-8, so someone else has to sign it off\./);
  });

  it('says how far behind the close is', () => {
    // Today WD3; the front (bank rec, WD1) is 2 workdays late; payroll (WD-2) and intercompany (WD2) are also past due.
    const v = build(CHAIN, { '8': { prepared: { accountId: AMARA, at } } });
    expect(v.pace).toEqual({ behindWorkdays: 2, overdue: 3, open: 5 });
    const done = build(CHAIN.slice(0, 1), { '8': { prepared: { accountId: AMARA, at }, signedOff: { accountId: DANA, at } } });
    expect(done.pace).toEqual({ behindWorkdays: 0, overdue: 0, open: 0 });
  });

  it('moves the front along the path after a sign-off', () => {
    const v = build(CHAIN, { '8': { prepared: { accountId: AMARA, at }, signedOff: { accountId: DANA, at } } });
    expect(v.frontId).toBe('12');
    expect(v.tasks.find((t) => t.key === 'CLOSE-12')?.state).toBe('ready');
    expect(v.headline.title).toBe("Intercompany matching hasn't been prepared.");
    expect(v.headline.detail).toBe("CLOSE-12 is next on the critical path. Until it's signed off, Consolidation can't start, nor 1 more task after it.");
  });

  it('puts an off-path open blocker at the front instead of a blocked task', () => {
    // UK rec (8) is signed; US rec (9) also blocks intercompany (12) and is not on the drawn path.
    const tasks = [...CHAIN, task('9', 'Bank reconciliation US', '2026-12-01')];
    tasks[1] = task('12', 'Intercompany matching', '2026-12-02', ['8', '9']);
    const v = build(tasks, { '8': { prepared: { accountId: AMARA, at }, signedOff: { accountId: DANA, at } } });
    expect(v.frontId).toBe('9');
    expect(v.criticalPath).toEqual(['8', '9', '12', '24', '27']);
    expect(v.tasks.find((t) => t.key === 'CLOSE-9')?.onCriticalPath).toBe(true);
    expect(v.headline.title).toBe("Bank reconciliation US hasn't been prepared.");
    expect(v.headline.detail).toContain("Until it's signed off, Intercompany matching can't start");
  });

  it('walks back through several open blockers to the one that can start', () => {
    const tasks = [
      task('1', 'Start', '2026-12-01'),
      task('2', 'Middle', '2026-12-02', ['1']),
      task('3', 'Side start', '2026-11-27'),
      task('4', 'Side middle', '2026-11-30', ['3']),
      task('5', 'End', '2026-12-04', ['2', '4']),
    ];
    const v = build(tasks, {
      '1': { prepared: { accountId: AMARA, at }, signedOff: { accountId: DANA, at } },
      '2': { prepared: { accountId: AMARA, at }, signedOff: { accountId: DANA, at } },
    });
    expect(v.frontId).toBe('3');
    expect(v.criticalPath.slice(-3)).toEqual(['3', '4', '5']);
  });

  it('reports a fully signed-off close instead of a blocker', () => {
    const done: LedgerEntry = { prepared: { accountId: AMARA, at }, signedOff: { accountId: DANA, at } };
    const v = build(CHAIN, Object.fromEntries(CHAIN.map((t) => [t.id, done])));
    expect(v.frontId).toBeNull();
    expect(v.headline.title).toBe('Every task in this close is signed off.');
  });

  it('falls back to the open work when the longest chain is already signed off', () => {
    const done: LedgerEntry = { prepared: { accountId: AMARA, at }, signedOff: { accountId: DANA, at } };
    const v = build(CHAIN, { '8': done, '12': done, '24': done, '27': done });
    expect(v.criticalPath).toEqual(['4']);
    expect(v.frontId).toBe('4');
  });

  it('says so plainly when there are no tasks at all', () => {
    const v = build([]);
    expect(v.tasks).toEqual([]);
    expect(v.frontId).toBeNull();
    expect(v.headline.title).toBe('No close tasks yet.');
    expect(v.days).toHaveLength(7);
  });

  it('survives a cycle in Jira links without looping', () => {
    const v = build([task('1', 'A', '2026-12-01', ['2']), task('2', 'B', '2026-12-02', ['1'])]);
    expect(v.criticalPath.length).toBeGreaterThan(0);
    expect(new Set(v.criticalPath).size).toBe(v.criticalPath.length);
  });

  it('keeps tasks with no due date, after the scheduled ones, and ignores links to tasks outside the close', () => {
    const v = build([task('1', 'Undated', null, ['999']), task('2', 'Dated', '2026-12-02')]);
    expect(v.tasks.map((t) => t.key)).toEqual(['CLOSE-2', 'CLOSE-1']);
    expect(v.tasks[1]).toMatchObject({ workday: null, state: 'ready', blockedBy: [] });
  });

  it('widens the calendar for tasks outside WD-2…WD5 and counts refusals', () => {
    const v = build([task('1', 'Late review', '2026-12-10')], { '1': { refusals: 2 } });
    expect(v.days.at(-1)?.workday).toBe(8);
    expect(v.counts.refusals).toBe(2);
  });

  it('keeps the headline short when a task name is long', () => {
    const long = 'Intercompany reconciliation between the UK holding company and the German, French and Dutch subsidiaries';
    expect(headlineName('Bank reconciliation')).toBe('Bank reconciliation');
    expect(headlineName(long)).toBe('Intercompany reconciliation between the UK…');
    const v = build([task('1', long, '2026-12-02'), task('2', 'Reporting pack', '2026-12-04', ['1'])]);
    expect(v.headline.title).toBe("Intercompany reconciliation between the UK… hasn't been prepared.");
    expect(v.tasks[0]?.summary).toBe(long);
  });

  it("names the front task's owner when it hasn't been prepared, and lists blockers in key order", () => {
    const v = build([
      { ...task('12', 'Bank rec', '2026-12-01'), assignee: 'Dana Okafor' },
      task('3', 'Payroll', '2026-12-01'),
      task('20', 'Consolidation', '2026-12-04', ['12', '3']),
    ]);
    expect(v.tasks.find((t) => t.key === 'CLOSE-12')?.assignee).toBe('Dana Okafor');
    expect(v.tasks.find((t) => t.key === 'CLOSE-3')?.assignee).toBeNull();
    expect(v.tasks.find((t) => t.key === 'CLOSE-20')?.openBlockers).toEqual(['CLOSE-3', 'CLOSE-12']);
    expect(['MEC-12', 'MEC-3', 'MEC-10'].sort(byKey)).toEqual(['MEC-3', 'MEC-10', 'MEC-12']);
    const one = build([{ ...task('12', 'Bank rec', '2026-12-01'), assignee: 'Dana Okafor' }, task('20', 'Consolidation', '2026-12-04', ['12'])]);
    expect(one.headline.detail).toBe("CLOSE-12 is next on the critical path, assigned to Dana Okafor. Until it's signed off, Consolidation can't start.");
  });
});
