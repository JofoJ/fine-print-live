# Accounts and contestants — design

Date: 2026-12-23. Status: approved by Jake, 2026-12-23.

Lines marked **(Jake)** are his decisions. Everything else is Claude's call
and can be overruled.

## Intent

Today Fine Print: Live opens straight onto the floor with one fixed hooded
figure. Jake wants a player to sign in and make a contestant first, the way
the main Fine Print game does, and to find that contestant again when they
come back.

- **(Jake)** Before entering the world, a player creates an account and a
  contestant.
- **(Jake)** A contestant has styling choices similar to the main game's, and
  a choice of race like the main game's. The main game is the reference.
- **(Jake)** Live gets a server, so players can log back in to their accounts
  in the future.
- **(Jake)** Hosting is Vercel and Render, whichever works best.

"The main game" is the turn-based Fine Print in the `DCC_RPG` repo
(`JofoJ`'s). Its race names and texts are read from its `race-retheme`
branch, which has the names `docs/THEME.md` lists.

## Goals

1. A player can create an account with a username and password, sign out,
   and sign in again later from any browser.
2. An account holds up to 8 contestants. Each has a name, a race and a look.
3. The floor loads only after a contestant is picked, and that contestant is
   the one on the floor: its race changes its stats and resistances, and its
   look and race are what the 3D model shows.
4. The five starting races and the ten parts of a look are the main game's,
   with the same names, choices and colors.
5. The five co-op rules in `CLAUDE.md` still hold and their tests still pass.

## Non-goals for this version

- Saving progress. Live has no levels, gold or bank yet, so an account saves
  its contestants and nothing about a run. The contestant's row has room for
  progress later (see "What is stored").
- Backstories, and names suggested by Clause. Both call an AI in the main
  game, and Live's design says nothing calls an AI.
- Knacks. The main game's five are map features of the turn-based game (a
  minimap, arrows to chests and safe rooms). A race in Live has stat changes
  and a perk.
- The other 20 races, and changing race on Floor 3.
- Deleting or editing a contestant. The main game has neither.
- Email, password reset by the player, or signing in with another service.
  A forgotten password is reset by Jake with a script, as in the main game.
- Sharing accounts or contestants with the main game.
- Co-op, and anything the server would need for it beyond being a
  long-running process.

## Anti-goals

- A password, or anything that can be turned back into one, stored or logged
  anywhere.
- A rule under `src/core`, `src/game` or `src/world` that reads the network,
  browser storage or the clock. Signing in happens before a sim exists.
- A race or look choice that shows on the creation screen but not on the
  floor, or the other way round.
- A perk on a race card that does nothing, shown without saying so.
- A Torchlight Depths name or an office-supply name on any new screen.

## Constraints

- Plain JavaScript ES modules. No TypeScript, no framework, and no new
  runtime dependency: the server uses only what Node 22 ships (`node:http`,
  `node:sqlite`, `node:crypto`). Node 22.13 or later; the machine has 22.17.1.
- `npm run build` still writes the one file `dist/fine-print-live.html`. The
  page finds the server at `/api` on its own origin.
- Race and look data, and the checks on a name, a race and a look, live under
  `src/game` so the page and the server import the same code. They must pass
  the purity test.
- With no contestant given, `createSim` behaves exactly as it does today
  (stats of 5, no perk), so every existing unit test and state hash holds.
- A name a player sees is 26 characters at most and follows `docs/THEME.md`.
- Another session has uncommitted work on `floor-1` (skill icons and a change
  to aiming) across about twenty files, among them `src/main.js`,
  `src/render/hud.js`, `src/game/contestantBody.js`, the determinism and
  contestant unit tests, the browser tests, the README and the Live design.
  This work starts from a branch cut from `floor-1` after that is committed.
  It is not started on top of the uncommitted files and does not overwrite
  them.

## Approaches

1. **Live's own server on Render, the page on Vercel. (Picked. Jake left the
   choice to Claude.)** The same shape as the main game: one always-on Node
   process with a database file on a Render disk, and Vercel serving the
   built page and forwarding `/api` to it. No new dependency. A long-running
   process is what co-op will need. It costs what the main game's server
   costs: Render's starter plan and a 1 GB disk.
2. **Vercel only, with serverless functions and a hosted database.** Free to
   start and one deployment. It adds a database service and its driver, and
   co-op would need a second, long-running server anyway.
3. **Sign in against the main game's server.** One login for both games. It
   means changing the main repo, which Jake ruled out for Live, and ties
   Live's saves to the main game's sheet.

## The flow

