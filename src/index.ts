import Resolver from '@forge/resolver';
import api, { route } from '@forge/api';
import { buildClose, type CloseView } from './domain/close';
import { previousMonthEnd } from './domain/workdays';
import {
  asUser,
  canAdministerProject,
  bulkCreateIssues,
  doTransition,
  getCreateFieldIds,
  getCreateIssueTypes,
  getDisplayNames,
  getLinkTypes,
  getProjectName,
  getTask,
  getTransitions,
  JiraError,
  keysWithLabel,
  linkBlocks,
  myIssuePermissions,
  searchTasks,
} from './jira';
import { seedSampleClose, type SeedResult } from './seed';
import { prepare, signOff, type ActionResult, type LedgerDeps } from './ledger';
import { getLedger, getSettings, recordRefusal, recordStep, saveSettings } from './storage';

/** What the page needs to greet the signed-in user. Read live from Jira. */
export interface Viewer {
  accountId: string;
  displayName: string;
}

export interface CloseProject {
  key: string;
  name: string;
}

export type SaveResult = { ok: true; project: CloseProject } | { ok: false; message: string };

const PROJECT_KEY = /^[A-Z][A-Z0-9_]{1,9}$/;

const resolver = new Resolver();

resolver.define('getViewer', async (): Promise<Viewer> => {
  const res = await api.asUser().requestJira(route`/rest/api/3/myself`, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) throw new Error(`Jira refused /myself (${res.status})`);
  const me = (await res.json()) as Viewer;
  return { accountId: me.accountId, displayName: me.displayName };
});

/**
 * The configured close project. Always an object: a bare `null` from a resolver
 * doesn't reach the page as `null`, so "not set up" is explicit.
 */
resolver.define('getCloseProject', async (): Promise<{ project: CloseProject | null }> => {
  const settings = await getSettings();
  if (!settings) return { project: null };
  try {
    return { project: { key: settings.closeProjectKey, name: await getProjectName(asUser(), settings.closeProjectKey) } };
  } catch (err) {
    if (err instanceof JiraError && err.status === 404) return { project: { key: settings.closeProjectKey, name: '' } };
    throw err;
  }
});

/** First-run setup: only someone who administers the project can make it the close project. */
resolver.define('saveCloseProject', async ({ payload }: { payload: { projectKey?: unknown } }): Promise<SaveResult> => {
  const key = typeof payload.projectKey === 'string' ? payload.projectKey.trim().toUpperCase() : '';
  if (!PROJECT_KEY.test(key)) {
    return { ok: false, message: 'Enter a Jira project key, like CLOSE or FIN.' };
  }
  let name: string;
  try {
    name = await getProjectName(asUser(), key);
  } catch (err) {
    if (err instanceof JiraError && (err.status === 404 || err.status === 403)) {
      return { ok: false, message: `There's no project ${key} that you can see on this site.` };
    }
    throw err;
  }
  if (!(await canAdministerProject(asUser(), key))) {
    return { ok: false, message: `Only an administrator of ${key} can make it the close project.` };
  }
  const previous = await getSettings();
  const saved = await saveSettings(previous?.closeProjectKey === key ? previous : { closeProjectKey: key });
  return { ok: true, project: { key: saved.closeProjectKey, name } };
});

const today = () => new Date().toISOString().slice(0, 10);

export type CloseResult =
  | { state: 'not-set-up' }
  | { state: 'project-missing'; projectKey: string }
  | { state: 'ready'; project: CloseProject; close: CloseView; names: Record<string, string>; viewer: string };

/** The whole close: tasks from Jira (as the user), sign-offs from the ledger, names from Jira. */
/** The signed-in user's account id, read from Jira as that user. */
async function myAccountId(): Promise<string> {
  const res = await api.asUser().requestJira(route`/rest/api/3/myself`, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`Jira refused /myself (${res.status})`);
  return ((await res.json()) as Viewer).accountId;
}

resolver.define('getClose', async (): Promise<CloseResult> => {
  const settings = await getSettings();
  if (!settings) return { state: 'not-set-up' };
  let name: string;
  try {
    name = await getProjectName(asUser(), settings.closeProjectKey);
  } catch (err) {
    if (err instanceof JiraError && (err.status === 404 || err.status === 403)) {
      return { state: 'project-missing', projectKey: settings.closeProjectKey };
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
  const close = buildClose({
    tasks,
    ledger,
    periodEnd: settings.periodEnd ?? previousMonthEnd(now),
    today: now,
    nameOf: (id) => names.get(id) ?? 'someone',
  });
  return {
    state: 'ready',
    project: { key: settings.closeProjectKey, name },
    close,
    names: Object.fromEntries(names),
    viewer: await myAccountId(),
  };
});

async function ledgerDeps(): Promise<LedgerDeps> {
  const accountId = await myAccountId();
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
  };
}

const keyOf = (payload: { issueKey?: unknown }) => (typeof payload.issueKey === 'string' ? payload.issueKey.trim() : '');

resolver.define(
  'prepare',
  async ({ payload }: { payload: { issueKey?: unknown } }): Promise<ActionResult> =>
    prepare(await ledgerDeps(), keyOf(payload)),
);

resolver.define(
  'signOff',
  async ({ payload }: { payload: { issueKey?: unknown } }): Promise<ActionResult> =>
    signOff(await ledgerDeps(), keyOf(payload)),
);

/** "Set up a sample close": project admins only, into the configured close project. */
resolver.define('seedSampleClose', async (): Promise<SeedResult> => {
  const settings = await getSettings();
  if (!settings) return { ok: false, message: 'Choose the close project first.' };
  const key = settings.closeProjectKey;
  if (!(await canAdministerProject(asUser(), key))) {
    return { ok: false, message: `Only an administrator of ${key} can add the sample close.` };
  }
  const periodEnd = settings.periodEnd ?? previousMonthEnd(today());
  const u = asUser();
  const result = await seedSampleClose(
    {
      keysWithLabel: (p, l) => keysWithLabel(u, p, l),
      issueTypes: (p) => getCreateIssueTypes(u, p),
      createFields: (p, t) => getCreateFieldIds(u, p, t),
      bulkCreate: (issues) => bulkCreateIssues(u, issues),
      linkTypes: () => getLinkTypes(u),
      linkBlocks: (t, a, b) => linkBlocks(u, t, a, b),
    },
    key,
    periodEnd,
  );
  if (result.ok) await saveSettings({ ...settings, periodEnd });
  return result;
});

export const handler = resolver.getDefinitions();
