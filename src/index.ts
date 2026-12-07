import Resolver from '@forge/resolver';
import api, { route } from '@forge/api';
import type { CloseProject, CloseResult, SaveResult } from './domain/contract';
import { previousMonthEnd } from './domain/workdays';
import {
  asUser,
  canAdministerProject,
  bulkCreateIssues,
  getCreateFieldIds,
  getCreateIssueTypes,
  getLinkTypes,
  getProjectName,
  JiraError,
  keysWithLabel,
  issuesByKey,
  linkBlocks,
} from './jira';
import { seedSampleClose, type SeedResult } from './seed';
import { prepare, signOff, undoPrepare, type ActionResult } from './ledger';
import { ledgerDeps, readClose, today } from './live';
import { getSettings, saveSettings } from './storage';

/** What the page needs to greet the signed-in user. Read live from Jira. */
export interface Viewer {
  accountId: string;
  displayName: string;
}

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

resolver.define('getClose', async (): Promise<CloseResult> => (await readClose()).result);

const keyOf = (payload: { issueKey?: unknown }) => (typeof payload.issueKey === 'string' ? payload.issueKey.trim() : '');

resolver.define(
  'prepare',
  async ({ payload }: { payload: { issueKey?: unknown } }): Promise<ActionResult> =>
    prepare(await ledgerDeps(), keyOf(payload)),
);

resolver.define(
  'undoPrepare',
  async ({ payload }: { payload: { issueKey?: unknown } }): Promise<ActionResult> =>
    undoPrepare(await ledgerDeps(), keyOf(payload)),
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
      readIssues: (keys) => issuesByKey(u, keys),
    },
    key,
    periodEnd,
  );
  if (result.ok) await saveSettings({ ...settings, periodEnd });
  return result;
});

export const handler = resolver.getDefinitions();
