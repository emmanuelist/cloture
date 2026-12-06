import Resolver from '@forge/resolver';
import { asUser, canAdministerProject, getProjectName, JiraError } from './jira';
import { getSettings, saveSettings } from './storage';
import api, { route } from '@forge/api';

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
  const saved = await saveSettings({ closeProjectKey: key });
  return { ok: true, project: { key: saved.closeProjectKey, name } };
});

export const handler = resolver.getDefinitions();
