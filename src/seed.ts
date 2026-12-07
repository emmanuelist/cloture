/**
 * "Set up a sample close": creates the sample close as real Jira tasks in the
 * close project, as the signed-in project admin. It reads the issue type and
 * link type from the site rather than assuming them, refuses to run twice,
 * and returns the tasks as Jira lists them afterwards. If an earlier run
 * created every task but stopped before linking them all, running it again
 * adds only the missing links.
 */
import type { SeedResult } from './domain/contract';
import { planSample, SAMPLE_LABEL } from './domain/sample';
import type { IsoDate } from './domain/workdays';
import type { BulkCreateResult, IssueTypeRef, LinkTypeRef } from './jira';

export type { SeedResult } from './domain/contract';

export interface SeedDeps {
  keysWithLabel: (projectKey: string, label: string) => Promise<Array<{ key: string; summary: string; blockedBy?: string[] }>>;
  issueTypes: (projectKey: string) => Promise<IssueTypeRef[]>;
  createFields: (projectKey: string, issueTypeId: string) => Promise<string[]>;
  bulkCreate: (issues: Array<{ fields: Record<string, unknown> }>) => Promise<BulkCreateResult>;
  linkTypes: () => Promise<LinkTypeRef[]>;
  linkBlocks: (linkTypeId: string, blockerKey: string, blockedKey: string) => Promise<void>;
  /** Wait between search retries; injectable so tests don't sleep. */
  pause?: (ms: number) => Promise<void>;
}

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const fail = (message: string): SeedResult => ({ ok: false, message });

export async function seedSampleClose(deps: SeedDeps, projectKey: string, periodEnd: IsoDate): Promise<SeedResult> {
  const plan = planSample(periodEnd);
  const existing = await deps.keysWithLabel(projectKey, SAMPLE_LABEL);
  if (existing.length > 0) {
    const complete = plan.every((t) => existing.some((e) => e.summary === t.summary));
    if (complete) {
      const done = await linkPlan(deps, plan, existing);
      if (done.links > 0) return { ok: true, created: [], links: done.links, notes: [...done.notes, 'Finished linking the sample tasks an earlier run created.'] };
    }
    return fail(`${projectKey} already has the sample close (${existing.length} tasks labelled ${SAMPLE_LABEL}).`);
  }

  const types = (await deps.issueTypes(projectKey)).filter((t) => !t.subtask);
  const type = types.find((t) => t.name === 'Task') ?? types[0];
  if (!type) return fail(`You can't create work items in ${projectKey}, so the sample close can't be added.`);

  const fields = new Set(await deps.createFields(projectKey, type.id));
  const missing = ['duedate', 'labels'].filter((f) => !fields.has(f));
  if (missing.length > 0) {
    const names = missing.map((f) => (f === 'duedate' ? 'Due date' : 'Labels')).join(' and ');
    return fail(`${projectKey}'s ${type.name} create screen has no ${names} field. Add it in the project settings, then try again.`);
  }

  const result = await deps.bulkCreate(
    plan.map((t) => ({
      fields: {
        project: { key: projectKey },
        issuetype: { id: type.id },
        summary: t.summary,
        duedate: t.dueDate,
        labels: t.labels,
      },
    })),
  );
  if (result.errors.length > 0 || result.issues.length !== plan.length) {
    const first = result.errors[0]?.elementErrors;
    const why = first?.errorMessages?.[0] ?? Object.values(first?.errors ?? {})[0] ?? 'no reason given';
    return fail(`Jira created ${result.issues.length} of ${plan.length} sample tasks (${why}). Check ${projectKey} before trying again.`);
  }

  // Map each planned task to its Jira key by summary, from Jira's own listing.
  // Search lags creation by a moment (seen live: a run linked 3 of 9), so wait until every task is listed.
  let listed = await deps.keysWithLabel(projectKey, SAMPLE_LABEL);
  for (let tries = 0; tries < 8 && !plan.every((t) => listed.some((l) => l.summary === t.summary)); tries++) {
    await (deps.pause ?? pause)(750);
    listed = await deps.keysWithLabel(projectKey, SAMPLE_LABEL);
  }
  const { links, notes } = await linkPlan(deps, plan, listed);
  return { ok: true, created: listed.map((i) => i.key), links, notes };
}

/** Add each planned "blocks" link that Jira doesn't already have. */
async function linkPlan(
  deps: SeedDeps,
  plan: ReturnType<typeof planSample>,
  listed: Array<{ key: string; summary: string; blockedBy?: string[] }>,
): Promise<{ links: number; notes: string[] }> {
  const keyOf = new Map(listed.map((i) => [i.summary, i.key]));
  const has = new Set(listed.flatMap((i) => (i.blockedBy ?? []).map((b) => `${b}>${i.key}`)));
  const refKey = new Map(plan.map((t) => [t.ref, keyOf.get(t.summary)]));

  const blocks = (await deps.linkTypes()).find((l) => l.name === 'Blocks' || l.outward.toLowerCase() === 'blocks');
  if (!blocks) return { links: 0, notes: ['This site has no "Blocks" link type, so the sample tasks have no dependencies.'] };

  const all = plan.flatMap((t) => t.blockedBy.map((b) => [refKey.get(b), refKey.get(t.ref)] as const));
  const unknown = all.filter((p) => !p[0] || !p[1]).length;
  const pairs = all.filter((p): p is readonly [string, string] => Boolean(p[0] && p[1]) && !has.has(`${p[0]}>${p[1]}`));
  let links = 0;
  for (let i = 0; i < pairs.length; i += 4) {
    await Promise.all(
      pairs.slice(i, i + 4).map(async ([blocker, blocked]) => {
        await deps.linkBlocks(blocks.id, blocker, blocked);
        links++;
      }),
    );
  }
  const notes =
    unknown > 0
      ? [`Jira didn't list every sample task yet, so ${unknown} of ${all.length} dependencies weren't linked. Run "Set up a sample close" again to add them.`]
      : [];
  return { links, notes };
}