```
open the page
   │
   ├─ no saved sign-in ──► Sign in  ◄──────────────┐
   │                        │ sign in / create      │ sign out
   │                        ▼                       │
   └─ saved sign-in ─────► Contestants on File ─────┘
                            │ pick one, "Sign here"
                            ▼
                          the floor
```

A reload returns to Contestants on File, because the sign-in is remembered.
Nothing on the floor leads back to the screens in this version.

### Sign in

```
            FINE PRINT: LIVE
   ┌──────────────────────────────┐
   │ Username  [______________]   │
   │ Password  [______________]   │
   │                              │
   │ [ Sign in ] [ Create account ]│
   │ Wrong username or password.  │
   └──────────────────────────────┘
```

One form, two buttons, as in the main game. Username: 3–20 letters, digits
or underscores, unique without regard to case. Password: 8–72 characters. The
messages are the main game's.

### Contestants on File

```
 CONTESTANTS ON FILE                      signed in as jake · Sign out
 ┌───────────────────────────────────────────────┐
 │ (model)  Marlow · Mothfolk            ( pick ) │
 │ (model)  Brick · Gargoyle             ( pick ) │
 └───────────────────────────────────────────────┘
 [ New contestant ]            3 of 8 used
 Seed [__________]  (blank for a new one)
 [ Sign here ]                       ← starts the floor with the picked one
```

"Sign here" is the start button the Live design already names. It is
disabled until a contestant is picked. The seed field is the one the Live
design puts on the title; `?seed=` in the address fills it.

### New Contestant

```
 NEW CONTESTANT
 Race   (Human) (Ratfolk) (Gargoyle) (Mothfolk) (Bog Goblin)
        ┌────────────────────────────────────────────┐
        │ Mothfolk. Soft, quick and unable to ignore │
        │ a lamp. Hard to hit; easy to distract.     │
        │ Smarts +3  Reflex +2  Grit −1              │
        │ Perk — Drawn to the Light: ...             │
        │ Clause: "Ah, a Mothfolk. The insurance ..."│
        └────────────────────────────────────────────┘
 Look   ┌─────────┐  Build      lanky · round · broad · small
        │ turning │  Skin       ■ ■ ■ ■ ■ ■
        │   3D    │  Hair       bald · short · long · spiky · bun · big
        │  model  │  Hair color ■ ■ ■ ■ ■ ■ ■ ■
        └─────────┘  Hat, Top, Top color, Trousers, Extra, Trim color
        [ Surprise me ]
 Name   [________________]
 [ Create contestant ]   [ Back ]
```

The model is the same code that draws the contestant on the floor, turning
slowly, and it changes as choices are made. Style parts are buttons with the
choice's name; color parts are swatches. A race must be picked. "Surprise
me" picks a random look and leaves the race alone. Name: 1–16 letters, digits
or spaces, trimmed.

The screens are HTML over the game canvas, not drawn in the HUD's pixel font,
because a password field needs to be a real one. They are part of the shell,
with `src/main.js`: they are not rules and not the HUD.

## Races

The five starting races, with the main game's ids, names, texts and stat
changes. A stat change is added to the starting 5.

> The five now come from the content copied out of the main game
> (`src/game/content/`), by `2026-12-23-systems-and-floor-1-design.md`.
> `src/game/races.js` builds them from it; only their tones and which perks are
> still pending are written by hand. The table records what they were made to.

| Id | Name | Brawn | Reflex | Grit | Smarts | Charm | Perk |
|---|---|---|---|---|---|---|---|
| `human` | Human | +1 | +1 | +1 | +1 | +1 | Read the Terms |
| `mallrat` | Ratfolk | | +3 | −1 | | +2 | Five-Finger Discount |
| `gargoyle` | Gargoyle | +2 | −2 | +4 | | | Load-Bearing |
| `mothfolk` | Mothfolk | | +2 | −1 | +3 | | Drawn to the Light |
| `bog_goblin` | Bog Goblin | +1 | | +2 | +2 | −1 | Swamp Gut |

Perks, and what each does in Live:

| Perk | Main game | In Live |
|---|---|---|
| Load-Bearing | Blunt damage is resisted. You cannot bleed. | The same: `blunt` in `resist`, immune to `bleeding`. |
| Swamp Gut | Toxic damage is resisted. You cannot be poisoned. | The same: `toxic` in `resist`, immune to `poisoned`. |
| Drawn to the Light | 8 more points of dodge. Fire hurts more. | Dodging costs 2 less Stamina. `fire` in `weak`. Live's dodge is a move, not a chance, so the bonus goes on its price. |
| Read the Terms | You earn 10% more XP. | Kept on the race as a number. Live has no XP yet; it takes effect when levels are built. |
| Five-Finger Discount | Shop prices are 15% lower. | Kept on the race as a number. Live has no shop yet; it takes effect when the shop is built. |

