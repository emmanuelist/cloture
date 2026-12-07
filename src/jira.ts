/**
 * Thin, typed Jira REST v3 calls. Each takes the requester explicitly so the
 * caller decides whose permissions apply: asUser for anything a person asked
 * for, asApp only for Cloture's own enforcement.
 */
import api, { route, type Route } from '@forge/api';
import type { CloseTask } from './domain/close';
import { SAMPLE_LABEL } from './domain/sample';
import { isIsoDate } from './domain/workdays';

export type Requester = { requestJira: (url: Route, init?: RequestInit) => Promise<Response> };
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
  // Some writes answer 201 with an empty body (POST /issueLink, seen live): read text, parse only if there is any.
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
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
  to: { id: string; name: string; statusCategory?: { key: string } };
}

/** Fields Cloture reads for every close task. */
const TASK_FIELDS = ['summary', 'duedate', 'status', 'labels', 'issuelinks', 'project', 'assignee'];

interface RawIssue {
  id: string;
  key: string;
  fields: {
    summary?: string;
    duedate?: string | null;
    status?: { id: string; name: string; statusCategory?: { key: string } };
    labels?: string[];
    project?: { key: string };
    assignee?: { accountId: string; displayName?: string } | null;
    issuelinks?: Array<{
      type?: { name?: string; inward?: string; outward?: string };
      inwardIssue?: { id: string; key?: string };
      outwardIssue?: { id: string; key?: string };
    }>;
  };
}

export interface JiraTask extends CloseTask {
  projectKey: string;
  /** The Jira assignee's display name: the task's owner. Null when unassigned. */
  assignee: string | null;
}

const ENTITY_LABEL = /^entity-([A-Za-z0-9]{1,8})$/;
const isBlocksType = (t: { name?: string; outward?: string } | undefined) =>
  t?.name === 'Blocks' || t?.outward?.toLowerCase() === 'blocks';

/** Jira's issue as a close task. On issue X, a Blocks link carrying `inwardIssue: Y` reads "X is blocked by Y". */
export function toTask(raw: RawIssue): JiraTask {
  const f = raw.fields;
  const entity = f.labels?.map((l) => ENTITY_LABEL.exec(l)?.[1]).find((e) => e !== undefined) ?? null;
  return {
    id: raw.id,
    key: raw.key,
    projectKey: f.project?.key ?? '',
    assignee: f.assignee?.displayName ?? null,
    summary: f.summary ?? raw.key,
    dueDate: f.duedate && isIsoDate(f.duedate) ? f.duedate : null,
    statusName: f.status?.name ?? '',
    statusCategory: f.status?.statusCategory?.key ?? '',
    blockedBy: (f.issuelinks ?? []).filter((l) => isBlocksType(l.type) && l.inwardIssue).map((l) => l.inwardIssue?.id ?? ''),
    entity: entity ? entity.toUpperCase() : null,
    sample: f.labels?.includes(SAMPLE_LABEL) ?? false,
  };
}

export async function getTask(who: Requester, issueIdOrKey: string): Promise<JiraTask> {
  const params = new URLSearchParams({ fields: TASK_FIELDS.join(',') });
  return toTask(await send<RawIssue>(who, route`/rest/api/3/issue/${issueIdOrKey}?${params}`));
}

/** Every task in the close project, following Jira's page tokens. */
export async function searchTasks(who: Requester, projectKey: string): Promise<JiraTask[]> {
  const out: JiraTask[] = [];
  let nextPageToken: string | undefined;
  for (let page = 0; page < 20; page++) {
    const r = await send<{ issues: RawIssue[]; nextPageToken?: string }>(who, route`/rest/api/3/search/jql`, {
      method: 'POST',
      body: JSON.stringify({
        jql: `project = "${projectKey}" ORDER BY duedate ASC, key ASC`,
        fields: TASK_FIELDS,
        maxResults: 100,
        ...(nextPageToken ? { nextPageToken } : {}),
      }),
    });
    out.push(...r.issues.map(toTask));
    if (!r.nextPageToken) break;
    nextPageToken = r.nextPageToken;
  }
  return out;
}

/** Whether the caller holds each permission on one issue. */
export async function myIssuePermissions(
  who: Requester,
  issueId: string,
  permissions: readonly string[],
): Promise<Record<string, boolean>> {
  const params = new URLSearchParams({ issueId, permissions: permissions.join(',') });
  const r = await send<{ permissions: Record<string, { havePermission: boolean }> }>(
    who,
    route`/rest/api/3/mypermissions?${params}`,
  );
  return Object.fromEntries(permissions.map((p) => [p, r.permissions[p]?.havePermission === true]));
}

