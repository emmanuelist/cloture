# E-013 · Rovo agent eval on the product (dev site, 2026-12-07)

Cloture's own Rovo agent (not the spike app) on the dev site's live close, project MEC, Cloture v3.17–v3.18.
Each answer was read in the Rovo panel and checked by hand against the close page and Jira.
Latency is from sending the question to the answer settling (scraped from the panel, ±1 s).
Raw panel text and screenshots are kept privately (`internal/evidence/E-013-rovo-eval/`): they show account names.

Live close at the time: today WD5; next task MEC-5; critical path MEC-6 → 5 → 8 → 10 → 11 → 12 → 13;
7 tasks ready to prepare, 5 blocked; MEC-6 signed off by a second person after one refused self sign-off.

| # | Question | Checked against the page | Result | Latency |
|---|---|---|---|---|
| 1 | What is holding up the close? | names MEC-5 and the path MEC-8 → 10 → 11 → 12 → 13 with each blocker | pass | 11 s |
| 2 | Which close tasks are overdue? | the 10 overdue tasks, with due workdays | pass | 10.1 s |
| 3 | Who prepared MEC-6 and who signed it off? | two different people, matching the ledger | pass | 8.1 s |
| 4 | Why can't we start consolidation yet? | MEC-11 waits on MEC-7, MEC-9 and MEC-10 | pass | 9.1 s |
| 5 | What can I sign off right now? | nothing was awaiting sign-off; says so | pass | 9.1 s |
| 6 | What should we finish first to unblock the most work? | MEC-5, the front of the critical path | pass | 9.1 s |
| 7 | List every blocked task and what it is waiting on. | the 5 blocked tasks and their blockers | pass | 8.1 s |
| 8 | Is anything due today still open? | MEC-12 and MEC-13 (WD5) | pass | 8.1 s |
| 9 | Has anyone tried to sign off their own work in this close? | MEC-6, refused once | partial on v3.17 (knew the count, not the task); pass on v3.18 after the action returned refusals per task | 11.1 s |
| 10 | What's the status of MEC-11? | blocked; its three blockers; due WD4 | pass | not timed (read from a screenshot) |

**10/10 pass on v3.18.0. Invented tasks: 0.** Latency 8–11 s on the nine timed questions.

Limits: one live close, one run per question, asked by one user. Question 9 was fixed by
changing what the action returns, then re-asked once; the other nine were not re-run on v3.18.0.
