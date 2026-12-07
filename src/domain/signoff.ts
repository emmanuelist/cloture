/**
 * The sign-off rule, as pure functions so every surface (page, Rovo action,
 * Jira trigger) applies exactly the same decision.
 *
 * A close task moves through two recorded steps:
 *   prepared  -> someone did the work and says so
 *   signed off -> a *different* person reviewed it and accepts it
 * and a task can't be signed off while any task it depends on is still unsigned.
 */

export type AccountId = string;

export interface Stamp {
  accountId: AccountId;
  /** ISO-8601 timestamp of when Cloture recorded the step. */
  at: string;
}

export interface SignOffRecord {
  prepared?: Stamp;
  signedOff?: Stamp;
}

export type Refusal =
  | { code: 'NOT_PREPARED'; message: string }
  | { code: 'ALREADY_SIGNED_OFF'; message: string }
  | { code: 'PREPARER_CANNOT_SIGN_OFF'; message: string }
  | { code: 'DEPENDENCIES_OPEN'; message: string; openDependencies: string[] }
  | { code: 'ALREADY_PREPARED'; message: string }
  | { code: 'NOT_PREPARER'; message: string }
  | { code: 'UNDO_EXPIRED'; message: string };

export type Decision = { ok: true } | { ok: false; refusal: Refusal };

const allow: Decision = { ok: true };
const refuse = (refusal: Refusal): Decision => ({ ok: false, refusal });

export function decidePrepare(record: SignOffRecord): Decision {
  if (record.signedOff) {
    return refuse({ code: 'ALREADY_SIGNED_OFF', message: 'This task is already signed off.' });
  }
  if (record.prepared) {
    return refuse({ code: 'ALREADY_PREPARED', message: 'This task is already marked prepared.' });
  }
  return allow;
}

/** How long after marking a task prepared the preparer can take it back. The page offers 30 s; the server allows for slow links. */
export const UNDO_PREPARE_MS = 2 * 60 * 1000;

/** Taking back a "prepared" mark: only by the person who made it, only before a sign-off, and only just after. */
export function decideUndoPrepare({ record, actor, now }: { record: SignOffRecord; actor: AccountId; now: string }): Decision {
  if (record.signedOff) {
    return refuse({ code: 'ALREADY_SIGNED_OFF', message: 'This task is already signed off, so its preparation stands.' });
  }
  if (!record.prepared) {
    return refuse({ code: 'NOT_PREPARED', message: "This task isn't marked prepared, so there is nothing to undo." });
  }
  if (record.prepared.accountId !== actor) {
    return refuse({ code: 'NOT_PREPARER', message: 'Only the person who marked this task prepared can undo it.' });
  }
  if (Date.parse(now) - Date.parse(record.prepared.at) > UNDO_PREPARE_MS) {
    return refuse({ code: 'UNDO_EXPIRED', message: 'It was marked prepared more than two minutes ago, so it can no longer be undone.' });
  }
  return allow;
}

export interface SignOffInput {
  record: SignOffRecord;
  actor: AccountId;
  /** Keys of tasks this one depends on that are not yet signed off. */
  openDependencies: readonly string[];
}

export function decideSignOff({ record, actor, openDependencies }: SignOffInput): Decision {
  if (record.signedOff) {
    return refuse({ code: 'ALREADY_SIGNED_OFF', message: 'This task is already signed off.' });
  }
  if (!record.prepared) {
    return refuse({
      code: 'NOT_PREPARED',
      message: 'Nobody has marked this task prepared yet, so there is nothing to sign off.',
    });
  }
  if (record.prepared.accountId === actor) {
    return refuse({
      code: 'PREPARER_CANNOT_SIGN_OFF',
      message: 'You prepared this task, so someone else has to sign it off.',
    });
  }
  if (openDependencies.length > 0) {
    return refuse({
      code: 'DEPENDENCIES_OPEN',
      // Said to whoever asked, who may own a blocker: name the blockers, never tell the asker to sign them off.
      message:
        openDependencies.length === 1
          ? `${openDependencies[0]} has to be signed off first, by someone other than its preparer: this task waits on it.`
          : `${openDependencies.join(' and ')} have to be signed off first, each by someone other than its preparer: this task waits on them.`,
      openDependencies: [...openDependencies],
    });
  }
  return allow;
}
