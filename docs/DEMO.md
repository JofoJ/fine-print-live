# Showing the game

A path through Fine Print: Live for a pitch of about ten minutes, then the keyboard goes to the reviewers.

## Before they arrive

1. Start the game from the `demo` branch, which on the machine it was built on is checked out in `.worktrees/demo`. **The project's main folder is on an older branch and would show an older game.** From the project's folder:

   ```bash
   cd .worktrees/demo && npm start
   ```

   Open http://localhost:8787 in Chrome. Click once in the page, or there is no sound. The right build says **The Highlight Reel** on its first screen.
2. Open https://fine-print-live-server.onrender.com and check that it loads. The server does not sleep.
3. Reload every page that was open before, on both computers: an old page and a new one cannot play together.
4. Do not push to the `demo` branch during the pitch. Each push restarts the server and ends any game for two.
5. Plug the machine in and close what else is running. The game wants the graphics card to itself.

## 1. The first minute (2 minutes)

On the first screen choose **Play now, sign nothing**. Pick a race and a name. Any of the twelve will do; each says what it is good at and what that costs, and a Gargoyle forgives the most.

- Three weapons stand in the lobby, on the way out. Walk up to one and a card compares it with bare fists. **E** takes it and the others vanish; walking past keeps the fists, which get stronger the more they are used.
- Clear the first room. It pays, you gain a level, and three more weapons appear, of other kinds.
- Point out the audience, bottom right: the eye is who is watching, the bell who has subscribed. Viewers rise when you play well, and sponsors follow them.
- Point out Clause, who reads the contract aloud and is not on your side.

## 2. Builds (4 minutes)

**Escape**, **Leave the run**, then **The Highlight Reel**: finished contestants, each started at any floor's door, mini-boss or boss. Its "Try this" line tells you what to press. A good three, because nothing about them is alike. Each comes with a floor of its own chosen, so pick the place in the table below the contestants as well:

| Who | The place to pick | Why |
|---|---|---|
| One Take, No Notes, a Stunt Double | The Performance Review, Floor 1 | Beats a mini-boss in seconds |
| Indoor Fireworks, a Pyromancer | The Ride Operator, Floor 3 | One very large number |
| Not on the List, a Bouncer | The Ringmaster, Floor 3 | Wins by being hit |

**Each of the three starts outside a closed door. Press E to open it, then hold A to walk in.** The fight starts once you are through the Curtain; a skill pressed before that is wasted. Then face the boss, by walking at them, and press what "Try this" says.

Played by key presses alone, and not cleverly, on the build of 24 December: the Stunt Double won in 10 seconds, the Pyromancer in 20 with one hit of over 500, and the Bouncer had the Ringmaster nearly beaten after a minute.

**R** changes to the contestant's other four skills in the middle of a fight. **Tab** opens skills, gear and belt, but not during a fight. Change a skill there to show that a build is a choice.

## The later floors (2 minutes, if there is time)

Each starts from the Reel in two clicks: the contestant, then **Roll it**. Its place is chosen already.

| Floor | What they see first | Start there with | One thing to try |
|---|---|---|---|
| 4, The Archive | An endless library, with books that bite and ink that Slows whoever walks in it | No Lifeguard on Duty, at the Head Librarian's door | At half Health she winds up **Closing Time** and the whole floor turns red. Hit her until the bar runs out and the bell never rings, or roll as it rings |
| 5, Departures | A starport where every ship is late. Walkways carry whoever stands on them, monsters too | Louder Than the Exit, at the Autopilot's door | When the floor turns red, **stand close to it**: beside it is the one safe place |
| 6, The Gated Community | Castles and clipped hedges in evening light, run by a homeowners association | You Have Been Served, at the Toll Troll's door | Press 1 to put a date on him, 3 to vanish, and 4 to be there on the day |
| 9, The Eviction | The same town in the grey before the last morning of its lease, with the keep lit | Paid Partnership, at the Undersigned's door | When the floor turns red but for the middle, **go up close to read it** |

