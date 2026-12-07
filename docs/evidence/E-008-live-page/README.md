# E-008 · Close page on real Jira data, and the refusal, live (2026-12-06)

Cloture v3.3.0 → v3.6.0 deployed to Forge production; dev site, close project MEC (company-managed, To Do / Done).
Captured with Playwright in the project owner's signed-in browser.

| Capture | Shows |
|---|---|
| `bug-ledger-key-not-found.png` | v3.3.0: first load failed. KVS `batchGet` lists never-written keys in `failedKeys` with `KEY_NOT_FOUND`; the ledger read treated that as an error. Fixed in v3.4.0 (`src/storage.ts`, `src/storage.test.ts`). |
| `bug-chain-overlap.png` | v3.4.0 on the old CLOSE project: desktop critical-path columns overlapped. Fixed with `minmax(0, …)` columns. |
| `bug-seed-empty-body.png` | First seeder run: `POST /rest/api/3/issueLink` answered 201 with an empty body and the request helper parsed it as JSON. 13 tasks were created and 2 of 9 links. Fixed in `src/jira.ts`; re-running the seeder added the 7 missing links and created nothing (`{"ok":true,"created":[],"links":7}`). |
| `1440-seeded.png` | The sample close in MEC at 1440 px: Workday 5 of 5 (Sun 6 Dec counts as WD5, Mon 7 Dec), critical path MEC-6 → MEC-8 → MEC-10 → MEC-11, headline "Intercompany matching US–UK waits on MEC-6", 5 blocked. |
| `375-top.png`, `375-days.png` | The same at 375 px: vertical chain, then tasks by workday. No horizontal overflow (scrollWidth 375 = clientWidth). |

**The refusal, live.** In the same session the owner marked MEC-6 prepared (notice "MEC-6 is marked prepared.") and then pressed
"Sign off MEC-6". Cloture refused: "MEC-6: You prepared this task, so someone else has to sign it off." Counts after
re-reading the ledger: Awaiting 1, Refused 1; the front seal shows REFUSED · PREPARER. Those two screenshots show the
owner's name, so they are kept outside the repo.

Not yet captured: the second account signing MEC-6 off and the task staying Done (the allow path).
Not yet checked: dark mode on the deployed page.

**Enforcement re-check on v3.6.0.** MEC-1 (never stamped) moved to Done through plain Jira REST as the owner (204);
read back To Do after 6.2 s with one comment: "Cloture moved this back to To Do: nobody has marked it prepared or
signed it off in Cloture yet. A close task is done only when someone other than its preparer signs it off."

**The allow path, live (2026-12-07, v3.10.0).** The second account (Ayo Sekina) opened Cloture on the dev site and
pressed "Sign off MEC-6" (prepared by the owner on 2026-12-06). Page notice: signed off. Read back as the owner through
Jira REST: MEC-6 status Done; changelog has exactly one status change, To Do → Done by Ayo Sekina at 10:16:24Z; still
Done 40 s later with no Cloture comment (the trigger allowed it). The page then showed the signed seal (AS) at the front
of the chain, "Signed off by Ayo Sekina · 7 Dec, 11:16", counts Signed off 1 · Self sign-offs refused 1. Screenshot kept
in internal/ (shows names).

Found on the way: with MEC-6 signed, the headline points at MEC-8 ("blocked by MEC-5"), but MEC-5, the task someone can
act on, is not on the drawn chain. The front should be the actionable task.

**Front fixed (v3.11.0, 2026-12-07).** After the lead-in change the page shows MEC-6 (signed, AS) → MEC-5 "Ready to
prepare now" with "Mark MEC-5 prepared" → MEC-8 → MEC-10; headline "Intercompany matching US–UK waits on MEC-5."
