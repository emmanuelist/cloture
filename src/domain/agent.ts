/**
 * What the Rovo agent reads: the same computed close the page draws, flattened
 * into plain fields a model can quote without inventing anything. Every task,
 * key and name here comes from Jira or Cloture's ledger via `buildClose`.
 */
import { byKey, type CloseView, type TaskState, type TaskView } from './close';
import type { ActionResult } from './contract';
import { dateOfWorkday, type IsoDate } from './workdays';

export const RULE = 'The person who prepared a task can never sign it off. Someone else must.';

const STATE_WORDS: Record<TaskState, string> = {
  'signed-off': 'signed off',
  'awaiting-signoff': 'awaiting sign-off by a second person',
  ready: 'ready to prepare',
  blocked: 'blocked',
};

export interface AgentTask {
  key: string;
  summary: string;
  /** "WD2 (2026-12-02)", or null without a due date. */
  due: string | null;
  state: string;
  owner: string | null;
  preparedBy: string | null;
  signedOffBy: string | null;
  /** Open tasks this one waits on. */
  waitingOn: string[];
  /** Open tasks that wait on this one (its "blocks" links), sorted by key. */
  holdsUp: string[];
  onCriticalPath: boolean;
  entity: string | null;
  /** Times the preparer tried to sign this task off and Cloture refused. */
  selfSignOffsRefused: number;
}

export interface AgentClose {
  project: { key: string; name: string };
  rule: string;
  periodEnd: IsoDate;
  today: { date: IsoDate; workday: string };
  headline: string;
  /** Workdays the first open task on the critical path is past its due workday (0 = on time). */
  criticalPathBehindWorkdays: number;
  /** The task the close is waiting on now, and what has to happen to it. */
  next: { key: string; summary: string; needs: string } | null;
  criticalPath: string[];
  counts: { total: number; signedOff: number; awaitingSignOff: number; readyToPrepare: number; blocked: number; selfSignOffsRefused: number };
  overdue: AgentTask[];
  /** freesWhenSignedOff: open tasks for which this is the last open blocker, so its sign-off lets them start. */
  awaitingSignOff: Array<AgentTask & { whoCanSignOff: string; freesWhenSignedOff: string[] }>;
  blocked: AgentTask[];
  tasks: AgentTask[];
  /** Set when the list was cut to keep the answer small. */
  truncated: boolean;
}

const wd = (n: number) => (n < 0 ? `WD-${-n}` : `WD${n}`);
const MAX_TASKS = 60;

