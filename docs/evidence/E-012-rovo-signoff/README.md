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

## Pending
- Second account: sign off MEC-8 (expect refusal: MEC-5 still open), then sign off MEC-5
  (expect Done, and it stays: no revert).
