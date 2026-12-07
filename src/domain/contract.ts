/**
 * What the resolvers return to the page. Types only, shared by the backend and
 * the Custom UI so the two can't drift.
 */
import type { CloseView } from './close';
import type { Stamp } from './signoff';

export interface CloseProject {
  key: string;
  name: string;
}

export type CloseResult =
  | { state: 'not-set-up' }
  | { state: 'project-missing'; projectKey: string }
  | { state: 'ready'; project: CloseProject; close: CloseView; names: Record<string, string>; viewer: string };

export type FailureCode =
  | 'NOT_SET_UP'
  | 'NOT_FOUND'
  | 'NOT_IN_CLOSE'
  | 'NO_PERMISSION'
  | 'JIRA_ERROR'
  | 'NOT_PREPARED'
  | 'ALREADY_PREPARED'
  | 'ALREADY_SIGNED_OFF'
  | 'PREPARER_CANNOT_SIGN_OFF'
  | 'DEPENDENCIES_OPEN'
  | 'NOT_PREPARER'
  | 'UNDO_EXPIRED';

export interface TaskAfter {
  id: string;
  key: string;
  statusName: string;
  statusCategory: string;
  prepared: Stamp | null;
  signedOff: Stamp | null;
}

export type ActionResult =
  | { ok: true; task: TaskAfter; jiraMoved: boolean; note: string | null }
  | { ok: false; code: FailureCode; message: string };

export type SeedResult = { ok: true; created: string[]; links: number; notes: string[] } | { ok: false; message: string };

export type SaveResult = { ok: true; project: CloseProject } | { ok: false; message: string };