export function summarizeForAgent(input: {
  project: { key: string; name: string };
  close: CloseView;
  owners: ReadonlyMap<string, string | null>;
  nameOf: (accountId: string) => string;
}): AgentClose {
  const { close, owners, nameOf } = input;
  // Reverse of openBlockers: who is waiting on each task.
  const waiters = new Map<string, TaskView[]>();
  for (const t of close.tasks) for (const k of t.openBlockers) waiters.set(k, [...(waiters.get(k) ?? []), t]);
  const holdsUp = (t: TaskView) => (waiters.get(t.key) ?? []).map((w) => w.key).sort(byKey);
  const frees = (t: TaskView) =>
    (waiters.get(t.key) ?? []).filter((w) => w.openBlockers.length === 1).map((w) => w.key).sort(byKey);
  const toAgent = (t: TaskView): AgentTask => ({
    key: t.key,
    summary: t.summary,
    due: t.workday !== null && t.dueDate ? `${wd(t.workday)} (${t.dueDate})` : null,
    state: STATE_WORDS[t.state],
    owner: owners.get(t.id) ?? null,
    preparedBy: t.prepared ? nameOf(t.prepared.accountId) : null,
    signedOffBy: t.signedOff ? nameOf(t.signedOff.accountId) : null,
    waitingOn: [...t.openBlockers],
    holdsUp: holdsUp(t),
    onCriticalPath: t.onCriticalPath,
    entity: t.entity,
    selfSignOffsRefused: t.refusals,
  });

  const byId = new Map(close.tasks.map((t) => [t.id, t]));
  const front = close.frontId ? byId.get(close.frontId) : undefined;
  let next: AgentClose['next'] = null;
  if (front) {
    const preparer = front.prepared ? nameOf(front.prepared.accountId) : null;
    const needs =
      front.state === 'awaiting-signoff'
        ? `a sign-off by anyone except ${preparer ?? 'its preparer'}`
        : front.state === 'ready'
          ? 'someone to prepare it'
          : front.state === 'blocked'
            ? `its blockers first: ${front.openBlockers.join(', ')}`
            : 'nothing';
    next = { key: front.key, summary: front.summary, needs };
  }

  const open = close.tasks.filter((t) => t.state !== 'signed-off');
  const all = close.tasks.slice(0, MAX_TASKS).map(toAgent);
  return {
    project: input.project,
    rule: RULE,
    periodEnd: close.periodEnd,
    today: { date: close.today, workday: `${wd(close.todayWorkday)} (counts as ${dateOfWorkday(close.todayWorkday, close.periodEnd)})` },
    headline: [close.headline.title, close.headline.detail].filter(Boolean).join(' '),
    criticalPathBehindWorkdays: close.pace.behindWorkdays,
    next,
    criticalPath: close.criticalPath.map((id) => byId.get(id)?.key ?? id),
    counts: {
      total: close.tasks.length,
      signedOff: close.counts.signedOff,
      awaitingSignOff: close.counts.awaiting,
      readyToPrepare: close.counts.ready,
      blocked: close.counts.blocked,
      selfSignOffsRefused: close.counts.refusals,
    },
    overdue: open.filter((t) => t.workday !== null && t.workday < close.todayWorkday).map(toAgent),
    awaitingSignOff: close.tasks
      .filter((t) => t.state === 'awaiting-signoff')
      .map((t) => ({
        ...toAgent(t),
        whoCanSignOff: `anyone except ${t.prepared ? nameOf(t.prepared.accountId) : 'the preparer'}`,
        freesWhenSignedOff: frees(t),
      })),
    blocked: close.tasks.filter((t) => t.state === 'blocked').map(toAgent),
    tasks: all,
    truncated: close.tasks.length > MAX_TASKS,
  };
}

export interface AgentActionReply {
  /** "done" only when the ledger (and, for a sign-off, Jira) says so after a re-read. */
  outcome: 'done' | 'refused' | 'not done';
  message: string;
  task?: { key: string; jiraStatus: string; preparedBy: string | null; signedOffBy: string | null };
}

const REFUSALS = new Set(['PREPARER_CANNOT_SIGN_OFF', 'DEPENDENCIES_OPEN', 'NOT_PREPARED', 'ALREADY_PREPARED', 'ALREADY_SIGNED_OFF']);

/** Turn a ledger result into what the agent may say. It never reports a move the re-read didn't show. */
export function agentActionReply(
  kind: 'prepare' | 'signOff',
  r: ActionResult,
  nameOf: (accountId: string) => string,
): AgentActionReply {
  if (!r.ok) {
    return { outcome: REFUSALS.has(r.code) ? 'refused' : 'not done', message: r.message };
  }
  const t = r.task;
  const task = {
    key: t.key,
    jiraStatus: t.statusName,
    preparedBy: t.prepared ? nameOf(t.prepared.accountId) : null,
    signedOffBy: t.signedOff ? nameOf(t.signedOff.accountId) : null,
  };
  if (kind === 'prepare') {
    return { outcome: 'done', message: `${t.key} is marked prepared by ${task.preparedBy ?? 'you'}. Someone else must sign it off.`, task };
  }
  const moved = r.jiraMoved ? ` Jira moved it to ${t.statusName}.` : '';
  return { outcome: 'done', message: r.note ?? `${t.key} is signed off by ${task.signedOffBy ?? 'you'}.${moved}`, task };
}
