# Decisions
Append-only. To change a decision, add a new entry that supersedes it.

## D-001 · Build a month-end close app for Jira, entered in Apps for Business Teams · 2026-12-06 · accepted
**Context:** Codegeist 2026 requires a Forge app on an Atlassian product, judged on five equal criteria plus a pass/fail install check. One person builds; the window closes 2026-12-22 20:00 UTC.
**Decision:** Build a month-end close app: close tasks are Jira work items on a workday calendar in dependency order, with a prepare → sign-off flow that enforces segregation of duties, and a Rovo agent that explains blockers. Category: Apps for Business Teams.
**Alternatives:** A release-readiness app for software teams (the most crowded idea in the public repos for this event); decision-memory and triage apps (also crowded). Rejected on crowding and on a weaker reversal moment for the demo.
**Consequences:** The app has to work on any Jira site (no assumed project, workflow or Rovo). Revisit if a finance-close entry wave appears at the 2026-12-15 re-scan.
**Evidence:** E-001, E-002, E-003; research dossier (internal).

## D-002 · Name: Cloture · 2026-12-06 · accepted
**Context:** The name must be one distinctive word with no collision in the category or the event.
**Decision:** Cloture: the formal procedure that ends a debate; in French, *clôture* is closing the books.
**Alternatives:** Tickmark, Crossfoot, Tieout, Countersign, Quire, Signet, Workpaper: each already names a product or project in finance, audit, approvals or task management.
**Consequences:** Name search (2026-12-06): event gallery 0, 355 event repos 0, npm free, no finance/Jira/approval product found on the web; GitHub hits are unrelated (a Lisp library, a congress scraper).
**Evidence:** search recorded in internal/THESIS.md.

## D-003 · Bonus prize: Best Agents; no Marketplace listing · 2026-12-06 · accepted
**Context:** A submission can take at most one bonus prize. The developer console states that an app with a licence or submitted to Marketplace can't be shared by install link, and judges must install by link.
**Decision:** Target Best Agents (`rovo:agent` + actions). Don't list on Marketplace.
**Alternatives:** Marketplace bonus: needs a second, unlicensed copy of the app kept in sync for judges. Rejected: two apps to deploy and test for the same $1.5k.
**Consequences:** The Rovo agent is a first-class surface, with its own eval in EVIDENCE.
**Evidence:** developer console Distribution page text, captured in the research dossier (2026-12-06).

## D-004 · Frontend: Forge Custom UI (React + Vite + TypeScript), not UI Kit · 2026-12-06 · accepted
**Context:** Design is 20% of judging, and the signature component (a workday calendar with workpaper-style sign-off stamps and a drawn critical path) needs layout and drawing control. UI Kit renders only Atlassian's own components.
**Decision:** The global page is Custom UI: a static React bundle hosted by Forge, styled with `@atlaskit/tokens` so it matches Jira light and dark, plus Cloture's own semantic tokens.
**Alternatives:** UI Kit (used in the spike): faster and native-looking, but it can't draw the calendar or the stamp. Rejected on what the product has to show.
**Consequences:** We own accessibility and theming. Must confirm the app stays eligible for "Runs on Atlassian" with Custom UI (no egress, no remote) before relying on that line in copy. (Confirmed for v2.0.0 by the deploy output, E-005; re-check on the final build.)
**Evidence:** spike page (UI Kit) screenshots, internal.

## D-005 · Sign-off ledger lives in Forge storage, not in Jira fields · 2026-12-06 · accepted
**Context:** The rule "the preparer can't sign off" needs a record of who prepared. Jira's reporter can't be set on the Financial close template project (400), and issue entity properties can be edited by any user with edit rights through REST.
**Decision:** Cloture records prepared-by and signed-off-by (account id, time) from the acting user into Forge storage. An issue entity property mirrors it read-only for JQL and display; the ledger wins on any disagreement.
**Alternatives:** Reporter (not settable on some projects); a custom field (users can edit it; needs admin setup on judge sites).
**Consequences:** A storage schema and a mirror-repair path. Revisit if Forge storage limits bite.
**Evidence:** E-004.

