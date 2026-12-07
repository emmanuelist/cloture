# E-012 · Sign-off through Rovo (dev site, 2026-12-07, Cloture v3.18.0)

Screenshots are kept privately (`internal/evidence/E-012-rovo-signoff/`): they show account names.
"Preparer" is the account that prepared the task; "second account" is a different user on the same site.

## 1. Preparer marks MEC-5 prepared through Rovo
"Mark MEC-5 prepared." → Rovo's review card ("Mark a close task prepared · Task key: MEC-5") →
Confirm selected → "MEC-5 is marked prepared by <preparer>. Someone else must sign it off." (9.1 s)

## 2. Preparer asks Rovo to sign off their own task: refused
"Now sign off MEC-5 and move it to Done." → review card ("Sign off a close task · Task key: MEC-5") →
Confirm selected → "The sign-off for MEC-5 was refused because you prepared this task, and Cloture
rules require that someone other than the preparer must sign it off." (8.2 s)

Read back afterwards:
- Jira REST `GET /issue/MEC-5`: status **To Do**; changelog has **0** status changes.
- Cloture's `getClose` (the page's own resolver): MEC-5 `state: awaiting-signoff`, prepared by the
  preparer at 2026-12-07T11:17:45Z, `signedOff: null`, `refusals: 1`.

The same refusal is on the ledger that the page reads, so the page and Rovo agree.

## 3. Set-up for the dependency-order case
"Mark MEC-8 prepared." → Confirm selected → "MEC-8 is marked prepared by <preparer>. Someone else must
sign it off." (7.4 s). MEC-8 is blocked by MEC-5, which is still open.

## Rovo quirk seen on this run
Rovo shows "The request was invalid." beside a freshly rendered review card, before anything is
confirmed. Confirming the card still runs the action and the real answer follows (seen twice).

## 4. Second account signs off MEC-5 through Rovo: allowed, and it stays Done
The second account, in its own browser with the Cloture agent, asked Rovo to sign off MEC-8 and then
MEC-5, confirming each card. Screenshots of the second account's chat (private):
- "Sign off MEC-8" → review card → "I couldn't sign off MEC-8. The action was refused because MEC-5
  must be signed off first, as this task depends on it." (**dependency order, through Rovo**)
- "Sign off MEC-5" → review card → "MEC-5 has been signed off by <second account>, and Jira has
  moved it to Done."

Read back afterwards, as the preparer:
- Jira REST `GET /issue/MEC-5`: status **Done**; changelog has exactly **one** status change,
  To Do → Done by the second account at 2026-12-07T11:38:44Z; **0** comments (no revert, no notice).
- `getClose`: MEC-5 `state: signed-off`, prepared by the preparer, signed off by the second account at
  2026-12-07T11:38:44Z, `refusals: 1` (the preparer's earlier attempt is kept).
- MEC-8: still **To Do**, 0 status changes, `signedOff: null`, consistent with the refusal on screen.
  (The ledger counts only self sign-off refusals, so the screenshot is the record of the reply.)

## 5. Dependency order on the page
MEC-10 (blocked by MEC-8, which is prepared but not signed off) was marked prepared through the page's
own `prepare` resolver (2026-12-07T11:44:45Z; result read back: prepared, To Do). The page, reloaded,
draws MEC-10 with "Prepared · you", an empty Signed-off slot and "Waits on MEC-8", and offers **no
Sign off button** for it: a prepared task with an open blocker has state `blocked`, and the page
offers sign-off only in state `awaiting-signoff`. The backend refuses it as well (`DEPENDENCIES_OPEN`,
unit-tested in `src/domain/signoff.test.ts`); that refusal was not triggered live from the page,
because the page gives no way to ask.

Plain Jira: a move to Done needs a sign-off on the ledger (E-006), and a sign-off can't be recorded
while a blocker is open, so the trigger reverts it. Not run separately for a blocked task.

## Note: plain Rovo is not the Cloture agent
The second account's first try used the default Rovo agent. It offered its own Jira tool, "Move from
To Do to Done", which changes the status directly and never calls Cloture's action. That path is
plain Jira, covered by the trigger (E-006). It was dismissed and not run.
