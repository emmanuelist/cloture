# Context
Verified facts about everything this project depends on. Each entry says how it was
verified, so no session has to re-derive it or trust training data. Read before
touching an integration. Site names and account details are in internal/ (not public).

## Platforms and environments
| Name | Kind | ID | Endpoint | Console | Verified |
|---|---|---|---|---|---|
| Forge | Atlassian app platform | runtime `nodejs24.x`, arm64, 256 MB | — | developer.atlassian.com/console | spike deploys 2026-12-06 |
| Dev site | Jira + Confluence + JSM + Rovo Enterprise, provisioned by `forge site provision` | see internal/ | — | — | used all spike runs; expires 2027-03-06 |
| Judge-like test site | brand-new Jira **Free**, one team-managed project (3 statuses), **no Rovo** | see internal/ | — | — | E-003 |

## SDKs and APIs
| Package / API | Pinned version | Calls we use | Verified in |
|---|---|---|---|
| Forge CLI | 16.0.0 | `deploy -e production`, `install`, `lint`, `logs` | ran 2026-12-06; needs Node 24 (Node 26 rejected) |
| @forge/api | 8.5.1 | `api.asUser().requestJira(route\`…\`)`, `asApp()` | spike code |
| @forge/resolver | 2.0.2 | `new Resolver(); resolver.define(name, fn); resolver.getDefinitions()` | spike code |
| @forge/bridge | 7.4.0 | `invoke(name, payload)`, `requestJira(path, init)` | spike code |
| Jira REST v3 search | — | `POST /rest/api/3/search/jql` `{jql, fields, maxResults}` | spike; the old `/search` is gone |
| Jira REST v3 issue links | — | `POST /rest/api/3/issueLink` `{type:{name:'Blocks'}, inwardIssue, outwardIssue}` | spike (see trap 1) |
| Jira REST v3 transitions | — | `GET/POST /rest/api/3/issue/{key}/transitions` | spike |
| Rovo agent + actions | manifest `rovo:agent`, `action` (verbs GET, UPDATE) | action inputs, prompt, conversation starters | spike E-001, E-002 |

## Traps
1. `POST /issueLink`: **`inwardIssue` is the issue that performs the outward verb.** `{type: Blocks, inwardIssue: B, outwardIssue: A}` stores "B blocks A". The spike seeded every dependency backwards at first. (E-001 § traps)
2. Reporter can't be set on the Financial close template project (400) but can on a team-managed project. Don't use reporter for anything. (E-004)
3. An unscoped JQL action gets swamped by unrelated issues and the agent answers about the wrong work. Always scope to the configured close project. (E-001: 0/4 unscoped vs 10/10 scoped)
4. `timeoutSeconds` on a resolver-backed function fails `forge lint` ("Timeout is not applicable").
5. Same-origin REST calls from a browser console need the header `X-Atlassian-Token: no-check`.
6. A Rovo UPDATE action always shows Rovo's own Confirm/Cancel card first; the action runs only after Confirm.
7. Jira Free has no Rovo. Team-managed default workflow is To Do / In Progress / Done. (E-003)
8. First load of a Forge page on a fresh install took ~20 s; seeding 15 issues + links + transitions took ~55 s. Show progress. (E-003)
9. An app with a Marketplace licence or listing submission can't be shared by install link. (D-003)
10. Install-link sharing needs a public vendor name, support contact and privacy policy URL on the Distribution page.
11. Deploys occasionally fail once with "gcm_cipher_internal: bad decrypt"; an immediate retry succeeds.

## Environment
| Var | Purpose | Where to get it |
|---|---|---|
| (none yet) | Forge CLI auth is stored by `forge login`; never in the repo | the user runs `forge login` |
