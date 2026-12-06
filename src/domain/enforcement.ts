/**
 * What Cloture does when a close task reaches a "done" status in Jira by any
 * route (board drag, issue view, automation, REST). Pure: the trigger feeds it
 * the change and the ledger record, and carries out the decision.
 */
import type { AccountId, SignOffRecord } from './signoff';

/** One entry of a Jira changelog, as delivered in the issue-updated event. */
export interface ChangelogItem {
  field?: string;
  fieldId?: string;
  from?: string | null;
  fromString?: string | null;
  to?: string | null;
  /** Jira's field name; it shadows Object.prototype.toString, so read it with a type check. */
  toString?: string | null | (() => string);
}

export interface StatusChange {
  fromId: string;
  fromName: string;
  toId: string;
  toName: string;
}

/** The status change in an event's changelog, or null when status didn't change. */
export function findStatusChange(items: readonly ChangelogItem[] | undefined): StatusChange | null {
  const item = items?.find((i) => i.fieldId === 'status' || i.field === 'status');
  if (!item?.from || !item.to) return null;
  return {
    fromId: item.from,
    fromName: item.fromString ?? item.from,
    toId: item.to,
    toName: typeof item.toString === 'string' ? item.toString : item.to,
  };
}

export type EnforcementDecision =
  | { action: 'allow'; why: 'SIGNED_OFF' }
  | { action: 'revert'; toStatusId: string; toStatusName: string; comment: string };

export interface EnforcementInput {
  change: StatusChange;
  record: SignOffRecord;
  /** Who moved the task, from the event; may be missing for system actors. */
  movedBy: AccountId | undefined;
}

/** Decide for a task that just entered a done-category status. */
export function decideOnDone({ change, record, movedBy }: EnforcementInput): EnforcementDecision {
  if (record.signedOff) return { action: 'allow', why: 'SIGNED_OFF' };

  let reason: string;
  if (!record.prepared) {
    reason = 'nobody has marked it prepared or signed it off in Cloture yet.';
  } else if (movedBy && record.prepared.accountId === movedBy) {
    reason = 'the person who prepared it moved it to done; someone else has to sign it off.';
  } else {
    reason = 'it is prepared but nobody else has signed it off in Cloture yet.';
  }

  return {
    action: 'revert',
    toStatusId: change.fromId,
    toStatusName: change.fromName,
    comment: `Cloture moved this back to ${change.fromName}: ${reason} A close task is done only when someone other than its preparer signs it off.`,
  };
}
