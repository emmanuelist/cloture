import Resolver from '@forge/resolver';
import api, { route } from '@forge/api';

/** What the page needs to greet the signed-in user. Read live from Jira. */
export interface Viewer {
  accountId: string;
  displayName: string;
}

interface JiraMyself {
  accountId: string;
  displayName: string;
}

const resolver = new Resolver();

resolver.define('getViewer', async (): Promise<Viewer> => {
  const res = await api.asUser().requestJira(route`/rest/api/3/myself`, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`Jira refused /myself (${res.status})`);
  }
  const me = (await res.json()) as JiraMyself;
  return { accountId: me.accountId, displayName: me.displayName };
});

export const handler = resolver.getDefinitions();
