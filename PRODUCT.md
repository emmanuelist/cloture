# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
- **Primary: the close lead** (controller or close manager) who runs the month-end close inside Jira. On any given workday of the close they need to know what day it is (WD-2 … WD+5), what is blocking the next step, who owns it, and which tasks are waiting for a sign-off. Confirmed 2026-12-06.
- **Also on the page:** preparers (staff accountants who do a task and mark it prepared) and reviewers (senior staff who sign tasks off). Each acts on their own tasks from the same page.
- **Evaluators:** hackathon judges who install it on their own Jira site and see the page cold, often in Jira's dark mode.

## Product Purpose
Cloture runs the month-end close inside Jira: every close task on a workday calendar in dependency order, a Rovo agent that says what is blocking a given day, and a sign-off rule that holds everywhere. Success: the close lead sees in one glance where the close stands and why it is stuck, and no task counts as done until someone other than its preparer has signed it off.

## Positioning
Month-end close in Jira, where nobody signs off their own work. The rule holds in Cloture, through Rovo, and in plain Jira (a move to Done without a sign-off is moved back, usually within seconds; E-006). Jira already has approvals and boards; Cloture adds the close itself (workdays, dependency chain, critical path) and a preparer ≠ reviewer rule enforced outside the app.

## Operating Context
- Runs as a Jira global page (Forge Custom UI) with Jira's own sidebar and top bar around it; follows Jira's light or dark theme.
- The close is a calendar of workdays relative to period end: WD-2, WD-1, WD1 … WD5. Tasks: bank reconciliations, accruals, intercompany, fixed assets, payroll, revenue, consolidation, reporting; several entities.
- Auditors' workpapers carry a "Prepared by / Reviewed by" block with initials and dates. Close checklists and tick marks are the domain's own notation.
- Tasks are real Jira work items; Jira owns status, assignee, due date and links. Cloture's ledger (Forge storage) owns who prepared and who signed off, and when.

## Capabilities and Constraints
- Built: first-run setup (choose the close project), plain-Jira enforcement trigger.
- Planned (M1–M2): seeded demo close of real Jira work items labelled `cloture-demo`; calendar with dependencies and critical path; prepare / sign-off actions with refusal reasons; Rovo agent actions.
- Every rendered value comes from Jira or the ledger. No mocks, no demo mode. Fonts bundled (Forge CSP), no font CDN. Inline style attributes blocked by CSP (React `style={}` allowed).
- Must work on a clean Jira Free site with no Rovo; never assume project keys, status names or users.
- Cold page load can take 20–40 s after a deploy: the loading state matters.

## Brand Commitments
- Name: Cloture. Claim, verbatim everywhere: "Month-end close in Jira, where nobody signs off their own work."
- Own identity (own type, palette, signature stamp) while following Jira's light/dark theme and sitting comfortably beside Jira's screens. Confirmed 2026-12-06.
- Anti-goals (proposed by Claude, user deferred the choice 2026-12-06): not another kanban board; not a dense grey ERP grid; nothing playful or gamified around a control process; never out of place in Jira or broken in dark mode.

## Evidence on Hand
- Live dev site with a company-managed close project (Financial close template) and a Jira Free site with a team-managed project. Real task names come from those projects and the seeder.
- E-006: 12/12 unsigned moves to Done reverted, median ≈ 2.8 s.
- No customers, testimonials or practitioner quotes exist. Never invent them.

## Product Principles
1. The close is a calendar of workdays with a chain of dependencies, not a set of status columns.
2. Who signed what, and when, is always visible and always comes from the ledger.
3. A refusal is a first-class state with a plain reason, never an error.
4. What blocks the next step is answered before anything else.
5. Everything the page does works without Rovo; Rovo adds a conversation, not capability.

## Accessibility & Inclusion
WCAG 2.2 AA in Jira's light and dark themes; states carry words as well as colour (PREPARED, SIGNED OFF, REFUSED, BLOCKED); full keyboard flow.
