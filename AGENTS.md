# Cloture — build rules and pinned context

Month-end close in Jira, where nobody signs off their own work.

**Read `docs/STATE.md` first.** It is the current truth: what works, what's deployed, what's next.
Product thinking, research and strategy live in `internal/` (gitignored): `internal/THESIS.md`,
`internal/research/DOSSIER.md`.

## What this is
An Atlassian Forge app for Jira, entered in Codegeist 2026 (Apps for Business Teams, Best Agents bonus).
- A Jira global page (Forge **Custom UI**): the close on a workday calendar, tasks in dependency
  order, each carrying a Prepared / Reviewed sign-off stamp.
- A **Rovo agent** with actions that read the close (blockers, owners, overdue) and sign off tasks.
- A rule that holds everywhere: the person who prepared a task can't sign it off — in Cloture,
  through Rovo, or in plain Jira (a Forge trigger reverts the move).

## This is NOT the Forge you know
Forge changes monthly: module names, manifest keys, runtimes and APIs may all differ from your
training data. Before writing any manifest entry or API call, check the current docs at
https://developer.atlassian.com/platform/forge/ and the installed types in `node_modules/@forge/*`.
`forge lint` must pass. Known traps are in `docs/CONTEXT.md`. Read it before touching an integration.

## Repo layout
```
manifest.yml        Forge manifest (modules, functions, resources, permissions)
src/                backend: resolvers, Rovo actions, triggers (TypeScript, nodejs24.x)
src/domain/         pure close logic (dependency graph, critical path, sign-off rules); unit-tested
static/close/       Custom UI frontend (React + Vite); built to static/close/build
docs/               STATE, PLAN, DECISIONS, EVIDENCE, CONTEXT (see the protocol below)
internal/           research, thesis, strategy (gitignored, never commit)
```
Run everything from the root: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`,
`npm run gate` (all of them, then `forge lint`). The Forge CLI is a devDependency: use `npx forge …`
or the npm scripts, with Node 24 first on PATH (`PATH=/opt/homebrew/opt/node@24/bin:$PATH`).
Plain `forge` on this machine's PATH is a different tool.

## Pinned versions
Looked up on 2026-12-06 with `npm view`, never from memory. Re-check before any upgrade.

| | Pinned |
|---|---|
| Forge runtime | `nodejs24.x` (arm64). Forge CLI 16.0.0 runs on Node 24 |
| @forge/api · @forge/bridge · @forge/resolver · @forge/kvs · @forge/events | 8.5.1 · 7.4.0 · 2.0.2 · 2.1.3 · 3.0.11 |
| React / react-dom (Custom UI only) | 19.3.1 |
| Vite · @vitejs/plugin-react | 8.4.1 · 6.3.1 |
| TypeScript | **6.0.3**. 7.x is out but typescript-eslint 8.74.0 accepts only `<6.1.0` |
| ESLint · typescript-eslint | 10.16.0 · 8.74.0 |
| Vitest | 5.1.2 |
| @atlaskit/tokens | 20.15.0 (design tokens so the page matches Jira light/dark) |
| **Never** | UI Kit (`@forge/react`, `render: native`) for the main page (D-004); `/rest/api/3/search` (removed, use `/rest/api/3/search/jql`) |

## Rules
1. **No mocks, no fake data, no demo mode.** Every rendered value comes from Jira or from
   Cloture's sign-off ledger. Authority: **Jira** owns tasks, due dates, assignees, links and
   status. **The ledger (Forge storage)** owns who prepared and who signed off, and when. The
   demo close is real Jira work items created by the in-app seeder, labelled `cloture-demo`, and
   the UI says so.
2. **Verify every Forge, Jira REST and Rovo call before writing it:** the installed types
   (`node_modules/@forge/**/*.d.ts`), the Jira Cloud REST v3 reference, or the Forge manifest
   reference. If a call can't be verified, stop and say so.
3. **Phase-gated.** Build the current milestone only (docs/PLAN.md), then stop for confirmation.
4. **Every write persists, and the response returns the persisted state**: re-read from Jira or
   storage, never an object built in memory. The Rovo agent never says a task moved unless the
   action result says so.
5. **Tests cover failure paths**: self-sign-off, sign-off before dependencies, missing project,
   no permission, Jira 4xx/5xx, revert-loop protection.
6. **No secrets in the repo.** Env vars only, blank-valued keys in `.env.example`.
7. **Never cut scope silently.** Cuts are the user's decision. Present the tradeoff on technical
   merit and record an accepted cut in `docs/DECISIONS.md`.
8. **Never assume the site.** No hard-coded project key, status name or user. A clean Jira Free
   site with one team-managed project and no Rovo must still give a working first run (D-006).

## Frontend conventions
- **`DESIGN-RULES.md` is the authority for every interface**, above any skill or tool. Build
  mobile-first at 375 px; screenshot 375 and 1440 before committing a UI change.
- Colour, spacing and type come from `@atlaskit/tokens` CSS variables plus Cloture's own
  semantic tokens in `static/close/src/tokens.css` (names from the domain: `--stamp-prepared`,
  `--stamp-reviewed`, `--path-critical`, never `gray-100`). Light and dark both work.
- Type sizes are `clamp()` with rem floors and ceilings. No font CDNs: Custom UI runs under
  Forge's CSP, so fonts are bundled or system.
- Every animation checks `prefers-reduced-motion`.
- Every async call has a loading, empty and error state. Errors are plain sentences with a next
  step, never raw JSON. "No close set up yet" is not "every task is done".

## Gate
`npm run lint` (zero warnings, includes `forge lint`) · `npm run typecheck` · `npm test` ·
`npm run build` · `forge lint`. All green before any milestone closes. CI runs everything except
`forge lint` (it needs a logged-in Forge account) on every push, plus a gitleaks secrets scan.

## Where things live
| Concern | File |
|---|---|
| Current truth: what works, what's deployed, what's next | docs/STATE.md (read it first) |
| Time left and current phase | the clock line printed at session start (.claude/hooks/clock.mjs) |
| Milestones, the build window and its checkpoints, work items | docs/PLAN.md |
| Why we chose what we chose | docs/DECISIONS.md (append-only) |
| Proof that things work, and every public claim it backs | docs/EVIDENCE.md (raw captures in docs/evidence/) |
| Demo script, video script, submission draft | docs/RUNOFSHOW.md, docs/VIDEO.md, internal/SUBMISSION.md |
| Verified facts about dependencies, and traps | docs/CONTEXT.md. Read it before touching any integration. |
| Research, strategy, thesis | internal/ (gitignored) |

## Operating protocol
- **Start:** read docs/STATE.md and the clock line, then the open work items for the current
  milestone in docs/PLAN.md and the last 3 entries of docs/DECISIONS.md. Say the next action back
  before starting.
- **Work:** one item at a time; a small commit to `main` that passes the gate, with the evidence
  in the message.
- **Commit messages are public from the first commit.** Say what changed and why. No competitor
  names or strategy, no remarks about judges or other teams, no keys or private URLs, no claim
  the claims table hasn't verified.
- **Parallel agents** only on independent items with their own acceptance criteria, each in its
  own git worktree, merged only when its gate is green. Never two agents on the demo path at once.
- **Before publishing** a post, README change, submission or video: every factual sentence in it
  has a `verified` row in the claims table in docs/EVIDENCE.md, re-checked against live state today.
- **Finish** (or `/foundation handoff`): append EVIDENCE and DECISIONS, update CONTEXT and the
  claims table, tick work items with evidence, rewrite docs/STATE.md, commit.
- **Truth rule:** never write a claim into STATE, README, an issue or a commit that wasn't
  verified this session. Write "unverified" instead.
- **Decisions:** never relitigate an accepted decision without new evidence; supersede it with a
  new entry.
