# State
_Last verified: 2026-12-07 10:20 UTC_

**Thesis:** Month-end close in Jira, where nobody signs off their own work.
**Milestone:** M1 · Walking skeleton — all items done, awaiting confirmation · **Deadline:** 2026-12-22T20:00Z (time left: the clock line)
**Next action:** user confirms M1; then M2 (Rovo agent actions over the close) per docs/PLAN.md.
**Blocked on:** nothing.

## Works (verified this session)
| Capability | Verified by | Evidence |
|---|---|---|
| Signature component: critical path as a sign-off sheet (Prepared ≠ Signed off per task), chosen by screenshot | live on the dev site, default render | D-013, E-011 |
| Close page on real Jira data (dev site, MEC): workday numeral, critical-path chain, headline, counts, calendar; 375 and 1440 px | screenshots of the deployed app | E-008 |
| Chain front is always actionable (off-path open blocker drawn as lead-in) | live: front moved MEC-8 → MEC-5 after MEC-6 signed; 2 tests | E-008 |
| Two-person round trip: preparer refused, second account signs off, Jira moves to Done and it stays (trigger allows) | live on MEC-6, read back via REST + changelog | E-008 |
| Sample close seeder on both sites (dev: company-managed; Jira Free: team-managed): 13 tasks + 9 links; resumes an interrupted run | live runs, read back via REST | E-008, E-010 |
| Change the close project from the page | used it: CLOSE → MEC | E-008 |
| Bundled fonts load under Forge's CSP | rendered on the deployed page | E-008 |
| Plain-Jira enforcement: unsigned move to Done reverted + commented | 12 timed runs on v3.2.0; re-run once on v3.6.0 in MEC (reverted in 6.2 s) | E-006, E-008 |
| Gate: eslint, typecheck, 72 tests, build, forge lint | `npm run gate` | this commit |

## Deployed
| What | Environment | Where | Last checked |
|---|---|---|---|
| Cloture, latest build (sign-off sheet; version number not captured) | Forge production | dev site (close project MEC); Jira Free site (close project MEC, team-managed; KAN holds spike data) — internal/ENV.md | 2026-12-07 (sheet seen live on the dev site) |

## Broken or unverified
- Dark mode on the deployed page: unverified
- Seeder first run in one go on v3.12.0: unit-tested only (E-010 needed a resume on v3.11.0)
- Rovo actions: not built (M2)

## Claims not yet verified
- C-1, C-3 — not built; C-2 — plain Jira (E-006) and page (E-008) proven, Rovo not built
