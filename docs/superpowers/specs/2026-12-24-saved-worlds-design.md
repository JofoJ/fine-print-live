# Saved worlds: design

Date: 2026-12-24. Lines marked **(Jake)** are his. Everything else is a proposal that he can overrule.

It replaces the "Saving" paragraph of `2026-12-23-systems-and-floor-1-design.md`. Death, rooms and safe rooms work as
they do now (`docs/ARCHITECTURE.md`).

## Intent

**(Jake)** When you leave the game, the world you were in should be easy to get back to. The entrance screen lists the
worlds you have played in, as the turn-based game lists its campaigns, and each is easy to share with somebody who wants
to join it. Your progress is still there when you come back.

Today a run lives in one page. Closing it loses everything, and a game with a friend is gone once both have left.

## Goals

- **(Jake)** The rooms cleared, the level and the gear are kept, and a friend can join with a code.
- **(Jake)** The game saves after each room. Quitting in a fight means doing that room again.
- A world outlives a restart of the server, a deploy, and an ordinary update of the game.

## Not goals

- Resuming in the middle of a fight, or on the spot where you stood.
- More than two in a world at the same time, matchmaking, or joining a run that is under way.
- Proving that a save was earned. The game runs in the player's browser, and the server cannot know. This has to
  change before there are rankings.
- Floors generated from the seed. The three floors stay as drawn.
- Throwing somebody out of a world. Whoever has the code can join it.

**What would make this a failure:** losing somebody's progress without telling them; a save that an update makes
unreadable; or a way to play that now needs an account and did not before.

## Approaches

1. **A checkpoint after each room. (Jake picked this.)** A small record of what has been done. The floor is built again
   from its seed and the record is applied to it. A fight in progress is lost.
2. **A full snapshot.** Resumes on the exact spot. The game can write its whole state but not read it back, and a
   snapshot made by one version would often not fit the next.
3. **Replaying the Intents from the seed.** The smallest save, but any change to the rules breaks it, and a long run
   takes long to load.

## What a world is

A world is a seed, a floor, what has been done on that floor, and the contestants who have played in it.

- **It has a code** of 6 characters, made by the server from the relay's letters. The code is how a friend joins. The
  codes of games without an account have 5, so the two cannot be confused.
- **It has a seed,** shown on the list. The seed gives a new world the same crates,
  gear, Parcels and shop stock, not anybody's progress.
- **Members.** An account joins with one of its contestants on file, and keeps that one in that world. At most 8
  accounts to a world, and 20 worlds to an account.
- **A sheet belongs to a contestant in a world.** The same contestant in another world has another sheet. A new world
  starts everybody at level 1.
- **Coming late.** A member who goes in more than one level below the highest member gains levels until they are one
  below, with the points for those levels to spend. They keep everything they had, and are given no gear. This holds for
  somebody new and for somebody who missed a few evenings. Rooms cleared without you stay cleared and pay you nothing.
- **The end.** After the last floor the world is finished. It stays on the list, and from there you can start a new
  world with the same seed. The sheets are kept whole, so when a further floor is built the world opens again at its
  entrance.

## What is saved

One record for the world and one for each member.

| World | Member |
|---|---|
| Version of the format | Its number in the world, 1 to 8 |
| Seed, and the floor's number | The whole sheet: level, points, class, skills, gear, items, gold, bank, Parcels, sponsors, subscribers |
| Names of the rooms cleared, and of the safe rooms seen | |
| Names of the rooms whose crate has been opened | |
| Gear still on offer: the room, the piece, who may take one, who has | |
| Gold, items and the key still on the ground in cleared rooms, and where | |
| Slain, deaths, bosses beaten, seconds played | |
| From version 2, what has happened in the run (`game.record`) | From version 2, on its sheet: whether it has used the rack, and what it has been told and asked on this floor |
| How many saves there have been | |

