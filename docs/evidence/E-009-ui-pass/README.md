# E-009 · UI pass on the close page (2026-12-06)

Deployed v3.7.0 → v3.9.0 to Forge production; dev site, project MEC. Read-only captures (no ledger or Jira writes).
Before/after captures at 1440, 1024 (704 px iframe beside Jira's sidebar), 768 and 375 px show the project owner's
name in the live headline, so they are kept outside the repo (`internal/evidence/E-009/`). The two captures here don't.

| Capture | Shows |
|---|---|
| `after-375-loading.png` | Cold-load state: the field's shape held while Jira answers (20–40 s after a deploy) |
| `after-375-change-project.png` | Change-project state with Cancel and a hint for the key |

Measured, before → after:
- Contrast on the petrol field: focus ring 1.97 → 8.4:1; chain connectors and pending rings 1.79 → 3.2:1. Awaiting mark on the light ground 2.2 → 3.1:1 (today column). Button borders 1.4 → 3.2:1.
- Horizontal overflow: none at any width (scrollWidth = clientWidth at 375, 704, 768, 1120).
- Calendar page height at 1440: 2265 → 2022 px; dates no longer wrap.
- Every control at least 24 px; every seal has a text label; Jira sets `data-color-mode` on the frame (seen: `light`), and the dark tokens render when it is `dark` (simulated in the frame, not through the Jira setting).
