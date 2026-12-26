# Saved worlds, part 1: decisions made while building

Each line says what was decided, why, and what it costs if wrong. Copied from the build log, in the order they were made. "T" is a task of the plan.

- Ruling R1: enterWorld refuses an unfinished world whose floor is not in FLOORS with `newer` — createSim would throw — cost if wrong: one message.
- Ruling R2: readSheet refuses (null) a race that is unknown or not the one given — the contestant's race is on file — cost: small.
- Ruling R3: the floorChanged of the first load is no checkpoint; the first 5 s check covers it — spec: "when a floor is entered" means going on — cost: 5 s of nothing.
- Ruling R4: T2 also builds and runs tests/e2e/show.spec.js, since it edits floorUi and resultsCard — cost: a minute.
- Ruling R5: the keeper treats no_world like replaced (lost) — the world or membership is gone, retrying cannot help — cost: small.
- Ruling R6: after enterWorld the page runs readSave and readSheet itself; null -> "Reload the page to go in." and the visit is ended — spec Review Focus 5 — cost: small.
- Ruling R7: leaving is refused only while ANOTHER account is in; one's own visit does not block — plan's table defines in_use as another account's visit, and a crashed tab would lock the player for 90 s — cost: small.
- Ruling R8: listWorlds/lookUpWorld `finished` is true only if there is no further floor to go to — spec: finished worlds reopen — cost: small.
- Ruling R9: endVisit whose save is `old` or absent still ends the visit — cost: none.
- Ruling R10: a stored record readSave cannot read is still listed (seed, code, names; floor from the raw JSON), and entering says `newer` — hiding it would look like a loss — cost: small.
- Ruling R11: per-task agents do not run the full unit suite (plan's Global Constraints); Task 9 does.
- Ruling R12: loot goes back where it lay if that is still floor of its room; isFree is asked for the key only — spec: "put back where it lay, or in the middle of the room if the floor has been redrawn there", and save-load-save must be equal; coins rest inside furniture today and are still picked up — cost if wrong: a coin inside new furniture, as today.
- Ruling R13: items lobbed into a room on hold stay behind when the stairs are taken — as today — cost: small.
- Ruling R14: Game.seed, Game.liveBoss, openCleared and public keySpot accepted — needed by the brief — cost: none.
- Ruling R15: at gameState 'results' a checkpoint is made (and closingSave answers) even if a room is still live — the run on that floor is over and the record stands at the next floor's entrance, so nothing of the fight can be in it; otherwise finishing the last floor could go unsaved. Spec "when a floor's results come up" wins over "nothing while a room is live" — cost if wrong: small.
- Ruling R16: untaken sponsors.drops are recorded in their owner's pack (sheetRecord), as lobbed items are; not at the results — spec "Loot is not lost by leaving" — cost if wrong: small. `thrown`/`dropRooms` are let go: a sponsor may throw again on that floor after coming back; needs low Health and viewers each time, accepted.
- Ruling R17: the table of the list test must be true: correct gearDrops ('let go': only `advised`), sponsors by field, and the reason for audience (kinds/diedIn may pay again after a break, accepted) — cost: none.
- Ruling R18: write() takes out of the record every number 1..8 with no member, and joinWorld takes the number it gives out of the stored record first — a newcomer must not inherit an offer, cot or coins. Left over: somebody joins between a leaving and a lapsed page's late save; accepted, very rare, costs one gear choice.
- Ruling R19: listWorlds answers a bare list, as listContestants does — route wraps it — cost: none.
- Ruling R20: one helper reads a stored world and answers null if readSave does or its floor is not in FLOORS, finished or not; used by enter, join, leave, write. Join on such a world is refused with `newer` (so no newcomer inherits a number there); leave takes the member out and leaves the record; write answers `newer`. An incoming save on a floor not in FLOORS is `invalid` — cost if wrong: small.
- Ruling R21 (T5): wrong world codes are counted by address AND by account, both 20 a minute: a client can forge x-forwarded-for — cost: none.
- Rulings for T6: R22 close() gives a promise of the end's answer (T8's "Leave the run" waits for it); after close or lost nothing more is sent, no timer runs and onChange is not called. R23 any answer but ok/old/replaced/no_world is `failing` and retried (newer, too_large and rate_limited too).
- Rulings for T7: R24 if createWorld/joinWorld worked and enterWorld is then refused, the page goes to the worlds list with that row focused and the message, so a second press cannot make a second world. R25 a code waiting to be joined survives a lost sign-in. R26 playing without an account keeps working from an address with ?world=.
- Ruling R27: a code of a finished world (to one who is no member) is answered "That world is finished." before anybody signs; a finished row has no Copy link, as the spec draws it. The server still allows such a join, harmless.
- Ruling R28: Go in or Leave answered no_world loads the list again and shows the message.
- origin/demo now has the variety work (Riders, Segments, odd gear, Format Changes) and the leaver fix. Ruling R29: after T8's review and before T9, a task 8b merges origin/demo into saved-worlds (conflicts seen: interactables.js, sim.js, floorUi.js) and does every [segments] step; sign.agreed starts empty on a restored world. Branch only, no push.
- Ruling R30: progress is not lost without a word: while `failing`, closing or leaving the page raises the browser's own question (beforeunload), and leaving then does not close the keeper first, so staying goes on trying; when the closing save is refused, offline or later than 2 s, a card says so before the way back — spec, "What would make this a failure" — cost if wrong: one more press.
- Ruling R31: after 8b (demo d10c07d), a task 8c merges six-floors when it is final (its sha comes from the peer, or it is on demo): readSheet must keep `spare` and `bar` (a skill on one bar at most), list test `swapWaiting`, unique room names and one crate a room on every floor. Until then go on with T9. Final suites and final review run on the last merge.
- Ruling R32: leaving a world that was taken (`replaced`/`no_world` to the end) shows the taken card too; only ok and old go on without a word.
- Ruling R33 (Jake 22:58: "done fast. Spin up more subagents if needed"): implementers now work side by side, each in a worktree and branch of its own (../saved-bars, ../saved-fixes, ../saved-docs from 5bf60f0), with separate files; I merge them into saved-worlds. The whole-branch review starts now on a9995a0..8b4969a in two halves; a last one covers the rest. Heavy runs through scratchpad/lane.sh.
- Ruling R34: a sign-in lasts as long as before (no extension): what is lost can now be signed in again. Costs: someone whose 30 days end mid-run has to sign in in a second tab.
- Ruling R35: in place of raising SAVE_VERSION for each new id, going in compares a mark of the content (Task M, branch saved-worlds-server, ../saved-server from d17667b); level and `saves` limits with it. The docs' lines on this must be changed after the merge (ARCHITECTURE "When you change the rules").
- Ruling R36: a Format Change that is retired leaves null in its place, the rest of the deal stays (changes brief 8b step 3). Given to 8c's agent with: a ROOM table in the list test, the double import.
- Ruling R37: the careers objective line stays as it is (the panel covers it); "Most watched" is left out in a saved world.
- Task 8c: review clean (8820dc7..702d21a); minors: R prompt -> Task W; two tests -> 8c's agent. Ruling R38: a once-a-floor stand-up perk works again after coming back (accepted, like sponsors' throws and last items).
- 00:10 Scoped re-review of e1e6959 (ac5dd95bbba67b88c): READY, fixes proved. Parked: (a) Ruling R39: worldUi.leave goes by keeper.behind, so after 3 s of a slow save the browser's question stands in for our card; iOS shows none — not changed so that the tested sha stands; cost: a rare silent leave there, pagehide still sends the save; fix: use keeper.problem !== null in leave. (b) XP text over the full at level 50 (hudStrip.js:78, sheetColumn.js:28): unreachable today.

