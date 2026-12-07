/**
 * Rovo actions. They run as the person chatting with the agent and go through
 * the same code as the page: `readClose` for answers, `src/ledger.ts` for
 * prepare and sign-off. The close project is always the configured one, never
 * chosen by the model (an unscoped search answered about the wrong work in the
 * spike, CONTEXT trap 3).
 */
import { agentActionReply, summarizeForAgent, type AgentActionReply, type AgentClose } from './domain/agent';
import { asUser, getDisplayNames } from './jira';
import { prepare, signOff } from './ledger';
import { ledgerDeps, readClose } from './live';

type Payload = { issueKey?: unknown } | undefined;

const NOT_SET_UP = 'Cloture has no close project yet. A project administrator chooses it on the Cloture page in Jira (Apps → Cloture).';

export async function getClose(): Promise<AgentClose | { error: string }> {
  const { result, tasks } = await readClose();
  if (result.state === 'not-set-up') return { error: NOT_SET_UP };
  if (result.state === 'project-missing') {
    return { error: `The close project ${result.projectKey} was deleted, renamed, or you can't see it. An administrator can choose another on the Cloture page.` };
  }
  return summarizeForAgent({
    project: result.project,
    close: result.close,
    owners: new Map(tasks.map((t) => [t.id, t.assignee])),
    nameOf: (id) => result.names[id] ?? 'someone',
  });
}

const issueKeyOf = (payload: Payload) =>
  typeof payload?.issueKey === 'string' ? payload.issueKey.trim().toUpperCase() : '';

async function act(kind: 'prepare' | 'signOff', payload: Payload): Promise<AgentActionReply> {
  const key = issueKeyOf(payload);
  if (!/^[A-Z][A-Z0-9_]*-\d+$/.test(key)) {
    return { outcome: 'not done', message: 'Give the task key, for example MEC-5.' };
  }
  const deps = await ledgerDeps();
  const r = kind === 'prepare' ? await prepare(deps, key) : await signOff(deps, key);
  const ids = r.ok ? [r.task.prepared?.accountId, r.task.signedOff?.accountId].filter((x): x is string => !!x) : [];
  const names = ids.length > 0 ? await getDisplayNames(asUser(), ids) : new Map<string, string>();
  return agentActionReply(kind, r, (id) => names.get(id) ?? 'someone');
}

export const prepareTask = (payload: Payload) => act('prepare', payload);
export const signOffTask = (payload: Payload) => act('signOff', payload);
