import { describe, expect, it } from 'vitest';
import type { LedgerEntry } from './domain/close';
import type { Stamp } from './domain/signoff';
import { JiraError, type JiraTask, type Transition } from './jira';
import { prepare, signOff, undoPrepare, type LedgerDeps } from './ledger';

const AMARA = 'acct-amara';
const DANA = 'acct-dana';
const T0 = '2026-12-03T09:00:00.000Z';

const task = (id: string, over: Partial<JiraTask> = {}): JiraTask => ({
  id,
  key: `CLOSE-${id}`,
  projectKey: 'CLOSE',
  assignee: null,
  summary: `Task ${id}`,
  dueDate: '2026-12-02',
  statusName: 'To Do',
  statusCategory: 'new',
  blockedBy: [],
  entity: null,
  sample: false,
  ...over,
});

const TO_DONE: Transition = { id: '31', name: 'Done', to: { id: '10002', name: 'Done', statusCategory: { key: 'done' } } };

/** In-memory Jira + ledger; records what was called. */
function world(opts: {
  actor: string;
  tasks: JiraTask[];
  ledger?: Record<string, LedgerEntry>;
  perms?: Record<string, boolean>;
  transitions?: Transition[];
  getTaskError?: JiraError;
  transitionError?: JiraError;
  settings?: { closeProjectKey: string } | null;
}) {
  const tasks = new Map(opts.tasks.flatMap((t) => [[t.id, t] as const, [t.key, t] as const]));
  const ledger = new Map(Object.entries(opts.ledger ?? {}).map(([k, v]) => [k, { ...v }]));
  const calls = { transitions: [] as string[], refusals: [] as string[] };
  const deps: LedgerDeps = {
    actor: opts.actor,
    now: () => T0,
    settings: async () => (opts.settings === null ? undefined : (opts.settings ?? { closeProjectKey: 'CLOSE' })),
    getTask: async (k) => {
      if (opts.getTaskError) throw opts.getTaskError;
      const t = tasks.get(k);
      if (!t) throw new JiraError(404, `/issue/${k}`, '');
      return t;
    },
    permissions: async (_id, perms) => Object.fromEntries(perms.map((p) => [p, opts.perms?.[p] ?? true])),
    transitions: async () => opts.transitions ?? [TO_DONE],
    transition: async (id, tid) => {
      if (opts.transitionError) throw opts.transitionError;
      calls.transitions.push(`${id}:${tid}`);
      const t = tasks.get(id);
      if (t) t.statusCategory = 'done';
    },
    ledger: async (ids) => new Map(ids.map((id) => [id, { ...(ledger.get(id) ?? {}) }])),
    recordStep: async (step, id, stamp: Stamp) => {
      const e = ledger.get(id) ?? {};
      const field = step === 'prepared' ? 'prepared' : 'signedOff';
      const existing = e[field];
      if (existing) return { won: false, stamp: existing };
      e[field] = stamp;
      ledger.set(id, e);
      return { won: true, stamp };
    },
    recordRefusal: async (id) => {
      calls.refusals.push(id);
    },
    removeStep: async (step, id) => {
      const e = ledger.get(id);
      if (e && step === 'prepared') delete e.prepared;
      if (e && step === 'signedoff') delete e.signedOff;
    },
  };
  return { deps, ledger, calls };
}

const preparedBy = (who: string): LedgerEntry => ({ prepared: { accountId: who, at: T0 } });
const done: LedgerEntry = { prepared: { accountId: AMARA, at: T0 }, signedOff: { accountId: DANA, at: T0 } };

describe('prepare', () => {
  it('records the preparer and returns the persisted state', async () => {
    const w = world({ actor: AMARA, tasks: [task('8')] });
    const r = await prepare(w.deps, 'CLOSE-8');
    expect(r).toMatchObject({ ok: true, task: { key: 'CLOSE-8', prepared: { accountId: AMARA, at: T0 }, signedOff: null } });
    expect(w.ledger.get('8')?.prepared?.accountId).toBe(AMARA);
  });

  it('refuses a task that is already prepared', async () => {
    const w = world({ actor: DANA, tasks: [task('8')], ledger: { '8': preparedBy(AMARA) } });
    expect(await prepare(w.deps, 'CLOSE-8')).toMatchObject({ ok: false, code: 'ALREADY_PREPARED' });
  });

  it('refuses someone who cannot edit the task in Jira', async () => {
    const w = world({ actor: AMARA, tasks: [task('8')], perms: { EDIT_ISSUES: false } });
    expect(await prepare(w.deps, 'CLOSE-8')).toMatchObject({ ok: false, code: 'NO_PERMISSION' });
    expect(w.ledger.get('8')).toBeUndefined();
  });
});