## D-006 · No assumptions about the site; the page carries the whole flow without Rovo · 2026-12-06 · accepted
**Context:** On a fresh Jira Free site the spike showed a false "every task is done" with no project, a raw JSON error when seeding into a missing project, and no Rovo at all.
**Decision:** First run asks for the close project (pick existing or create one) and saves it as the app's setting. Every capability in the thesis (blockers, prepare, sign off, the refusal) works in the page; Rovo is an added surface. Approval state is Cloture's, not a workflow status, so 3-status workflows work.
**Alternatives:** Hard-coded project and status names (what the spike did).
**Consequences:** Setup screen, honest empty and error states, install notes that say what needs Rovo.
**Evidence:** E-003.

## D-007 · Domain grounding without a practitioner reviewer · 2026-12-06 · accepted
**Context:** No accountant or controller is available to review the close task model before the build.
**Decision:** Ground the task model in published sources: Jira's built-in Financial close template, and public month-end close checklists (cited in the README). State the absence of practitioner review in the limits section.
**Alternatives:** Waiting for a reviewer (none available in the window).
**Consequences:** Impact copy cites sources instead of a testimonial. Revisit if a practitioner becomes available before the freeze.
**Evidence:** sources to be listed in docs/CONTEXT.md when the task model is written.

## D-008 · Repo private until submission · 2026-12-06 · accepted
**Context:** Judges need to read the repo by the deadline; competitors can read a public repo during the build.
**Decision:** github.com/emmanuelist/cloture stays private. On 2026-12-21, after a history read-through and a gitleaks scan, it goes public before the form is submitted. (User's choice.)
**Alternatives:** Public from the first commit.
**Consequences:** The flip to public is an M5 preflight item.
**Evidence:** `gh repo view` → PRIVATE (2026-12-06).

## D-009 · Plain-Jira enforcement by trigger-and-revert, worded as "moves it back" · 2026-12-06 · accepted
**Context:** Risk #1 of the thesis: can Cloture hold the sign-off rule when someone bypasses it in plain Jira? Forge documents trigger delivery as up to 3 minutes.
**Decision:** Keep the `avi:jira:updated:issue` trigger (filter `ignoreSelf`) that reverts a move to Done without a ledger sign-off and comments why. Public wording: Cloture "moves it back" — never "can't", never a guaranteed time. A preventive workflow validator is not used: it would need an admin to edit each workflow on every site, which breaks D-006.
**Alternatives:** `jira:workflowValidator` (preventive, but per-workflow admin setup); flag-only (weaker claim).
**Consequences:** The limits section says the status shows Done for a few seconds before it returns. Re-measure on the final build (M4).
**Evidence:** E-006.

## D-010 · Design direction: the close as a chain of sign-off seals across workdays · 2026-12-06 · accepted
**Context:** M0 requires the design direction locked before UI code. The category's first screens are checklist tables with status pills; preparer/reviewer sign-off appears as small toggles, with no refusal state.
**Decision:** The Audited Report direction (impeccable concept roll, seed:7d093e4526fbdd57), raised: a petrol field with the workday numeral; a headline naming what blocks the next workday; the critical path drawn as a chain of circular sign-off seals with the one primary action at the front; calendar of workday columns below. Colour carries state with words: green signed off, amber awaiting a second person, red refused, slate blocked; petrol is the close and its path. Chosen by the user from rendered prototypes at 375 and 1440 px, light and dark.
**Alternatives:** The Workpaper (paper workpaper with Prepared/Reviewed block); Wayfinding to WD5 (signage-yellow terminal); the category standard (checklist table); prototype v1 (calendar table with the seal in a column), judged not strong enough.
**Consequences:** Direction contract in `.impeccable/surfaces/static-close.md`. Next: three type pairings and three palettes on the seal and chain, chosen by screenshot; fonts bundled for Forge's CSP.
**Evidence:** E-007.

## D-011 · Type: Newsreader + IBM Plex Sans + IBM Plex Mono; palette: petrol · 2026-12-06 · accepted
**Context:** D-010 left type and palette open; three of each were rendered on the real header and chain at 1440 and 375 px.
**Decision:** Newsreader (display: headline, workday numeral, panel titles), IBM Plex Sans (working text, seal lettering), IBM Plex Mono (task keys, dates). Petrol field on a cool grey ground; state colours from D-010 unchanged. Fonts bundled from Fontsource packages (OFL-1.1), never a CDN, because of Forge's CSP. Chosen by the user from the screenshots.
**Alternatives:** Literata throughout (most distinctive, bookish in dense tables); Public Sans + JetBrains Mono (generic); ink-navy on off-white (common default, fights Jira's greys); graphite (reads as Jira's own dark header).
**Consequences:** Add `@fontsource-variable/newsreader`, `@fontsource-variable/ibm-plex-sans`, `@fontsource/ibm-plex-mono` to the Custom UI at M1; check the bundle size.
**Evidence:** E-007 (`typepal-*.png`).

## D-012 · Dev-site close moves to a fresh project, MEC · 2026-12-06 · accepted
**Context:** The dev site's close project CLOSE held the 15 spike tasks. Deleting them returned 403: on the Financial close template, Delete issues sits only with the project Administrators role (CONTEXT trap 22). The sample close must not mix with spike data.
**Decision:** The user chose a new project: "Monthly close" (MEC), company-managed, business task-tracking template (To Do / Done), created through the REST API. Cloture's close project on the dev site is MEC, set through the page's new "Change project" control. CLOSE stays as it is.
**Alternatives:** Grant the user the project Administrators role on CLOSE and delete the spike tasks; seed alongside the spike tasks (rejected: mixed data on the demo surface).
**Consequences:** Demo and evidence use MEC. The second account has browse, edit and transition permissions in MEC (checked 2026-12-06).
**Evidence:** E-008.

## D-013 · Signature component: the critical path as a sign-off sheet · 2026-12-07 · accepted
**Context:** PLAN M1 asks for three forms of the seal-and-chain on real data, one chosen by screenshot. All three were rendered on the deployed app against the dev site's live close (MEC: MEC-6 prepared by one person, refused once, signed off by the second account; MEC-5 at the front) at 1440 and 375 px.
**Decision:** C, the sign-off sheet. Each task on the drawn path carries two stamp positions, Prepared and Signed off, with a not-equal sign between them; a refused self sign-off shows the preparer's initials struck through, and a signed task notes the refusals it had first. Chosen by the user.
**Alternatives:** A, a row of single seals with text below (compact; the two-person rule only in words); B, the path on the close's workday axis with a today column and "the path is N workdays behind" (best at showing lateness; sparse at the start and the stamps were small).
**Consequences:** `static/close/src/ChainSheet.tsx` and `chain-sheet.css`; forms A and B removed. A "Prepared" seal state added to the seal. Lateness from B is not shown; it can return as one line if wanted.
**Evidence:** E-011 (screenshots kept in internal/: they show names).

## D-014 · The preparer keeps a "Try to sign off" button; confirm/undo, calendar connectors and filters deferred · 2026-12-07 · accepted
**Context:** The second dual-agent critique (23/40, `.impeccable/critique/2026-12-07T13-02-26Z__static-close-src.md`) rated P1 that the preparer's front card offers a sign-off Cloture will refuse, while the calendar row for the same task offers none. It also asked for a sign-off confirm, a prepare undo and a ledger reversal (F6), dependency connectors in the calendar (F10) and filters (F14).
**Decision:** Chosen by the user. The button stays, so the refusal can be shown on the page, but it is labelled "Try to sign off KEY", in the secondary style, with "Cloture will refuse: you prepared it." until a refusal is on record. This pass fixes the copy, layout and owner findings (F1–F5, F7–F9, F11–F13, F15–F18, F21–F24). F6, F10 and F14 are deferred, not cut: open items in PLAN for the user to decide. F19 and F20 are deferred as P3. F25 was a false positive (the inactive heading is display:none).
**Alternatives:** Remove the button for the preparer (the refusal is then shown only through Rovo and plain Jira); keep it unchanged.
**Consequences:** Sign-off remains one click with no reversal until F6 is decided.
**Evidence:** the critique snapshot above; E-016.

## D-015 · Sign-off asks first; "prepared" can be undone briefly; the calendar draws the critical path · 2026-12-07 · accepted
**Context:** D-014 left F6 (no confirm, no undo) and F10 (the calendar draws no dependencies) for the user.
**Decision:** Chosen by the user. (1) A real sign-off on the page opens a modal that names the task and its preparer and says a sign-off can't be undone; Cancel has focus. The preparer's own "Try to sign off" skips it, so the refusal still shows in one click. Rovo already shows its own Confirm card. (2) "Mark prepared" offers Undo for 30 s on the page; the server allows it for 2 minutes, only to the person who marked it, only before a sign-off, and restores the mark if a sign-off lands mid-undo (`undoPrepare`, tested). Rovo has no undo action. (3) The calendar draws the critical path: across the predecessor's row, then down the next task's day column, with path tasks first among same-day rows so no line crosses another task's mark. Only the path is drawn; drawing all nine Blocks links would overlap in shared columns.
**Alternatives:** Also a recorded sign-off reversal (not chosen: touches the rule, the trigger and Rovo); filters F14 (not chosen).
**Consequences:** A sign-off still can't be reversed in Cloture. F14 is cut for now; F19 and F20 stay as P3.
**Evidence:** E-017.

## D-016 · Third critique: demo-path P2s and a projected finish built; the other P2s recorded · 2026-12-07 · accepted
**Context:** The third dual-agent critique scored 26/40 (up from 23) with one P1, a failed call claiming "nothing changed" (fixed in v3.37.0), and 15 P2s (`.impeccable/critique/2026-12-07T13-53-20Z__static-close-src.md`).
**Decision:** Chosen by the user. Built F2 (an action's result and Undo shown on the acted row and card, after the re-read), F5 (after a refusal the preparer's card leads with "Open KEY in Jira" and "Ask someone else to sign it off"; "Try to sign off again" becomes a link), F6 ("Waits on" everywhere), F8 (the confirm dialog links to the work item and names what the sign-off lets start), F9 (Undo shows its end time and lasts until 10 s before the server's 2-minute window), F12 (the chain explains "critical path"; the projected-finish line says which task was due when), F15 (a prepare notice has an ink dot, not green), F29 (plain dialog border) and F16 (projected finish, from 40rem up: on phones the hero has no room above the front task's action).
**Not built (recorded, not cut silently):** F7 legend glyphs, F10 confirm before preparing someone else's task, F11 blocker keys linking to rows, F13 type-scale consolidation, F14 overdue highlight, and the P3s. F14 and F27 (filters at scale) stay a stated limit.
**Evidence:** E-018.

## D-017 · Demo names stay in public media; MIT licence · 2026-12-07 · accepted
**Context:** The cover image, video and evidence screenshots show the demo accounts: the preparer's initials and the second account's display name. The repo had no licence.
**Decision:** Keep the names as they are in public media (user's choice). License the code MIT.
**Alternatives:** Rename the second account before recording; keep the repo unlicensed.
**Consequences:** Screenshots no longer need to stay in internal/ only because of these two names; the user's email still never appears. LICENSE added; package.json says MIT.
**Evidence:** user's answer in session, 2026-12-07.

## D-018 · Cloture shared by link; declares that it stores personal data · 2026-12-07 · accepted
**Context:** Judges install from a link. The sharing form asks whether the app stores personal data; Cloture's ledger keeps Atlassian account IDs with timestamps in Forge storage. The public privacy policy described only the spike ("keeps no copy of your data"), which is false for Cloture.
**Decision:** Privacy policy rewritten to say what Cloture reads, stores (close project, period, preparer and signer account IDs with times, refusal counts) and does on its own (moves unsigned Done tasks back, with a comment); terms name Cloture. Sharing with anyone; personal data: Yes. (User's choice; the user delegated approval of the policy text after it was checked against the code.)
**Alternatives:** Answer No (Forge storage is Atlassian-hosted); let the user fill the form.
**Consequences:** The install link pins a deployment time: regenerate it after the final deploy. Re-check the policy if storage changes.
**Evidence:** forge-apps-legal 5c462f7; developer console Distribution page read back 2026-12-07.

## D-019 · The film: "Two Hands", one recording session on two tracks, ElevenLabs narration · 2026-12-07 · accepted
**Context:** Two independent reviews of the first video plan (a film director: 5/10, "a screen recording with subtitles"; a cold judge: Impact 1/3, the agent too thin, one scripted path suspected). They disagreed on recording: one live take vs composed captures.
**Decision:** Concept "Two Hands": chapters are workdays, a seal is the transition, graphics only outside the browser frame, the plain-Jira move-back staged as the uncut centrepiece with a real stopwatch and Jira's History tab. The agent gets three beats (refuses the preparer, answers what a sign-off unblocks, refuses while a blocker is open). Recording: one session in order, two tracks at once (script capture of the preparer's page and board; the user screen-records the second account's Rovo), shared wall clock, split screen for cross-surface beats. Narration from an ElevenLabs voice chosen by Claude; the user supplies the key as an env var. (User's choices.)
**Alternatives:** One live take recorded by the user; separate shots composed; the user's own voice; captions only.
**Consequences:** Retakes need a fresh close project. Tasks get assigned in Jira before recording. C-10 and C-11 must be verified or cut before narration is generated. No claim about native Jira workflow conditions (unverified).
**Evidence:** reviewer reports in session, 2026-12-07; docs/VIDEO.md, docs/RUNOFSHOW.md.

## D-020 · Both recording tracks scripted; no voice credit on the end card · 2026-12-07 · accepted
**Context:** D-019 had the user screen-record the second account's Rovo chat. The user offered to sign the second account into a browser profile once, by hand. The narration uses an ElevenLabs stock voice on the free plan.
**Decision:** The second account gets its own persistent Chrome profile in internal/film/profiles/ (gitignored), signed in by the user; Claude never handles its credentials. Both tracks are captured by script at the same resolution, frame rate and machine clock. No ElevenLabs credit on the end card (user's choice).
**Alternatives:** The user records Track B; credit the voice.
**Consequences:** Supersedes the Track B part of D-019. If the profile's session expires before recording, the user signs in again.
**Evidence:** user's message in session, 2026-12-07.


## D-021 · Submit on 8 December; repo public now · 2026-12-08 · accepted
**Context:** D-008 kept the repo private until submission, planned for 21 December. The user decided to submit on 8 December and not return to the project until after judging.
**Decision:** Submit on 8 December. Make the repo public before submitting, so the Try it out link and the README's evidence links resolve for judges. Tag the submitted commit `submission`.
**Alternatives:** Keep the repo private and share access with judges by invitation (Devpost asks for a public link).
**Consequences:** Supersedes D-008. Work after the tag is not part of the entry.
**Evidence:** user's messages in session, 2026-12-07 and 2026-12-08.

## D-022 · Commit author email set to the GitHub no-reply address · 2026-12-08 · accepted
**Context:** Earlier commits carried a personal email address, which becomes public with the repo.
**Decision:** Rewrite the author and committer email on every commit to the account's GitHub no-reply address before the repo goes public, and use it for all new commits. A local backup branch keeps the old history and is never pushed.
**Alternatives:** Publish with the personal address; squash the history (loses the dated record of the build).
**Consequences:** Every commit hash changed; links pinned to old hashes were re-pinned. Commit dates and messages are unchanged.
**Evidence:** user's choice in session, 2026-12-07; `git log --format=%ae | sort -u` shows only the no-reply address.
