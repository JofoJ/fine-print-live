// Gives an account a new password and ends its sign-ins: node server/reset-password.js <username>
// The password comes from stdin, so it stays out of the shell's history and the process list.

import { existsSync } from 'node:fs';

import { checkPassword } from '../src/game/validation.js';
import { setPassword } from './accounts.js';
import { databasePath, openDb } from './db.js';

// As in `index.js`: what this program makes is its owner's alone.
process.umask(0o077);

/** The first line of stdin. A terminal is put in raw mode, so what is typed is not shown. */
async function readPassword() {
  const { stdin } = process;
  const typing = stdin.isTTY;
  if (typing) {
    process.stderr.write('New password: ');
    stdin.setRawMode(true);
  }
  stdin.setEncoding('utf8');
  const typed = [];
  const done = () => {
    if (typing) {
      stdin.setRawMode(false);
      process.stderr.write('\n');
    }
    return typed.join('');
  };
  for await (const chunk of stdin) {
    for (const char of chunk) {
      if (char === '\n' || char === '\r' || (typing && char === '\x04')) return done();
      // Raw mode also turns off Ctrl-C and Backspace, so they are handled here.
      if (typing && char === '\x03') {
        done();
        process.exit(130);
      }
      if (typing && (char === '\x7f' || char === '\b')) typed.pop();
      else typed.push(char);
    }
  }
  return done();
}

async function main(args) {
  if (args.length !== 1) {
    return 'Usage: node server/reset-password.js <username>\nThe new password is read from stdin.';
  }
  const [username] = args;
  const path = databasePath();
  if (!existsSync(path)) return `No database at ${path}.`;
  const password = await readPassword();
  const problem = checkPassword(password);
  if (problem) return problem;
  if (!await setPassword(openDb(path), username, password)) return `No account named ${username}.`;
  console.log(`Password changed for ${username}.`);
  return null;
}

const problem = await main(process.argv.slice(2));
if (problem) {
  console.error(problem);
  process.exitCode = 1;
}
