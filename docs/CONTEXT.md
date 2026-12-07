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
| Forge CLI | 16.0.0 (devDependency, run via `npx forge` / npm scripts) | `deploy --non-interactive -e production`, `install --non-interactive --site … --product jira --environment production`, `lint`, `logs` | ran 2026-12-06. Engines `^22.23.4 \|\| ^24.22.1 \|\| >=26.12.1`, but on Node 26 it prints "supports 22.x or 24.x": run with `PATH=/opt/homebrew/opt/node@24/bin:$PATH` |
| Custom UI global page | — | `jira:globalPage` with `resource: close`, `layout: blank`, `resolver.function`; `resources: [{key: close, path: static/close/build}]` (built `index.html` required); Vite `base: './'` | forge lint + production deploy 2026-12-06 (E-005); docs: manifest-reference/modules/jira-global-page (updated 2026-11-05) |
| Bridge theming | @forge/bridge 7.4.0 | `view.theme.enable()` loads Jira's `--ds-*` tokens into the iframe | installed types `out/view/view.d.ts` |
| Trigger module | — | `trigger: [{key, function, events: [avi:jira:updated:issue], filter: {ignoreSelf: true}}]`; payload has `changelog` (status `fromString`/`toString`), `atlassianId` (actor), `selfGenerated` | docs: manifest-reference/modules/trigger (2026-10-09), events-reference/jira (2026-11-13); **run 2026-12-06**: fires for team- and company-managed projects, asApp transition + comment work with `write:jira-work`, `ignoreSelf` prevents loops (E-006) |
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
11. Deploys sometimes fail with "gcm_cipher_internal: bad decrypt", twice in a row on 2026-12-07; retrying succeeds. Script deploys with up to 3 attempts.
12. **Trigger events "may take up to 3 minutes" to reach the app** (trigger docs, 2026-10-09). Measured 2026-12-06: event lag 0.7–1.9 s, move-to-revert 2.1–7.2 s over 12 runs (E-006). Copy may say "usually within seconds" with E-006 linked; never a guaranteed number.
16. A resolver that returns bare `null` doesn't arrive in Custom UI as `null` (the page saw a truthy value with undefined fields). Always return an object, e.g. `{ project: null }`.
17. `mypermissions` `ADMINISTER_PROJECTS` is false for a Jira admin who isn't in the project's admin role; check `ADMINISTER` too.
18. Adding scopes makes the next production deploy a major version: `forge deploy --approve MAJOR_VERSION_RULE`, then `forge install --upgrade` on each site.
19. Cold page load on these sites took 20–40 s after a deploy; warm loads are faster. Design the loading state for it.
20. **`kvs.batchGet` puts keys that were never written in `failedKeys` with `error.code: 'KEY_NOT_FOUND'`**, not in `successfulKeys` and not as undefined. Filter that code out; fail only on others. (E-008, broke the first live load.)
21. **`POST /rest/api/3/issueLink` answers 201 with an empty body.** Don't call `res.json()` on it: read text and parse only if non-empty. (E-008, stopped the seeder after creating tasks.)
22. Deleting issues needs DELETE_ISSUES, which on the Financial close template sits only with the project Administrators role: a Jira admin outside that role gets 403. The dev close moved to a fresh project, MEC, for that reason.
23. Verified shapes (2026-12-06, live): `GET /rest/api/3/issue/createmeta/{key}/issuetypes` → `{issueTypes}`; `…/issuetypes/{id}` → `{fields:[{fieldId}]}`; `GET /rest/api/3/user/bulk?accountId=` → `{values:[{accountId,displayName}]}`; `POST /rest/api/3/project` with the business template `com.atlassian.jira-core-project-templates:jira-core-simplified-task-tracking` → 201.
24. Custom UI's host bridge is `window.__bridge.callBridge('invoke', {functionKey, payload})` inside the app iframe: usable from Playwright to call a resolver as the signed-in user when the page has no button for it (used once to finish the interrupted seed). Undocumented; test tooling only, never product code.
25. **JQL search lags issue creation.** A `search/jql` right after `POST /issue/bulk` can list only some of the new issues. Retry until all are listed; never treat a partial listing as complete. (E-010: 3 of 9 links.)
26. Team-managed project by REST on Jira Free: `POST /rest/api/3/project` `{projectTypeKey: 'software', projectTemplateKey: 'com.pyxis.greenhopper.jira:gh-simplified-agility-kanban', leadAccountId}` → 201, style `next-gen`. Its create screen has Due date and Labels; issue type Task exists. (E-010)
27. **Rovo review card.** The confirm button is labelled "Confirm selected" (not "Confirm"); used cards keep a disabled copy in the chat, so automation must pick `button:has-text("Confirm selected"):not([disabled])`. Rovo may print "The request was invalid." beside a fresh review card before anything is confirmed; confirming still runs the action. (E-012)
28. Scraping Rovo answers: read `getByRole('region', {name: 'Panel'}).innerText()`. The editor turns `'` into `’`, so match questions by a substring without apostrophes. (E-013)
13. `forge lint` fails with `valid-resource-required` until the Custom UI build exists: the gate runs it after `npm run build`.
14. Custom UI CSP: assets only from the resource directory, relative paths, no external scripts/images, inline `<style>`/style attributes blocked unless `permissions.content.styles: ['unsafe-inline']` (which may cost Runs on Atlassian eligibility). React `style={}` goes through the CSSOM and is allowed.
15. `forge lint` needs a logged-in account (`FORGE_EMAIL` + `FORGE_API_TOKEN`) and asks an analytics question on first run; it can't run in CI without the user's token, so it stays in the local gate.

## Environment
| Var | Purpose | Where to get it |
|---|---|---|
| (none yet) | Forge CLI auth is stored by `forge login`; never in the repo | the user runs `forge login` |

## Fonts (looked up 2026-12-06 with `npm view`)
| Package | Version | Licence |
|---|---|---|
| @fontsource-variable/newsreader | 5.3.1 | OFL-1.1 |
| @fontsource-variable/ibm-plex-sans | 5.3.1 | OFL-1.1 |
| @fontsource/ibm-plex-mono | 5.3.2 | OFL-1.1 |
Custom UI runs under Forge's CSP: import the font files into the Vite bundle; a Google Fonts link will not load.
