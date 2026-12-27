# Playing online

Two people in two browsers can play one run together over the internet, through this game's own server.

## How two play today

1. One player opens the game, chooses "Play with a friend" and starts a game. They get a five-character code and a link.
2. The other opens the link, or types the code.
3. Each names a contestant and picks a race. When both are ready, the run starts.

Neither needs an account, and nothing is installed. Both must use the same address: the server passes the game between them.

They play the same floor, with the same monsters. Monsters have 60% more Health for two. The stairs wait for everyone still alive. Nobody can pause, so the pause card says "Not paused", and it closes when a fight starts, as the safe-room panels do. If one player's connection drops, the game waits 20 seconds for them. If they leave, the other plays on alone, and can pause again.

A run by a five-character code is not saved. Two who have accounts can play a saved world together instead.

## Saved worlds

A signed-in player's run is kept as a world on the server, with a six-character code. It is saved after each room and between fights, and others can sign it with the code. One of them plays it, or two together:

1. One presses "With a friend" on the world and sends the link.
2. The other opens it, signs in, and picks a contestant if they have not signed that world before.
3. When both are ready they go in, from the last save.

The world is saved for both. When one leaves, the other plays on and it is still saved, while the one who left keeps their progress up to then. If both are cut off from the server at once, as when it restarts, both can play on. The world goes with the first page to reach the server again, and the other player is told that nothing more is saved there.

For whoever runs the server:

- The two new tables are made by themselves when the server starts.
- There is no new variable to set. `DB_PATH` must be on a disk that lasts.
- Going back to an older server hides the worlds and deletes nothing.

## What the server does

Very little, on purpose. Each browser runs the whole game from the same starting number, and the two send each other only what the players press. The server passes that on. It knows no rules, and what it passes on is not kept on disk. A saved world is filed as it is for one player: the browsers send the saves.

Because the game gives exactly the same result from the same presses, both screens show the same fight. Once a second the two browsers compare a fingerprint of the whole game. If it ever differs, both screens say so. The game does not stop, but the two may now see different fights, and either player can choose "Carry on alone". In a saved world nothing is saved until one of them does, and the world goes on from the game of the first to do it.

A press takes effect a few hundredths of a second later than in the game for one, so that it lands at the same moment on both screens. The game sets that delay from the connection as it goes. The longest it uses is a third of a second.

One server holds up to 100 games at once. That is a limit we set, not one we have load tested.

## What is left before strangers can play

- **Backups of our own.** Accounts are on a disk and survive a restart, but the only copies are Render's daily snapshots, kept for 7 days. A game for two still ends when the server restarts, though each player can go on alone.
- **Matchmaking.** Today you must know the other player. Strangers need a queue, and a way to leave, block and report someone.
- **More than two.** The rules already treat contestants as a list. The connection, the lobby and the screens are built for two seats. With more players, everyone waits for the slowest connection, so that needs testing before we promise a number.
- **Checking results.** The server does not check who won. Two browsers catch a mistake, but not a cheat both agree on, or one player reading what their own browser knows. Before there are rankings or prizes, the server should replay a run from its presses. The rules already run on the server's platform, Node, with no screen, which is what makes that possible.
- **More browsers.** Played through between two Chromium pages, and once, for under a minute, between Chromium and WebKit, the engine of Safari, all on one Mac. The rules give the same result in Node and in Safari's engine. Firefox, Windows, a phone, and two players in different homes still need a test.