**Rooms are saved by name,** because their numbers shift when a floor is redrawn. A saved name the floor no longer has is
ignored. A test holds that names are unique on a floor and that no room has two crates.

**Loot is not lost by leaving.** A room pays by dropping gold and items on the floor, and it saves on that same tick, so
what lies there is part of the record. It is put back where it lay, or in the middle of the room if the floor has been
redrawn there. If the key can no longer be placed, you have it.

**Gear on offer** may be taken by those who were in the game when the room was cleared, and by nobody who came later.
Today an offer goes once everybody present has chosen. It will go once everybody who may take one has, so a friend who
left before choosing finds theirs waiting.

**An item lobbed into a room that is not live yet** is recorded as still in the pack of whoever threw it.

**Not saved:** where anybody stands, bars, statuses, cooldowns, monsters, rooms opened but not cleared, and viewers.

A sheet is 0.7 to 2.9 KB, and a save for two is under 12 KB at the end of six floors, with what lies on the ground.

## When it saves

The rules decide when, on a tick, so that two pages playing one game save at the same moment and write the same thing.
A new system emits `checkpoint` with a number that counts up:

- when a room is cleared, when a floor is entered, and when everybody wakes after a death;
- when a floor's results come up. That save already stands at the next floor's entrance, or marks the world finished;
- when a piece of gear on offer is taken, and just before a room goes live if the record has changed. Of two, one can
  drop out of the fight, and what they took before it must be on their sheet and not only gone from the world;
- otherwise, while no room is live, when 5 seconds have passed since the last one and the record has changed. This
  catches the gold and crates after a clear, and shopping, points, gear and signing for a class.

**Nothing is saved while a room is live.** Coming back undoes what was spent in that fight. Somebody can therefore quit
to avoid a death, which costs carried gold and unopened Parcels. That is accepted: it cheats nobody else, and there are
no rankings.

A page that is closed outside a fight, by somebody playing alone, sends a last save on its way out.

**Coming back** puts you in the floor's starting safe room, with full bars. Cleared rooms are open and empty. Leaving is
not dying: carried gold and Parcels are still there.

**The generators** for loot and pickups are seeded, on loading, from the run's seed and the number of saves, so that the
rooms after a break do not repeat the rolls of the first ones. A room begun again after quitting may roll the same.

## Who may write

**One visit at a time.** Going in opens a visit, which has a key. The server takes a save only with the key of the
current visit, and only with a higher number than the last. A visit lapses after 90 seconds without a word from the page,
which speaks every 30. It is kept in the database, so a deploy does not end it.

**A lapsed visit is only open to others.** Until somebody else goes in, its page can still save, and that renews it. A
laptop that slept for an hour, or a server that was down, therefore costs nothing. If somebody did go in, their visit
stands, and the page that was away is told that it is no longer being saved.

- **In use.** Somebody else who tries to go in is told who is in there. The same account may take over from its own
  other page. The old page then says that the world was opened elsewhere, and stops. While two are playing nobody can
  take over, not even one of the two: a run under way cannot be joined.
- **Two together** share a visit. Both pages send every save, and the first to arrive with each number is the one kept.
- **If the two games come apart** (the pages no longer agree on what happened), both stop saving at once and say so. The
  last save stands. "Carry on alone" is then a parting, as below. This is checked once a second, so a save made within
  that second may be from either page, but it is always one page's whole record.
- **When two part,** by leaving, a dropped connection, the relay restarting, or carrying on alone, the page that plays
  on asks for the visit as its own. The first to ask gets it. The other is told that it is no longer being saved, and
  may go back to the list or play on unsaved.
- **The one who left** keeps the sheet of the last save they were in.

**When a save cannot be sent,** the game goes on, says so on the HUD, and tries again every 10 seconds with the newest
record. It never stops a fight.

## What the player sees

After signing in, the first screen is **Worlds Under Contract** (a proposed name; the word on the buttons is "world").

