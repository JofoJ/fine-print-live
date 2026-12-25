// Human controls. Keyboard, pointer/touch, and gamepad events write the same
// Intent shape the bot and contestant bodies use. While the bot is playing, the
// first event only takes control from it; control goes back to the bot after a
// few idle seconds. With the bot off there is no hand-over in either direction.

import { clearIntent, normalizeMove } from '../core/intent.js';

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
  Digit1: 'skill1',
  Digit2: 'skill2',
  Digit3: 'skill3',
  Digit4: 'skill4',
  Digit5: 'gadget',
  KeyR: 'swap',
});

/** While somebody waits for an answer, these are the answers, and press no skill. */
const ANSWER_KEYS = Object.freeze(['Digit1', 'Digit2', 'Digit3']);

const GAMEPAD_BUTTONS = Object.freeze({
  attack: 0,
  dodge: 1,
  restorative: 2,
  interact: 3,
  dpadUp: 12,
  dpadDown: 13,
  dpadLeft: 14,
  dpadRight: 15,
});

function buttonPressed(button) {
  if (button === null || button === undefined) return false;
  if (typeof button === 'number') return button > 0.5;
  return Boolean(button.pressed ?? (Number(button.value) > 0.5));
}

export class InputController {
  constructor({
    game, ai = null, windowTarget = null, navigatorTarget = null, onGesture = null, botEnabled = () => false,
    aimAt = () => null, isPaused = () => false, questionFor = () => null,
  } = {}) {
    if (!game) throw new Error('InputController requires a game');
    this.game = game;
    this.ai = ai;
    this.windowTarget = windowTarget ?? (typeof window !== 'undefined' ? window : null);
    this.navigatorTarget = navigatorTarget ?? (typeof navigator !== 'undefined' ? navigator : null);
    this.onGesture = onGesture;
    this.botEnabled = botEnabled;
    this.aimAt = aimAt; // screen point to floor point, or null off the floor
    this.isPaused = isPaused; // while the clock stands still, no press waits for it to go on

    this.questionFor = questionFor; // what the local contestant is being asked: InteractableSystem.questionFor

    this.keys = new Set();
    this.attacking = new Set(); // the attack keys and buttons that are down: each keeps swinging
    this.tapped = new Set(); // move keys pressed since the last step: one already up again still turns them
    this.pending = new Set(); // actions pressed since the last step
    this.commands = []; // queued by the panels, one to a step
    this.leaving = false; // the player has said that they leave, since the last step
    this.floorClick = null; // what has asked for the next press on the floor
    this.pointer = null; // last seen screen position, { x, y }
    this.aimStale = false; // the pad was used since the pointer last moved
    this.prevGamepadButtons = [false, false, false, false];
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

  /** A panel's choice, for the Intent: one goes out with each step. */
  queueCommand(command) {
    this.commands.push(command);
  }

  /** The player leaves, for the Intent. It goes out with the next step, whatever is up and whether the clock seems to stand still. */
  askToLeave() {
    this.leaving = true;
  }

  /** Give one of the answers to the question that is open, by its place on the screen. Returns whether there is one open. */
  answer(place) {
    const asked = this.questionFor();
    if (!asked) return false;
    const answer = asked.answers[place];
    if (answer) this.queueCommand({ type: 'answer', speaker: asked.id, group: asked.group, choice: answer.choice });
    return true;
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
    if (ANSWER_KEYS.includes(code) && !event.repeat && !this.isPaused() && this.answer(ANSWER_KEYS.indexOf(code))) return;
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

  #readGamepad() {
    const nav = this.navigatorTarget;
    if (!nav || typeof nav.getGamepads !== 'function') return null;
    let pads;
    try {
      pads = nav.getGamepads();
    } catch {
      return null;
    }
    if (!pads) return null;
    for (const pad of pads) {
      if (pad && pad.connected !== false) return pad;
    }
    return null;
  }

  #gamepadState(pad) {
    if (!pad) {
      return { active: false, moveX: 0, moveZ: 0, buttons: [false, false, false, false] };
    }
    const axis = (index) => {
      const value = pad.axes?.[index];
      return Number.isFinite(value) ? value : 0;
    };
    let lx = axis(0);
    let ly = axis(1);
    const rawMagnitude = Math.hypot(lx, ly);
    if (rawMagnitude < INPUT_CONFIG.deadzone) {
      lx = 0;
      ly = 0;
    }
    const magnitude = Math.min(1, rawMagnitude);
    if (magnitude > 0) {
      const scaled = magnitude / rawMagnitude;
      lx *= scaled;
      ly *= scaled;
    }
    let screenX = lx;
    let screenY = ly;
    const dpadUp = buttonPressed(pad.buttons?.[GAMEPAD_BUTTONS.dpadUp]);
    const dpadDown = buttonPressed(pad.buttons?.[GAMEPAD_BUTTONS.dpadDown]);
    const dpadLeft = buttonPressed(pad.buttons?.[GAMEPAD_BUTTONS.dpadLeft]);
    const dpadRight = buttonPressed(pad.buttons?.[GAMEPAD_BUTTONS.dpadRight]);
    if (dpadUp) screenY -= 1;
    if (dpadDown) screenY += 1;
    if (dpadLeft) screenX -= 1;
    if (dpadRight) screenX += 1;
    const move = normalizeMove((screenX + screenY) / Math.SQRT2, (-screenX + screenY) / Math.SQRT2);
    const buttons = [
      buttonPressed(pad.buttons?.[GAMEPAD_BUTTONS.attack]),
      buttonPressed(pad.buttons?.[GAMEPAD_BUTTONS.dodge]),
      buttonPressed(pad.buttons?.[GAMEPAD_BUTTONS.restorative]),
      buttonPressed(pad.buttons?.[GAMEPAD_BUTTONS.interact]),
    ];
    const anyButton = Array.from(pad.buttons ?? []).some(buttonPressed);
    const active = anyButton || dpadUp || dpadDown || dpadLeft || dpadRight
      || Math.hypot(lx, ly) >= INPUT_CONFIG.deadzone;
    return { active, moveX: move.x, moveZ: move.z, buttons };
  }

