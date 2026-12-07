# State
_Last verified: 2026-12-07 18:00 UTC_

**Thesis:** Month-end close in Jira, where nobody signs off their own work.
**Milestone:** M4 · Proof surface — in progress (M3 confirmed 2026-12-07) · **Deadline:** 2026-12-22T20:00Z (time left: the clock line)
**Next action:** cut the film from the recorded take (internal/film/takes, E-025): rewrite render.ts and score.ts for "Two Hands", render, master, upload. Then the clean-site install (needs a fresh Jira site from the user).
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
| Film take recorded by script on two accounts: every beat (prepare, refusals on page/Rovo, plain-Jira move-back 7.0 s with the board 7.8 s, reviewer sign-off landing on the preparer's page +0.1 s, blocker refusal) | live on NOV, v3.47.0, event log | E-025 |
| Sample close links on first run (reads new tasks by key, not search); "Link the sample tasks" recovers an unlinked one; critical-path ties broken by key | live: 9/9 links fresh (SDQ) and recovered (NOV) | commits 095e10d, ef6226b |
| Gate: eslint, typecheck, 104 tests, build, forge lint | `npm run gate` | commit ef6226b |

## Deployed
| What | Environment | Where | Last checked |
|---|---|---|---|
| Cloture v3.47.0 | Forge production | dev site (close project NOV, the film take); Jira Free site (MEC, team-managed) — internal/ENV.md | 2026-12-07 18:00 UTC (dev site) |

## Broken or unverified
- Rovo's "The request was invalid." (CONTEXT trap 27) did not appear in 9 Rovo runs today (rehearsal + take); not proven gone.
- The agent labels a task "Owner/Preparer" when one person is both (shot 6 of the take); wording only.
- The install link pins v3.43.0: regenerate after the final deploy.
- Server error, "no close set up" and "all signed off" states: reviewed in code only (E-015)
- Phone: with 150-character task names the sign-off button falls below the first screen (E-015)
- Plain-Jira dependency case (move a blocked task to Done) not run separately; follows from E-006

## Claims not yet verified
- C-1 (thesis line): no public surface checked yet. C-2: refusal proven on all 3 surfaces; row stays unverified until the README wording is checked against it