describe('signOff', () => {
  it('lets someone other than the preparer sign off, and moves the Jira task to done', async () => {
    const w = world({ actor: DANA, tasks: [task('8')], ledger: { '8': preparedBy(AMARA) } });
    const r = await signOff(w.deps, 'CLOSE-8');
    expect(r).toMatchObject({ ok: true, jiraMoved: true, note: null, task: { statusCategory: 'done', signedOff: { accountId: DANA } } });
    expect(w.calls.transitions).toEqual(['8:31']);
  });

  it('refuses the preparer, records the refusal, and leaves Jira alone', async () => {
    const w = world({ actor: AMARA, tasks: [task('8')], ledger: { '8': preparedBy(AMARA) } });
    const r = await signOff(w.deps, 'CLOSE-8');
    expect(r).toMatchObject({ ok: false, code: 'PREPARER_CANNOT_SIGN_OFF' });
    expect(w.calls.refusals).toEqual(['8']);
    expect(w.calls.transitions).toEqual([]);
    expect(w.ledger.get('8')?.signedOff).toBeUndefined();
  });

  it('refuses while a task it depends on is not signed off, naming it by key', async () => {
    const w = world({
      actor: DANA,
      tasks: [task('8'), task('12', { blockedBy: ['8'] })],
      ledger: { '8': preparedBy(AMARA), '12': preparedBy(AMARA) },
    });
    const r = await signOff(w.deps, 'CLOSE-12');
    expect(r).toMatchObject({ ok: false, code: 'DEPENDENCIES_OPEN', message: expect.stringContaining('CLOSE-8') });
  });

  it('allows it once the dependency is signed off', async () => {
    const w = world({
      actor: DANA,
      tasks: [task('8'), task('12', { blockedBy: ['8'] })],
      ledger: { '8': done, '12': preparedBy(AMARA) },
    });
    expect(await signOff(w.deps, 'CLOSE-12')).toMatchObject({ ok: true });
  });

  it('refuses a task nobody has prepared', async () => {
    const w = world({ actor: DANA, tasks: [task('8')] });
    expect(await signOff(w.deps, 'CLOSE-8')).toMatchObject({ ok: false, code: 'NOT_PREPARED' });
  });

  it('reports the earlier sign-off when two people sign at once', async () => {
    const w = world({ actor: DANA, tasks: [task('8')], ledger: { '8': preparedBy(AMARA) } });
    const original = w.deps.ledger;
    // The ledger read says unsigned, but by the time we write, someone else has.
    w.deps.ledger = async (ids) => {
      const m = await original(ids);
      w.ledger.set('8', { ...preparedBy(AMARA), signedOff: { accountId: 'acct-ben', at: T0 } });
      return m;
    };
    expect(await signOff(w.deps, 'CLOSE-8')).toMatchObject({ ok: false, code: 'ALREADY_SIGNED_OFF' });
  });

  it('refuses before setup, outside the close project, and without permission', async () => {
    expect(await signOff(world({ actor: DANA, tasks: [task('8')], settings: null }).deps, 'CLOSE-8')).toMatchObject({ code: 'NOT_SET_UP' });
    expect(await signOff(world({ actor: DANA, tasks: [task('8', { projectKey: 'OPS' })] }).deps, 'CLOSE-8')).toMatchObject({ code: 'NOT_IN_CLOSE' });
    expect(await signOff(world({ actor: DANA, tasks: [task('8')], perms: { TRANSITION_ISSUES: false } }).deps, 'CLOSE-8')).toMatchObject({ code: 'NO_PERMISSION' });
  });

  it('turns Jira 404 and 5xx into plain messages and records nothing', async () => {
    const missing = world({ actor: DANA, tasks: [] });
    expect(await signOff(missing.deps, 'CLOSE-99')).toMatchObject({ ok: false, code: 'NOT_FOUND' });
    const down = world({ actor: DANA, tasks: [task('8')], getTaskError: new JiraError(503, '/issue/CLOSE-8', '') });
    const r = await signOff(down.deps, 'CLOSE-8');
    expect(r).toMatchObject({ ok: false, code: 'JIRA_ERROR' });
    expect(r.ok === false && r.message).not.toMatch(/[{}]/);
  });

  it('keeps the sign-off and says so when the workflow has no move to done', async () => {
    const w = world({ actor: DANA, tasks: [task('8')], ledger: { '8': preparedBy(AMARA) }, transitions: [] });
    const r = await signOff(w.deps, 'CLOSE-8');
    expect(r).toMatchObject({ ok: true, jiraMoved: false, note: expect.stringContaining('no move to a done status') });
    expect(w.ledger.get('8')?.signedOff?.accountId).toBe(DANA);
  });

  it('keeps the sign-off and says so when Jira refuses the move', async () => {
    const w = world({ actor: DANA, tasks: [task('8')], ledger: { '8': preparedBy(AMARA) }, transitionError: new JiraError(400, '/t', 'x') });
    expect(await signOff(w.deps, 'CLOSE-8')).toMatchObject({ ok: true, jiraMoved: false, note: expect.stringContaining('(400)') });
  });

  it('refuses a second sign-off', async () => {
    const w = world({ actor: DANA, tasks: [task('8')], ledger: { '8': done } });
    expect(await signOff(w.deps, 'CLOSE-8')).toMatchObject({ ok: false, code: 'ALREADY_SIGNED_OFF' });
  });
});

