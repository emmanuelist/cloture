/**
 * Thin, typed Jira REST v3 calls. Each takes the requester explicitly so the
 * caller decides whose permissions apply: asUser for anything a person asked
 * for, asApp only for Cloture's own enforcement.
 */
import api, { route, type Route } from '@forge/api';

type Requester = { requestJira: (url: Route, init?: RequestInit) => Promise<Response> };
export const asApp = (): Requester => api.asApp() as unknown as Requester;
export const asUser = (): Requester => api.asUser() as unknown as Requester;

interface RequestInit {
  method?: string;
  headers?: Record<string, string>;
  body?: string;
}
interface Response {
  ok: boolean;
  status: number;
  json: () => Promise<unknown>;
  text: () => Promise<string>;
}

export class JiraError extends Error {
  constructor(
    readonly status: number,
    readonly path: string,
    detail: string,
  ) {
    super(`Jira returned ${status} for ${path}${detail ? `: ${detail}` : ''}`);
  }
}

async function send<T>(who: Requester, path: Route, init: RequestInit = {}): Promise<T> {
  const res = await who.requestJira(path, {
    ...init,
    headers: { Accept: 'application/json', 'Content-Type': 'application/json', ...init.headers },
  });
  if (!res.ok) throw new JiraError(res.status, path.value, (await res.text()).slice(0, 300));
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export interface IssueStatus {
  id: string;
  key: string;
  projectKey: string;
  statusId: string;
  statusName: string;
  statusCategory: string;
}

export async function getIssueStatus(who: Requester, issueIdOrKey: string): Promise<IssueStatus> {
  const issue = await send<{
    id: string;
    key: string;
    fields: { project: { key: string }; status: { id: string; name: string; statusCategory: { key: string } } };
  }>(who, route`/rest/api/3/issue/${issueIdOrKey}?fields=status,project`);
  return {
    id: issue.id,
    key: issue.key,
    projectKey: issue.fields.project.key,
    statusId: issue.fields.status.id,
    statusName: issue.fields.status.name,
    statusCategory: issue.fields.status.statusCategory.key,
  };
}

export interface Transition {
  id: string;
  name: string;
  to: { id: string; name: string };
}

export async function getTransitions(who: Requester, issueIdOrKey: string): Promise<Transition[]> {
  const r = await send<{ transitions: Transition[] }>(who, route`/rest/api/3/issue/${issueIdOrKey}/transitions`);
  return r.transitions;
}

export async function doTransition(who: Requester, issueIdOrKey: string, transitionId: string): Promise<void> {
  await send<unknown>(who, route`/rest/api/3/issue/${issueIdOrKey}/transitions`, {
    method: 'POST',
    body: JSON.stringify({ transition: { id: transitionId } }),
  });
}

export async function addComment(who: Requester, issueIdOrKey: string, text: string): Promise<void> {
  const body = { type: 'doc', version: 1, content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] };
  await send<unknown>(who, route`/rest/api/3/issue/${issueIdOrKey}/comment`, {
    method: 'POST',
    body: JSON.stringify({ body }),
  });
}

export async function getProjectName(who: Requester, projectKey: string): Promise<string> {
  const p = await send<{ key: string; name: string }>(who, route`/rest/api/3/project/${projectKey}`);
  return p.name;
}

/** Project admins and Jira admins (who can administer every project) both qualify. */
export async function canAdministerProject(who: Requester, projectKey: string): Promise<boolean> {
  const params = new URLSearchParams({ projectKey, permissions: 'ADMINISTER_PROJECTS,ADMINISTER' });
  const r = await send<{ permissions: Record<string, { havePermission: boolean }> }>(
    who,
    route`/rest/api/3/mypermissions?${params}`,
  );
  return (
    r.permissions['ADMINISTER_PROJECTS']?.havePermission === true || r.permissions['ADMINISTER']?.havePermission === true
  );
}
