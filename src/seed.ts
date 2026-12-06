/**
 * "Set up a sample close": creates the sample close as real Jira tasks in the
 * close project, as the signed-in project admin. It reads the issue type and
 * link type from the site rather than assuming them, refuses to run twice,
 * and returns the tasks as Jira lists them afterwards.
 */
import { planSample, SAMPLE_LABEL } from './domain/sample';
import type { IsoDate } from './domain/workdays';
import type { BulkCreateResult, IssueTypeRef, LinkTypeRef } from './jira';

export interface SeedDeps {
  keysWithLabel: (projectKey: string, label: string) => Promise<Array<{ key: string; summary: string }>>;
  issueTypes: (projectKey: string) => Promise<IssueTypeRef[]>;
  createFields: (projectKey: string, issueTypeId: string) => Promise<string[]>;
  bulkCreate: (issues: Array<{ fields: Record<string, unknown> }>) => Promise<BulkCreateResult>;
  linkTypes: () => Promise<LinkTypeRef[]>;
  linkBlocks: (linkTypeId: string, blockerKey: string, blockedKey: string) => Promise<void>;
}

export type SeedResult =
  | { ok: true; created: string[]; links: number; notes: string[] }
  | { ok: false; message: string };

const fail = (message: string): SeedResult => ({ ok: false, message });

export async function seedSampleClose(deps: SeedDeps, projectKey: string, periodEnd: IsoDate): Promise<SeedResult> {
  const existing = await deps.keysWithLabel(projectKey, SAMPLE_LABEL);
  if (existing.length > 0) {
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

  const plan = planSample(periodEnd);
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
  const listed = await deps.keysWithLabel(projectKey, SAMPLE_LABEL);
  const keyOf = new Map(listed.map((i) => [i.summary, i.key]));
  const refKey = new Map(plan.map((t) => [t.ref, keyOf.get(t.summary)]));

  const notes: string[] = [];
  const blocks = (await deps.linkTypes()).find((l) => l.name === 'Blocks' || l.outward.toLowerCase() === 'blocks');
  let links = 0;
  if (!blocks) {
    notes.push('This site has no "Blocks" link type, so the sample tasks have no dependencies.');
  } else {
    const pairs = plan.flatMap((t) => t.blockedBy.map((b) => [refKey.get(b), refKey.get(t.ref)] as const));
    for (let i = 0; i < pairs.length; i += 4) {
      await Promise.all(
        pairs.slice(i, i + 4).map(async ([blocker, blocked]) => {
          if (!blocker || !blocked) return;
          await deps.linkBlocks(blocks.id, blocker, blocked);
          links++;
        }),
      );
    }
  }
  return { ok: true, created: listed.map((i) => i.key), links, notes };
}
