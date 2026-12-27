// The other contestants on the floor: their models, the name over each head, and a small
// bar for each under the HUD's own. Reads state and changes none.

import { isVanished } from '../game/encore.js';
import { ContestantRig } from './contestantRig.js';
import { requireIsHidden } from './hidden.js';
import { drawPixelText, pixelTextHeight, pixelTextWidth } from './pixelFont.js';

const NAME_COLOR = '#8fd0ff';
const LABEL_HEIGHT = 2;
const BAR_WIDTH = 60; // in the font's dots

export class PartnerView {
  constructor({ game, materials, scene, isHidden }) {
    this.isHidden = requireIsHidden(isHidden, 'PartnerView');
    this.game = game;
    this.materials = materials;
    this.scene = scene;
    this.rigs = new Map(); // contestant id -> { rig, seq }
  }

  get #others() {
    return this.game.contestants.filter(({ id }) => id !== this.game.localId);
  }

  /** The model of a contestant, or null. */
  rigOf(id) {
    return this.rigs.get(id)?.rig ?? null;
  }

  /** Once a tick, as the local model: a body that was not stepped holds its pose. */
  update(dt, time) {
    for (const contestant of this.#others) {
      const { id, body, look, sheet } = contestant;
      let view = this.rigs.get(id);
      if (!view) {
        view = { rig: new ContestantRig(this.materials, { look, race: sheet.race }), seq: null };
        this.rigs.set(id, view);
        this.scene.add(view.rig.group);
      }
      view.rig.group.visible = !this.isHidden(body) && !isVanished(contestant);
      view.rig.wear(contestant); // It changes with what they sign for and hold, and only then.
      if (view.seq === body.poseSeq) continue;
      view.seq = body.poseSeq;
      view.rig.group.position.set(body.x, 0, body.z);
      view.rig.update(dt, time, body.pose);
    }
    for (const [id, { rig }] of this.rigs) {
      if (this.game.contestants.some((contestant) => contestant.id === id)) continue;
      this.scene.remove(rig.group);
      rig.dispose();
      this.rigs.delete(id);
    }
  }

  /** The names, as the HUD's labels: { x, y, z, lines }. One with a status has its name under those. */
  addNames(labels) {
    for (const { body, name } of this.#others) {
      const line = { text: (name ?? 'PARTNER').toUpperCase(), color: NAME_COLOR };
      const label = labels.find(({ x, z }) => x === body.x && z === body.z);
      if (label) label.lines.unshift(line);
      else labels.push({ x: body.x, y: LABEL_HEIGHT, z: body.z, lines: [line] });
    }
    return labels;
  }

  /** Name, level and Health of each, from the left at `top`. */
  drawBars(ctx, { left, top, scale }) {
    this.#others.forEach(({ name, body }, index) => {
      const y = top + index * (pixelTextHeight(scale) + 8 * scale);
      const width = BAR_WIDTH * scale;
      const text = `${name ?? 'PARTNER'} ${body.alive ? `LV ${body.level}` : 'DOWN'}`;
      ctx.fillStyle = 'rgba(8,10,16,0.52)';
      ctx.fillRect(left - 2 * scale, y - 2 * scale, Math.max(width, pixelTextWidth(text, scale)) + 4 * scale, pixelTextHeight(scale) + 8 * scale);
      drawPixelText(ctx, text, left, y, { scale, color: NAME_COLOR });
      const barY = y + pixelTextHeight(scale) + 2 * scale;
      ctx.fillStyle = '#2a1216';
      ctx.fillRect(left, barY, width, 3 * scale);
      ctx.fillStyle = '#c64b2e';
      ctx.fillRect(left, barY, Math.round(width * Math.max(0, body.hp / body.maxHp)), 3 * scale);
    });
  }

  getInfo() {
    return [...this.rigs].map(([id, { rig }]) => ({ id, x: rig.group.position.x, z: rig.group.position.z }));
  }
}
