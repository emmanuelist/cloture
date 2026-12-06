/**
 * Cloture's own records, in Forge storage (per installation, not editable by
 * Jira users). Jira owns the tasks; this owns settings and the sign-off ledger.
 */
import { kvs } from '@forge/kvs';
import type { SignOffRecord } from './domain/signoff';

export interface Settings {
  /** Key of the Jira project that holds the close. */
  closeProjectKey: string;
}

const SETTINGS_KEY = 'settings';
const ledgerKey = (issueId: string) => `signoff-${issueId}`;

export async function getSettings(): Promise<Settings | undefined> {
  return kvs.get<Settings>(SETTINGS_KEY);
}

export async function saveSettings(settings: Settings): Promise<Settings> {
  await kvs.set(SETTINGS_KEY, settings);
  const saved = await getSettings();
  if (!saved) throw new Error('Settings did not persist.');
  return saved;
}

export async function getSignOffRecord(issueId: string): Promise<SignOffRecord> {
  return (await kvs.get<SignOffRecord>(ledgerKey(issueId))) ?? {};
}
