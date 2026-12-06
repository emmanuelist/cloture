---
version: 1
slug: "static-close"
primary_target: "static/close"
related_targets: []
---

# Surface: the close page (Jira global page, Custom UI)

Mode: Operate. Primary visitor: the close lead; also preparers, reviewers, and judges seeing it cold (often in dark mode, often on a phone first via the video).

## Direction contract

THESIS: The close is a chain of sign-offs across workdays, and the page leads with what blocks the next workday. It refuses the category default: a checklist table with status pills and a progress bar, and preparer/reviewer as small toggles.

OWN-WORLD: A petrol field (the close and its critical path) carrying a monumental workday numeral and a serif headline. A circular sign-off seal with ring lettering, initials at the centre and a guilloche fill. States in colour and word together: green SIGNED OFF, amber AWAITING (a second person), red REFUSED (struck through), slate dashed BLOCKED. Calendar of workday columns (WD-2 … WD5) with today tinted.

STORY: The lead sees which workday it is and why the next one can't start, signs off the blocking task in one click, and watches the chain clear. The preparer who tries the same is refused, with the reason in plain words.

FIRST VIEWPORT: Left of the field: the workday numeral with "Workday n of N", date and four state counts. Right: headline naming the blocked workday, then the critical-path chain: front seal large (the blocking task, its preparer, the one primary button "Sign off <key>"), later workdays as smaller nodes on a connector. Below the field: calendar, with "Waiting for your sign-off" beside it on desktop and above it on phone. Phone: chain vertical, button inside the first screen.

FORM: The Audited Report, raised with the Wayfinding header and the stamp-and-seal signature; position 1 (assigned). seed:7d093e4526fbdd57

Signature interaction: signing off stamps the seal (scale-down land, reduced-motion safe), turns the connector solid green, readies the next node, rewrites the headline and counts from the persisted state.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Open decisions
- Type pairing and palette: three of each on the seal and chain, chosen by screenshot (next step).
- Fonts bundled (Forge CSP); prototype used a CDN.
