# Showing the game

A path through Fine Print: Live for a pitch of about ten minutes, then the keyboard goes to the reviewers.

## Before they arrive

1. Start the game from the `demo` branch, which on the machine it was built on is checked out in `.worktrees/demo`. **The project's main folder is on an older branch and would show an older game.** From the project's folder:

   ```bash
   cd .worktrees/demo && npm start
   ```

   Open http://localhost:8787 in Chrome. Click once in the page, or there is no sound. The right build says **The Highlight Reel** on its first screen.
2. Open https://fine-print-live-server.onrender.com and check that it loads. The server does not sleep.
3. Do not push to the `demo` branch during the pitch. Each push restarts the server and ends any game for two.
4. Close what else is running on the machine. The game wants the graphics card to itself.

## 1. The first minute (2 minutes)

On the first screen choose **Play now, sign nothing**. Pick a race and a name. Any of the five will do; a Gargoyle forgives the most.

- Clear the first room. It pays, you gain a level, and three weapons appear. **E** takes one and the others vanish.
- Point out the audience, top right. Viewers rise when you play well, and sponsors follow them.
- Point out Clause, who reads the contract aloud and is not on your side.

## 2. Builds (4 minutes)

**Escape**, **Leave the run**, then **The Highlight Reel**: finished contestants, each started at any floor's door, mini-boss or boss. Its "Try this" line tells you what to press. A good three, because nothing about them is alike:

| Who | Where they start | Why |
|---|---|---|
| One Take, No Notes, a Stunt Double | The Performance Review, Floor 1 | Beats a mini-boss in seconds |
| Indoor Fireworks, a Pyromancer | The Ride Operator, Floor 3 | One very large number |
| Not on the List, a Bouncer | The Ringmaster, Floor 3 | Wins by being hit |

**Each of the three starts outside a closed door. Press E to open it, then hold A to walk in.** The fight starts once you are through the Curtain; a skill pressed before that is wasted. Then face the boss, by walking at them, and press what "Try this" says.

Played by key presses alone, and not cleverly, on the build of 24 December: the Stunt Double won in 10 seconds, the Pyromancer in 20 with one hit of over 500, and the Bouncer had the Ringmaster nearly beaten after a minute.

**Tab** opens skills, gear and belt, but not during a fight. Change a skill there to show that a build is a choice.

## If somebody asks what makes the next run different

Play an ordinary run for these; the Reel does not show them.

- **Riders:** a monster with a name and terms over its head, such as the Underwriter, who shields the others. One room of Floor 1 has them, and two or three on the floors below.
- **Segments:** once a floor, a sign lights up in a room you have cleared, after the second or third fight. It offers a wager, marks to hit, a shot to hold, or a deal. **E** takes it; walking on costs nothing. With two players it starts only when both have pressed.
- **Format Changes:** perks that change how a build is played, three of them dealt to each run.

## 3. Signing a class (1 minute)

Classes are signed after Floor 1, at the Career Fair, from five contracts. To show it without playing Floor 1, choose **Nobody, Yet** in the Reel, then **The Career Fair** under Floor 3, then **Roll it**. The contracts open by themselves after about three seconds.

## 4. Two players (2 minutes)

On the online address: **Play with a friend**, start a game, and send the link. The other player opens it, both name a contestant and press ready. Use Chrome on both sides; other browsers have not been tried. Neither player can pause.

Only the presses travel between them. Each browser runs the whole game and they compare results once a second.

## 5. Where it goes next (1 minute)

Say it plainly: three floors and two players today. `docs/ONLINE.md` lists what is left before strangers can play: backups of our own, matchmaking, more than two players, and a server that checks results.

## Handing over the keyboard

Tell them four things: move with **WASD**, attack with **J** or a click, dodge with **Space**, use with **E**. Say this one aloud: **you hit whatever you are facing; the mouse does not aim.** Shots find the nearest foe roughly ahead, and pale corners on the floor mark who that is. Anybody used to point-and-click games will stand still and click past a monster, and take it for a bug. The game teaches the rest. **Escape** pauses and lists every key.

## If something goes wrong

- **The online page does not load:** it is waking up. Go on with the local game and come back to it.
- **Somebody dies again and again:** use the Reel to start them with a finished build.
- **The game for two stops:** open the online address again and start a new game. It is a new run.
- **No sound:** click in the page, then check **N**, which mutes.
