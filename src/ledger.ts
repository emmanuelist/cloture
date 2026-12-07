/**
 * Prepare and sign off, as the signed-in user. Every surface (the page now,
 * Rovo later) goes through here, so the rule is applied one way only:
 * read Jira as the user, decide with the pure rules, write the ledger
 * (first write wins), move the Jira task, then re-read what persisted.
 */
import type { LedgerEntry } from './domain/close';
import type { ActionResult, FailureCode, TaskAfter } from './domain/contract';
import { decidePrepare, decideSignOff, decideUndoPrepare, type Stamp } from './domain/signoff';
import { JiraError, type JiraTask, type Transition } from './jira';
import type { Settings, Step } from './storage';

export type { ActionResult } from './domain/contract';

export interface LedgerDeps {
  actor: string;
  now: () => string;
  settings: () => Promise<Settings | undefined>;
  /** All calls below run as the signed-in user. */
  getTask: (idOrKey: string) => Promise<JiraTask>;
  permissions: (issueId: string, perms: readonly string[]) => Promise<Record<string, boolean>>;
  transitions: (issueId: string) => Promise<Transition[]>;
  transition: (issueId: string, transitionId: string) => Promise<void>;
  ledger: (issueIds: readonly string[]) => Promise<Map<string, LedgerEntry>>;
  recordStep: (step: Step, issueId: string, stamp: Stamp) => Promise<{ won: boolean; stamp: Stamp }>;
  recordRefusal: (issueId: string) => Promise<void>;
  removeStep: (step: Step, issueId: string) => Promise<void>;
}

const fail = (code: FailureCode, message: string): ActionResult => ({ ok: false, code, message });

function jiraFailure(err: unknown, key: string): ActionResult {
  if (err instanceof JiraError && (err.status === 404 || err.status === 403)) {
    return fail('NOT_FOUND', `You can't see ${key} in Jira, so Cloture can't act on it.`);
  }
  if (err instanceof JiraError) {
    return fail('JIRA_ERROR', `Jira didn't answer as expected (${err.status}). Nothing was recorded; try again in a moment.`);
  }
  throw err;
}

/** Load the task and check it belongs to the close and the user may act on it. */
async function load(
  deps: LedgerDeps,
  issueKey: string,
  permission: string,
  denied: string,
): Promise<{ task: JiraTask } | { failure: ActionResult }> {
  const settings = await deps.settings();
  if (!settings) return { failure: fail('NOT_SET_UP', 'Choose the close project first.') };
  let task: JiraTask;
  let perms: Record<string, boolean>;
  try {
    task = await deps.getTask(issueKey);
    if (task.projectKey !== settings.closeProjectKey) {
      return { failure: fail('NOT_IN_CLOSE', `${task.key} isn't in the close project (${settings.closeProjectKey}).`) };
    }
    perms = await deps.permissions(task.id, [permission]);
  } catch (err) {
    return { failure: jiraFailure(err, issueKey) };
  }
  if (!perms[permission]) return { failure: fail('NO_PERMISSION', denied.replace('{key}', task.key)) };
  return { task };
}

async function after(deps: LedgerDeps, issueId: string): Promise<TaskAfter> {
  const [task, ledger] = await Promise.all([deps.getTask(issueId), deps.ledger([issueId])]);
  const entry = ledger.get(issueId) ?? {};
  return {
    id: task.id,
    key: task.key,
    statusName: task.statusName,
    statusCategory: task.statusCategory,
    prepared: entry.prepared ?? null,
    signedOff: entry.signedOff ?? null,
  };
}