describe('undoPrepare', () => {
  const T1 = '2026-12-03T09:00:30.000Z';
  it('takes back the preparer\'s own mark just after it was made, and returns the persisted state', async () => {
    const w = world({ actor: AMARA, tasks: [task('8')], ledger: { '8': preparedBy(AMARA) } });
    w.deps.now = () => T1;
    const r = await undoPrepare(w.deps, 'CLOSE-8');
    expect(r).toMatchObject({ ok: true, task: { key: 'CLOSE-8', prepared: null, signedOff: null } });
    expect(w.ledger.get('8')?.prepared).toBeUndefined();
  });

  it("refuses someone else's mark", async () => {
    const w = world({ actor: DANA, tasks: [task('8')], ledger: { '8': preparedBy(AMARA) } });
    expect(await undoPrepare(w.deps, 'CLOSE-8')).toMatchObject({ ok: false, code: 'NOT_PREPARER' });
    expect(w.ledger.get('8')?.prepared?.accountId).toBe(AMARA);
  });

  it('refuses after the window and after a sign-off', async () => {
    const late = world({ actor: AMARA, tasks: [task('8')], ledger: { '8': preparedBy(AMARA) } });
    late.deps.now = () => '2026-12-03T09:02:01.000Z';
    expect(await undoPrepare(late.deps, 'CLOSE-8')).toMatchObject({ ok: false, code: 'UNDO_EXPIRED' });
    const signed = world({ actor: AMARA, tasks: [task('8')], ledger: { '8': done } });
    expect(await undoPrepare(signed.deps, 'CLOSE-8')).toMatchObject({ ok: false, code: 'ALREADY_SIGNED_OFF' });
  });

  it('puts the mark back if a sign-off lands during the undo', async () => {
    const w = world({ actor: AMARA, tasks: [task('8')], ledger: { '8': preparedBy(AMARA) } });
    w.deps.now = () => T1;
    const remove = w.deps.removeStep;
    w.deps.removeStep = async (step, id) => {
      await remove(step, id);
      const e = w.ledger.get(id) ?? {};
      e.signedOff = { accountId: DANA, at: T1 };
      w.ledger.set(id, e);
    };
    expect(await undoPrepare(w.deps, 'CLOSE-8')).toMatchObject({ ok: false, code: 'ALREADY_SIGNED_OFF' });
    expect(w.ledger.get('8')?.prepared).toEqual({ accountId: AMARA, at: T0 });
  });

  it("refuses without edit permission and for a task that isn't prepared", async () => {
    const w = world({ actor: AMARA, tasks: [task('8')], ledger: { '8': preparedBy(AMARA) }, perms: { EDIT_ISSUES: false } });
    expect(await undoPrepare(w.deps, 'CLOSE-8')).toMatchObject({ ok: false, code: 'NO_PERMISSION' });
    const none = world({ actor: AMARA, tasks: [task('8')] });
    expect(await undoPrepare(none.deps, 'CLOSE-8')).toMatchObject({ ok: false, code: 'NOT_PREPARED' });
  });
});
