# State
_Last verified: 2026-12-08 08:10 UTC_

**Thesis:** Month-end close in Jira, where nobody signs off their own work.
**Milestone:** M4 · Proof surface — submitting 2026-12-08 (D-021) · **Deadline:** 2026-12-22T20:00Z
**Next action:** the user makes the repo public, sets the video to Public, and submits the Devpost form from internal/SUBMISSION.md. After that, no work until judging ends.
**Blocked on:** the user (repo visibility, video visibility, form submit).

## Works (verified this session or named build)
| Capability | Verified by | Evidence |
|---|---|---|
| Clean install by link on a site that never had Cloture: install, first run, sample close, preparer's sign-off refused | live, v3.48.0, 2026-12-08 | E-026 |
| Preparer's own sign-off refused on all three surfaces: page, Rovo agent, plain Jira (moved back after the fact) | live; Jira read back; ledger refusal count | E-008, E-012, E-025, E-026 |
| Plain-Jira move-back: fresh site 6/6 median 2.6 s max 4.7 s; dev site 6/6 median 4.5 s max 7.6 s; one comment each; History shows both changes | REST poll every 0.5 s, re-check at 4 s | E-026 |
| Second person signs off (page and Rovo); Jira moves to Done and it stays | live, two accounts | E-012, E-025 |
| Rovo agent: get-close, prepare-task, sign-off-task; 10/10 eval answers, 0 invented tasks | hand-checked eval on v3.18.0 | E-013 |
| Jira Free site (no Rovo): page loads its own close | re-checked on v3.48.0 | E-014 |
| "Add the sample close" offered in a project that already has tasks | live on the fresh site | af131ee, E-026 |
| Gate: eslint, typecheck, 104 tests, build, forge lint; 104/104 from a fresh clone with an empty environment | `npm run gate`; `env -i npm test` | ad9d024 |
| Film "Two Hands", 2:48, master at -16 LUFS; uploaded to YouTube (private until the user sets it Public) | rendered and measured | E-025, internal/film |

## Deployed
| What | Environment | Where | Last checked |
|---|---|---|---|
| Cloture v3.48.0 | Forge production | dev site, Jira Free site, fresh clean-install site (all "Up-to-date"); names in internal/ENV.md | 2026-12-08 08:05 UTC |

## Broken or unverified
- Rovo's "The request was invalid." beside a fresh review card (CONTEXT trap 27): not seen in recent runs; not proven gone. Stated in README Limits.
- The agent labels a task "Owner/Preparer" when one person is both; wording only.
- Rovo and second-account steps not run on the fresh site (proven on the dev site).
- Phone: with 150-character task names the sign-off button falls below the first screen (E-015).
- Server error and "all signed off" states reviewed in code only (E-015); "no close set up" seen live on the fresh site.
