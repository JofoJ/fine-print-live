// Starts the server: `npm run server`. PORT and DB_PATH change where it listens and keeps its data.

import { mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, join } from 'node:path';

import { createApp } from './app.js';
import { databasePath, flushBeside, openDb } from './db.js';
import { attachPlay } from './play.js';
import { worldsForPlay } from './worlds.js';

// The file holds password hashes, so what this program makes is its owner's alone.
process.umask(0o077);

const path = databasePath();
mkdirSync(dirname(path), { recursive: true });
const db = openDb(path);
db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(Date.now());
flushBeside(db, path);

const app = createApp({
  db,
  pagePath: join(import.meta.dirname, '..', 'dist', 'fine-print-live.html'),
  hasTable: (code) => play.rooms.hasTable(code), // The relay is attached below, before anybody can ask.
});
const server = createServer((req, res) => {
  // Method, path and status only: a query or a header could carry a secret.
  res.on('close', () => console.log(`${req.method} ${req.url.split('?')[0]} ${res.statusCode}`));
  app(req, res);
});
const play = attachPlay(server, { worlds: worldsForPlay({ db }) });
server.listen(Number(process.env.PORT || 8787), () => {
  console.log(`Fine Print: Live on http://localhost:${server.address().port}`);
});
