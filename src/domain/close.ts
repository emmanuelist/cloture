/**
 * The close as Cloture shows it: Jira's tasks laid on the workday calendar,
 * joined by their "Blocks" links, each with its sign-off state from the ledger.
 * Pure: the resolver reads Jira and storage and hands the facts in.
 */
import type { AccountId, Stamp } from './signoff';
import { dateOfWorkday, workdayOf, type IsoDate } from './workdays';

/** A close task as read from Jira. */
export interface CloseTask {
  id: string;
  key: string;
  summary: string;
  dueDate: IsoDate | null;
  statusName: string;
  /** Jira status category key: 'new' | 'indeterminate' | 'done'. */
  statusCategory: string;
  /** Ids of tasks that block this one (Jira "is blocked by"). */
  blockedBy: readonly string[];
  /** Entity code from an `entity-XX` label, if the task has one. */
  entity: string | null;
  /** Created by Cloture's sample-close seeder (label `cloture-demo`). */
  sample: boolean;
  /** The Jira assignee's display name: who owns the task. Null or absent when unassigned. */
  assignee?: string | null;
}

/** What the ledger holds for one task. */
export interface LedgerEntry {
  prepared?: Stamp;
  signedOff?: Stamp;
  /** Times someone tried to sign it off and was refused. */
  refusals?: number;
}

export type TaskState = 'signed-off' | 'blocked' | 'awaiting-signoff' | 'ready';

export interface TaskView {
  id: string;
  key: string;
  summary: string;
  entity: string | null;
  sample: boolean;
  /** Jira assignee's display name, or null when unassigned. */
  assignee: string | null;
  dueDate: IsoDate | null;
  workday: number | null;
  statusName: string;
  state: TaskState;
  prepared: Stamp | null;
  signedOff: Stamp | null;
  /** Keys of blockers not yet signed off. */
  openBlockers: string[];
  /** Keys of every blocker. */
  blockedBy: string[];
  refusals: number;
  onCriticalPath: boolean;
}

export interface CalendarDay {
  workday: number;
  date: IsoDate;
}

export interface Headline {
  title: string;
  detail: string;
}

export interface CloseView {
  periodEnd: IsoDate;
  today: IsoDate;
  todayWorkday: number;
  days: CalendarDay[];
  tasks: TaskView[];
  /** Task ids along the critical path, earliest first. */
  criticalPath: string[];
  /** The first task on the critical path that isn't signed off. */
  frontId: string | null;
  headline: Headline;
  /** How far the close is behind: the front task's lateness in workdays, and open tasks past their due workday. */
  pace: { behindWorkdays: number; overdue: number; open: number };
  counts: { signedOff: number; awaiting: number; ready: number; blocked: number; refusals: number };
}

export interface BuildInput {
  tasks: readonly CloseTask[];
  ledger: ReadonlyMap<string, LedgerEntry>;
  periodEnd: IsoDate;
  today: IsoDate;
  /** Display name for an account id; the resolver reads names from Jira. */
  nameOf: (accountId: AccountId) => string;
  /** The person reading the close, so the headline can say "you". */
  viewer?: AccountId;
}

const MIN_DAY = -2;
const MAX_DAY = 5;

