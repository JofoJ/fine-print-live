// Doors, chests, stairs, and shrine triggers. Pure simulation logic: colliders
// and events only, so the view layer and tests can inspect plain state.

function clampStep(dt) {
  return Math.max(0, Math.min(Number.isFinite(dt) ? dt : 0, 0.1));
}

export class InteractableSystem {
  constructor({ dungeon, collision, events, plans }) {
    this.dungeon = dungeon;
    this.collision = collision;
    this.events = events;
    this.fixture = !dungeon;
    this.doors = [];
    this.chests = [];
    this.stairs = null;
    this.shrine = null;
    this.eventCounts = {};
    this.lastEvent = null;

    if (!dungeon) return;

    const lockedDoor = dungeon.doors.find((door) => door.roomId === dungeon.exitRoomId) ?? null;
    for (const door of dungeon.doors) {
      const entity = {
        id: door.id,
        kind: 'door',
        corridorId: door.corridorId,
        roomId: door.roomId,
        side: door.side,
        x: door.x,
        z: door.z,
        orientation: door.orientation,
        width: door.width,
        locked: door === lockedDoor,
        state: door === lockedDoor ? 'locked' : 'closed',
        openProgress: 0,
        lockCooldown: 0,
        collider: null,
      };
      const halfX = door.orientation === 'vertical' ? 0.18 : door.width / 2;
      const halfZ = door.orientation === 'vertical' ? door.width / 2 : 0.18;
      entity.collider = collision.add({
        type: 'box',
        x: door.x,
        z: door.z,
        halfX,
        halfZ,
        tag: 'door',
      });
      this.doors.push(entity);
    }

    const planList = plans ? [...plans.values()] : [];
    let chestId = 0;
    for (const plan of planList) {
      for (const slot of plan.chestSlots) {
        const chest = {
          id: chestId,
          kind: 'chest',
          roomId: plan.roomId,
          x: slot.x,
          z: slot.z,
          rotation: slot.rotation ?? 0,
          opened: false,
          state: 'closed',
          openProgress: 0,
          collider: null,
        };
        chestId += 1;
        chest.collider = collision.add({
          type: 'circle',
          x: chest.x,
          z: chest.z,
          radius: 0.55,
          tag: 'chest',
        });
        this.chests.push(chest);
      }
    }

    const exitPlan = planList.find((plan) => plan.roomId === dungeon.exitRoomId);
    if (exitPlan?.stairsSlot) {
      this.stairs = {
        kind: 'stairs',
        x: exitPlan.stairsSlot.x,
        z: exitPlan.stairsSlot.z,
        radius: 1.0,
        inside: false,
        triggeredCount: 0,
      };
    }
    if (exitPlan?.shrineSlot) {
      this.shrine = {
        kind: 'shrine',
        x: exitPlan.shrineSlot.x,
        z: exitPlan.shrineSlot.z,
        radius: 1.35,
        inside: false,
        interactCount: 0,
        collider: null,
      };
      this.shrine.collider = collision.add({
        type: 'circle',
        x: this.shrine.x,
        z: this.shrine.z,
        radius: 0.5,
        tag: 'shrine',
      });
    }
  }

