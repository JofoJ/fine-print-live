// Where the file of The Season's contestant is kept between visits: in this browser, for whoever plays in it.

import { newFile, readFile } from '../game/seasonFile.js';

const KEY = 'fine-print-live.season-file';
const VERSION = 1;

/** `storage` is the page's, or null where it is blocked: then each visit starts a new file. */
export function createSeasonFileStore(storage) {
  return {
    /** The file, or a new one. What a browser holds may be old, damaged or of a later version. */
    read() {
      try {
        const { version, file } = JSON.parse(storage.getItem(KEY));
        return version === VERSION ? readFile(file) : newFile();
      } catch {
        return newFile();
      }
    },
    keep(file) {
      try {
        storage.setItem(KEY, JSON.stringify({ version: VERSION, file }));
      } catch {
        // Full, or blocked: this visit plays on with it all the same.
      }
    },
  };
}
