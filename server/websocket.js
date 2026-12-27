// The server's end of a WebSocket (RFC 6455), for short text messages between a page and
// this server. It takes whole, masked text frames of a set size at most. A message in
// pieces, a binary one or an extension is refused: no browser sends one so short that way.
// What it sends may be longer: a saved world goes out in one message.

import { createHash } from 'node:crypto';

const MAGIC = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const TEXT = 0x1;
const CLOSE = 0x8;
const PING = 0x9;
const PONG = 0xa;
const MAX_UNSENT = 256 * 1024;
const CLOSE_WAIT_MS = 2000;
const utf8 = new TextDecoder('utf-8', { fatal: true });

/** Answer an upgrade with an ordinary HTTP refusal. */
export function refuseUpgrade(socket, status, reason) {
  socket.on('error', () => {});
  socket.end(`HTTP/1.1 ${status} ${reason}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
}

function handshakeKey({ method, headers }) {
  const key = headers['sec-websocket-key'] ?? '';
  const upgrades = headers.upgrade?.toLowerCase() === 'websocket'
    && /(^|,)\s*upgrade\s*(,|$)/i.test(headers.connection ?? '');
  return method === 'GET' && upgrades && /^[A-Za-z0-9+/]{22}==$/.test(key) ? key : null;
}

function frameOf(opcode, payload) {
  const { length } = payload;
  let head;
  if (length < 126) {
    head = Buffer.from([0x80 | opcode, length]);
  } else if (length < 65536) {
    head = Buffer.from([0x80 | opcode, 126, length >> 8, length & 0xff]);
  } else {
    head = Buffer.alloc(10);
    head.set([0x80 | opcode, 127]);
    head.writeBigUInt64BE(BigInt(length), 2);
  }
  return Buffer.concat([head, payload]);
}

/**
 * Finish the handshake, or refuse it and give null. `onText(text)` hears each message, and
 * `onClose({ clean })` hears the end once: clean is whether the other end said it was leaving.
 */
export function acceptWebSocket(req, socket, head, { maxBytes = 4096 } = {}) {
  const key = handshakeKey(req);
  if (!key) {
    refuseUpgrade(socket, 400, 'Bad Request');
    return null;
  }
  if (req.headers['sec-websocket-version'] !== '13') {
    refuseUpgrade(socket, 426, 'Upgrade Required');
    return null;
  }
  const accept = createHash('sha1').update(key + MAGIC).digest('base64');
  socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n'
    + `Sec-WebSocket-Accept: ${accept}\r\n\r\n`);
  socket.setNoDelay(true);
  socket.setTimeout(0);

  let waiting = Buffer.alloc(0);
  let closing = false; // a close frame has been sent
  let ended = false;
  const connection = {
    onText: () => {}, onClose: () => {}, heardAt: Date.now(), send, ping: () => write(PING, Buffer.alloc(0)), close, drop,
  };

  function finish(clean) {
    if (ended) return;
    ended = true;
    connection.onClose({ clean });
  }

  function write(opcode, payload) {
    if (closing || socket.destroyed) return;
    // One who does not read what is sent would fill the server's memory.
    if (socket.writableLength > MAX_UNSENT) drop();
    else socket.write(frameOf(opcode, payload));
  }

  function send(text) {
    write(TEXT, Buffer.from(text));
  }

  /** Say goodbye and hang up. */
  function close(code = 1000, reason = '') {
    if (closing) return;
    const body = Buffer.alloc(2);
    body.writeUInt16BE(code);
    write(CLOSE, Buffer.concat([body, Buffer.from(reason).subarray(0, 120)]));
    closing = true;
    socket.end();
    setTimeout(() => socket.destroy(), CLOSE_WAIT_MS).unref();
    finish(code === 1000);
  }

  /** Hang up without a word. */
  function drop() {
    socket.destroy();
    finish(false);
  }

  function readClose(payload) {
    const code = payload.length >= 2 ? payload.readUInt16BE(0) : 1000;
    // 1001 is a page being closed or left. Anything else is a fault, and may come back.
    const clean = code === 1000 || code === 1001;
    write(CLOSE, payload.length >= 2 ? payload.subarray(0, 2) : payload);
    closing = true;
    socket.end();
    finish(clean);
  }

  /** Take one frame off the front of what is waiting. False when there is not a whole one, or no more is wanted. */
  function readFrame() {
    if (waiting.length < 2) return false;
    const [first, second] = waiting;
    const opcode = first & 0x0f;
    const isControl = opcode >= 0x8;
    if (first & 0x70 || !(second & 0x80)) return fail(1002, 'bad frame');
    if (opcode !== TEXT && opcode !== CLOSE && opcode !== PING && opcode !== PONG) return fail(1003, 'text only');
    if (!(first & 0x80)) return fail(isControl ? 1002 : 1003, 'whole messages only');
    let length = second & 0x7f;
    let at = 2;
    if (isControl && length > 125) return fail(1002, 'bad frame');
    if (length === 127) return fail(1009, 'too long');
    if (length === 126) {
      if (waiting.length < 4) return false;
      length = waiting.readUInt16BE(2);
      at = 4;
    }
    if (length > maxBytes) return fail(1009, 'too long');
    if (waiting.length < at + 4 + length) return false;
    const mask = waiting.subarray(at, at + 4);
    const payload = Buffer.from(waiting.subarray(at + 4, at + 4 + length));
    for (let i = 0; i < length; i += 1) payload[i] ^= mask[i & 3];
    waiting = waiting.subarray(at + 4 + length);
    if (opcode === CLOSE) {
      readClose(payload);
    } else if (opcode === PING) {
      write(PONG, payload);
    } else if (opcode === TEXT) {
      let text;
      try {
        text = utf8.decode(payload);
      } catch {
        return fail(1007, 'not text');
      }
      connection.onText(text);
    }
    return !closing && !ended;
  }

  function fail(code, reason) {
    close(code, reason);
    return false;
  }

  function onData(chunk) {
    if (closing || ended) return;
    connection.heardAt = Date.now();
    waiting = waiting.length ? Buffer.concat([waiting, chunk]) : chunk;
    while (readFrame());
  }

  socket.on('data', onData);
  socket.on('error', () => finish(false));
  socket.on('close', () => finish(false));
  // What came in the same packet as the request, once the caller has set its handlers.
  if (head.length) queueMicrotask(() => onData(head));
  return connection;
}
