# Playing online

Two people in two browsers can play one run together over the internet, through this game's own server.

## How two play today

1. One player opens the game, chooses "Play with a friend" and starts a game. They get a five-character code and a link.
2. The other opens the link, or types the code.
3. Each names a contestant and picks a race. When both are ready, the run starts.

Neither needs an account, and nothing is installed. Both must use the same address: the server passes the game between them.

They play the same floor, with the same monsters. Monsters have 60% more Health for two. The stairs wait for everyone still alive. Nobody can pause, so the pause card says "Not paused", and it closes when a fight starts, as the safe-room panels do. If one player's connection drops, the game waits 20 seconds for them. If they leave, the other plays on alone.

A run for two by a five-character code is not saved to an account.

## Saved worlds

A signed-in player's run is kept as a world on the server, with a six-character code. It is saved after each room and between fights, and others can sign it with the code. For now one of them is in it at a time.

For whoever runs the server:

- The two new tables are made by themselves when the server starts.
- There is no new variable to set. `DB_PATH` must be on a disk that lasts.
- Going back to an older server hides the worlds and deletes nothing.

## What the server does

Very little, on purpose. Each browser runs the whole game from the same starting number, and the two send each other only what the players press. The server passes that on. It knows no rules, and keeps nothing on disk about a game for two.

Because the game gives exactly the same result from the same presses, both screens show the same fight. Once a second the two browsers compare a fingerprint of the whole game. If it ever differs, the game stops and says so, instead of showing two different fights.

A press takes effect a few hundredths of a second later than in the game for one, so that it lands at the same moment on both screens. The game sets that delay from the connection as it goes. The longest it uses is a third of a second.

One server holds up to 100 games at once. That is a limit we set, not one we have load tested.

## What is left before strangers can play

- **Backups of our own.** Accounts are on a disk and survive a restart, but the only copies are Render's daily snapshots, kept for 7 days. Running games still end when the server restarts.
- **Matchmaking.** Today you must know the other player. Strangers need a queue, and a way to leave, block and report someone.
- **More than two.** The rules already treat contestants as a list. The connection, the lobby and the screens are built for two seats. With more players, everyone waits for the slowest connection, so that needs testing before we promise a number.
- **Checking results.** The server does not check who won. Two browsers catch a mistake, but not a cheat both agree on, or one player reading what their own browser knows. Before there are rankings or prizes, the server should replay a run from its presses. The rules already run on the server's platform, Node, with no screen, which is what makes that possible.
- **More browsers.** Played through between two Chromium pages, and once, for under a minute, between Chromium and WebKit, the engine of Safari, all on one Mac. The rules give the same result in Node and in Safari's engine. Firefox, Windows, a phone, and two players in different homes still need a test.