Nothing on Floor 1 deals toxic or fire damage to a contestant, poisons or
bleeds one yet. So three perks do nothing a player can meet today: Read the
Terms, Five-Finger Discount and Swamp Gut. Their cards say, in Clause's voice,
that the benefit is not yet in effect. Load-Bearing and Drawn to the Light
each have a half that works now (the blunt resistance, the cheaper dodge) and
their cards are not marked. Every perk's rule is built and unit-tested
whether or not the floor can trigger it. The card text for Drawn to the Light
is rewritten for the new effect.

> When the line comes off, by the stages of
> `2026-12-23-systems-and-floor-1-design.md`: Five-Finger Discount's in stage
> 2, which builds the shop; Swamp Gut's in stage 3, whose monsters poison; Read
> the Terms' with whichever of those two stages first pays XP. Each race's
> knack goes on its card when stage 3 builds it.

**Stat skills.** A race's stats teach skills at creation, as in the main
game. `LEARNED` in `src/game/skills.js` already says which stat teaches what
(8 and 12), but no rule reads it yet. This work adds that rule for a new
contestant: each skill whose stat is met is known and takes the next free
loadout slot. So a Mothfolk starts with Budget Fireball (Smarts 8), a Ratfolk
with Cheap Shot (Reflex 8) and a Gargoyle with Shield Bash, No Shield (Grit
9); a Human and a Bog Goblin start with the two everyone has. The race card
names the skill. Learning from points spent later is still the safe-room
work the Live design describes.

Immunity is new to Live. It is a list on every combatant, beside `weak` and
`resist`, so a monster could have one too: a status in the list is never
applied.

A contestant's race is on its entry in `game.contestants` and is part of the
state hash. With no race, nothing changes.

## Look

The main game's ten parts, in its order, with its choice names:

| Part | Key | Choices |
|---|---|---|
| Build | `body` | lanky, round, broad, small |
| Skin | `skin` | peach, fair, tan, brown, deep brown, green |
| Hair | `hair` | bald, short, long, spiky, bun, big |
| Hair color | `hairColor` | black, brown, auburn, blonde, grey, pink, blue, green |
| Hat | `hat` | no hat, cap, beanie, top hat, hard hat, headband, crown, party hat |
| Top | `top` | tee, striped shirt, jacket, suit and tie, overalls, contestant bib |
| Top color | `color` | red, orange, yellow, green, teal, blue, purple, white |
| Trousers | `legs` | charcoal, navy, denim, khaki, olive, maroon, plum, cream |
| Extra | `extra` | nothing extra, shades, scarf, cape, lanyard, belt |
| Trim color | `accent` | the same eight as Top color |

A look is an object of small whole numbers, one per key, each a choice's
place in its list: the main game's shape. The colors are the main game's hex
values, in `packages/client/src/game/characterArt.ts` there.

**The model.** The fork's hooded adventurer is replaced by a contestant
built from a look and a race. It keeps the rig's poses, the sword arm and the
lantern arm, so nothing about how the body is animated changes. The main
game draws a look as a 16×16 sprite; here each choice is a small procedural
3D piece that reads as the same thing. This also retires the "show-issue
jumpsuit" line in the Live design: what a contestant wears is their look.

**What a race adds to the model**, as in the main game's pictures:

| Race | Adds | Tones |
|---|---|---|
| Human | nothing | |
| Ratfolk | round ears high on the head, a thin tail | `#eaa6a6`, shade `#a85c68` |
| Gargoyle | small stone wings at the shoulders, a heavy brow | `#a2acb8`, shade `#66707e` |
| Mothfolk | feathered antennae, a ruff at the neck | `#fff0d0`, shade `#a07848` |
| Bog Goblin | long pointed ears | `#5ac86e`, shade `#35914c` |

A race's pieces sit clear of every hat. The look and race reach the renderer
as plain data on the contestant; the renderer reads them and changes nothing.

## The server

A new top-level `server/` folder: a Node program that answers `/api` and
keeps one SQLite file.

| Request | Does |
|---|---|
| `POST /api/register` `{username, password}` | Makes the account, signs it in, returns `{token, username}` |
| `POST /api/login` `{username, password}` | Returns `{token, username}` |
| `POST /api/logout` | Ends this sign-in |
| `GET /api/contestants` | The signed-in account's contestants |
| `POST /api/contestants` `{name, race, look}` | Makes one; refuses the ninth |
| `GET /api/health` | For Render's health check |

