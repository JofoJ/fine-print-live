// Starts the server: `npm run server`. PORT and DB_PATH change where it listens and keeps its data.

import { mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, join } from 'node:path';

import { createApp } from './app.js';
import { databasePath, openDb } from './db.js';

const path = databasePath();
// The file holds password hashes. A folder that is already there keeps its mode.
mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
const db = openDb(path);
db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(Date.now());

const app = createApp({ db, pagePath: join(import.meta.dirname, '..', 'dist', 'fine-print-live.html') });
const server = createServer((req, res) => {
  // Method, path and status only: a query or a header could carry a secret.
  res.on('close', () => console.log(`${req.method} ${req.url.split('?')[0]} ${res.statusCode}`));
  app(req, res);
});
server.listen(Number(process.env.PORT || 8787), () => {
  console.log(`Fine Print: Live on http://localhost:${server.address().port}`);
});
