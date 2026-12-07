# Plan
Build window: 2026-10-27T16:00Z → 2026-12-22T20:00Z
Started: 2026-12-06T12:19Z
Deadline source: Codegeist 2026 official rules §1 (deadline 2026-12-22 12:00 PT). Buffer: 10% of the window, at least 2 hours and at most 24. Freeze: 80% of the window, or 48 hours before the deadline, whichever is later.

| # | Milestone | When | Exit criteria (a stranger could check these) | Due | Status |
|---|---|---|---|---|---|
| M0 | Rigged | 10% | D-001 recorded; riskiest dependency spiked with evidence; Forge app `cloture` deployed to production and installed on a site, gate green; enforcement trigger spiked (risk #1); design direction locked before any UI code: the best interfaces in the category captured into `internal/design/bar/`, `impeccable shape` run, three concepts, one chosen by screenshot | 2026-12-08T03:29Z | done (awaiting confirmation) |
| M1 | Walking skeleton | 40% | On the deployed app: first-run setup picks or creates the close project; seeding creates a real close in Jira; the page reads it back; one task goes prepared → signed off through the ledger and the Jira status follows; the signature component (workday calendar + stamp) renders real data, chosen from three variants | 2026-12-13T00:59Z | |
| M2 | Core claim | 65% | The thesis end to end with real data: self-sign-off refused in the page, refused through Rovo, and reverted in plain Jira; dependency order enforced; Rovo answers "what's blocking Day 3" from the computed critical path (eval re-run, pass rate recorded) | 2026-12-17T02:54Z | |
| M3 | UI pass | 75% | `impeccable critique` and `polish` findings fixed; motion pass done; first screen beats the best reference with logos masked; empty, loading, error, no-Rovo and long-content states rendered at 375 and 1440 | 2026-12-18T18:04Z | done (confirmed 2026-12-07) |
| M4 | Proof surface | freeze | README proof section; every claim has a verified row in the claims table; clean-site install re-run on the final build; demo video recorded on the finished UI; benchmark run | 2026-12-20T20:00Z | |
| M5 | Submitted | deadline − buffer | Devpost form submitted with the verbatim thesis, install link and setup steps; preflight passed | 2026-12-21T20:00Z | |

## Work items (sprint profile)
### M0 · Rigged
- [x] D-001 recorded; riskiest dependency spiked — E-001, E-002, E-003
- [x] Register Forge app `cloture`; scaffold Custom UI (React + Vite + TS) with a backend resolver; gate scripts (lint incl. `forge lint`, typecheck, vitest, build) — done when `npm run gate` exits 0 and the page loads on the dev site from a **production** deploy — E-005
- [x] Spike risk #1: a Forge trigger reverts a move to Done that has no valid sign-off — done when a captured log shows the revert (time from move to revert) on a team-managed and a company-managed project, with no revert loop — E-006 (12/12, median ≈ 2.8 s)
- [x] GitHub repo + CI (gate + gitleaks) — repo created private (D-008); done when the first push after the scaffold has a green CI run — [CI run](https://github.com/emmanuelist/cloture/actions/runs/47664501583)
- [x] Design bar: best close-management and Jira interfaces captured into `internal/design/bar/`; `impeccable shape`; three concepts from the product's own world (workpaper stamp, workday calendar); one chosen by screenshot — done when the choice is a DECISIONS entry with the screenshots · done 2026-12-06: D-010, E-007

### M1 · Walking skeleton
- [x] Close model (pure, unit-tested): workdays from the period end (WD-2 … WD5, Mon–Fri), task state (signed off / awaiting sign-off / ready to prepare / blocked), dependencies from Jira "Blocks" links, critical path, the headline that names what blocks the next workday — done when tests cover cycles, missing due dates, no tasks, all signed off · `src/domain/close.ts`, `workdays.ts`, 18 new tests
- [x] Ledger actions: prepare and sign off from the page; first write wins (`FAIL_IF_EXISTS`); permission read from Jira as the user; on sign-off the Jira task moves to a done status as the user; response re-read from storage and Jira; refusals recorded — done when tests cover self-sign-off, open dependencies, not prepared, no permission, Jira 4xx/5xx, no transition to done · `src/ledger.ts`, 14 tests; live run is the last M1 item
- [x] Sample close: "Set up a sample close" creates real tasks in the close project labelled `cloture-demo` with due dates on the current close's workdays and Blocks links; issue type and link type read from the site, never assumed; refuses to run twice — done when it runs on the dev site and the Jira Free site · code and 14 tests; ran on the dev site (MEC, 13 tasks, 9 links) after two live fixes — E-008; Jira Free site (team-managed MEC): 13 tasks, 9 links after one resume — E-010; a clean one-shot run on v3.12.0 is unit-tested only
- [x] Close page on real data: the D-010/D-011 design in React (fonts bundled, tokens light/dark), loading / empty / error / not-set-up states, prepare and sign-off buttons — done when screenshots at 375 and 1440 show seeded data from the dev site · done 2026-12-06: E-008 (dark mode on the deployed page not yet checked)
- [x] Signature component: three variants of the seal-and-chain on real data, one chosen by screenshot (DECISIONS entry) · done 2026-12-07: C sign-off sheet, D-013, E-011
- [x] Live round trip on the deployed app: one person prepares, the second account signs off, the task moves to Done and stays (trigger allows); the preparer is refused — done when E-008 captures it · done 2026-12-07: preparer refused, second account signed off, MEC-6 stayed Done — E-008

### M2 · Core claim
- [x] Rovo agent "Cloture" with three actions over the same code the page uses: read the close (GET: headline, front, critical path, blocked, overdue, awaiting sign-off with who may sign, owners), mark prepared (UPDATE), sign off (UPDATE, through `src/ledger.ts`) — always scoped to the configured close project; never invents tasks — done when `forge lint` passes, tests cover the summary and every action failure path, and the app still installs and loads on the Jira Free site (no Rovo) — `src/rovo.ts`, `src/domain/agent.ts` (+ tests), forge lint clean; E-014
- [x] Refused through Rovo, live: the preparer asks Rovo to sign off their own task → Rovo's Confirm card → refusal, task unchanged in Jira, refusal on the ledger; a second person signs off through Rovo and the task moves to Done and stays — done when E-012 captures both — E-012 (refused 8.2 s; MEC-5 Done by the second account, one status change, no revert)
- [x] Rovo eval re-run on the product (not the spike): 10 close questions on the dev site's live close, each checked by hand against the page; pass rate and latency recorded; 0 invented tasks — done when E-013 records it — E-013: 10/10, 0 invented, 8–11 s
- [x] Dependency order enforced on every surface: sign-off refused while a blocker is open (page and Rovo live; plain Jira by the trigger) — done when captured in E-012 — E-012: Rovo refused MEC-8 live (MEC-5 open); page offers no sign-off for blocked MEC-10; plain Jira follows from E-006 (not run separately)

### M3 · UI pass
- [x] `impeccable critique` on the live page (design review + detector, isolated), every P0/P1 finding fixed and P2s fixed or recorded as cuts — done when a re-run critique shows no open P0/P1 and the score rises
  - 2026-12-07: first run 25/40 (0 P0, 4 P1, 10 P2, 7 P3; `.impeccable/critique/2026-12-07T12-07-31Z__static-close-src.md`). All 21 fixed in 2d1acba, 0c68d1b, e34bc0f and the refusal follow-up (v3.26.0).
  - 2026-12-07: re-run 23/40 (0 P0, 6 P1, 9 P2, 10 P3; `.impeccable/critique/2026-12-07T13-02-26Z__static-close-src.md`): a different reviewer went deeper. Fixed on v3.33.0: F1 (relabelled per D-014), F2–F5, F7–F9, F11–F13, F15–F18, F21–F24; F25 false positive.
  - 2026-12-07: third run 26/40 (0 P0, 1 P1 fixed in v3.37.0; `.impeccable/critique/2026-12-07T13-53-20Z__static-close-src.md`). Score rose, no open P0/P1. Demo-path P2s and the projected finish built (D-016, v3.41.0); remaining P2/P3s recorded in D-016. E-018
- [x] Decide (user): F6, a confirm step before sign-off, an undo window for prepare, and a sign-off reversal recorded in the ledger — D-015: confirm + prepare undo built (v3.34.0); no reversal. E-017
- [x] Decide (user): F10, dependency connectors in the calendar (P2) and F14, filters (P2) — D-015: critical-path connectors built (v3.36.0); filters cut. E-017
- [x] Every state rendered at 375 and 1440 on the deployed app, light and dark: loading, error, no close project, empty project, all signed off, long content (long summaries, many tasks), no-Rovo site — done when the screenshots are in E-015 with 0 px horizontal overflow
  - E-015 (dark + light) and E-014 (no-Rovo site). Error, no-setup and all-signed-off reviewed in code only.
- [x] Motion pass (`emil` improve-animations; review-animations isn't installed): the sign-off stamp lands, the chain clears, reduced motion honoured — done when reviewed with findings fixed
  - 2026-12-07: audit found 6 (1 high: a sign-off made elsewhere appeared without its stamp). All fixed in v3.42.0: stamp lands on outside sign-offs, the just-signed card stays open for its landing on phones, reduced motion fades the seal instead of dropping it, dialog and action results enter (200/180 ms, `--ease-out`), easing token. Computed styles checked live with and without reduced motion. Live: the second account signed off MEC-2 through Rovo; the preparer's open page showed the stamp land on MEC-2 without a reload, then cleared it (E-019).
- [x] First screen against the best reference in `internal/design/bar/` with logos masked — E-020: ranked first, 3/3 (barely). `ui-audit.mjs` can't pass the Jira login; it runs on the public pages in M4
- [x] The judge's three first-screen fixes (thesis line weight, workday header, phone path and action) — v3.43.0, E-021
- [x] `impeccable polish` final pass — done when its findings are fixed and the gate is green — v3.43.0, E-021. Kept by choice: the preparer's front card leads with "Open MEC-8 in Jira", since the preparer can't sign it off; the downstream count is in the headline ("nor 3 more tasks after it")

### M4 · Proof surface
- [ ] README as a proof surface (drafted 2026-12-07; install link, setup steps, video and cover image still to add): thesis, the problem, the three-surface rule with its evidence, the Rovo eval, "verify without trusting this README", architecture, limits — done when every factual sentence has a verified claims row
- [x] Clean clone reproduces the tests: `git clone`, `npm ci`, `npm test` with no keys — done when a run from a fresh clone is recorded — E-022 (re-run before the repo goes public)
- [ ] Cloture install link (generated 2026-12-07 for v3.43.0, D-018; regenerate after the final deploy) and setup steps a judge can follow on a clean Jira site — done when the link installs v-final on a fresh site and the first run works (re-run of E-003 on Cloture, not the spike)
- [x] Decide (user): README cover image and video show the demo accounts' display names (the preparer's initials and the second account's name) — keep, or rename the second account first — D-017: keep; MIT licence added
- [x] Demo reset, then run of show and video script (docs/RUNOFSHOW.md, docs/VIDEO.md) — done when the script is timed under 5:00 and every narrated sentence has a claims row — reset to a fresh close project CLO (E-023); script 3:30; C-8 and C-9 added, C-8 still unverified
- [ ] Video recorded on the finished UI and uploaded (public YouTube, <5 min, no copyrighted music) — done when the link plays logged-out
- [ ] Claims table re-checked against live state; `ui-audit.mjs` on the public pages (README once public, legal pages) — done when every row is `verified` with today's date or removed
- [ ] `/benchmark` — done when its ranked fixes are done or recorded as cuts by the user

### M5 · Submitted
- [ ] (placeholder)

## Cut list
Things deliberately not being built. Each entry links the DECISIONS entry that cut it.
- Marketplace listing (bonus) — D-003
