// Human controls. Keyboard, pointer/touch, and gamepad events write the same
// Intent shape the bot and contestant bodies use. While the bot is playing, the
// first event only takes control from it; control goes back to the bot after a
// few idle seconds. With the bot off there is no hand-over in either direction.

import { clearIntent, normalizeMove } from '../core/intent.js';
import { actionOf } from './keys.js';
import { PAD_ARROWS, PAD_BUTTONS, PAD_SEASON, buttonsDown, readPad, stick } from './pad.js';

export const INPUT_CONFIG = Object.freeze({
  idleReturnSeconds: 4,
  deadzone: 0.28,
});

/** Which way each action walks: up the screen is into both axes. */
const MOVES = Object.freeze({ up: [-1, -1], down: [1, 1], left: [-1, 1], right: [1, -1] });

/** What a press writes on the Intent. The other actions that have a key are the shell's. */
const PRESSES = Object.freeze(['attack', 'dodge', 'restorative', 'interact', 'skill1', 'skill2', 'skill3', 'skill4', 'gadget', 'swap', 'encore']);

/** While somebody waits for an answer, these are the answers, and press no skill. */
const ANSWERS = Object.freeze(['skill1', 'skill2', 'skill3']);

export class InputController {
  constructor({
    game, ai = null, windowTarget = null, navigatorTarget = null, onGesture = null, botEnabled = () => false,
    aimAt = () => null, isPaused = () => false, questionFor = () => null, isFighting = () => false,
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

    this.isFighting = isFighting; // whether the local contestant is in a live room
    this.questionFor = questionFor; // what the local contestant is being asked: InteractableSystem.questionFor

    this.keys = new Set();
    this.attacking = new Set(); // the attack keys and buttons that are down: each keeps swinging
    this.tapped = new Set(); // move keys pressed since the last step: one already up again still turns them
    this.pending = new Set(); // actions pressed since the last step
    this.commands = []; // queued by the panels, one to a step
    this.leaving = false; // the player has said that they leave, since the last step
    this.aiming = null; // what has the controls in place of the contestant, while a lob is aimed
    this.pointer = null; // last seen screen position, { x, y }
    this.aimStale = false; // the pad was used since the pointer last moved
    this.padWas = []; // the actions whose buttons were down on the pad at the last step
    this.gamepadSuppressed = false; // the pad does nothing until everything on it is let go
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

  /**
   * Give the controls to `aim` until this is called with null: move(way, seconds) for the walking keys and the
   * stick, at({ x, z }) for the mouse, throw() for attack, interact and a click on the floor, back() for dodge.
   * What is held at the end of it does nothing until it is pressed again.
   */
  aimWith(aim) {
    if (!aim && !this.aiming) return;
    this.aiming = aim;
    this.#clearTransient();
    this.yieldPad();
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
    const bound = actionOf(code);
    const move = MOVES[bound];
    const action = PRESSES.includes(bound) ? bound : null;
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
    if (ANSWERS.includes(action) && !event.repeat && !this.isPaused() && this.answer(ANSWERS.indexOf(action))) return;
    if (action && !event.repeat && !this.isPaused()) this.pending.add(action);
  }

  #handleKeyUp(event) {
    const code = event?.code;
    const bound = actionOf(code);
    if (MOVES[bound] || PRESSES.includes(bound)) event.preventDefault?.();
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
    if (this.aiming) {
      const point = this.aimAt(event.clientX, event.clientY);
      if (point) {
        this.aiming.at(point);
        this.aiming.throw();
        return;
      }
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
    const point = this.aiming && this.pointer && this.aimAt(this.pointer.x, this.pointer.y);
    if (point) this.aiming.at(point);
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

  /** The pad is at a menu: whatever is down on it now is no use here until it is let go. */
  yieldPad() {
    this.gamepadSuppressed = true;
  }

  /** What the pad says: { active, moveX, moveZ, down }, where `down` has the actions whose buttons are held. */
  #gamepadState(pad) {
    if (!pad) return { active: false, moveX: 0, moveZ: 0, down: [] };
    let { x, y } = stick(pad, 0);
    const far = Math.hypot(x, y);
    if (far < INPUT_CONFIG.deadzone) [x, y] = [0, 0];
    else if (far > 1) [x, y] = [x / far, y / far];
    const pressed = buttonsDown(pad);
    const active = pressed.size > 0 || far >= INPUT_CONFIG.deadzone;
    const { season } = this.game; // In one the arrows are for the belt.
    const arrow = (way) => Number(!season && pressed.has(PAD_ARROWS[way]));
    x += arrow('right') - arrow('left');
    y += arrow('down') - arrow('up');
    const move = normalizeMove((x + y) / Math.SQRT2, (-x + y) / Math.SQRT2);
    return { active, moveX: move.x, moveZ: move.z, down: PRESSES.filter((action) => pressed.has(PAD_BUTTONS[action]) || (season && pressed.has(PAD_SEASON[action]))) };
  }

  /** On the results card only a fresh interact press gets through. */
  #updateResults() {
    const { down } = this.#gamepadState(readPad(this.navigatorTarget));
    // In a season its buttons are all a pad presses: see padMenu.js.
    const padInteract = !this.game.season && down.includes('interact') && !this.padWas.includes('interact');
    this.padWas = down;
    const intent = this.game.local()?.intent;
    if (intent && (this.pending.has('interact') || padInteract)) intent.interactPressed = true;
    if (intent && this.game.season) intent.command = this.commands.shift() ?? null; // What comes back next run is picked there.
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
    const pad = readPad(this.navigatorTarget);
    const padState = this.#gamepadState(pad);
    if (padState.active) this.aimStale = true;
    if (game.mode === 'attract') {
      this.#clearTransient();
      if (padState.active) {
        this.#gesture('gamepad');
        this.takeOver('gamepad');
        this.gamepadSuppressed = true;
        this.padWas = padState.down;
      }
      return;
    }
    if (game.mode !== 'player') return;

    if (this.gamepadSuppressed && !padState.active) {
      this.gamepadSuppressed = false;
      this.padWas = [];
    }
    const usePad = pad && !this.gamepadSuppressed;
    if (usePad) {
      // In a season's fight there is nothing to interact with, and that button is the Encore's.
      const encore = Boolean(game.season) && this.isFighting();
      for (const action of padState.down) {
        if (this.padWas.includes(action)) continue;
        if (!game.audioEnabled) this.#gesture('gamepad');
        if (!ANSWERS.includes(action) || !this.answer(ANSWERS.indexOf(action))) this.pending.add(action === 'interact' && encore ? 'encore' : action);
      }
      this.padWas = padState.down;
    } else if (!pad) this.padWas = [];

    let moveX = 0;
    let moveZ = 0;
    for (const code of new Set([...this.keys, ...this.tapped])) {
      const vector = MOVES[actionOf(code)];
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
    if (this.aiming) {
      [intent.moveX, intent.moveZ] = [0, 0];
      this.#aim(move, dt);
      return;
    }
    intent.moveX = move.x;
    intent.moveZ = move.z;
    this.#writeAim(intent);
    if (this.pending.has('attack') || this.attacking.size > 0 || (usePad && padState.down.includes('attack'))) {
      intent.attackPressed = true;
    }
    if (this.pending.has('dodge')) intent.dodgePressed = true;
    if (this.pending.has('restorative')) intent.restorativePressed = true;
    if (this.pending.has('interact')) intent.interactPressed = true;
    for (let slot = 0; slot < intent.skillPressed.length; slot += 1) {
      if (this.pending.has(`skill${slot + 1}`)) intent.skillPressed[slot] = true;
    }
    if (this.pending.has('gadget')) intent.gadgetPressed = true;
    if (this.pending.has('swap') && !game.season) intent.swapPressed = true; // There is no second bar in a season.
    if (this.pending.has('encore')) intent.encorePressed = true;
    this.pending.clear();
  }

  /** The contestant stands still, and what is pressed goes to what is aimed. */
  #aim(way, dt) {
    const { aiming, pending } = this;
    const [back, thrown] = [pending.has('dodge'), pending.has('attack') || pending.has('interact')];
    pending.clear();
    this.attacking.clear();
    aiming.move(way, dt);
    if (back) aiming.back();
    else if (thrown) aiming.throw();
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
