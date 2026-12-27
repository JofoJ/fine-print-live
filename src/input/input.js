// Human controls. Keyboard, pointer/touch, and gamepad events write the same
// Intent shape the bot and contestant bodies use. While the bot is playing, the
// first event only takes control from it; control goes back to the bot after a
// few idle seconds. With the bot off there is no hand-over in either direction.

import { clearIntent, normalizeMove } from '../core/intent.js';
import { PAD, readPad } from './gamepad.js';
import { keyNames } from './keyNames.js';

export const INPUT_CONFIG = Object.freeze({
  idleReturnSeconds: 4,
  deadzone: 0.28,
});

const KEY_MOVES = Object.freeze({
  KeyW: [-1, -1],
  ArrowUp: [-1, -1],
  KeyS: [1, 1],
  ArrowDown: [1, 1],
  KeyA: [-1, 1],
  ArrowLeft: [-1, 1],
  KeyD: [1, -1],
  ArrowRight: [1, -1],
});

const ACTION_KEYS = Object.freeze({
  KeyJ: 'attack', // beside WASD's free hand
  KeyF: 'attack', // beside the arrow keys' free hand
  Space: 'dodge',
  KeyQ: 'restorative',
  KeyE: 'interact',
  KeyR: 'encore',
  Digit1: 'skill1',
  Digit2: 'skill2',
  Digit3: 'skill3',
  Digit4: 'skill4',
  Digit5: 'gadget',
  KeyK: 'skill1', // beside J, for a hand that never leaves it
  KeyL: 'skill2',
  KeyU: 'skill3',
  KeyI: 'skill4',
  KeyO: 'gadget',
});

/** What each button of the pad does in play. Start, Select and the menus are padMenu.js's. */
const PAD_ACTIONS = Object.freeze({
  attack: PAD.a, dodge: PAD.b, restorative: PAD.x, interact: PAD.y,
  skill1: PAD.lb, skill2: PAD.rb, skill3: PAD.lt, skill4: PAD.rt,
});

export class InputController {
  constructor({
    game, ai = null, windowTarget = null, navigatorTarget = null, onGesture = null, botEnabled = () => false,
    aimAt = () => null, isPaused = () => false, inMenu = () => false, isFighting = () => false,
  } = {}) {
    if (!game) throw new Error('InputController requires a game');
    this.game = game;
    this.ai = ai;
    this.windowTarget = windowTarget ?? (typeof window !== 'undefined' ? window : null);
    this.navigatorTarget = navigatorTarget ?? (typeof navigator !== 'undefined' ? navigator : null);
    this.onGesture = onGesture;
    this.botEnabled = botEnabled;
    this.aimAt = aimAt; // screen point to floor point, or null off the floor
    this.inMenu = inMenu; // while a menu is up the pad moves in it, and not the contestant
    this.isFighting = isFighting; // whether the local contestant is in a live room
    this.isPaused = isPaused; // while the clock stands still, no press waits for it to go on

    this.keys = new Set();
    this.attacking = new Set(); // the attack keys and buttons that are down: each keeps swinging
    this.tapped = new Set(); // move keys pressed since the last step: one already up again still turns them
    this.pending = new Set(); // actions pressed since the last step
    this.commands = []; // queued by the panels, one to a step
    this.floorClick = null; // what has asked for the next press on the floor
    this.pointer = null; // last seen screen position, { x, y }
    this.aimStale = false; // the pad was used since the pointer last moved
    this.padWasDown = new Set(); // the actions whose buttons were down at the last look
    this.padKept = new Set(); // actions whose buttons were last pressed in a menu: nothing until they are let go
    this.device = 'keys'; // or 'pad': what was last played with
    this.gamepadSuppressed = false;
    this.handoverCount = 0;
    this.resumeCount = 0;
    this.gestureCount = 0;
    this.lastSource = null;
    this.listeners = [];

    this._onKeyDown = (event) => this.#handleKeyDown(event);
    this._onKeyUp = (event) => this.#handleKeyUp(event);
    this._onBlur = () => this.#clearTransient();
    this._onPointerDown = (event) => this.#handlePointerDown(event);
    this._onPointerUp = (event) => { if ((event?.button ?? 0) === 0) this.attacking.delete('pointer'); };
    this._onPointerMove = (event) => this.#handlePointerMove(event);
    this._onTouchStart = (event) => this.#handleTouchStart(event);

    this.#listen('keydown', this._onKeyDown, { passive: false });
    this.#listen('keyup', this._onKeyUp, { passive: false });
    this.#listen('blur', this._onBlur);
    this.#listen('pointerdown', this._onPointerDown, { capture: true, passive: false });
    this.#listen('pointerup', this._onPointerUp);
    this.#listen('pointercancel', this._onPointerUp);
    this.#listen('pointermove', this._onPointerMove, { passive: true });
    this.#listen('touchstart', this._onTouchStart, { capture: true, passive: false });
  }

