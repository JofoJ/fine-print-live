// Human controls. Keyboard, pointer/touch, and gamepad events write the same
// Intent shape the bot and contestant bodies use. While the bot is playing, the
// first event only takes control from it; control goes back to the bot after a
// few idle seconds. With the bot off there is no hand-over in either direction.

import { clearIntent, normalizeMove } from '../core/intent.js';

export const INPUT_CONFIG = Object.freeze({
  idleReturnSeconds: 4,
  deadzone: 0.28,
  pointerDeadzone: 8,
  pointerRadius: 52,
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
  Space: 'attack',
  ShiftLeft: 'dodge',
  ShiftRight: 'dodge',
  KeyQ: 'restorative',
  KeyE: 'interact',
  Digit1: 'skill1',
  Digit2: 'skill2',
  Digit3: 'skill3',
  Digit4: 'skill4',
  Digit5: 'gadget',
});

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
  constructor({ game, ai = null, windowTarget = null, navigatorTarget = null, onGesture = null, botEnabled = () => false } = {}) {
    if (!game) throw new Error('InputController requires a game');
    this.game = game;
    this.ai = ai;
    this.windowTarget = windowTarget ?? (typeof window !== 'undefined' ? window : null);
    this.navigatorTarget = navigatorTarget ?? (typeof navigator !== 'undefined' ? navigator : null);
    this.onGesture = onGesture;
    this.botEnabled = botEnabled;

    this.keys = new Set();
    this.pending = new Set(); // actions pressed since the last step
    this.pointer = { active: false, id: null, startX: 0, startY: 0, moveX: 0, moveZ: 0 };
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
    this._onPointerMove = (event) => this.#handlePointerMove(event);
    this._onPointerUp = (event) => this.#handlePointerUp(event);
    this._onTouchStart = (event) => this.#handleTouchStart(event);

    this.#listen('keydown', this._onKeyDown, { passive: false });
    this.#listen('keyup', this._onKeyUp, { passive: false });
    this.#listen('blur', this._onBlur);
    this.#listen('pointerdown', this._onPointerDown, { capture: true, passive: false });
    this.#listen('pointermove', this._onPointerMove, { passive: true });
    this.#listen('pointerup', this._onPointerUp, { passive: true });
    this.#listen('pointercancel', this._onPointerUp, { passive: true });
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
    this.pending.clear();
    this.pointer.active = false;
    this.pointer.id = null;
    this.pointer.moveX = 0;
    this.pointer.moveZ = 0;
  }

  #gesture(source) {
    this.gestureCount += 1;
    this.game.events?.emit('userGesture', { source });
    this.onGesture?.(source, this.game);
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
    if (!this.#canPlay()) return;
    this.#gesture('keyboard');
    if (this.game.mode === 'attract') {
      // Consume the triggering key entirely: no move, attack, dodge, or item.
      this.takeOver('keyboard');
      return;
    }
    if (this.game.mode !== 'player') return;
    this.game.controlIdleSeconds = 0;
    if (event.repeat) return;
    if (move) this.keys.add(code);
    if (action) this.pending.add(action);
  }

  #handleKeyUp(event) {
    const code = event?.code;
    if (KEY_MOVES[code] || ACTION_KEYS[code]) event.preventDefault?.();
    this.keys.delete(code);
  }

  #handlePointerDown(event) {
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
    if (event?.pointerType === 'touch') event.preventDefault?.();
    this.pointer.active = true;
    this.pointer.id = event?.pointerId ?? 'pointer';
    this.pointer.startX = Number(event?.clientX) || 0;
    this.pointer.startY = Number(event?.clientY) || 0;
    this.pointer.moveX = 0;
    this.pointer.moveZ = 0;
  }

  #handlePointerMove(event) {
    if (this.game.mode !== 'player' || !this.pointer.active) return;
    if (event?.pointerId !== undefined && this.pointer.id !== undefined
      && event.pointerId !== this.pointer.id) return;
    const dx = (Number(event?.clientX) || 0) - this.pointer.startX;
    const dy = (Number(event?.clientY) || 0) - this.pointer.startY;
    const distance = Math.hypot(dx, dy);
    if (distance < INPUT_CONFIG.pointerDeadzone) {
      this.pointer.moveX = 0;
      this.pointer.moveZ = 0;
      return;
    }
    const scale = Math.min(1, distance / INPUT_CONFIG.pointerRadius);
    const sx = (dx / distance) * scale;
    const sy = (dy / distance) * scale;
    // Convert screen drag (right/down) into the isometric ground plane.
    this.pointer.moveX = (sx + sy) / Math.SQRT2;
    this.pointer.moveZ = (-sx + sy) / Math.SQRT2;
    this.game.controlIdleSeconds = 0;
  }

  #handlePointerUp(event) {
    if (this.pointer.active && (event?.pointerId === undefined
      || this.pointer.id === undefined
      || event.pointerId === this.pointer.id)) {
      this.pointer.active = false;
      this.pointer.id = null;
      this.pointer.moveX = 0;
      this.pointer.moveZ = 0;
    }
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
    if (game.gameState === 'results') {
      this.#updateResults();
      return;
    }
    if (game.gameState !== 'playing') {
      this.#clearTransient();
      return;
    }
    const pad = this.#readGamepad();
    const padState = this.#gamepadState(pad);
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
    for (const code of this.keys) {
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
    if (this.pointer.active) {
      moveX += this.pointer.moveX;
      moveZ += this.pointer.moveZ;
    }
    const move = normalizeMove(moveX, moveZ);

    const activeInput = this.keys.size > 0 || this.pointer.active
      || (usePad && padState.active);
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
    intent.moveX = move.x;
    intent.moveZ = move.z;
    if (this.pending.has('attack') || padEdges.attack) intent.attackPressed = true;
    if (this.pending.has('dodge') || padEdges.dodge) intent.dodgePressed = true;
    if (this.pending.has('restorative') || padEdges.restorative) intent.restorativePressed = true;
    if (this.pending.has('interact') || padEdges.interact) intent.interactPressed = true;
    for (let slot = 0; slot < intent.skillPressed.length; slot += 1) {
      if (this.pending.has(`skill${slot + 1}`)) intent.skillPressed[slot] = true;
    }
    if (this.pending.has('gadget')) intent.gadgetPressed = true;
    this.pending.clear();
  }

  getInfo() {
    return {
      mode: this.game?.mode ?? 'player',
      idleSeconds: Number((this.game?.controlIdleSeconds ?? 0).toFixed(4)),
      keys: [...this.keys],
      pointerActive: this.pointer.active,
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
