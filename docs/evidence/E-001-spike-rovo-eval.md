> Captured 2026-12-06 from the feasibility spike (throwaway app `closeroom-spike`, not Cloture). Site names removed.

# Close Room spike — results (2026-12-06, site <dev site>, app closeroom-spike v2.x, env development)

## Setup facts
- Forge CLI 16.0.0 (run via the local Forge CLI wrapper on Node 24.23.0; `forge` on PATH is Foundry).
- Dev site provisioned, expires 2027-03-06 (after judging ends 2027-02-03).
- Developer Space "Emmanuel Paul" created by user; **deploy + install worked with no payment method on file.**
- Deploy reported: "eligible for the Runs on Atlassian program".
- Jira ships a built-in **"Financial close" space template** (Space templates → Finance). Project CLOSE created from it, company-managed.
- One transient deploy failure ("gcm_cipher_internal: bad decrypt"); immediate retry succeeded.

## Gotchas found (verified live)
1. POST /rest/api/3/issueLink: `inwardIssue` is the issue that performs the outward verb. `{type: Blocks, inwardIssue: B, outwardIssue: A}` stores "B blocks A". First seed had every dependency reversed; fixed in seed.js and repaired on site.
2. Reporter is not on the create/edit screen of the Financial close template project → cannot be set via REST (400 "Field 'reporter' cannot be set"). **Design consequence:** the app must record the preparer itself (e.g. issue entity property set when a task is marked prepared), not rely on reporter.
3. An unscoped action (site-wide JQL, maxResults 50, ORDER BY duedate) is swamped by old demo issues. Must default to the configured close project.

## Rovo agent reliability (get-close-blockers action), ground truth checked by hand
| Run | Question | Scope | Correct? | Latency |
|---|---|---|---|---|
| 1 | What is blocking the close in the CLOSE project? | named | ✅ 5 blocked, right blockers, right critical path | 18s |
| 2 | What is blocking the close? | unscoped (v1) | ❌ listed unrelated MOBL/EO/MC issues | 13s |
| 3 | Which tasks are overdue in CLOSE? | named | ✅ 4 overdue | 12s |
| 4 | Which tasks are overdue? | unscoped (v1) | ❌ site-wide | 13s |
| 5 | Why can't we start the controller sign-off? | unscoped (v1) | ❌ site-wide | 13s |
| 6 | What's stopping consolidation from starting? | unscoped (v1) | ❌ site-wide | 13s |
| 7 | Who owns the tasks holding up the trial balance review? | — | ✅ CLOSE-3 Alana, CLOSE-6 Emmanuel | 14s |
| 8 | List every blocked task in CLOSE and what blocks it. | named | ✅ | 14s |
| 9 | What should we finish first to unblock the most work in CLOSE? | named | ✅ correct chain reasoning | 14s |
| 10 | Is anything due today in the CLOSE project still open? | named | ✅ CLOSE-9, CLOSE-10 | 13s |
| R2 | What is blocking the close? | default=CLOSE (v2) | ✅ | 16s |
| R4 | Which tasks are overdue? | default=CLOSE (v2) | ✅ | 13s |
| R5 | Why can't we start the controller sign-off? | default=CLOSE (v2) | ✅ full chain | 12s |
| R6 | What's stopping consolidation from starting? | default=CLOSE (v2) | ✅ | 11s |

**After the scoping fix: 10/10 factually correct, 0 invented tasks; latency 11–18 s.** Before the fix: 6/6 scoped correct, 0/4 unscoped (a code bug, not model variance).

## approve-task action (UPDATE verb)
- Rovo shows a **"Please review … Confirm / Cancel"** card before running an UPDATE action (built-in human confirmation).
- Self-approval: "Approve CLOSE-9 and move it to Done" → confirm → **refused**: "you (Emmanuel Paul) are the preparer… a different reviewer must sign off." CLOSE-9 status verified unchanged (To Do).
- Approval by non-preparer: "Approve MC-13 and move it to Planning" (reporter Ryan Lee) → confirm → done; Jira status verified **Planning**. (MC-13 is demo data; its workflow has no way back to To Do, left in Planning.)
