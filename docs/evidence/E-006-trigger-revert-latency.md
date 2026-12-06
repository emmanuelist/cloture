# E-006 · Plain-Jira enforcement: a move to Done without a sign-off is reverted

Captured 2026-12-06 15:16–15:21 UTC. Cloture v3.2.0, Forge production.
Method: as a signed-in user, move an unsigned close task to Done with Jira's own transition API
(`POST /rest/api/3/issue/{key}/transitions` from the browser session — the same call the board makes),
then poll the issue's status every 1–2 s until it leaves Done. Times are from the move to the first
poll that saw the reverted status, so they include up to one poll interval.

## Company-managed project (Financial close template, 4 statuses incl. In Review)
| Task | From | Reverted to | Seconds | Comments added |
|---|---|---|---|---|
| CLOSE-3 | To Do | To Do | 7.2 (first call after deploy, 2 s poll) | 1 |
| CLOSE-5 | To Do | To Do | 2.7 | 1 |
| CLOSE-6 | To Do | To Do | 2.1 | 1 |
| CLOSE-8 | To Do | To Do | 2.4 | 1 |
| CLOSE-9 | To Do | To Do | 2.7 | 1 |
| CLOSE-10 | To Do | To Do | 2.1 | 1 |

## Team-managed project (Jira Free, To Do / In Progress / Done)
| Task | From | Reverted to | Seconds | Comments added |
|---|---|---|---|---|
| KAN-3 | In Progress | In Progress | 6.0 | 1 |
| KAN-5 | To Do | To Do | 4.4 | 1 |
| KAN-6 | To Do | To Do | 2.8 | 1 |
| KAN-8 | To Do | To Do | 4.3 | 1 |
| KAN-9 | To Do | To Do | 2.5 | 1 |
| KAN-10 | To Do | To Do | 3.5 | 1 |

**12/12 reverted, median ≈ 2.8 s, max 7.2 s.** Every task ended in its original status with exactly one
Cloture comment (no revert loop: the trigger uses `filter.ignoreSelf: true`, and status was stable on
re-read afterwards).

## Scope check
MOBL-57 (a project that is not the configured close project) moved To Do → Done and was still Done
after 20 s; restored by hand afterwards.

## Forge logs (production)
```text
2026-12-06T15:16:56.782Z {"event":"enforce.reverted","issue":"CLOSE-3","from":"Done","to":"To Do","eventLagMs":1923,"handlerMs":2071}
2026-12-06T15:17:34.602Z {"event":"enforce.reverted","issue":"CLOSE-5","from":"Done","to":"To Do","eventLagMs":930,"handlerMs":1174}
2026-12-06T15:17:38.189Z {"event":"enforce.reverted","issue":"CLOSE-6","from":"Done","to":"To Do","eventLagMs":810,"handlerMs":1096}
2026-12-06T15:17:41.801Z {"event":"enforce.reverted","issue":"CLOSE-8","from":"Done","to":"To Do","eventLagMs":1144,"handlerMs":1082}
2026-12-06T15:17:45.306Z {"event":"enforce.reverted","issue":"CLOSE-9","from":"Done","to":"To Do","eventLagMs":792,"handlerMs":1035}
2026-12-06T15:17:48.477Z {"event":"enforce.reverted","issue":"CLOSE-10","from":"Done","to":"To Do","eventLagMs":741,"handlerMs":1028}
```

## Comment text posted (author: the app)
> Cloture moved this back to To Do: nobody has marked it prepared or signed it off in Cloture yet. A close task is done only when someone other than its preparer signs it off.

## Limits
- Forge documents that trigger events "may take up to 3 minutes"; these 12 runs saw 0.7–1.9 s of event lag. The claim must not promise a number; say "moves it back, usually within seconds" only with this evidence linked, and re-measure on the final build.
- Not yet tested: the allow path (a task signed off by a second person stays Done) — needs a second real account; a board drag by mouse (same API, to be filmed); automation rules; bulk transitions.
