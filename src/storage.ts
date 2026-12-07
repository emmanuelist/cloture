/**
 * Cloture's own records, in Forge storage (per installation, not editable by
 * Jira users). Jira owns the tasks; this owns settings and the sign-off ledger.
 *
 * Each ledger step is its own key, written with FAIL_IF_EXISTS, so when two
 * people act on a task at the same moment exactly one of them is recorded.
 */
import { kvs } from '@forge/kvs';
import type { LedgerEntry } from './domain/close';
import type { Stamp } from './domain/signoff';
import type { IsoDate } from './domain/workdays';

export interface Settings {
  /** Key of the Jira project that holds the close. */
  closeProjectKey: string;
  /** Last day of the month being closed; workdays count from here. Absent means "the previous month end". */
  periodEnd?: IsoDate;
}

export type Step = 'prepared' | 'signedoff';

const SETTINGS_KEY = 'settings';
const stepKey = (step: Step, issueId: string) => `${step}-${issueId}`;
const refusalsKey = (issueId: string) => `refusals-${issueId}`;
const BATCH = 20;

export async function getSettings(): Promise<Settings | undefined> {
  return kvs.get<Settings>(SETTINGS_KEY);
}

export async function saveSettings(settings: Settings): Promise<Settings> {
  await kvs.set(SETTINGS_KEY, settings);
  const saved = await getSettings();
  if (!saved) throw new Error('Settings did not persist.');
  return saved;
}

export async function getLedgerEntry(issueId: string): Promise<LedgerEntry> {
  return (await getLedger([issueId])).get(issueId) ?? {};
}

/** The ledger for many tasks at once; tasks with no entries map to {}. */
export async function getLedger(issueIds: readonly string[]): Promise<Map<string, LedgerEntry>> {
  const out = new Map<string, LedgerEntry>(issueIds.map((id) => [id, {}]));
  const keys = issueIds.flatMap((id) => [stepKey('prepared', id), stepKey('signedoff', id), refusalsKey(id)]);
  for (let i = 0; i < keys.length; i += BATCH) {
    const r = await kvs.batchGet<Stamp | number>(keys.slice(i, i + BATCH).map((key) => ({ key })));
    // A task nobody has stamped yet has no ledger keys: Forge reports those as KEY_NOT_FOUND (seen live, v3.3.0).
    const failed = r.failedKeys.filter((f) => f.error.code !== 'KEY_NOT_FOUND');
    if (failed.length > 0) {
      throw new Error(`Couldn't read the sign-off ledger (${failed[0]?.error.code ?? 'unknown error'}).`);
    }
    for (const { key, value } of r.successfulKeys) {
      const dash = key.indexOf('-');
      const kind = key.slice(0, dash);
      const entry = out.get(key.slice(dash + 1));
      if (!entry) continue;
      if (kind === 'prepared' && typeof value === 'object') entry.prepared = value;
      if (kind === 'signedoff' && typeof value === 'object') entry.signedOff = value;
      if (kind === 'refusals' && typeof value === 'number') entry.refusals = value;
    }
  }
  return out;
}

/**
 * Record a step unless one is already recorded. Returns the stamp that is in
 * the ledger afterwards: ours if we won, the earlier one if someone beat us.
 */
export async function recordStep(step: Step, issueId: string, stamp: Stamp): Promise<{ won: boolean; stamp: Stamp }> {
  const key = stepKey(step, issueId);
  try {
    await kvs.set(key, stamp, { keyPolicy: 'FAIL_IF_EXISTS' });
  } catch (err) {
    const existing = await kvs.get<Stamp>(key);
    if (existing) return { won: false, stamp: existing };
    throw err;
  }
  const saved = await kvs.get<Stamp>(key);
  if (!saved) throw new Error('The sign-off ledger did not keep the record.');
  return { won: saved.accountId === stamp.accountId && saved.at === stamp.at, stamp: saved };
}

/** Remove a recorded step. Used only to undo a "prepared" mark within its window (decideUndoPrepare). */
export async function removeStep(step: Step, issueId: string): Promise<void> {
  await kvs.delete(stepKey(step, issueId));
}

/** Count a refused self-sign-off. Not atomic: a lost increment only undercounts. */
export async function recordRefusal(issueId: string): Promise<void> {
  const n = (await kvs.get<number>(refusalsKey(issueId))) ?? 0;
  await kvs.set(refusalsKey(issueId), n + 1);
}
