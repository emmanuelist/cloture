import { beforeEach, describe, expect, it, vi } from 'vitest';

// The trigger's I/O, replaced so the handler's own guards can be checked without Jira.
const jira = vi.hoisted(() => ({
  asApp: vi.fn(() => ({})),
  getIssueStatus: vi.fn(),
  getTransitions: vi.fn(),
  doTransition: vi.fn(),
  addComment: vi.fn(),
}));
const storage = vi.hoisted(() => ({
  getSettings: vi.fn(),
  getLedgerEntry: vi.fn(),
}));
vi.mock('./jira', () => jira);
vi.mock('./storage', () => storage);

const { run } = await import('./enforce');

const toDone = {
  issue: { id: '10001', key: 'MEC-1' },
  changelog: { items: [{ fieldId: 'status', from: '1', fromString: 'To Do', to: '3', toString: 'Done' }] },
  atlassianId: 'preparer',
};
const backToTodo = {
  issue: { id: '10001', key: 'MEC-1' },
  changelog: { items: [{ fieldId: 'status', from: '3', fromString: 'Done', to: '1', toString: 'To Do' }] },
};

beforeEach(() => {
  vi.clearAllMocks();
  storage.getSettings.mockResolvedValue({ closeProjectKey: 'MEC' });
  storage.getLedgerEntry.mockResolvedValue({ prepared: { accountId: 'preparer', at: '2026-12-01T10:00:00Z' } });
  jira.getTransitions.mockResolvedValue([{ id: '11', to: { id: '1' } }]);
});

describe('enforce trigger: revert-loop protection', () => {
  it('reverts an unsigned move to Done once, with one comment', async () => {
    jira.getIssueStatus.mockResolvedValue({ key: 'MEC-1', projectKey: 'MEC', statusCategory: 'done', statusId: '3' });
    await run(toDone);
    expect(jira.doTransition).toHaveBeenCalledTimes(1);
    expect(jira.doTransition).toHaveBeenCalledWith(expect.anything(), '10001', '11');
    expect(jira.addComment).toHaveBeenCalledTimes(1);
  });

  it("ignores an event Cloture caused itself, so its own revert can't trigger another", async () => {
    jira.getIssueStatus.mockResolvedValue({ key: 'MEC-1', projectKey: 'MEC', statusCategory: 'done', statusId: '3' });
    await run({ ...toDone, selfGenerated: true });
    expect(jira.getIssueStatus).not.toHaveBeenCalled();
    expect(jira.doTransition).not.toHaveBeenCalled();
  });

  it('does nothing for the move back out of Done (the revert itself)', async () => {
    jira.getIssueStatus.mockResolvedValue({ key: 'MEC-1', projectKey: 'MEC', statusCategory: 'new', statusId: '1' });
    await run(backToTodo);
    expect(jira.doTransition).not.toHaveBeenCalled();
    expect(jira.addComment).not.toHaveBeenCalled();
  });

  it('does nothing when a late event arrives after the task already left Done', async () => {
    jira.getIssueStatus.mockResolvedValue({ key: 'MEC-1', projectKey: 'MEC', statusCategory: 'new', statusId: '1' });
    await run(toDone);
    expect(jira.doTransition).not.toHaveBeenCalled();
  });

  it('leaves other projects alone', async () => {
    jira.getIssueStatus.mockResolvedValue({ key: 'OPS-1', projectKey: 'OPS', statusCategory: 'done', statusId: '3' });
    await run(toDone);
    expect(jira.doTransition).not.toHaveBeenCalled();
  });

  it('allows a task that was signed off by someone else', async () => {
    storage.getLedgerEntry.mockResolvedValue({
      prepared: { accountId: 'preparer', at: '2026-12-01T10:00:00Z' },
      signedOff: { accountId: 'reviewer', at: '2026-12-01T11:00:00Z' },
    });
    jira.getIssueStatus.mockResolvedValue({ key: 'MEC-1', projectKey: 'MEC', statusCategory: 'done', statusId: '3' });
    await run(toDone);
    expect(jira.doTransition).not.toHaveBeenCalled();
  });
});
