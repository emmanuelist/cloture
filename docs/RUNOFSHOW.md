# Cloture: run of show (the recording session)

**Thesis:** *Month-end close in Jira, where nobody signs off their own work.*

Codegeist judges from the video and from installing the app; there is no live demo. This is the
shot list for **one recording session, run in order, captured on two tracks at once** (D-019):

- **Track A (preparer):** Cloture's page and the Jira board, captured by script at 1440×900 CSS px,
  2× pixel density, 60 fps, from a saved login session (the script never handles a password). Cursor
  path recorded as data and drawn in the composition.
- **Track B (reviewer):** the second account's Rovo chat, captured by script the same way from its own
  saved browser profile, signed in once by the user (D-020).

Both tracks show the wall clock; a continuity sheet lists every on-screen time and number. The film
(`docs/VIDEO.md`) is cut from these two tracks only.

## Setup (the day before)
- [ ] Clean browser profiles for both accounts: cookies accepted, no extensions, bookmarks bar hidden, one theme (light or dark, the same on both), sidebar collapsed, no other apps or projects in view
- [ ] OS notifications off; nothing personal in the menu bar
- [ ] Fresh close project seeded from the page (E-023 method); tasks **assigned in Jira** to the two accounts so no row reads "Unassigned" (real data, done in Jira)
- [ ] Re-run the claims for this build: C-4 (move-back), C-9 (page updates on its own), C-11 (agent says what a sign-off unblocks), C-12 (blocker refusal)
- [ ] Agent rehearsal on the fresh close: the reviewer's question in WD4 gets an answer that names the waiting task and what it frees
- [ ] One throwaway session end to end

## Rehearsal (2026-12-07, throwaway close REH): every shot ran by script
- Capture: `internal/film/scripts/capture.mjs <shots>` with `CLOSE=<key>`; every take logs its events
  (drop, Jira Done, Jira back, board back, sent, review card, confirmed, answered) with wall-clock times.
- **Before the take, off camera:** the preparer marks the *next* critical-path task prepared (Rovo
  prepare action). Cloture checks "not prepared" before "blocker open", so shot 8 refuses on the
  blocker only if that task is already prepared. Goes on the continuity sheet.
- Shot 4: the drag needs a few small moves before the glide; the script fails the take ("RETAKE") if Jira
  hasn't shown Done within 8 s. 3 of 3 hardened runs: Jira moved it back 3.1–3.8 s after the drop;
  **Jira's board shows it 9.1–9.9 s after the drop**. The stopwatch runs drop → board back (~10 s).
  The comment and History sit below the fold: the script scrolls the task panel.
- Rovo: review card 5–6 s after sending; answer 8–10 s after confirming. "The request was invalid."
  did not appear in 4 runs.
- Shot 7: the seal reached the preparer's untouched page 0.1 s after the agent answered (the page re-reads
  every 10 s, so allow up to ~10 s).
- Refusal counts accumulate: on the fresh take the page should say refused 2 times (shots 3 and 5).

## Shots, in recording order
| # | Track | Shot | Must show |
|---|---|---|---|
| 1 | A | Cold page, 6 s still | numeral, overdue count, headline naming the front task, chain |
| 2 | A | Mark the front task prepared | seal lands; "Undo until HH:MM" |
| 3 | A | Try to sign it off | REFUSED seal; the reason |
| 4 | A | Board: drag it to Done; **uncut** until it moves back; open the task; Comments, then History | the move-back, Cloture's comment, History with both changes and their times |
| 5 | A | Preparer's Rovo: "Sign off <task>" | review card, Confirm selected, refusal |
| 6 | B | Reviewer's Rovo: "What can I sign off right now, and what does it unblock?" | full answer, uncut on the recording |
| 7 | B + A | Reviewer: "Sign off <task>", Confirm selected; **Track A records the preparer's untouched page at the same time** | done in Rovo; the seal landing on the page; both clocks |
| 8 | B | Reviewer: "Sign off <next task>" while its blocker is open | refusal naming the blocker |
| 9 | A | Phone width, 375 px, 4 s | the same close |

## Retakes
A sign-off can't be undone. A retake of shots 2–8 needs a fresh close project, seeded from the page.

## If something breaks
- Rovo errors or stalls → finish the session, retake shots 5–8 in a second session on a fresh project; never splice two sessions in one beat
- "The request was invalid." before confirming → retake once; if it stays, keep it and caption it (VIDEO.md)
- The move-back takes longer than ~10 s → keep recording; the slowest measured was 7.2 s (E-006)