export async function prepare(deps: LedgerDeps, issueKey: string): Promise<ActionResult> {
  const loaded = await load(deps, issueKey, 'EDIT_ISSUES', "You can't edit {key} in Jira, so you can't mark it prepared.");
  if ('failure' in loaded) return loaded.failure;
  const { task } = loaded;

  const record = (await deps.ledger([task.id])).get(task.id) ?? {};
  const decision = decidePrepare(record);
  if (!decision.ok) return fail(decision.refusal.code, decision.refusal.message);

  const r = await deps.recordStep('prepared', task.id, { accountId: deps.actor, at: deps.now() });
  if (!r.won) return fail('ALREADY_PREPARED', 'Someone else marked this task prepared a moment ago.');
  return { ok: true, task: await after(deps, task.id), jiraMoved: false, note: null };
}

/**
 * Take back a "prepared" mark just after making it. If a sign-off lands between the check and the
 * delete, the mark is put back, so a signed-off task never loses its preparer.
 */
export async function undoPrepare(deps: LedgerDeps, issueKey: string): Promise<ActionResult> {
  const loaded = await load(deps, issueKey, 'EDIT_ISSUES', "You can't edit {key} in Jira, so you can't change its preparation.");
  if ('failure' in loaded) return loaded.failure;
  const { task } = loaded;

  const record = (await deps.ledger([task.id])).get(task.id) ?? {};
  const decision = decideUndoPrepare({ record, actor: deps.actor, now: deps.now() });
  if (!decision.ok) return fail(decision.refusal.code, decision.refusal.message);

  await deps.removeStep('prepared', task.id);
  const now = (await deps.ledger([task.id])).get(task.id) ?? {};
  if (now.signedOff && record.prepared) {
    await deps.recordStep('prepared', task.id, record.prepared);
    return fail('ALREADY_SIGNED_OFF', 'Someone signed this task off a moment ago, so its preparation stands.');
  }
  return { ok: true, task: await after(deps, task.id), jiraMoved: false, note: null };
}

export async function signOff(deps: LedgerDeps, issueKey: string): Promise<ActionResult> {
  const loaded = await load(
    deps,
    issueKey,
    'TRANSITION_ISSUES',
    "You can't move {key} in Jira, so you can't sign it off.",
  );
  if ('failure' in loaded) return loaded.failure;
  const { task } = loaded;

  const ledger = await deps.ledger([task.id, ...task.blockedBy]);
  const record = ledger.get(task.id) ?? {};
  const openBlockerIds = task.blockedBy.filter((id) => !ledger.get(id)?.signedOff);
  let openDependencies: string[] = openBlockerIds;
  if (openBlockerIds.length > 0) {
    try {
      openDependencies = await Promise.all(openBlockerIds.map(async (id) => (await deps.getTask(id)).key));
    } catch {
      // Keep the ids: the refusal still holds even if a blocker's key can't be read.
    }
  }

  const decision = decideSignOff({ record, actor: deps.actor, openDependencies });
  if (!decision.ok) {
    if (decision.refusal.code === 'PREPARER_CANNOT_SIGN_OFF') await deps.recordRefusal(task.id);
    return fail(decision.refusal.code, decision.refusal.message);
  }

  const r = await deps.recordStep('signedoff', task.id, { accountId: deps.actor, at: deps.now() });
  if (!r.won) return fail('ALREADY_SIGNED_OFF', 'Someone else signed this task off a moment ago.');

  // The ledger now says signed off, so the enforcement trigger will let this move stand.
  let jiraMoved = false;
  let note: string | null = null;
  if (task.statusCategory !== 'done') {
    try {
      const toDone = (await deps.transitions(task.id)).find((t) => t.to.statusCategory?.key === 'done');
      if (toDone) {
        await deps.transition(task.id, toDone.id);
        jiraMoved = true;
      } else {
        note = `Signed off. ${task.key}'s workflow has no move to a done status from ${task.statusName}, so its Jira status is unchanged.`;
      }
    } catch (err) {
      const status = err instanceof JiraError ? ` (${err.status})` : '';
      note = `Signed off. Jira didn't move ${task.key} to done${status}; move it in Jira when you can.`;
    }
  }
  return { ok: true, task: await after(deps, task.id), jiraMoved, note };
}
