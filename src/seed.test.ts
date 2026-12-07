import { describe, expect, it } from 'vitest';
import { planSample, SAMPLE_TASKS } from './domain/sample';
import { seedSampleClose, type SeedDeps } from './seed';

const END = '2026-11-30';

function fakeJira(over: Partial<SeedDeps> = {}) {
  const created: Array<{ key: string; summary: string }> = [];
  const links: string[] = [];
  let bulkFields: Array<Record<string, unknown>> = [];
  const deps: SeedDeps = {
    keysWithLabel: async () => [...created],
    issueTypes: async () => [
      { id: '3', name: 'Sub-task', subtask: true },
      { id: '2', name: 'Task', subtask: false },
    ],
    createFields: async () => ['summary', 'duedate', 'labels', 'issuetype', 'project'],
    bulkCreate: async (issues) => {
      bulkFields = issues.map((i) => i.fields);
      issues.forEach((i, n) => created.push({ key: `CLOSE-${n + 1}`, summary: String(i.fields['summary']) }));
      return { issues: created.map((c, n) => ({ id: String(100 + n), key: c.key })), errors: [] };
    },
    linkTypes: async () => [{ id: '10000', name: 'Blocks', inward: 'is blocked by', outward: 'blocks' }],
    linkBlocks: async (_type, blocker, blocked) => {
      links.push(`${blocker}>${blocked}`);
    },
    ...over,
  };
  return { deps, created, links, bulk: () => bulkFields };
}

describe('seedSampleClose', () => {
  it('creates every sample task with a due date and labels, then links the dependencies', async () => {
    const j = fakeJira();
    const r = await seedSampleClose(j.deps, 'CLOSE', END);
    expect(r).toMatchObject({ ok: true, created: expect.any(Array), notes: [] });
    expect(j.created).toHaveLength(SAMPLE_TASKS.length);
    expect(j.bulk()[0]).toMatchObject({ issuetype: { id: '2' }, duedate: '2026-11-27', labels: ['cloture-demo', 'entity-us'] });
    const expectedLinks = SAMPLE_TASKS.reduce((n, t) => n + (t.blockedBy?.length ?? 0), 0);
    expect(r.ok && r.links).toBe(expectedLinks);
    // Bank rec US (5th task) blocks intercompany (8th task).
    expect(j.links).toContain('CLOSE-5>CLOSE-8');
  });

  it('refuses to run twice', async () => {
    const j = fakeJira({ keysWithLabel: async () => [{ key: 'CLOSE-1', summary: 'x' }] });
    expect(await seedSampleClose(j.deps, 'CLOSE', END)).toMatchObject({ ok: false, message: expect.stringContaining('already has the sample close') });
  });

  it('finishes an interrupted run: adds only the links Jira does not have, creates nothing', async () => {
    const plan = planSample(END);
    const keyOf = (ref: string) => `MEC-${plan.findIndex((t) => t.ref === ref) + 1}`;
    const first = plan.find((t) => t.blockedBy.length > 0);
    const firstBlocker = first?.blockedBy[0] ?? '';
    const already = `${keyOf(firstBlocker)}>${keyOf(first?.ref ?? '')}`;
    const existing = plan.map((t) => ({ key: keyOf(t.ref), summary: t.summary, blockedBy: t === first ? [keyOf(firstBlocker)] : [] }));
    let created = 0;
    const j = fakeJira({ keysWithLabel: async () => existing, bulkCreate: async () => ((created++), { issues: [], errors: [] }) });
    const r = await seedSampleClose(j.deps, 'MEC', END);
    const total = plan.reduce((n, t) => n + t.blockedBy.length, 0);
    expect(r).toMatchObject({ ok: true, links: total - 1 });
    expect(created).toBe(0);
    expect(j.links).not.toContain(already);
    expect(j.links).toHaveLength(total - 1);
  });

  it('still refuses when every sample task and link already exists', async () => {
    const plan = planSample(END);
    const keyOf = (ref: string) => `MEC-${plan.findIndex((t) => t.ref === ref) + 1}`;
    const existing = plan.map((t) => ({ key: keyOf(t.ref), summary: t.summary, blockedBy: t.blockedBy.map(keyOf) }));
    const j = fakeJira({ keysWithLabel: async () => existing });
    expect(await seedSampleClose(j.deps, 'MEC', END)).toMatchObject({ ok: false, message: expect.stringContaining('already has the sample close') });
    expect(j.links).toHaveLength(0);
  });

  it('waits for search to list every new task before linking (search lags creation)', async () => {
    const j = fakeJira();
    let calls = 0;
    const full = j.deps.keysWithLabel;
    j.deps.keysWithLabel = async (p, l) => {
      calls++;
      const all = await full(p, l);
      return calls === 2 ? all.slice(0, 4) : all; // first listing after create is partial
    };
    j.deps.pause = async () => undefined;
    const r = await seedSampleClose(j.deps, 'CLOSE', END);
    const total = SAMPLE_TASKS.reduce((n, t) => n + (t.blockedBy?.length ?? 0), 0);
    expect(r).toMatchObject({ ok: true, links: total, notes: [] });
  });

  it('says how many dependencies were not linked when search never lists every task', async () => {
    const j = fakeJira();
    let calls = 0;
    const full = j.deps.keysWithLabel;
    j.deps.keysWithLabel = async (p, l) => (++calls === 1 ? [] : (await full(p, l)).slice(0, 4));
    j.deps.pause = async () => undefined;
    const r = await seedSampleClose(j.deps, 'CLOSE', END);
    expect(r.ok && r.notes[0]).toMatch(/weren't linked/);
  });

  it('says which field is missing from the create screen instead of failing in Jira', async () => {
    const j = fakeJira({ createFields: async () => ['summary', 'labels'] });
    const r = await seedSampleClose(j.deps, 'CLOSE', END);
    expect(r).toMatchObject({ ok: false, message: expect.stringContaining('no Due date field') });
    expect(j.created).toHaveLength(0);
  });

  it('uses the first standard issue type when there is no "Task"', async () => {
    const j = fakeJira({ issueTypes: async () => [{ id: '9', name: 'Work item', subtask: false }] });
    await seedSampleClose(j.deps, 'CLOSE', END);
    expect(j.bulk()[0]).toMatchObject({ issuetype: { id: '9' } });
  });

  it('refuses when the user can create nothing in the project', async () => {
    const j = fakeJira({ issueTypes: async () => [] });
    expect(await seedSampleClose(j.deps, 'CLOSE', END)).toMatchObject({ ok: false });
  });

  it('reports a partial create with Jira’s reason', async () => {
    const j = fakeJira({
      bulkCreate: async () => ({ issues: [{ id: '1', key: 'CLOSE-1' }], errors: [{ elementErrors: { errors: { duedate: 'Due date is invalid' } } }] }),
    });
    expect(await seedSampleClose(j.deps, 'CLOSE', END)).toMatchObject({ ok: false, message: expect.stringContaining('Due date is invalid') });
  });

  it('still creates the tasks when the site has no Blocks link type, and says so', async () => {
    const j = fakeJira({ linkTypes: async () => [] });
    const r = await seedSampleClose(j.deps, 'CLOSE', END);
    expect(r).toMatchObject({ ok: true, links: 0, notes: [expect.stringContaining('no "Blocks" link type')] });
  });
});
