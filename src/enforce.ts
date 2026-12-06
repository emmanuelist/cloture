/**
 * Trigger on avi:jira:updated:issue. When a task in the close project reaches a
 * done status without a sign-off in Cloture's ledger, move it back and say why.
 * The manifest filters out events Cloture caused itself (ignoreSelf), so the
 * revert can't re-trigger this handler.
 */
import { decideOnDone, findStatusChange, type ChangelogItem } from './domain/enforcement';
import { addComment, asApp, doTransition, getIssueStatus, getTransitions } from './jira';
import { getSettings, getSignOffRecord } from './storage';

interface IssueUpdatedEvent {
  issue?: { id?: string; key?: string; fields?: { updated?: string } };
  changelog?: { items?: ChangelogItem[] };
  atlassianId?: string;
  selfGenerated?: boolean;
}

const log = (event: string, data: Record<string, unknown>) => console.log(JSON.stringify({ event, ...data }));

export async function run(event: IssueUpdatedEvent): Promise<void> {
  const receivedAt = Date.now();
  const change = findStatusChange(event.changelog?.items);
  const issueId = event.issue?.id;
  if (!change || !issueId || event.selfGenerated) return;

  const settings = await getSettings();
  if (!settings) return;

  // Read the issue as it is now: the event can arrive minutes late.
  const now = await getIssueStatus(asApp(), issueId);
  if (now.projectKey !== settings.closeProjectKey) return;
  if (now.statusCategory !== 'done' || now.statusId !== change.toId) return;

  const record = await getSignOffRecord(issueId);
  const decision = decideOnDone({ change, record, movedBy: event.atlassianId });
  const updated = event.issue?.fields?.updated;
  const eventLagMs = updated ? receivedAt - Date.parse(updated) : null;

  if (decision.action === 'allow') {
    log('enforce.allow', { issue: now.key, eventLagMs });
    return;
  }

  const transitions = await getTransitions(asApp(), issueId);
  const back = transitions.find((t) => t.to.id === decision.toStatusId);
  if (!back) {
    log('enforce.no-way-back', { issue: now.key, to: decision.toStatusName, eventLagMs });
    await addComment(
      asApp(),
      issueId,
      `Cloture couldn't move this back to ${decision.toStatusName} (the workflow has no transition to it). ${decision.comment}`,
    );
    return;
  }

  await doTransition(asApp(), issueId, back.id);
  await addComment(asApp(), issueId, decision.comment);
  log('enforce.reverted', {
    issue: now.key,
    from: change.toName,
    to: decision.toStatusName,
    eventLagMs,
    handlerMs: Date.now() - receivedAt,
  });
}
