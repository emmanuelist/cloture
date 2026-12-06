# State
_Last verified: 2026-12-06 15:25 UTC_

**Thesis:** Month-end close in Jira, where nobody signs off their own work.
**Milestone:** M0 · Rigged (checkpoint 2026-12-08T03:29Z) · **Deadline:** 2026-12-22T20:00Z (time left: the clock line)
**Next action:** Design bar: capture category references, `impeccable shape`, three concepts, choose by screenshot (M0 item 5)
**Blocked on:** nothing. Needed before M2: a second real Atlassian account on the dev site to film a sign-off by someone other than the preparer (user).

## Works (verified this session)
| Capability | Verified by | Evidence |
|---|---|---|
| Plain-Jira enforcement: unsigned move to Done reverted + commented, company- and team-managed | 12 timed runs, logs, comments read back | E-006 |
| First-run setup: choose close project; refuses unknown keys and non-admins (Jira admin accepted) | used it on both sites | E-006 session; `src/index.ts` |
| Gate: eslint, typecheck, 20 tests, build, forge lint · CI green | `npm run gate`; GitHub Actions | CI |
| Sign-off and enforcement rules as pure functions | 20 unit tests | `src/domain/*.test.ts` |

## Deployed
| What | Environment | Where | Last checked |
|---|---|---|---|
| Cloture v3.2.0 (setup page + enforcement trigger) | Forge production | dev site (close project CLOSE), Jira Free site (KAN) — internal/ENV.md | 2026-12-06 15:21 UTC |

## Broken or unverified
- Allow path (signed off by a second person stays Done) — needs a second account; covered by unit tests only
- Prepare / sign-off actions in the page and through Rovo — not built (M1, M2)

## Claims not yet verified
- C-1, C-3 — not built; C-2 — plain-Jira surface proven (E-006), page and Rovo surfaces not built

## Open questions
- Second Atlassian account for the demo (a second email the user controls, invited to the dev site) — user