  #listen(type, handler, options = {}) {
    const target = this.windowTarget;
    if (!target || typeof target.addEventListener !== 'function') return;
    target.addEventListener(type, handler, options);
    this.listeners.push([type, handler, options]);
  }

  #clearTransient() {
    this.keys.clear();
    this.attacking.clear();
    this.tapped.clear();
    this.pending.clear();
  }

  #gesture(source) {
    this.gestureCount += 1;
    this.game.events?.emit('userGesture', { source });
    this.onGesture?.(source, this.game);
  }

  /** The buttons that are down now were pressed in a menu: they do nothing in play until they are let go. */
  leavePad() {
    this.padKept = this.#padState(readPad(this.navigatorTarget)).down;
  }

  /** What to call the keys of whatever is being played with. */
  keyNames() {
    return keyNames({ pad: this.device === 'pad', season: Boolean(this.game.season) });
  }

  /** A panel's choice, for the Intent: one goes out with each step. */
  queueCommand(command) {
    this.commands.push(command);
  }

  /** `fn({ x, z })` hears a press on the floor before it is an attack, and returns true to keep it. Null for nobody. */
  onFloorClick(fn) {
    this.floorClick = fn;
  }

  /** The keyboard, mouse and pad only ever drive the local contestant. */
  #clearIntent() {
    const contestant = this.game.local();
    if (contestant) clearIntent(contestant.intent);
  }

  #canPlay() {
    return this.game.gameState === 'playing';
  }

  takeOver(source = 'input') {
    const game = this.game;
    if (!this.#canPlay()) return false;
    if (game.mode === 'player') {
      game.controlIdleSeconds = 0;
      return false;
    }
    game.mode = 'player';
    game.controlIdleSeconds = 0;
    this.lastSource = source;
    this.handoverCount += 1;
    this.#clearTransient();
    this.#clearIntent();
    game.events?.emit('handover', { source });
    return true;
  }

  releaseControl(reason = 'idle') {
    const game = this.game;
    if (game.mode !== 'player' || !this.botEnabled()) return false;
    game.mode = 'attract';
    game.controlIdleSeconds = 0;
    this.#clearTransient();
    this.gamepadSuppressed = false;
    this.#clearIntent();
    this.ai?.resetPlan?.();
    this.resumeCount += 1;
    game.events?.emit('attractResumed', { reason });
    return true;
  }

  #handleKeyDown(event) {
    // Browser and system shortcuts are not game keys.
    if (event?.metaKey || event?.ctrlKey || event?.altKey) return;
    if (!event?.fromPad) this.device = 'keys'; // What a pad does in a menu comes as keys too: see padMenu.js.
    const code = event?.code;
    const move = KEY_MOVES[code];
    const action = ACTION_KEYS[code];
    if (move || action) event.preventDefault?.();
    if (this.game.gameState === 'results') {
      if (action === 'interact' && !event.repeat) this.pending.add(action);
      return;
    }
    // A direction held as they wake on the cot takes effect then, with no new press.
    if (this.game.gameState === 'deathCard' && move) this.keys.add(code);
    if (!this.#canPlay()) return;
    this.#gesture('keyboard');
    if (this.game.mode === 'attract') {
      // Consume the triggering key entirely: no move, attack, dodge, or item.
      this.takeOver('keyboard');
      return;
    }
    if (this.game.mode !== 'player') return;
    this.game.controlIdleSeconds = 0;
    // A repeat is a key held since before a panel closed, whose press the panel kept.
    if (move) this.keys.add(code);
    if (move && !event.repeat && !this.isPaused()) this.tapped.add(code);
    if (action === 'attack') this.attacking.add(code);
    if (action && !event.repeat && !this.isPaused()) this.pending.add(action);
  }

  #handleKeyUp(event) {
    const code = event?.code;
    if (KEY_MOVES[code] || ACTION_KEYS[code]) event.preventDefault?.();
    this.keys.delete(code);
    this.attacking.delete(code);
    // A Mac says nothing of the keys let go while Cmd is down, so none is taken to be down after it.
    if (code === 'MetaLeft' || code === 'MetaRight') this.#clearTransient();
  }

  #trackPointer(event) {
    const x = event?.clientX;
    const y = event?.clientY;
    if (Number.isFinite(x) && Number.isFinite(y)) this.pointer = { x, y };
  }

  #handlePointerDown(event) {
    this.#trackPointer(event);
    if (!this.#canPlay()) return;
    const source = event?.pointerType === 'touch' ? 'touch' : 'pointer';
    this.#gesture(source);
    if (this.game.mode === 'attract') {
      this.takeOver(source);
      return;
    }
    if (this.game.mode !== 'player') return;
    this.game.controlIdleSeconds = 0;
    const target = event?.target;
    if (target && typeof target.closest === 'function' && target.closest('[data-ui]')) return;
    if (this.floorClick) {
      const point = this.aimAt(event.clientX, event.clientY);
      if (point && this.floorClick(point)) return;
    }
    if (event?.button === 0 && source === 'pointer' && !this.isPaused()) {
      this.pending.add('attack');
      this.attacking.add('pointer');
    }
  }

  #handlePointerMove(event) {
    this.#trackPointer(event);
    this.aimStale = false;
    if (event?.buttons === 0) this.attacking.delete('pointer'); // It was let go outside the window.
    if (this.game.mode === 'player') this.game.controlIdleSeconds = 0;
  }

  #handleTouchStart(event) {
    if (!this.#canPlay()) return;
    // Pointer events normally cover touch; this is a fallback for hand-over.
    if (this.game.mode === 'attract') {
      this.#gesture('touch');
      this.takeOver('touch');
    }
  }

  /** The pad as the rules want it: which way it moves, and the actions whose buttons are down. */
  #padState(pad) {
    if (!pad) return { active: false, moveX: 0, moveZ: 0, down: new Set() };
    let [screenX, screenY] = pad.axes;
    const magnitude = Math.hypot(screenX, screenY);
    const pushed = magnitude >= INPUT_CONFIG.deadzone;
    if (!pushed) [screenX, screenY] = [0, 0];
    else if (magnitude > 1) [screenX, screenY] = [screenX / magnitude, screenY / magnitude];
    // In a season the D-pad is for the belt. Elsewhere it walks, and the belt is under the right stick.
    const { season } = this.game;
    if (!season) {
      screenX += Number(pad.pressed(PAD.right)) - Number(pad.pressed(PAD.left));
      screenY += Number(pad.pressed(PAD.down)) - Number(pad.pressed(PAD.up));
    }
    const move = normalizeMove((screenX + screenY) / Math.SQRT2, (-screenX + screenY) / Math.SQRT2);
    const buttons = { ...PAD_ACTIONS, gadget: season ? PAD.up : PAD.rightStick };
    const down = new Set(Object.keys(buttons).filter((action) => pad.pressed(buttons[action])));
    return { active: pad.any || pushed, moveX: move.x, moveZ: move.z, down };
  }

  /** On the results card only a fresh interact press gets through, and what the card itself asks for. In a season its buttons are all a pad presses: see padMenu.js. */
  #updateResults() {
    const { down } = this.#padState(readPad(this.navigatorTarget));
    const padInteract = !this.game.season && down.has('interact') && !this.padWasDown.has('interact');
    this.padWasDown = down;
    const intent = this.game.local()?.intent;
    if (intent && (this.pending.has('interact') || padInteract)) intent.interactPressed = true;
    const command = this.commands.shift();
    if (intent && command) intent.command = command;
    this.#clearTransient();
  }

  update(dt) {
    const game = this.game;
    if (!game) return;
    if (game.gameState === 'results') {
      this.#updateResults();
      return;
    }
    if (game.gameState !== 'playing') {
      this.pending.clear();
      this.attacking.clear();
      if (game.gameState !== 'deathCard') this.keys.clear();
      return;
    }
    const pad = readPad(this.navigatorTarget);
    const padState = this.#padState(pad);
    if (padState.active) {
      this.aimStale = true;
      this.device = 'pad';
    }
    if (game.mode === 'attract') {
      this.#clearTransient();
      if (padState.active) {
        this.#gesture('gamepad');
        this.takeOver('gamepad');
        this.gamepadSuppressed = true;
        this.padWasDown = padState.down;
      }
      return;
    }
    if (game.mode !== 'player') return;

    if (this.gamepadSuppressed && !padState.active) {
      this.gamepadSuppressed = false;
      this.padWasDown = new Set();
    }
    const usePad = pad && !this.gamepadSuppressed && !this.inMenu();
    this.padKept = new Set([...this.padKept].filter((action) => padState.down.has(action)));
    const padDown = new Set(usePad ? [...padState.down].filter((action) => !this.padKept.has(action)) : []);
    if (!this.gamepadSuppressed) {
      const fresh = [...padDown].filter((action) => !this.padWasDown.has(action));
      // In a season's fight there is nothing to interact with, and that button is the Encore's.
      const encore = Boolean(game.season) && this.isFighting();
      for (const action of fresh) this.pending.add(action === 'interact' && encore ? 'encore' : action);
      if (fresh.length > 0 && !game.audioEnabled) this.#gesture('gamepad'); // The sound waits for one.
      this.padWasDown = padDown;
    }

    let moveX = 0;
    let moveZ = 0;
    for (const code of new Set([...this.keys, ...this.tapped])) {
      const vector = KEY_MOVES[code];
      if (vector) {
        moveX += vector[0];
        moveZ += vector[1];
      }
    }
    if (usePad) {
      moveX += padState.moveX;
      moveZ += padState.moveZ;
    }
    this.tapped.clear();
    const move = normalizeMove(moveX, moveZ);

    const activeInput = this.keys.size > 0 || this.attacking.size > 0 || (usePad && padState.active);
    if (activeInput) {
      game.controlIdleSeconds = 0;
    } else {
      game.controlIdleSeconds += dt;
      if (game.controlIdleSeconds >= INPUT_CONFIG.idleReturnSeconds && this.releaseControl('idle')) {
        return;
      }
    }

    const intent = game.local()?.intent;
    if (!intent) return;
    const command = this.commands.shift();
    if (command) intent.command = command;
    intent.moveX = move.x;
    intent.moveZ = move.z;
    this.#writeAim(intent);
    if (this.pending.has('attack') || this.attacking.size > 0 || padDown.has('attack')) {
      intent.attackPressed = true;
    }
    if (this.pending.has('dodge')) intent.dodgePressed = true;
    if (this.pending.has('restorative')) intent.restorativePressed = true;
    if (this.pending.has('interact')) intent.interactPressed = true;
    for (let slot = 0; slot < intent.skillPressed.length; slot += 1) {
      if (this.pending.has(`skill${slot + 1}`)) intent.skillPressed[slot] = true;
    }
    if (this.pending.has('gadget')) intent.gadgetPressed = true;
    if (this.pending.has('encore')) intent.encorePressed = true;
    this.pending.clear();
  }

  /** Asked again every step: the camera moves under a pointer that is still. */
  #writeAim(intent) {
    if (!this.pointer) return;
    const aim = this.aimStale ? null : this.aimAt(this.pointer.x, this.pointer.y);
    intent.hasAim = Boolean(aim);
    if (!aim) return;
    intent.aimX = aim.x;
    intent.aimZ = aim.z;
  }

  getInfo() {
    return {
      mode: this.game?.mode ?? 'player',
      idleSeconds: Number((this.game?.controlIdleSeconds ?? 0).toFixed(4)),
      keys: [...this.keys],
      device: this.device,
      gamepadSuppressed: this.gamepadSuppressed,
      handoverCount: this.handoverCount,
      resumeCount: this.resumeCount,
      gestureCount: this.gestureCount,
      lastSource: this.lastSource,
      idleReturnSeconds: INPUT_CONFIG.idleReturnSeconds,
    };
  }

  dispose() {
    for (const [type, handler, options] of this.listeners) {
      this.windowTarget?.removeEventListener?.(type, handler, options);
    }
    this.listeners = [];
    this.#clearTransient();
  }
}
