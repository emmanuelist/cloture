# State
_Last verified: 2026-12-07 10:20 UTC_

**Thesis:** Month-end close in Jira, where nobody signs off their own work.
**Milestone:** M1 · Walking skeleton (M0 done) · **Deadline:** 2026-12-22T20:00Z (time left: the clock line)
**Next action:** run the sample-close seeder on the Jira Free site (PLAN M1 "Sample close"), then the signature-component variants.
**Blocked on:** nothing.

## Works (verified this session)
| Capability | Verified by | Evidence |
|---|---|---|
| Close page on real Jira data (dev site, MEC): workday numeral, critical-path chain, headline, counts, calendar; 375 and 1440 px | screenshots of the deployed app | E-008 |
| Chain front is always actionable (off-path open blocker drawn as lead-in) | live: front moved MEC-8 → MEC-5 after MEC-6 signed; 2 tests | E-008 |
| Two-person round trip: preparer refused, second account signs off, Jira moves to Done and it stays (trigger allows) | live on MEC-6, read back via REST + changelog | E-008 |
| Sample close seeder: 13 tasks + 9 Blocks links in MEC; resumes an interrupted run | live run + `{"ok":true,"created":[],"links":7}` | E-008 |
| Change the close project from the page | used it: CLOSE → MEC | E-008 |
| Bundled fonts load under Forge's CSP | rendered on the deployed page | E-008 |
| Plain-Jira enforcement: unsigned move to Done reverted + commented | 12 timed runs on v3.2.0; re-run once on v3.6.0 in MEC (reverted in 6.2 s) | E-006, E-008 |
| Gate: eslint, typecheck, 72 tests, build, forge lint | `npm run gate` | this commit |

## Deployed
| What | Environment | Where | Last checked |
|---|---|---|---|
| Cloture v3.11.0 (close page, ledger actions, seeder, enforcement trigger) | Forge production | dev site (close project MEC); Jira Free site (KAN, not yet opened on v3.11.0) — internal/ENV.md | 2026-12-06 17:55 UTC |

## Broken or unverified
- Dark mode on the deployed page: unverified
- Seeder on the Jira Free site: not run
- Rovo actions: not built (M2)

## Claims not yet verified
- C-1, C-3 — not built; C-2 — plain Jira (E-006) and page (E-008) proven, Rovo not built