A failure is `{error, message}` with a status that fits; `message` is what
the screen shows.

**Passwords and sign-ins**, as the main game does them: a password is stored
as a salted scrypt hash. Signing in makes a random 32-byte token, stored only
as its SHA-256 hash, good for 30 days. The page keeps the token in the
browser's local storage and sends it as `Authorization: Bearer`. A wrong
username and a wrong password give the same message and cost the same time.
Repeated failed sign-ins from one address are slowed down. Request bodies are
size-limited JSON.

**What is stored.** `accounts` (username, password hash, created), `sessions`
(token hash, account, expiry) and `contestants` (account, name, race, the
look as JSON, created, and a `data` column of JSON that is `{}` for now).
`data` is where a contestant's progress goes once Live has any.

The server also serves `dist/fine-print-live.html` at `/` when that file
exists, so one command runs the whole game locally and the browser tests use
the same path a player does.

## Hosting

- **Render:** `render.yaml` describes one web service, Node 22, starter plan,
  with a 1 GB disk at `/var/data` and `DB_PATH` pointing into it, so accounts
  survive restarts and new versions.
- **Vercel:** `vercel.json` builds the page, serves it at `/`, and forwards
  `/api/*` to the Render service.

The work ends with both files, a README section on running and deploying,
and the game working locally against a local server. Creating the Render
service and the Vercel project costs money and is done only on Jake's word.

## How the page boots

`src/main.js` creates its sim as the file loads. That moves behind the
screens: the shell signs the player in, lists contestants, and on "Sign here"
calls `createSim({ seed, contestant: { name, race, look } })` and starts
drawing. The name is on the contestant's entry as plain data and is shown on
Contestants on File. Nothing on the floor draws it in this version, and the
HUD is not changed.

**Skipping the screens.** `?guest=1` boots straight onto the floor with no
server: a contestant named Contestant, no race, the first choice of every
look part. `?fixture=test-room` implies it. It is a switch for tests and for
opening the built file from disk; no screen links to it. The existing browser
tests use it.

## What this changes in the Live design

`2026-12-23-fine-print-live-design.md` is edited in the same change:

- Non-goals: "A server, accounts" and "Races" come out. "Saving between
  sittings" becomes "saving a run's progress". Classes and the rest stay.
- Constraints and Goal 1: "one offline HTML file" becomes one HTML file that
  needs its server to sign in, and plays offline only with `?guest=1`.
- Screen: the title's seed field and "Sign here" are on Contestants on File.
  The jumpsuit line is replaced by the look.
- The contestant: stats start at 5 plus the race's changes, and a stat that
  starts at 8 or more teaches its skill at creation.

`docs/THEME.md` gets the new screen names and a dated line in its decision
log, marked as Claude's proposals: Contestants on File, New Contestant, and
"Sign here".

## Testing

- Unit tests, written first, in `node:test`: the checks on a username,
  password, name, race and look; accounts (register, a taken name, a wrong
  password, an expired or ended sign-in); contestants (made, refused when
  invalid, the limit of 8, never visible to another account); every route
  against an in-memory database; each race's stats and perk in a sim,
  including immunity, the dodge price and the skill a race starts with;
  `createSim` with and without a
  contestant; determinism with a race.
- The purity test covers the new files under `src/game` without change.
- Browser tests against a server with a throwaway database: create an
  account, make a contestant, "Sign here", and read the race, look and name
  from `window.__game`; reload and find the contestant still listed; sign
  out and sign in again.

## Order of work

Each stage ends with something that runs.

1. **Rules.** Races, looks and the name checks under `src/game`; immunity;
   skills learned from starting stats; `createSim` takes a contestant.
2. **Server.** Accounts, sign-ins, contestants, the routes, serving the page.
3. **Screens.** Sign in, Contestants on File, New Contestant without the
   model; the boot moved behind them; `?guest=1`; the browser tests.
4. **The model.** The contestant built from a look and a race, on the floor
   and turning on the New Contestant screen.
5. **Hosting files and docs.** `render.yaml`, `vercel.json`, the README, the
   edits to the Live design, `docs/THEME.md` and `docs/ARCHITECTURE.md`.

## Left to the builder

The file layout under `server/` and for the screens. The look of the
screens, within Live's dark palette. The shapes of the 3D pieces. Which of
the main game's Clause lines for a race pick are used (none that promise a
change on Floor 3) and the wording of the "not yet in effect" line. How
failed sign-ins are slowed. The port and the npm script names. Whether the
turning model uses its own small canvas or the game's. Whether the look and
name are in the state hash.
