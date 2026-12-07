# E-010 · Sample close on the Jira Free site (2026-12-07)

Jira Free site (no Rovo), Cloture v3.11.0 → v3.12.0. The existing project KAN holds the spike's tasks, so a fresh
**team-managed** project was created for the close: `POST /rest/api/3/project` with
`projectTypeKey: software`, `projectTemplateKey: com.pyxis.greenhopper.jira:gh-simplified-agility-kanban` → 201,
style `next-gen`.

1. Page → Change project → `MEC` → empty-project screen (`empty-project.png`).
2. "Set up a sample close" (v3.11.0): page loaded the close after 14.5 s. Jira read back: 13 tasks, issue type Task,
   13 with due dates — but only **3 of 9** Blocks links (`first-run-3-of-9-links.png`). The seeder had reported success.
   Cause: the search that maps the new tasks to keys ran before Jira had indexed all of them; unmatched pairs were
   skipped without a word.
3. Fixed in v3.12.0 (`src/seed.ts`): retry that search until every planned task is listed; if any remain unlisted,
   say how many dependencies weren't linked; the page shows seeder notes. Tests: 76.
4. Re-ran the seeder on v3.12.0: `{"ok":true,"created":[],"links":6}`; Jira read back **9 of 9** links; chain 6 tasks,
   front MEC-5 (`after-resume-9-links.png`).

Not yet seen live: a fresh-project first run on v3.12.0 linking all 9 in one go (covered by unit tests only).