## Since then

- R39 was taken back: leaving now goes by `keeper.problem` (eefc942), so a slow save gets the game's own card.
- A visited safe room's door is shut again after a reload and takes one more press (the plan, step 7).

## Left for later

- A save may be 32 KB (32,768 bytes). A scripted run by two through all six floors, with every crate opened, gear taken, a class signed and the gold left lying, peaks at 11,864 bytes, in the last room of Floor 6: the most of 12 seeds, measured on 2026-12-25. With all that people, sponsors and subscribers can add to both sheets it is 12,788. A save holds the sheets of the two who are in the world and no others, so more members do not make it longer.
- The XP text at level 50 (`hudStrip.js`, `sheetColumn.js`), which nobody can reach today.
- iOS shows no question when the page is closed while a save is failing.
- **Done in part 2** (`docs/ARCHITECTURE.md`, "Going in after a reload"). Reload, then "Go in" before the closing save has reached the server: the new visit starts from the save before it, and the late one is refused as `replaced` with nobody told. Found by reading, not reproduced. It takes a slow line and a quick player. At stake is what the last filed save lacks: up to 5 seconds outside a fight, or a room cleared so recently that its save had not landed. A way to mend it without storing the visit key: the page remembers (sessionStorage) the count of its closing save, sends it when going in, and the server answers "wait" while it has a lower count and this account's own visit still stands; the page tries again for a few seconds, then goes in as now.