```
WORLDS UNDER CONTRACT                     signed in as mags  [Sign out]

  Orientation     Floor 1 · 4 rooms cleared          code K7PXMR
                  Mags, level 3 · with Dov           seed 20418
                  [Go in]  [With a friend]  [Copy link]  [...]

  The Fairgrounds Finished                           code R3TWQH
                  Mags, level 15 · alone             seed 7
                  [Same seed, new world]             [...]

  [New world]           A friend's code [______] [Join]
```

- **Order:** the last played comes first.
- **New world** goes to Contestants on File as it is now, seed field included. "Sign here" makes the world and goes in.
- **With a friend** opens the CO-SIGNERS table for that world. Another member who does the same, or opens the link,
  sits down at it. Both start from the same save once both are ready.
- **Join** with a code, or a link (`?world=K7PXMR`), asks for a sign-in first if there is none, and then which
  contestant to bring. From there it is the same as a world on the list.
- **[...]** has "Leave this world", which asks once. Your sheet in it is deleted. The world goes with its last member.
- **On the floor,** the pause card shows the code, with a button to copy the link. A small "Filed" shows on the HUD
  after a save.
- **On the last card,** "Back to your worlds" takes the place of "Go again".
- **An account with no worlds** sees "New world" and the code field.

**What does not change:** playing without an account, the Highlight Reel, the practice room, `?guest=1`, `?seed=`, and
playing with a friend by a 5-character code. None of them is saved.

## How it is built

Decided here, because other parts depend on it:

- **`src/game/worldSave.js`** is pure, and used by the page and the server: `saveOf(sim)` gives the record, and
  `readSave(raw)` checks one, brings an older version up to date, and drops ids that no longer exist.
- **`createSim({ save })`** builds the floor and applies the record, in the way `openWayTo` already opens rooms.
- **Contestant ids** come from the member's number (`c3`), not the seat, because drops and offers are keyed by id.
- **At the end of a saved world** the interact key does not start the run over.
- **The server** gets two tables, `worlds` and `world_members`, in a new migration. Routes at `/api/worlds`: list, make,
  look up by code, join, leave, open a visit, keep it, save, and end it. A save may be up to 64 KB (32 until Floor 10); other requests keep
  their limit of 10 KB.
- **The relay** checks a sign-in and a membership before it seats anybody at a world's table, and sends the save and the
  visit's key with `start`. It still knows no rules.
- **Guessing codes** is limited as wrong table codes are now. Looking a code up shows the floor and the contestants'
  names, never a username.

The five co-op rules in `CLAUDE.md` hold. A save is plain data, and loading one is part of the rules.

## Order of work

1. **Alone:** the record, loading it, the server, the list. Useful by itself.
2. **Together:** a world's table, a shared visit, and parting.

Work stays on its own branch. Nothing is pushed to `demo` without Jake's word, because a push restarts the live server.

## How we know it works

- Save and load, then save again: the two records are equal, on each floor, with one contestant and with two.
- Two sims loaded from one save and given the same Intents have the same hash.
- Every part of `snapshotSim` is listed as saved, rebuilt or let go. A new part that is on no list fails the test.
- A record of each version is kept as a file, and every later version must load it.
- On the server: a wrong key, an old number, a visit that somebody else has replaced, a stranger, and a body too large
  are each refused. A lapsed visit that nobody has replaced can still save.
- Leave with gold and the key on the ground and gear on offer, come back, and find all of it. A latecomer cannot take
  the offer.
- Force two games apart (`testAtTick`): saving stops on both pages, and one of them can carry on and save.
- In a browser: clear a room, close the page, come back, and find it cleared with the gold and the gear. Quit in a fight
  and find that room closed again. Two pages play one world, one leaves, and the other's save is kept.
- On the live server: a world is still there after a restart.

## Left to the builder

The look of the screens, Clause's lines, the exact shape of the routes and the tables, and how "Filed" is drawn. New
names follow `docs/THEME.md`, and the ones that are used are added to it.
