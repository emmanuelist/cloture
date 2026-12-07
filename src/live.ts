/**
 * The live wiring shared by every surface (the page's resolvers and the Rovo
 * actions): who is signed in, the ledger's dependencies, and the close read
 * from Jira and the ledger. One path, so the page and Rovo can't disagree.
 */
import api, { route } from '@forge/api';
import { buildClose } from './domain/close';
import type { CloseResult } from './domain/contract';
import { previousMonthEnd } from './domain/workdays';
import {
  asUser,
  doTransition,
  getDisplayNames,
  getProjectName,
  getTask,
  getTransitions,
  JiraError,
  myIssuePermissions,
  searchTasks,
  type JiraTask,
} from './jira';
import type { LedgerDeps } from './ledger';
import { getLedger, getSettings, recordRefusal, recordStep, removeStep } from './storage';

export const today = () => new Date().toISOString().slice(0, 10);

/** The signed-in user, read from Jira as that user. */
export async function me(): Promise<{ accountId: string; displayName: string }> {
  const res = await api.asUser().requestJira(route`/rest/api/3/myself`, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`Jira refused /myself (${res.status})`);
  const m = (await res.json()) as { accountId: string; displayName: string };
  return { accountId: m.accountId, displayName: m.displayName };
}

export async function ledgerDeps(): Promise<LedgerDeps> {
  const { accountId } = await me();
  return {
    actor: accountId,
    now: () => new Date().toISOString(),
    settings: getSettings,
    getTask: (k) => getTask(asUser(), k),
    permissions: (id, perms) => myIssuePermissions(asUser(), id, perms),
    transitions: (id) => getTransitions(asUser(), id),
    transition: (id, tid) => doTransition(asUser(), id, tid),
    ledger: getLedger,
    recordStep,
    recordRefusal,
    removeStep,
  };
}

/** The close as the signed-in user can see it, plus the Jira tasks it was built from. */
export async function readClose(): Promise<{ result: CloseResult; tasks: JiraTask[] }> {
  const settings = await getSettings();
  if (!settings) return { result: { state: 'not-set-up' }, tasks: [] };
  let name: string;
  try {
    name = await getProjectName(asUser(), settings.closeProjectKey);
  } catch (err) {
    if (err instanceof JiraError && (err.status === 404 || err.status === 403)) {
      return { result: { state: 'project-missing', projectKey: settings.closeProjectKey }, tasks: [] };
    }
    throw err;
  }
  const tasks = await searchTasks(asUser(), settings.closeProjectKey);
  const ledger = await getLedger(tasks.map((t) => t.id));
  const people = [...ledger.values()].flatMap((e) => [e.prepared?.accountId, e.signedOff?.accountId]);
  const names = await getDisplayNames(
    asUser(),
    people.filter((p): p is string => typeof p === 'string'),
  );
  const now = today();
  const viewer = (await me()).accountId;
  const close = buildClose({
    tasks,
    ledger,
    periodEnd: settings.periodEnd ?? previousMonthEnd(now),
    today: now,
    nameOf: (id) => names.get(id) ?? 'someone',
    viewer,
  });
  return {
    result: {
      state: 'ready',
      project: { key: settings.closeProjectKey, name },
      close,
      names: Object.fromEntries(names),
      viewer,
    },
    tasks,
  };
}
