# Cloture

### Month-end close in Jira, where nobody signs off their own work.

[![CI](https://github.com/emmanuelist/cloture/actions/workflows/ci.yml/badge.svg)](https://github.com/emmanuelist/cloture/actions/workflows/ci.yml)
· 100 unit tests · MIT · Forge (`nodejs24.x`) · Custom UI (React 19) · Rovo agent

**Install:** _install link added at submission_ · **Demo video:** _added at submission_ · **Setup:** [below](#try-it-on-your-own-jira-site)

<!-- Cover image: added after the demo close is reset (PLAN, M4). -->

A month-end close is a few dozen tasks across the first workdays of the month: reconcile the
bank, match intercompany, revalue FX, consolidate. Each one is done by one person and checked by
another. That second check is the control, and in Jira it is only a convention: whoever did the
work can drag the card to Done, and the board can't tell a reviewed task from an unreviewed one.

Cloture puts the close on a workday calendar in dependency order and gives every task two
stamps, **Prepared** and **Signed off**, which must come from two different people. The rule is
enforced on all three ways a task can be finished: on Cloture's page, through Cloture's Rovo
agent, and in plain Jira, where a move to Done without a sign-off is moved back.

## Proof: nothing here is a mockup

Every value on the page is read from Jira (tasks, due dates, assignees, Blocks links, status) or
from Cloture's sign-off ledger in Forge storage (who prepared, who signed off, when). The sample
close is real Jira work items, created by the in-app seeder and labelled `cloture-demo`; the page
says so.

| Claim | How it was shown | Evidence |
|---|---|---|
| The preparer can't sign off on the page | Live on the deployed app: the preparer's sign-off was refused and recorded; a second account then signed the task off and it stayed Done | [E-008](docs/evidence/E-008-live-page/) |
| The preparer can't sign off through Rovo | Live: after Rovo's review card, the action refused it; Jira read back unchanged (0 status changes). A second account's sign-off through Rovo moved it to Done, once, with no revert | [E-012](docs/evidence/E-012-rovo-signoff/) |
| A move to Done in plain Jira without a sign-off is moved back | 12 of 12 moves reverted, on a company-managed and a team-managed project; median ≈ 2.8 s, slowest 7.2 s; one explanatory comment each; no revert loop | [E-006](docs/evidence/E-006-trigger-revert-latency.md) |
| The Rovo agent answers from the computed close, not from guesswork | 10 close questions on a live close, each checked by hand against the page: 10 of 10 correct, 0 invented tasks, 8–11 s | [E-013](docs/evidence/E-013-rovo-eval.md) |
| It works on a Jira Free site with no Rovo | The page loads its own close on a team-managed project; the agent simply isn't offered there | [E-014](docs/evidence/E-014-free-site-v320/) |

Every public sentence here has a row in the [claims table](docs/EVIDENCE.md), and decisions are
logged in [DECISIONS](docs/DECISIONS.md).

### Verify without trusting this README

On your own Jira site, after installing:

1. Open **Apps → Cloture**, choose a project, and set up the sample close.
2. Mark a task prepared, then try to sign it off yourself. The page refuses, and says why.
3. In the ordinary Jira board, drag a task that hasn't been signed off to Done. Within seconds it
   moves back, with a comment from Cloture explaining the rule.
4. With Rovo: ask the Cloture agent _"What is holding up the close?"_, then ask it to sign off a
   task you prepared. It refuses; ask someone else to do it and it goes through.

The tests need no keys and no configuration:

```bash
git clone https://github.com/emmanuelist/cloture && cd cloture
npm ci
npm test        # 100 tests
```

## Try it on your own Jira site

_Setup steps are written against the final build and added with the install link._

## How it works

```mermaid
flowchart LR
  P[Close page<br/>Custom UI] -->|invoke| R[Resolvers]
  A[Rovo agent<br/>get-close · prepare-task · sign-off-task] --> R
  T[Trigger:<br/>issue updated] -->|unsigned move to Done| B[Move it back + comment]
  R --> D[src/domain<br/>close model · sign-off rule]
  T --> D
  R --> J[(Jira REST<br/>tasks · links · status)]
  R --> L[(Forge storage<br/>sign-off ledger)]
```

- **The rule is pure code, shared by every surface.** `src/domain/signoff.ts` decides every
  prepare, sign-off and undo for the page and the Rovo actions; `src/domain/enforcement.ts`
  decides what the trigger does with a move to Done. Both read the same ledger, and both are
  unit-tested: self-sign-off, sign-off before a dependency is done, a move by the preparer, and
  the trigger ignoring its own revert so it can't loop.
- **The close model** (`src/domain/close.ts`) turns Jira tasks and their Blocks links into
  workdays counted from the period end (WD1 is the first workday after it), the critical path, and the one sentence at the top
  of the page that names what is holding the close up.
- **Every write is re-read.** After a sign-off the response comes from Jira and the ledger, not
  from memory, and the Rovo agent only reports a task moved when the action result says so.

## Limits

- Plain-Jira enforcement is after the fact: the move to Done happens, then Cloture moves it back,
  usually within seconds (E-006). It doesn't block the move up front.
- Rovo sometimes shows "The request was invalid." beside a fresh review card before you confirm
  it. Confirming still runs the action correctly.
- The Rovo eval is 10 questions on one live close, not a benchmark.
- On Jira Free there is no Rovo, so only the page and the plain-Jira rule apply.
- Not listed on the Atlassian Marketplace; installed by link.
