> Captured 2026-12-06 from the feasibility spike (throwaway app `closeroom-spike`, not Cloture). Site names removed.

# Clean-site install test (2026-12-06 14:19–14:31 UTC, production env, public install link)
Site: <fresh Jira Free site>, a brand-new **Jira Free** site. Only project: "Judge test" (key **KAN**, team-managed, statuses To Do / In Progress / Done). No CLOSE project.

| Step | Result |
|---|---|
| Open install link → app page | ✅ shows name, vendor "Emmanuel Paul", privacy + support links, 3 permissions (view issues, manage issues, view users). Support link is labelled "Support service desk" though it points to GitHub issues. |
| Get app → choose site → Install | ✅ "Installation successful" in ~40 s. No consent prompt, no payment. |
| Find the app | ✅ Sidebar → Apps → "Your apps" → "Close Room (spike)". |
| First page load | ⚠️ ~20 s spinner the first time, then **"Nothing open — Every task is done."** Misleading on a site with zero close tasks: reads like success. |
| Seed with default key CLOSE | ❌ raw JSON error shown to the user: `400 … The target project doesn't exist or you don't have permission to create issues in it`. |
| Seed with KAN | ✅ 15 issues in ~55 s, 4 moved to Done through the default workflow, links created, notes empty (reporter accepted on a team-managed project). |
| Table after seeding | ⚠️ does not refresh; needs a page reload. After reload: 11 open tasks, correct due-date order. |
| Page chrome | ⚠️ title renders twice (Jira's page title + the app's own heading). |
| Rovo agent / approve action | ⛔ **not testable: a Jira Free site has no Rovo** (no Rovo entry in nav or app switcher). |

### What this means for the build
1. **Never assume a project exists.** First run needs a setup step: pick an existing project, or create a "Month-end close" project for the user (needs an admin-scoped permission; check which scope). The agent's default project must come from that saved setting, not a hard-coded `CLOSE`.
2. **Honest empty and error states.** "No close set up yet" ≠ "Every task is done". Errors become plain sentences with a next step, never raw JSON.
3. **Seeding must refresh the view** and should report progress (it takes about a minute).
4. **Rovo is not on every site.** The judge environment is [unknown]. Codegeist's own dev sites ship Rovo Enterprise, so judges probably have it, but the page UI must carry the core flow on its own (blockers, critical path, approve with the segregation-of-duties refusal), and the Rovo agent adds to it. Install instructions must say "needs a site with Rovo for the agent; everything else works without".
5. Workflows vary: KAN has only To Do / In Progress / Done, with no review status. Approval can't rely on a named "In Review" status; prepared/reviewed/approved state should live in the app (entity properties), with the Jira transition optional.
