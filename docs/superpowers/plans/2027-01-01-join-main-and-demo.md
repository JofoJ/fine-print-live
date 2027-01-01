# Bring `main` and `demo` together

2027-01-01. A plan; none of it is done. Checked against `main` at `389d92fb` and `demo` at `31e0b3a0`.

## The short version

- **`demo` already has everything in `main`.** `main` is the game as it was on 2026-12-27, with five later commits that `demo` has too.
- **So do not merge the two by hand.** Record that they are joined, keep `demo`'s files as they are, and make that the new `main`.
- **From then on** all work starts from `main` and goes back to `main`. `demo` only says what is live.
- **The join does not touch the live game.** The work that is left is Provisos, which was built on the old `main`.

## Why it is worth doing

A new cloud session starts from `main`, the default branch. Nothing tells it that the real game is on `demo`. On
2027-01-01 that happened twice: the HUD band had to be built a second time for `demo`, and Provisos is waiting for
the same.

## What was found

| | `main` | `demo` |
|---|---|---|
| Commits the other lacks, not counting merges | 5 | 609 |
| Floors of the show | 3 | 15 |
| A full Season run | 11 rooms | 24 rooms on three floors |
| Saved worlds, second skill bar, second class | no | yes |
| Accounts in `render.yaml` | in `/tmp`, lost at each restart | on a disk |

**Is anything only on `main`?** No.

- Its five commits are the paper and studio look (three), a fix to how the first screen loads its type, and the HUD
  band. Each was also brought to `demo`, by #31 and #34.
- Every line those commits added was looked for in `demo`. All are there, but for 68 that `demo` has in another
  form. Those are the HUD band's, rewritten for the second bar, large text and a season of three floors.
- Three files are on `main` alone: `src/input/gamepad.js`, `src/input/keyNames.js` and `src/shell/focusMoves.js`.
  `demo` removed them and does their work in `pad.js`, `keys.js`, `moveFocus.js` and `padMenu.js`.

**An ordinary merge is the wrong tool.** Tried: 20 files conflict, and the right answer in each is `demo`'s.

## Work that is in neither branch

| Work | Where | Onto `demo`'s code |
|---|---|---|
| Provisos: a level in The Season is a choice | `claude/trusting-allen-0x7o1a`, no PR | 21 files conflict, in 32 places |
| The Season's dungeon | `season/dungeon-demo`, on Jake's Mac only | Seems to be cut from `demo` already |
| How an agent reads a recording (9 lines of CLAUDE.md) | `claude/wizardly-mccarthy-7s4wrt`, no PR | No conflict |
| For two: your own contestant drawn ahead | #1, needs a decision | 3 files conflict |
| 120 Hz: a refresh without a step is not drawn | #3, to be looked at first | 2 files conflict |
| The script downloaded once for each build | #16, needs a decision | 3 files conflict |

`season/dungeon-demo` is not on GitHub, so what is said of it here is read from the session that is working on it: it
edits a test that only `demo` has.

## The steps

### 1. Join them

- [ ] On the Mac, have the session on `season/dungeon-demo` commit and push. The join does not need it, but until then
      there is one copy of it.
- [ ] Mark where `main` was, so that it can be found again:

      git tag main-before-join 389d92fb && git push origin main-before-join

- [ ] Make the join. `-s ours` keeps `demo`'s files and takes `main`'s history:

      git fetch origin
      git checkout -b claude/join-main-demo origin/demo
      git merge -s ours origin/main -m "Join main and demo: demo already has all that main has"
      git diff origin/demo     # must print nothing

      If `main` has moved since `389d92fb`, stop: whatever is new there would be dropped without a word. Bring it over first.

- [ ] In a second commit, change only words, and bring this plan (it is on `claude/nice-wright-f211ex`):
  - `CLAUDE.md`: the rules under "How it works afterwards", below.
  - `docs/DEMO.md`: it says that the main folder is on an older branch and would show an older game.
- [ ] Build and run the unit tests. The code is the live game's own, so nothing new can have broken.
- [ ] Open a PR into `main`. **Merge it with a merge commit, never a squash.** A squash throws away the record that the
      two are joined, and every conflict comes back.

Rehearsed here: the result had exactly `demo`'s files, and went into `main` without a conflict.

**Live game:** not touched. `demo` does not move in this step.

### 2. Look at Render

- [ ] In the dashboard, see that the live service follows `demo`, and that nothing else follows `main`. A merge into
      `demo` went live in under a minute, so the first is as good as known. The second cannot be seen from the code. If
      something does follow `main`, step 1 will deploy to it.

Best done before step 1 is merged.

### 3. Bring Provisos over

- [ ] Branch from the new `main`, cherry-pick `d91d0410`, and work through the 32 places.
- [ ] Decide what a long run does (below), and build that.
- [ ] Run the bots again. Its figures, 87 wins in 100 without and 94 with, are for the run of 11 rooms.

**The design does not fit `demo`'s Season as it is.** It counts on six or seven levels. Bots played one run with each
class on both branches: those that finished gained 7 or 8 levels on `main` and 20 or 21 on `demo`. Each level uses up
two Provisos, one taken and one struck out. A contestant with four skills has 30 at the very most, so they are gone
after 15 levels, and the last floor's levels bring nothing.

### 4. The rest

- [ ] `season/dungeon-demo`: a PR into `main`. Both it and Provisos change `season.js`, `main.js` and `clauseLines.js`,
      so the second to go in will have conflicts. Whichever is finished first should go first.
- [ ] `claude/wizardly-mccarthy-7s4wrt`: a PR into `main`, or drop it.
- [ ] #1, #3 and #16: point them at `main`, then decide on each. They are a week old and will not get easier.
- [ ] Delete the old branches. Of the 49 besides `main` and `demo`, 44 have nothing that the two lack. Look first at which
      of them the Mac has checked out.

### 5. Release

- [ ] The next time there is something worth showing, open a PR from `main` into `demo` and merge it, again with a merge
      commit. This restarts the server and ends games for two, so do it when nobody is playing. There is no need for a
      release that carries the join alone.

## How it works afterwards

1. Every branch starts from `main`, and every PR goes into `main`.
2. `demo` is what is live. It moves only by a PR from `main`, when Jake says so.
3. A fix that cannot wait goes the same way: into `main`, then a release.
4. Both are merged with merge commits.

## To undo it

- **Step 1:** put `main` back to the tag `main-before-join`. That takes a forced push, so do it before anything else is
  merged. `demo` and the live game were never changed.
- **Step 5:** revert the release's merge commit on `demo`. The server restarts once more.

## What was not chosen

- **Deploy from `main` and drop `demo`.** One branch fewer, but then every merge restarts the server and ends games for
  two. Good once a restart no longer ends a game.
- **Make `demo` the default branch and forget `main`.** Quickest, and new sessions would start in the right place. But
  work and the live game would still be one branch, so nothing could be merged without going live.
- **Leave it.** Every piece of work begun on `main` is then built twice.

## For Jake to decide

1. **Go ahead with step 1?** Suggested: yes, and before any more work is started.
2. **Provisos in a run of 20 levels.** Suggested: a choice at every second level, about ten in a run, with the three
   stat points still given at each. It uses 20 of at most 30 and leaves the design alone. The others are to write more
   Provisos, or to let those that were struck out come back on a later floor.
3. **A check on each PR?** There is none: the unit tests run only when somebody remembers. Suggested: run them on GitHub
   for each PR. The browser tests would stay by hand, as 29 of them failed in the cloud sandbox, which has no graphics card.