export function buildClose({ tasks, ledger, periodEnd, today, nameOf, viewer }: BuildInput): CloseView {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const signed = (id: string) => ledger.get(id)?.signedOff !== undefined;

  const views: TaskView[] = tasks.map((t) => {
    const entry = ledger.get(t.id) ?? {};
    const blockers = t.blockedBy.filter((b) => byId.has(b));
    const open = blockers.filter((b) => !signed(b));
    const state: TaskState = entry.signedOff
      ? 'signed-off'
      : open.length > 0
        ? 'blocked'
        : entry.prepared
          ? 'awaiting-signoff'
          : 'ready';
    return {
      id: t.id,
      key: t.key,
      summary: t.summary,
      entity: t.entity,
      sample: t.sample,
      assignee: t.assignee ?? null,
      dueDate: t.dueDate,
      workday: t.dueDate ? workdayOf(t.dueDate, periodEnd) : null,
      statusName: t.statusName,
      state,
      prepared: entry.prepared ?? null,
      signedOff: entry.signedOff ?? null,
      openBlockers: open.map((b) => byId.get(b)?.key ?? b).sort(byKey),
      blockedBy: blockers.map((b) => byId.get(b)?.key ?? b).sort(byKey),
      refusals: entry.refusals ?? 0,
      onCriticalPath: false,
    };
  });
  const viewById = new Map(views.map((v) => [v.id, v]));

  let path = criticalPath(views, byId, () => true);
  if (path.length > 0 && path.every(signed) && views.some((v) => v.state !== 'signed-off')) {
    path = criticalPath(views, byId, (id) => !signed(id));
  }
  // The front must be a task someone can act on. If the first open task on the
  // path is blocked by open work off the path (a parallel blocker), walk back
  // through its open blockers and draw that lead-in just before it.
  const firstOpen = path.findIndex((id) => !signed(id));
  if (firstOpen >= 0) {
    const lead = leadIn(path[firstOpen] ?? '', byId, viewById, signed, new Set(path));
    path = [...path.slice(0, firstOpen), ...lead, ...path.slice(firstOpen)];
  }
  for (const id of path) {
    const v = viewById.get(id);
    if (v) v.onCriticalPath = true;
  }
  const frontId = path.find((id) => !signed(id)) ?? null;

  views.sort(
    (a, b) =>
      (a.workday ?? Number.POSITIVE_INFINITY) - (b.workday ?? Number.POSITIVE_INFINITY) ||
      a.key.localeCompare(b.key, 'en', { numeric: true }),
  );

  const scheduled = views.map((v) => v.workday).filter((n): n is number => n !== null);
  const todayWorkday = workdayOf(today, periodEnd);
  const lo = Math.min(MIN_DAY, ...scheduled);
  const hi = Math.max(MAX_DAY, ...scheduled);
  const days: CalendarDay[] = [];
  for (let n = lo; n <= hi; n++) if (n !== 0) days.push({ workday: n, date: dateOfWorkday(n, periodEnd) });

  return {
    periodEnd,
    today,
    todayWorkday,
    days,
    tasks: views,
    criticalPath: path,
    frontId,
    headline: headline(views, path, frontId, viewById, nameOf, viewer),
    pace: pace(views, frontId ? viewById.get(frontId) : undefined, todayWorkday),
    counts: {
      signedOff: views.filter((v) => v.state === 'signed-off').length,
      awaiting: views.filter((v) => v.state === 'awaiting-signoff').length,
      ready: views.filter((v) => v.state === 'ready').length,
      blocked: views.filter((v) => v.state === 'blocked').length,
      refusals: views.reduce((n, v) => n + v.refusals, 0),
    },
  };
}

/**
 * Open tasks that must finish before `id`, ending with one nobody else blocks:
 * from `id` step to its earliest-due open blocker, until a task is not blocked.
 * Returned in working order (first to do first). Stops on cycles.
 */
function leadIn(
  id: string,
  byId: ReadonlyMap<string, CloseTask>,
  viewById: ReadonlyMap<string, TaskView>,
  signed: (id: string) => boolean,
  taken: ReadonlySet<string>,
): string[] {
  const chain: string[] = [];
  const seen = new Set(taken);
  let at = viewById.get(id);
  while (at && at.state === 'blocked') {
    const next = (byId.get(at.id)?.blockedBy ?? [])
      .filter((b) => !signed(b) && !seen.has(b))
      .map((b) => viewById.get(b))
      .filter((v): v is TaskView => v !== undefined)
      .sort(
        (a, b) =>
          (a.workday ?? Number.POSITIVE_INFINITY) - (b.workday ?? Number.POSITIVE_INFINITY) ||
          a.key.localeCompare(b.key, 'en', { numeric: true }),
      )[0];
    if (!next) break;
    seen.add(next.id);
    chain.unshift(next.id);
    at = next;
  }
  return chain;
}

/**
 * The longest chain of dependencies (by number of tasks) among tasks that pass
 * `include`; ties go to the chain that ends latest. Cycles in Jira's links are
 * ignored rather than looped on.
 */