For the rule that is Floor 6's own, start at its entrance instead: a Hedge Knight goes down, and gets up again unless somebody hits it while it lies there.

To look round a floor without the Reel, put `?floor=4&guest=1` after the address, or 5 to 9. That contestant is level 1 with no gear, so it is for looking and not for fighting.

## If somebody asks who lives here

Play an ordinary run for this too. Floors 1 and 2 are each one place, with halls that have glass to look through and people in them.

- **People:** nine on Floor 1 and more on the ship, each with a name over what they say. Dot is in the lobby. Priya, the night cleaner, is in the hall between the two Cubicle Farms. **E** talks, and a number key or a click gives an answer.
- **Favours:** some of them ask for something, and pay in gold, a heal or a piece of gear. It stands under the objective until it is done. No floor needs one.
- **Ways back:** some halls are shut until a certain room is won, and then stay open. On Floor 1 winning the Copy Room opens the Fire Stairs, between the lobby and the Break Room.

## If somebody asks what makes the next run different

Play an ordinary run for these; the Reel does not show them.

- **Weapons:** the three in the lobby and the three after the first room are dealt anew each run.
- **Riders:** a monster with a name and terms over its head, such as the Underwriter, who shields the others. One room of Floor 1 has them, and two or three on the floors below.
- **Segments:** once a floor, a sign lights up in a room you have cleared, after the second or third fight. It offers a wager, marks to hit, a shot to hold, or a deal. **E** takes it; walking on costs nothing. With two players it starts only when both have pressed.
- **Format Changes:** perks that change how a build is played, three of them dealt to each run.

## 3. Signing a class (1 minute)

Classes are signed on Floor 3, at the Career Fair, once two floors have shown what a contestant is good at. Every contract opens to its whole skill tree before anybody signs, and eight of the twelve races have one that nobody else may sign. To show it without playing Floor 1, choose **Nobody, Yet** in the Reel, then **The Career Fair** under Floor 3, then **Roll it**. The contracts open by themselves after about three seconds.

## 4. Two players (2 minutes)

On the online address: **Play with a friend**, start a game, and send the link. The other player opens it, both name a contestant and press ready. Use Chrome on both sides; other browsers have not been tried. Neither player can pause.

Only the presses travel between them. Each browser runs the whole game and they compare results once a second.

If one side loses its connection, wait about 12 seconds before pressing **Carry on alone**: it usually comes back by itself.

## Saved worlds (1 minute, if somebody asks whether progress is kept)

Sign in on the first screen, or create an account there, then **New world**, pick a contestant and **Sign here**. The world is on file with its floor, its cleared rooms and all the contestant carries. Leave by **Escape** and **Leave the run**, and **Go in** on the list brings it back. A room left in the middle of its fight starts that fight again.

Each world has a code. To play it with a friend, press **With a friend** on it and send the link. The friend signs in, picks a contestant and sits down, and when both are ready the two go in together, saved for both. A game by **Play with a friend** needs no account and is not kept.

Make the account and one world before the pitch, and try it once on the online address: it has been tried on private servers, not there.

## 5. Where it goes next (1 minute)

Say it plainly: six floors, saved worlds and two players today. `docs/ONLINE.md` lists what is left before strangers can play: backups of our own, matchmaking, more than two players, and a server that checks results.

## Handing over the keyboard

Tell them four things: move with **WASD**, attack with **J** or a click, dodge with **Space**, use with **E**. Say this one aloud: **you hit whatever you are facing; the mouse does not aim.** Shots find the nearest foe roughly ahead, and pale corners on the floor mark who that is. Anybody used to point-and-click games will stand still and click past a monster, and take it for a bug. The game teaches the rest. **Escape** pauses and lists every key.

## If something goes wrong

- **The online page does not load:** it is restarting, which takes under a minute, or the connection is down. Go on with the local game and come back to it.
- **Somebody dies again and again:** use the Reel to start them with a finished build.
- **The game for two stops:** open the online address again and start a new game. It is a new run. A saved world is still there: **With a friend** goes back to its last save.
- **No sound:** click in the page, then check **N**, which mutes.
