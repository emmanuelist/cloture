# State
_Last verified: 2026-12-06 18:00 UTC_

**Thesis:** Month-end close in Jira, where nobody signs off their own work.
**Milestone:** M1 · Walking skeleton (M0 done) · **Deadline:** 2026-12-22T20:00Z (time left: the clock line)
**Next action:** finish the live round trip: the second account (Ayo Sekina) signs off MEC-6 on the dev site and the task stays Done (PLAN M1 "Live round trip"). Then the seeder on the Jira Free site, then the signature-component variants.
**Blocked on:** the second account's sign-off needs the user to sign in as that account (their credentials).

## Works (verified this session)
| Capability | Verified by | Evidence |
|---|---|---|
| Close page on real Jira data (dev site, MEC): workday numeral, critical-path chain, headline, counts, calendar; 375 and 1440 px | screenshots of the deployed app | E-008 |
| Preparer's own sign-off refused in the page, recorded in the ledger (Refused 1) | clicked live on MEC-6 | E-008 |
| Sample close seeder: 13 tasks + 9 Blocks links in MEC; resumes an interrupted run | live run + `{"ok":true,"created":[],"links":7}` | E-008 |
| Change the close project from the page | used it: CLOSE → MEC | E-008 |
| Bundled fonts load under Forge's CSP | rendered on the deployed page | E-008 |
| Plain-Jira enforcement: unsigned move to Done reverted + commented | 12 timed runs on v3.2.0 (not re-run on v3.6.0; the ledger read it uses was fixed in v3.4.0) | E-006 |
| Gate: eslint, typecheck, 72 tests, build, forge lint | `npm run gate` | this commit |

## Deployed
| What | Environment | Where | Last checked |
|---|---|---|---|
| Cloture v3.6.0 (close page, ledger actions, seeder, enforcement trigger) | Forge production | dev site (close project MEC); Jira Free site (KAN, not yet opened on v3.6.0) — internal/ENV.md | 2026-12-06 17:55 UTC |

## Broken or unverified
- Allow path (second person signs off, task stays Done): not yet run live
- Enforcement trigger on v3.6.0: unverified since the ledger-read change (v3.3.0 would have thrown on unstamped tasks; fixed in v3.4.0)
- Dark mode on the deployed page: unverified
- Seeder on the Jira Free site: not run
- Rovo actions: not built (M2)

## Claims not yet verified
- C-1, C-3 — not built; C-2 — plain Jira (E-006) and page (E-008) proven, Rovo not built
