# State
_Last verified: 2026-12-07 15:00 UTC_

**Thesis:** Month-end close in Jira, where nobody signs off their own work.
**Milestone:** M3 · UI pass — all items done, awaiting confirmation (M2 done) · **Deadline:** 2026-12-22T20:00Z (time left: the clock line)
**Next action:** user confirms M3; then M4 (proof surface: README, ui-audit on the public pages).  Reset the dev site's sample close before any recording (test runs left MEC-10 prepared and MEC-1, MEC-2 signed off by the second account).
**Blocked on:** nothing.

## Works (verified this session)
| Capability | Verified by | Evidence |
|---|---|---|
| Preparer's own sign-off refused on all three surfaces: page, Rovo agent, plain Jira (trigger revert) | live on the dev site; Jira read back unchanged; ledger refusal count | E-008, E-012, E-006 |
| Second person signs off through Rovo; Jira moves to Done and it stays (one status change, no revert) | live on MEC-5 with the second account, read back via REST + changelog | E-012 |
| Dependency order: Rovo refuses a sign-off while a blocker is open; the page offers no sign-off for a blocked task | live on MEC-8 (Rovo) and MEC-10 (page) | E-012 |
| Rovo agent "Cloture": get-close, prepare-task, sign-off-task; 10/10 eval answers on the live close, 0 invented tasks, 8–11 s | eval run by hand against the page | E-013 |
| Page re-reads the close quietly (every 10 s while visible, and on return), so changes made in Rovo show up without a reload | live: outside change shown 2.3 s later, no reload | commit c4039e1 |
| Signature component: sign-off sheet (Prepared ≠ Signed off per task) on real Jira data, 375 and 1440 px | deployed app, both sites | E-008, E-011, E-014 |
| App on the Jira Free site (no Rovo) with the agent in the manifest: up to date without re-approval, page loads its own close | `forge install list`; screenshots | E-014 |
| Sample close seeder on both sites (company- and team-managed) | live runs, read back via REST | E-008, E-010 |
| UI pass: confirm before sign-off, undo prepare (2 min), stamp lands on sign-offs made elsewhere, first screen ranked first blind against the category | live on the dev site | E-017, E-019, E-020, E-021 |
| Gate: eslint, typecheck, 85 tests, build, forge lint | `npm run gate` | commit c4039e1 |

## Deployed
| What | Environment | Where | Last checked |
|---|---|---|---|
| Cloture v3.43.0 | Forge production | dev site (close project MEC); Jira Free site (MEC, team-managed) — internal/ENV.md | 2026-12-07 15:00 UTC (dev site) |

## Broken or unverified
- Rovo shows "The request was invalid." beside a fresh review card before it is confirmed; the action still runs (CONTEXT trap 27). Visible in a demo.
- Server error, "no close set up" and "all signed off" states: reviewed in code only (E-015)
- Phone: with 150-character task names the sign-off button falls below the first screen (E-015)
- Plain-Jira dependency case (move a blocked task to Done) not run separately; follows from E-006

## Claims not yet verified
- C-1 (thesis line): no public surface checked yet. C-2: refusal proven on all 3 surfaces; row stays unverified until the README wording is checked against it
