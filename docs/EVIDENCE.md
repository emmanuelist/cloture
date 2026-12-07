# Evidence
Every public claim, and the proof behind it. Proofs are append-only. Claims are re-checked
against live state before anything is published.

## Claims
| # | Claim (verbatim) | Appears in | Proof | Status | Checked |
|---|---|---|---|---|---|
| C-1 | Month-end close in Jira, where nobody signs off their own work. | README h1, repo description, form, video close (planned) | — | unverified | — |
| C-2 | The preparer can't sign off: in Cloture, through Rovo, or in plain Jira. | README, video (planned) | plain Jira: E-006; page: E-008; Rovo: E-012 (refusal live) | unverified (refused on all 3 surfaces; allowed second sign-off on page and Rovo; C-1 wording check pending) | 2026-12-07 |
| C-3 | The Rovo agent's blocker answers come from the computed close, with no invented tasks. | README, form (planned) | E-013 (10/10, 0 invented tasks, one live close) | verified on the dev site, v3.18.0 | 2026-12-07 |

## Proofs
Proofs E-001…E-004 come from the feasibility spike (a throwaway app, not Cloture). They prove the
platform can do it, not that Cloture does.

| # | Date | Claim | Proof | Commit |
|---|---|---|---|---|
| E-001 | 2026-12-06 | A Rovo agent with a GET action answered 10/10 close-blocker questions correctly (0 invented tasks, 11–18 s) once the action was scoped to the close project | `docs/evidence/E-001-spike-rovo-eval.md` | spike (not in repo) |
| E-002 | 2026-12-06 | A Rovo UPDATE action shows Rovo's own Confirm/Cancel card, refused a self-approval (status verified unchanged), and completed an approval by a different person (status verified in Jira) | `docs/evidence/E-001-spike-rovo-eval.md` § approve-task | spike |
| E-003 | 2026-12-06 | The app installs from the public install link on a brand-new Jira Free site in ~40 s; first-run gaps recorded | `docs/evidence/E-003-clean-site-install.md` | spike |
| E-005 | 2026-12-06 | Cloture v2.0.0 (Custom UI) deployed to Forge **production**, installed on the dev site; the page loads and shows the signed-in user read live from Jira through the resolver; Forge reports the version eligible for Runs on Atlassian | `docs/evidence/E-005-first-production-page.png`; deploy output in commit message | (this commit) |
| E-006 | 2026-12-06 | A move to Done without a sign-off, made in plain Jira, is reverted by Cloture's trigger with one explanatory comment: 12/12 runs across a company-managed and a team-managed project, median ≈ 2.8 s, max 7.2 s; no loop; other projects untouched | `docs/evidence/E-006-trigger-revert-latency.md` | (this commit) |
| E-007 | 2026-12-06 | Design direction chosen from rendered prototypes: concept round, v1 vs v2, sign-off and refusal states, phone and dark | `docs/evidence/E-007-design-direction/` | (this commit) |
| E-008 | 2026-12-06 | The close page on the deployed app reads the seeded sample close from Jira (dev site, MEC) at 1440 and 375 px; the preparer's own sign-off of MEC-6 was refused live and recorded (Refused 1); on 2026-12-07 the second account signed it off and it stayed Done (one status change, by that account; no revert). Three live bugs found and fixed on the way (ledger KEY_NOT_FOUND, empty 201 body, chain overlap) | `docs/evidence/E-008-live-page/` | (this commit) |
| E-010 | 2026-12-07 | Sample close seeded on the Jira Free site in a fresh team-managed project: 13 tasks, 9 Blocks links after one resume; first run exposed a search-lag bug (3 of 9 linked, reported as success), fixed in v3.12.0 | `docs/evidence/E-010-jira-free-seed/` | (this commit) |
| E-011 | 2026-12-07 | Three forms of the critical-path chain (seal row, workday rail, sign-off sheet) rendered on the deployed app with the dev site's live close at 1440 and 375 px, no horizontal overflow; the user chose the sign-off sheet | `internal/evidence/E-011-chain-variants/` (private: names on screen) | (this commit) |
| E-012 | 2026-12-07 | Through Cloture's Rovo agent, live (dev site, v3.18.0): the preparer marked MEC-5 prepared, then asked Rovo to sign it off; after Rovo's review card the action refused it (8.2 s); Jira read back To Do with 0 status changes, and the page's resolver shows refusals 1. A second account then signed it off through Rovo: Jira shows one status change to Done, by that account, with no revert | `docs/evidence/E-012-rovo-signoff/` (screens private) | (this commit) |
| E-013 | 2026-12-07 | Rovo eval on the product: 10 close questions on the dev site's live close, each checked by hand against the page: 10/10 pass on v3.18.0 (Q9 fixed by returning refusals per task), 0 invented tasks, 8–11 s | `docs/evidence/E-013-rovo-eval.md` | (this commit) |
| E-014 | 2026-12-07 | With the Rovo agent and actions in the manifest (v3.20.0), the Jira Free site (no Rovo in its header) stays up to date on major 3 without re-approval and the page loads its own close (MEC, team-managed) at 1440 and 375 px, 0 px horizontal overflow | `docs/evidence/E-014-free-site-v320/`; `forge install list` | (this commit) |
| E-015 | 2026-12-07 | UI states rendered on the deployed app (v3.31.0, dev site, Jira dark, then light) at 1440 and 375 px, 0 px horizontal overflow: the live close, loading (sheet-shaped skeleton), an empty project, a temporary project with 150-character task names (headline cut at a word, "Workday 5 · planned to end on WD4"), and that project deleted ("Cloture can’t find CLTS", project picker). Known limit: with 150-character names the phone's sign-off button falls below the first screen (812 of 756 px). Not rendered, reviewed in code only: server error, no close set up, all tasks signed off. Light theme rechecked on the live close at 1440 and 375 px (0 px overflow) | `internal/evidence/E-015-states/` (private: names on screen) | (this commit) |
| E-004 | 2026-12-06 | Jira rejects setting reporter on the Financial close template project (400 "Field 'reporter' cannot be set") | `docs/evidence/E-001-spike-rovo-eval.md` § traps | spike |