/** Display names for account ids; unknown ids are left out. */
export async function getDisplayNames(who: Requester, accountIds: readonly string[]): Promise<Map<string, string>> {
  const names = new Map<string, string>();
  const unique = [...new Set(accountIds)];
  for (let i = 0; i < unique.length; i += 50) {
    const params = new URLSearchParams();
    for (const id of unique.slice(i, i + 50)) params.append('accountId', id);
    const r = await send<{ values: Array<{ accountId: string; displayName: string }> }>(
      who,
      route`/rest/api/3/user/bulk?${params}`,
    );
    for (const u of r.values) names.set(u.accountId, u.displayName);
  }
  return names;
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

export interface IssueTypeRef {
  id: string;
  name: string;
  subtask: boolean;
}

/** Issue types the caller can create in a project. */
export async function getCreateIssueTypes(who: Requester, projectKey: string): Promise<IssueTypeRef[]> {
  const r = await send<{ issueTypes?: IssueTypeRef[] }>(who, route`/rest/api/3/issue/createmeta/${projectKey}/issuetypes`);
  return r.issueTypes ?? [];
}

/** Field ids on the create screen for one issue type. */
export async function getCreateFieldIds(who: Requester, projectKey: string, issueTypeId: string): Promise<string[]> {
  const params = new URLSearchParams({ maxResults: '200' });
  const r = await send<{ fields?: Array<{ fieldId: string }> }>(
    who,
    route`/rest/api/3/issue/createmeta/${projectKey}/issuetypes/${issueTypeId}?${params}`,
  );
  return (r.fields ?? []).map((f) => f.fieldId);
}

export interface BulkCreateResult {
  issues: Array<{ id: string; key: string }>;
  errors: Array<{ failedElementNumber?: number; elementErrors?: { errors?: Record<string, string>; errorMessages?: string[] } }>;
}

export async function bulkCreateIssues(who: Requester, issueUpdates: Array<{ fields: Record<string, unknown> }>): Promise<BulkCreateResult> {
  const r = await send<Partial<BulkCreateResult>>(who, route`/rest/api/3/issue/bulk`, {
    method: 'POST',
    body: JSON.stringify({ issueUpdates }),
  });
  return { issues: r.issues ?? [], errors: r.errors ?? [] };
}

export interface LinkTypeRef {
  id: string;
  name: string;
  inward: string;
  outward: string;
}

export async function getLinkTypes(who: Requester): Promise<LinkTypeRef[]> {
  const r = await send<{ issueLinkTypes?: LinkTypeRef[] }>(who, route`/rest/api/3/issueLinkType`);
  return r.issueLinkTypes ?? [];
}

/** Record "blocker blocks blocked". The issue that performs the outward verb goes in inwardIssue (CONTEXT trap 1). */
export async function linkBlocks(who: Requester, linkTypeId: string, blockerKey: string, blockedKey: string): Promise<void> {
  await send<unknown>(who, route`/rest/api/3/issueLink`, {
    method: 'POST',
    body: JSON.stringify({ type: { id: linkTypeId }, inwardIssue: { key: blockerKey }, outwardIssue: { key: blockedKey } }),
  });
}

/**
 * Read issues straight by key (GET /rest/api/3/issue/{key}), with the keys of the tasks that block each one.
 * Unlike search this has no index lag, so it sees issues the moment they are created.
 */
export async function issuesByKey(
  who: Requester,
  keys: string[],
): Promise<Array<{ key: string; summary: string; blockedBy: string[] }>> {
  const params = new URLSearchParams({ fields: 'summary,issuelinks' });
  const raws = await Promise.all(keys.map((k) => send<RawIssue>(who, route`/rest/api/3/issue/${k}?${params}`)));
  return raws.map((i) => ({
    key: i.key,
    summary: i.fields.summary ?? '',
    blockedBy: (i.fields.issuelinks ?? []).filter((l) => isBlocksType(l.type) && l.inwardIssue?.key).map((l) => l.inwardIssue?.key ?? ''),
  }));
}

/** Tasks in a project carrying a label, with the keys of the tasks that block each one. */
export async function keysWithLabel(
  who: Requester,
  projectKey: string,
  label: string,
): Promise<Array<{ key: string; summary: string; blockedBy: string[] }>> {
  const r = await send<{ issues: RawIssue[] }>(who, route`/rest/api/3/search/jql`, {
    method: 'POST',
    body: JSON.stringify({ jql: `project = "${projectKey}" AND labels = "${label}"`, fields: ['summary', 'issuelinks'], maxResults: 100 }),
  });
  return r.issues.map((i) => ({
    key: i.key,
    summary: i.fields.summary ?? '',
    blockedBy: (i.fields.issuelinks ?? []).filter((l) => isBlocksType(l.type) && l.inwardIssue?.key).map((l) => l.inwardIssue?.key ?? ''),
  }));
}
