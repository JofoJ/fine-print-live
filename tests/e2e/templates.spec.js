import { test, expect } from 'playwright/test';
import { assertClean, captureScreenshot, openFile } from './helpers.js';

test.describe('room templates and prop placement', () => {
  test('plans all room types with torches, props, and gameplay slots without blocking paths', async ({ page }) => {
    test.setTimeout(60_000);
    const diag = await openFile(page, { query: '?seed=template-a' });
    await page.waitForTimeout(600);

    const telemetry = await page.evaluate(() => {
      const game = window.__game;
      const t = game.telemetry();
      return { t, audit: game.act('testAuditFloor').result };
    });
    const { t, audit } = telemetry;
    const plans = t.world.roomPlans;
    expect(plans).toHaveLength(t.world.dungeon.rooms.length);

    const byTemplate = Object.fromEntries(plans.map((plan) => [plan.template, plan]));
    expect(Object.keys(byTemplate).sort()).toEqual(['cells', 'combat', 'key', 'stair', 'start']);

    for (const plan of plans) {
      expect(plan.torches).toBeGreaterThanOrEqual(2);
      expect(plan.torches).toBeLessThanOrEqual(4);
      expect(plan.spawnSlots).toBeGreaterThanOrEqual(4);
      expect(plan.props.banner ?? 0).toBeLessThanOrEqual(1);
    }

    expect(byTemplate.start.props.puddle).toBe(1);
    expect(byTemplate.cells.props.cell).toBe(1);
    expect(byTemplate.cells.chestSlots).toBe(1);
    expect(byTemplate.combat.props.pillar).toBeGreaterThanOrEqual(1);
    expect(byTemplate.combat.trapSlots).toBeGreaterThanOrEqual(1);
    expect(byTemplate.combat.chestSlots).toBe(1);
    expect(byTemplate.key.hasKeySlot).toBe(true);
    expect(byTemplate.key.props.cell).toBe(1);
    expect(byTemplate.stair.hasShrine).toBe(true);
    expect(byTemplate.stair.hasStairs).toBe(true);

    const propTypes = new Set(plans.flatMap((plan) => Object.keys(plan.props)));
    for (const type of ['pillar', 'crate', 'barrel', 'cell', 'banner', 'cobweb', 'bones', 'puddle', 'rubble']) {
      expect(propTypes.has(type), `missing prop type ${type}`).toBe(true);
    }

    expect(t.room.staticMeshes).toBeLessThanOrEqual(16);
    expect(t.room.staticTriangles).toBeGreaterThan(9000);
    expect(t.room.colliders).toBeGreaterThan(t.world.dungeon.wallCount);
    expect(t.lighting.activePointLights).toBeGreaterThanOrEqual(3);
    expect(audit.allReachable).toBe(true);

    assertClean(diag);
  });

  test('lights and frames distinct start, cell block, key, and stair rooms', async ({ page }) => {
    test.setTimeout(60_000);
    const diag = await openFile(page, { query: '?seed=template-a' });
    await page.waitForTimeout(500);

    const plans = await page.evaluate(() => window.__game.telemetry().world.roomPlans);
    const dungeon = await page.evaluate(() => window.__game.telemetry().world.dungeon);
    for (const template of ['start', 'cells', 'key', 'stair']) {
      const plan = plans.find((candidate) => candidate.template === template);
      const room = dungeon.rooms.find((candidate) => candidate.id === plan.roomId);
      await page.evaluate(({ x, z }) => window.__game.act('testPlaceHero', { x, z, facing: 0.4 }), {
        x: room.cx,
        z: room.cz,
      });
      await page.waitForTimeout(420);
      const telemetry = await page.evaluate(() => window.__game.telemetry());
      expect(telemetry.world.currentRoom).toBe(room.id);
      expect(telemetry.lighting.activeRooms[0]).toBe(room.id);
      expect(telemetry.lighting.activeFlames).toBeGreaterThanOrEqual(2);
      expect(telemetry.lighting.coldLights).toBeGreaterThanOrEqual(plan.coldAccent ? 1 : 0);
      await captureScreenshot(page, `template-${template}-1280x720.png`);
    }

    assertClean(diag);
  });
});
