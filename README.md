# Cloture

### Month-end close in Jira, where nobody signs off their own work.

[![CI](https://github.com/emmanuelist/cloture/actions/workflows/ci.yml/badge.svg)](https://github.com/emmanuelist/cloture/actions/workflows/ci.yml)
· 104 unit tests · MIT · Forge (`nodejs24.x`) · Custom UI (React 19) · Rovo agent

**[Install on your Jira site](https://developer.atlassian.com/console/install/cdcc1651-a49d-4b0e-bce0-ce97bf5926bf?signature=AYABeGTwr7GNgU9e%2BGK6tlfK8gkAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBBKB3gVOzk3KP4YLEGWG81AAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDEgO79FI6d3sfJgxuAIBEIA7xbt1QFZQ5Z6i9UlROiNXkAzh%2Bw9LSNmaFrakhg8iJAVE2Nhm1NxPpz8TN2Zn5Itnmg99vSeXPNn6tLsAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgGJ%2BqfTaIGyvxitdTsej%2Bp1AAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMqzrFM7uw4nk7iKWXAgEQgDufFjLRWbEV1f09vh3KntRGS%2F8UG56bj2oLyEn1RKickZCNz%2B4uf%2Bo10IiQ9w%2Bv1ljvLIK55QJt8A7YaAAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAWa%2BXAyAGy1URrLn3mOPBEwAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAwYnHAsXcUVjxIV3P4CARCAO1KrYUiWZCtCS4nTCD3Sd3jx14X%2FdVrnY8omeL0tZ8Fs8sMtvCVc86nywpDVWXY5hFiuwiosrrNNrWleAgAAAAAMAAAQAAAAAAAAAAAAAAAAAO6sFNWKnBUx97x1UUS4E%2BX%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADJ3ehF7wQM5B4KsQelGT5knf3uRCKu%2FJt5dqooMtZKuABLz1hh2iGiPHRLrg4mO0JSIYtJqFa3bpGS8f2WOgvoa160%3D&product=jira)** · **[Demo video (2:48)](https://youtu.be/UPyZilN6RgA)** · **[Try it in 5 minutes](#try-it-on-your-own-jira-site)**

![Cloture's close page in Jira: workday 6 of 16, the critical path from KAN-8 to KAN-14, and KAN-8's sign-off refused because the same person prepared it](docs/media/close-page.png)

<sub>The page on a Jira site created on 8 December, minutes after install, with the sample close. KAN-8's preparer just tried to sign it off.</sub>

A month-end close is a few dozen tasks across the first workdays of the month: reconcile the
bank, match intercompany, revalue FX, consolidate. Each one is done by one person and checked by
another. That second check is the control, and in Jira it is only a convention: whoever did the
work can drag the card to Done, and the board can't tell a reviewed task from an unreviewed one.

Cloture puts the close on a workday calendar in dependency order and gives every task two
stamps, **Prepared** and **Signed off**, which must come from two different people. The rule holds
on all three ways a task can be finished:

- **On Cloture's page**, the preparer is never offered the sign-off, and a direct attempt is refused with the reason.
- **Through Cloture's Rovo agent**, the preparer's "sign off KAN-8" is refused; a second person's goes through and Jira moves the task to Done.
- **In plain Jira**, a move to Done without a sign-off is moved back within seconds, with a comment saying why. Jira's own History shows both changes.

## Try it on your own Jira site

Checked on a Jira site created on 8 December that had never had Cloture ([E-026](docs/evidence/E-026-clean-site/)).
You need to be an admin of the Jira site. A second account on the site lets you try the sign-off
that is allowed. Rovo is optional.

1. Open the [installation link](https://developer.atlassian.com/console/install/cdcc1651-a49d-4b0e-bce0-ce97bf5926bf?signature=AYABeGTwr7GNgU9e%2BGK6tlfK8gkAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBBKB3gVOzk3KP4YLEGWG81AAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDEgO79FI6d3sfJgxuAIBEIA7xbt1QFZQ5Z6i9UlROiNXkAzh%2Bw9LSNmaFrakhg8iJAVE2Nhm1NxPpz8TN2Zn5Itnmg99vSeXPNn6tLsAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgGJ%2BqfTaIGyvxitdTsej%2Bp1AAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMqzrFM7uw4nk7iKWXAgEQgDufFjLRWbEV1f09vh3KntRGS%2F8UG56bj2oLyEn1RKickZCNz%2B4uf%2Bo10IiQ9w%2Bv1ljvLIK55QJt8A7YaAAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAWa%2BXAyAGy1URrLn3mOPBEwAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAwYnHAsXcUVjxIV3P4CARCAO1KrYUiWZCtCS4nTCD3Sd3jx14X%2FdVrnY8omeL0tZ8Fs8sMtvCVc86nywpDVWXY5hFiuwiosrrNNrWleAgAAAAAMAAAQAAAAAAAAAAAAAAAAAO6sFNWKnBUx97x1UUS4E%2BX%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADJ3ehF7wQM5B4KsQelGT5knf3uRCKu%2FJt5dqooMtZKuABLz1hh2iGiPHRLrg4mO0JSIYtJqFa3bpGS8f2WOgvoa160%3D&product=jira), click **Get app**, choose your site and click **Install** (about a minute).
2. In Jira's left sidebar, open **Apps → Cloture**.
3. Type the key of a project you administer (the code in front of each work item number, like `KAN`) and click
   **Use this project**.
4. Click **Add the sample close**. In about 15 seconds Cloture creates 13 real work items labelled
   `cloture-demo`, linked with *blocks*, next to any tasks already in the project.
5. On the first task on the critical path, click **Mark … prepared**, then **Try to sign off**. Cloture refuses: you
   prepared it.
6. Open that task in Jira and move it to **Done**. Within a few seconds Cloture moves it back and comments; the
   task's **History** shows both changes.
7. With Rovo: open Rovo chat, choose the **Cloture** agent and ask it to sign off the task. After the confirmation
   card, the action is refused for the preparer.
8. As a second account, open **Apps → Cloture** and sign the task off. Jira moves it to Done and it stays. The first
   account's open page shows the new stamp without a reload.
9. To remove the sample, delete the work items labelled `cloture-demo`.

## Proof: nothing here is a mockup

Every value on the page is read from Jira (tasks, due dates, assignees, Blocks links, status) or
from Cloture's sign-off ledger in Forge storage (who prepared, who signed off, when). The sample
close is real Jira work items, created by the in-app seeder and labelled `cloture-demo`; the page
says so.

| Claim | How it was shown | Evidence |
|---|---|---|
| A clean install works end to end | On a Jira site created on 8 Dec: install by link, first run, sample close (13 tasks and their links in 14 s), the preparer's own sign-off refused | [E-026](docs/evidence/E-026-clean-site/) |
| The preparer can't sign off on the page | Live on the deployed app: the preparer's sign-off was refused and recorded; a second account then signed the task off and it stayed Done | [E-008](docs/evidence/E-008-live-page/), [E-026](docs/evidence/E-026-clean-site/) |
| The preparer can't sign off through Rovo | Live: after Rovo's review card, the action refused it; Jira read back unchanged (0 status changes). A second account's sign-off through Rovo moved it to Done, once, with no revert | [E-012](docs/evidence/E-012-rovo-signoff/), [E-025](docs/evidence/E-025-film-take/) |
| A move to Done in plain Jira without a sign-off is moved back | Fresh site: 6 of 6 moves reverted, median 2.6 s, slowest 4.7 s, one comment each, still reverted 4 s later. Dev site the same day: 6 of 6, median 4.5 s, slowest 7.6 s. Earlier: 12 of 12 on a company-managed and a team-managed project. No revert loop | [E-026](docs/evidence/E-026-clean-site/), [E-006](docs/evidence/E-006-trigger-revert-latency.md) |
| The Rovo agent answers from the computed close, not from guesswork | 10 close questions on a live close, each checked by hand against the page: 10 of 10 correct, 0 invented tasks, 8–11 s (measured on an earlier build, v3.18.0) | [E-013](docs/evidence/E-013-rovo-eval.md) |
| It works on a Jira Free site with no Rovo | The page loads its own close on a team-managed project (re-checked on v3.48.0, 8 Dec); the agent simply isn't offered there | [E-014](docs/evidence/E-014-free-site-v320/) |

Each claim and its proof is tracked in [EVIDENCE](docs/EVIDENCE.md); design and build decisions are
in [DECISIONS](docs/DECISIONS.md).

The tests need no keys and no configuration:

```bash
git clone https://github.com/emmanuelist/cloture && cd cloture
npm ci
npm test        # 104 tests
```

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
  workdays counted from the period end (WD1 is the first workday after it), the critical path,
  and the one sentence at the top of the page that names what is holding the close up.
- **Every write is re-read.** After a sign-off the response comes from Jira and the ledger, not
  from memory, and the Rovo agent only reports a task moved when the action result says so.
- **It runs as the person.** The page and the Rovo actions call Jira as the signed-in user, so
  Jira's own permissions apply. Only the trigger's move-back and its comment run as the app.

## Permissions and data

- **Scopes** (`manifest.yml`): `read:jira-user`, `read:jira-work`, `write:jira-work`, `storage:app`.
- **Stored by Cloture** (Forge storage, hosted by Atlassian): the close settings (project key and
  period), and for each task who prepared it and who signed it off (Atlassian account IDs) with
  timestamps, plus how many self sign-offs were refused. No names, emails or task contents:
  everything else is read from Jira when the page loads.
- [Privacy policy](https://emmanuelist.github.io/forge-apps-legal/privacy.html) ·
  [Terms](https://emmanuelist.github.io/forge-apps-legal/terms.html) ·
  [Support](https://github.com/emmanuelist/forge-apps-legal/issues)

## Develop

```bash
npm ci
npm run gate                 # eslint, typecheck, tests, build, forge lint
npx forge register           # once, to deploy your own copy under your Atlassian account
npm run deploy -- development
npx forge install            # pick your Jira site
```

Node 24 is required (the Forge runtime is `nodejs24.x`). Build rules are in [AGENTS.md](AGENTS.md)
and interface rules in [DESIGN-RULES.md](DESIGN-RULES.md); verified facts and traps about Forge,
Jira and Rovo are in [docs/CONTEXT.md](docs/CONTEXT.md).

## Limits

- Plain-Jira enforcement is after the fact: the move to Done happens, then Cloture moves it back,
  usually within seconds (E-006, E-026). It doesn't block the move up front.
- Rovo sometimes shows "The request was invalid." beside a fresh review card before you confirm
  it. Confirming still runs the action correctly.
- The Rovo eval is 10 questions on one live close, not a benchmark.
- On Jira Free there is no Rovo, so only the page and the plain-Jira rule apply.
- Not listed on the Atlassian Marketplace; installed by link.

## License

[MIT](LICENSE)
