// The relay as a page meets it: over real sockets, on a port of its own.

import { once } from 'node:events';
import { createServer } from 'node:http';
import { connect } from 'node:net';

import { attachPlay } from '../../server/play.js';

const LOOK = { body: 1, color: 2 };
export const ANA = { name: 'Ana', race: 'mothfolk', look: LOOK };
export const BEN = { name: 'Ben', race: null, look: LOOK };
const KEY = 'dGhlIHNhbXBsZSBub25jZQ==';

/** The relay on a free port. `options` are `attachPlay`'s. */
export async function start(t, options = {}) {
  const server = createServer((req, res) => res.end('page'));
  const play = attachPlay(server, options);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();
  t.after(() => { play.close(); server.closeAllConnections(); server.close(); });

  /** A page's end: `next()` gives each message in turn. */
  async function page({ origin = `http://127.0.0.1:${port}`, headers = {} } = {}) {
    const socket = new WebSocket(`ws://127.0.0.1:${port}/api/play`, { headers: { origin, ...headers } });
    const waiting = [];
    const heard = [];
    const hear = (message) => (waiting.length ? waiting.shift()(message) : heard.push(message));
    socket.addEventListener('message', ({ data }) => hear(data[0] === '{' ? JSON.parse(data) : data));
    const closed = new Promise((resolve) => { socket.addEventListener('close', ({ code }) => resolve(code)); });
    await new Promise((resolve) => {
      for (const type of ['open', 'close', 'error']) socket.addEventListener(type, resolve);
    });
    return {
      socket,
      closed,
      opened: socket.readyState === WebSocket.OPEN,
      send: (message) => socket.send(typeof message === 'string' ? message : JSON.stringify(message)),
      next: () => (heard.length ? Promise.resolve(heard.shift()) : new Promise((resolve, reject) => {
        waiting.push(resolve);
        setTimeout(() => reject(new Error('Nothing came')), 2000).unref();
      })),
      async until(type) {
        for (;;) {
          const message = await this.next();
          if (message.t === type || (typeof message === 'string' && message[0] === type)) return message;
        }
      },
      heard,
    };
  }

  async function pair() {
    const ana = await page();
    ana.send({ t: 'host', me: ANA, build: 'b1' });
    const { code, key } = await ana.until('seated');
    const ben = await page();
    ben.send({ t: 'join', code: code.toLowerCase(), me: BEN, build: 'b1' });
    const seated = await ben.until('seated');
    return { ana, ben, code, keys: [key, seated.key] };
  }

  async function playing() {
    const both = await pair();
    both.ana.send({ t: 'ready', on: true });
    both.ben.send({ t: 'ready', on: true });
    const starts = await Promise.all([both.ana.until('start'), both.ben.until('start')]);
    return { ...both, starts };
  }

  /** Raw bytes on a socket, for what no browser sends. Gives everything that came back. */
  async function raw(...parts) {
    const socket = connect(port, '127.0.0.1');
    socket.write('GET /api/play HTTP/1.1\r\nHost: localhost\r\nOrigin: http://localhost\r\nUpgrade: websocket\r\n'
      + `Connection: keep-alive, Upgrade\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: ${KEY}\r\n\r\n`);
    await once(socket, 'data');
    const chunks = [];
    socket.on('data', (chunk) => chunks.push(chunk));
    for (const part of parts) {
      socket.write(part);
      await new Promise((resolve) => { setTimeout(resolve, 5); });
    }
    await Promise.race([once(socket, 'close'), new Promise((resolve) => { setTimeout(resolve, 100); })]);
    socket.destroy();
    return Buffer.concat(chunks);
  }

  return { play, port, page, pair, playing, raw };
}