  /** On the results card only a fresh interact press gets through. */
  #updateResults() {
    const { buttons } = this.#gamepadState(this.#readGamepad());
    const padInteract = buttons[GAMEPAD_BUTTONS.interact] && !this.prevGamepadButtons[GAMEPAD_BUTTONS.interact];
    this.prevGamepadButtons = buttons;
    const intent = this.game.local()?.intent;
    if (intent && (this.pending.has('interact') || padInteract)) intent.interactPressed = true;
    this.#clearTransient();
  }

  update(dt) {
    const game = this.game;
    if (!game) return;
    if (this.leaving) game.local().intent.leavePressed = true;
    this.leaving = false;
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
    const pad = this.#readGamepad();
    const padState = this.#gamepadState(pad);
    if (padState.active) this.aimStale = true;
    if (game.mode === 'attract') {
      this.#clearTransient();
      if (padState.active) {
        this.#gesture('gamepad');
        this.takeOver('gamepad');
        this.gamepadSuppressed = true;
        this.prevGamepadButtons = padState.buttons.slice();
      }
      return;
    }
    if (game.mode !== 'player') return;

    if (this.gamepadSuppressed) {
      if (!padState.active) {
        this.gamepadSuppressed = false;
        this.prevGamepadButtons = [false, false, false, false];
      }
    }
    const usePad = pad && !this.gamepadSuppressed;
    const padEdges = { attack: false, dodge: false, restorative: false, interact: false };
    if (usePad) {
      const names = ['attack', 'dodge', 'restorative', 'interact'];
      for (let i = 0; i < names.length; i += 1) {
        padEdges[names[i]] = padState.buttons[i] && !this.prevGamepadButtons[i];
      }
      this.prevGamepadButtons = padState.buttons.slice();
    } else if (!this.gamepadSuppressed) {
      this.prevGamepadButtons = [false, false, false, false];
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
    if (this.pending.has('attack') || this.attacking.size > 0 || (usePad && padState.buttons[GAMEPAD_BUTTONS.attack])) {
      intent.attackPressed = true;
    }
    if (this.pending.has('dodge') || padEdges.dodge) intent.dodgePressed = true;
    if (this.pending.has('restorative') || padEdges.restorative) intent.restorativePressed = true;
    if (this.pending.has('interact') || padEdges.interact) intent.interactPressed = true;
    for (let slot = 0; slot < intent.skillPressed.length; slot += 1) {
      if (this.pending.has(`skill${slot + 1}`)) intent.skillPressed[slot] = true;
    }
    if (this.pending.has('gadget')) intent.gadgetPressed = true;
    if (this.pending.has('swap')) intent.swapPressed = true;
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