  #emit(type, payload = {}) {
    this.eventCounts[type] = (this.eventCounts[type] ?? 0) + 1;
    this.lastEvent = { type, ...payload };
    this.events?.emit(type, payload);
  }

  #removeBlocker(entity) {
    if (entity?.collider) {
      this.collision.remove(entity.collider);
      entity.collider = null;
    }
  }

  /** Test/audit helper: open and unlock every door immediately. */
  openAllDoors() {
    for (const door of this.doors) {
      if (door.state === 'closed' || door.state === 'locked' || door.state === 'opening') {
        door.locked = false;
        door.state = 'open';
        door.openProgress = 1;
        this.#removeBlocker(door);
      }
    }
    return this.getInfo();
  }

  update(dt, hero, intent = {}, { hasKey = false } = {}) {
    if (this.fixture) return this.getInfo();
    const step = clampStep(dt);
    const interactPressed = Boolean(intent?.interactPressed);

    for (const door of this.doors) {
      if (door.state === 'closed' || door.state === 'locked') {
        const distance = Math.hypot(hero.x - door.x, hero.z - door.z);
        const interact = interactPressed && distance < 2.2;
        const proximity = distance < (door.locked ? 1.5 : 1.35);
        if (interact || proximity) {
          if (door.locked) {
            if (hasKey) {
              door.locked = false;
              door.state = 'opening';
              this.#removeBlocker(door);
              this.#emit('doorUnlocked', { doorId: door.id, roomId: door.roomId, x: door.x, z: door.z });
            } else if (interact || door.lockCooldown <= 0) {
              door.lockCooldown = 2;
              this.#emit('doorLocked', { doorId: door.id, roomId: door.roomId, x: door.x, z: door.z });
            }
          } else {
            door.state = 'opening';
            this.#removeBlocker(door);
            this.#emit('doorOpened', { doorId: door.id, roomId: door.roomId, x: door.x, z: door.z });
          }
        }
      } else if (door.state === 'opening') {
        door.openProgress = Math.min(1, door.openProgress + step / 0.35);
        if (door.openProgress >= 1) door.state = 'open';
      }
      if (door.lockCooldown > 0) door.lockCooldown = Math.max(0, door.lockCooldown - step);
    }

    for (const chest of this.chests) {
      if (!chest.opened) {
        const distance = Math.hypot(hero.x - chest.x, hero.z - chest.z);
        if (interactPressed && distance < 1.7) {
          chest.opened = true;
          chest.state = 'opening';
          this.#removeBlocker(chest);
          this.#emit('chestOpened', { chestId: chest.id, roomId: chest.roomId, x: chest.x, z: chest.z });
        }
      } else if (chest.state === 'opening') {
        chest.openProgress = Math.min(1, chest.openProgress + step / 0.32);
        if (chest.openProgress >= 1) chest.state = 'open';
      }
    }

    if (this.stairs) {
      const inside = Math.hypot(hero.x - this.stairs.x, hero.z - this.stairs.z) < this.stairs.radius;
      if (inside && !this.stairs.inside) {
        this.stairs.inside = true;
        this.stairs.triggeredCount += 1;
        this.#emit('stairsReached', { x: this.stairs.x, z: this.stairs.z });
      } else if (!inside) {
        this.stairs.inside = false;
      }
    }

    if (this.shrine) {
      const distance = Math.hypot(hero.x - this.shrine.x, hero.z - this.shrine.z);
      const inside = distance < this.shrine.radius;
      if (inside && !this.shrine.inside) {
        this.shrine.inside = true;
        this.#emit('shrineReached', { x: this.shrine.x, z: this.shrine.z });
      } else if (!inside) {
        this.shrine.inside = false;
      }
      if (interactPressed && distance < 1.9) {
        this.shrine.interactCount += 1;
        this.#emit('shrineInteract', {
          x: this.shrine.x,
          z: this.shrine.z,
          preferredUpgrade: intent?.preferredUpgrade ?? null,
        });
      }
    }

    return this.getInfo();
  }

  getInfo() {
    return {
      fixture: this.fixture,
      doors: this.doors.map((door) => ({
        id: door.id,
        roomId: door.roomId,
        corridorId: door.corridorId,
        side: door.side,
        x: door.x,
        z: door.z,
        orientation: door.orientation,
        width: door.width,
        locked: door.locked,
        state: door.state,
        openProgress: Number(door.openProgress.toFixed(4)),
        blocking: Boolean(door.collider),
      })),
      chests: this.chests.map((chest) => ({
        id: chest.id,
        roomId: chest.roomId,
        x: chest.x,
        z: chest.z,
        opened: chest.opened,
        state: chest.state,
        openProgress: Number(chest.openProgress.toFixed(4)),
        blocking: Boolean(chest.collider),
      })),
      stairs: this.stairs ? {
        x: this.stairs.x,
        z: this.stairs.z,
        radius: this.stairs.radius,
        inside: this.stairs.inside,
        triggeredCount: this.stairs.triggeredCount,
      } : null,
      shrine: this.shrine ? {
        x: this.shrine.x,
        z: this.shrine.z,
        radius: this.shrine.radius,
        inside: this.shrine.inside,
        interactCount: this.shrine.interactCount,
      } : null,
      eventCounts: { ...this.eventCounts },
      lastEvent: this.lastEvent ? { ...this.lastEvent } : null,
    };
  }
}