export function criticalPath(
  views: readonly TaskView[],
  byId: ReadonlyMap<string, CloseTask>,
  include: (id: string) => boolean,
): string[] {
  const ids = views.map((v) => v.id).filter(include);
  const inSet = new Set(ids);
  const workday = new Map(views.map((v) => [v.id, v.workday ?? Number.NEGATIVE_INFINITY]));
  const keyOf = new Map(views.map((v) => [v.id, v.key]));
  const depth = new Map<string, number>();
  const via = new Map<string, string | null>();
  const visiting = new Set<string>();

  const better = (a: string, b: string | null) =>
    b === null ||
    (depth.get(a) ?? 0) > (depth.get(b) ?? 0) ||
    ((depth.get(a) ?? 0) === (depth.get(b) ?? 0) &&
      ((workday.get(a) ?? 0) > (workday.get(b) ?? 0) ||
        // Equal depth and day: the lower key, so the path doesn't depend on the order Jira lists links in.
        ((workday.get(a) ?? 0) === (workday.get(b) ?? 0) && byKey(keyOf.get(a) ?? a, keyOf.get(b) ?? b) < 0)));

  const visit = (id: string): number => {
    const known = depth.get(id);
    if (known !== undefined) return known;
    if (visiting.has(id)) return 0; // a cycle: don't follow the back edge
    visiting.add(id);
    let best: string | null = null;
    for (const b of byId.get(id)?.blockedBy ?? []) {
      if (!inSet.has(b) || visiting.has(b)) continue;
      visit(b);
      if (better(b, best)) best = b;
    }
    visiting.delete(id);
    const d = 1 + (best === null ? 0 : (depth.get(best) ?? 0));
    depth.set(id, d);
    via.set(id, best);
    return d;
  };
  ids.forEach(visit);

  let end: string | null = null;
  for (const id of ids) if (better(id, end)) end = id;
  const path: string[] = [];
  const seen = new Set<string>();
  for (let at = end; at !== null && !seen.has(at); at = via.get(at) ?? null) {
    seen.add(at);
    path.push(at);
  }
  return path.reverse();
}

function pace(views: readonly TaskView[], front: TaskView | undefined, todayWorkday: number): CloseView['pace'] {
  const open = views.filter((v) => v.state !== 'signed-off');
  return {
    behindWorkdays: front?.workday != null ? Math.max(0, todayWorkday - front.workday) : 0,
    overdue: open.filter((v) => v.workday !== null && v.workday < todayWorkday).length,
    open: open.length,
  };
}

/** A task's name short enough for a headline: cut at a word before 48 characters when it runs past 56. */
export function headlineName(summary: string): string {
  if (summary.length <= 56) return summary;
  const cut = summary.slice(0, 48);
  const at = cut.lastIndexOf(' ');
  return `${(at > 24 ? cut.slice(0, at) : cut).replace(/[\s,;:–-]+$/, '')}…`;
}

/** Orders work item keys as people read them: MEC-3 before MEC-12. */
export function byKey(a: string, b: string): number {
  return a.localeCompare(b, 'en', { numeric: true });
}

/** Names the task holding the close up, in its own words, and what it holds up. */
function headline(
  views: readonly TaskView[],
  path: readonly string[],
  frontId: string | null,
  viewById: ReadonlyMap<string, TaskView>,
  nameOf: (id: AccountId) => string,
  viewer?: AccountId,
): Headline {
  if (views.length === 0) {
    return { title: 'No close tasks yet.', detail: 'Add tasks to the close project, or set up a sample close.' };
  }
  const front = frontId ? viewById.get(frontId) : undefined;
  if (!front) {
    const left = views.filter((v) => v.state !== 'signed-off').length;
    return left === 0
      ? { title: 'Every task in this close is signed off.', detail: 'Each one by someone other than the person who prepared it.' }
      : { title: `${left} ${left === 1 ? 'task is' : 'tasks are'} still open.`, detail: 'None of them blocks another.' };
  }
  const next = viewById.get(path[path.indexOf(front.id) + 1] ?? '');
  const after = path.length - path.indexOf(front.id) - 2;
  const holds = next
    ? ` Until it's signed off, ${headlineName(next.summary)} can't start${after > 0 ? `, nor ${after} more ${after === 1 ? 'task' : 'tasks'} after it` : ''}.`
    : ' It is the last step of the close.';

  switch (front.state) {
    case 'awaiting-signoff': {
      const mine = viewer !== undefined && front.prepared?.accountId === viewer;
      const by = mine ? 'You' : front.prepared ? nameOf(front.prepared.accountId) : 'Someone';
      const who = mine ? 'someone else has to' : 'anyone else can';
      return {
        title: `${headlineName(front.summary)} needs someone else's sign-off.`,
        detail: `${by} prepared ${front.key}, so ${who} sign it off.${holds}`,
      };
    }
    case 'ready':
      return {
        title: `${headlineName(front.summary)} hasn't been prepared.`,
        detail: `${front.key} is next on the critical path${front.assignee ? `, assigned to ${front.assignee}` : ''}.${holds}`,
      };
    case 'blocked':
      return { title: `${headlineName(front.summary)} is blocked.`, detail: `${front.key} waits on ${front.openBlockers.join(', ')}.${holds}` };
    default:
      return { title: `${headlineName(front.summary)} is next.`, detail: holds.trim() };
  }
}
