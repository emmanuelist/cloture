# Cloture: run of show (the recording session)

**Thesis:** *Month-end close in Jira, where nobody signs off their own work.*

Codegeist judges from the video and from installing the app themselves; there is no live demo.
This file is the shot list for recording the real app. `docs/VIDEO.md` is the cut built from it.
Every value on screen is live: read numbers off the screen, never from this script.

## Cast and surfaces
| Who | Account | Where |
|---|---|---|
| Preparer | the main account (initials EP) | Cloture page; the CLO board in plain Jira |
| Reviewer | the second account, "Ayo Sekina" | Rovo chat with the Cloture agent, in a second browser profile |

Dev site, close project **CLO** ("November close"), seeded 2026-12-07 (E-023): 13 tasks, 9 Blocks
links, nothing prepared or signed off. The workday, overdue count and projected finish change
with the date; that is expected.

## Pre-flight
- [ ] Gate green on the build being recorded; `forge deploy -e production` done; page loads for both accounts
- [ ] CLO is fresh: Signed off 0, Awaiting sign-off 0 on the page. If a take used CLO-5, reset first (see below)
- [ ] Browser at 100% zoom, bookmarks bar hidden, OS notifications off, no email or other site names visible
- [ ] Window 1440×900 for the page; the reviewer's Rovo chat open in its own window, agent "Cloture" selected
- [ ] CLO board open in a tab (Projects → November close → Board)
- [ ] One throwaway take first

## Shots (in recording order)
1. **Cold page** (preparer). Hold 4 s on the first screen: workday numeral, "N overdue", the
   headline naming CLO-5, the critical path. No mouse movement.
2. **Prepare.** Click "Mark CLO-5 prepared". The Prepared stamp lands on CLO-5 with "you";
   the row says "Undo until HH:MM".
3. **The refusal, on the page** (the beat: slow down). Click "Try to sign off CLO-5". The red
   REFUSED stamp lands; the card says the preparer can't sign off and to ask someone else.
4. **The refusal, in plain Jira.** Board tab: drag CLO-5 to Done. Keep recording until it moves
   back (seconds) and open CLO-5 to show Cloture's comment. Don't cut the wait.
5. **The reviewer asks Rovo.** Second window: "What is holding up the close?" Let the answer
   finish: it names CLO-5, prepared by the preparer, waiting for someone else's sign-off.
6. **The reviewer signs off through Rovo.** "Sign off CLO-5." Rovo shows its review card;
   click "Confirm selected". If Rovo prints "The request was invalid." before confirming, keep
   going: the action still runs (CONTEXT trap 27). Wait for "done".
7. **The chain clears.** Back to the preparer's page, untouched: within ~10 s the Signed off
   stamp lands on CLO-5 with the reviewer's name, without a reload, and the headline moves on.
8. **Optional, if time:** the preparer asks Rovo to sign off a task they prepared; it refuses.
9. **Phone width** (375): the same close, 3 s, to show it holds on a phone.

## Reset between takes
Shots 2–7 change CLO-5 for good (a sign-off is not undone). Before a retake: create a fresh close
project and seed it from the page, as on 2026-12-07 (E-023), or use another sample task on the
path. Never edit the ledger by hand.

## If something breaks
- Rovo stalls or errors → cut shot 5–6 from the take; record them again on their own, and say in the
  video that Rovo is a separate take
- The revert in shot 4 takes longer than ~10 s → keep recording; the measured slowest was 7.2 s (E-006)
- The page shows an error → reload once; if it persists, stop and note it in STATE
