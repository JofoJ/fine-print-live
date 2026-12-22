#!/usr/bin/env node
// Unattended attract-mode soak. Runs the built single-file game with no input
// for a simulated duration (fixed 60 Hz steps via window.__game.act('advance')),
// across one or more seeds, and asserts progress, stability, and clean console.

import { chromium } from 'playwright';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BUILT_FILE = path.join(ROOT, 'torchlight-depths.html');

function parseArgs(argv) {
  const options = {
    duration: 600,
    step: 0.25,
    seeds: ['soak'],
    json: false,
  };
  for (const arg of argv) {
    if (arg === '--json') options.json = true;
    else if (arg.startsWith('--duration=')) options.duration = Number(arg.split('=')[1]);
    else if (arg.startsWith('--step=')) options.step = Number(arg.split('=')[1]);
    else if (arg.startsWith('--seed=')) options.seeds = [arg.split('=')[1]];
    else if (arg.startsWith('--seeds=')) options.seeds = arg.split('=')[1].split(',').filter(Boolean);
  }
  if (!Number.isFinite(options.duration) || options.duration <= 0) throw new Error('Invalid --duration');
  if (!Number.isFinite(options.step) || options.step <= 0 || options.step > 1) throw new Error('Invalid --step');
  if (options.seeds.length === 0) throw new Error('No seeds supplied');
  return options;
}

async function runSeed(browser, seed, options) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  const warnings = [];
  const failedRequests = [];
  page.on('pageerror', (error) => errors.push(error.stack || error.message || String(error)));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
    else if (message.type() === 'warning') warnings.push(message.text());
  });
  page.on('requestfailed', (request) => failedRequests.push(`${request.url()} ${request.failure()?.errorText ?? ''}`));

  const url = `${pathToFileURL(BUILT_FILE).href}?seed=${encodeURIComponent(seed)}&ai=1`;
  await page.goto(url, { waitUntil: 'load' });
  const result = await page.evaluate(({ duration, step }) => {
    const g = window.__game;
    const T = () => g.telemetry();
    const initial = g.state();
    const initialTelemetry = T();
    const steps = Math.ceil(duration / step);
    let last = initial;
    let lastRunSeed = initial.runSeed;
    let deaths = 0;
    let restarts = 0;
    let maxDepth = initial.depth;
    let sawBoss = false;
    let sawBossKill = false;
    let bossNames = new Set();
    let maxEnemies = 0;
    let maxPickups = 0;
    let maxCombatTargets = 0;
    let maxDebris = 0;
    let maxProgressAge = 0;
    let maxStep = 0;
    let offFloor = 0;
    const floors = [];
    let floorStart = 0;
    let lastDepth = initial.depth;
    const goalsSeen = new Set();
    const beatsSeen = new Set();
    const roomsVisited = new Set();
    for (let i = 0; i < steps; i += 1) {
      g.act('advance', { seconds: step });
      const state = g.state();
      const t = T();
      const ai = t.ai;
      if (state.gameState === 'deathCard' && last.gameState !== 'deathCard') deaths += 1;
      if (state.runSeed !== lastRunSeed) {
        restarts += 1;
        lastRunSeed = state.runSeed;
      }
      if (state.runSeed === last.runSeed && state.depth === last.depth) {
        const moved = Math.hypot(state.hero.x - last.hero.x, state.hero.z - last.hero.z);
        if (moved > maxStep) maxStep = moved;
      }
      if (state.depth > lastDepth) {
        floors.push({ from: lastDepth, to: state.depth, duration: Number((state.time - floorStart).toFixed(2)) });
        floorStart = state.time;
        lastDepth = state.depth;
      }
      if (state.depth > maxDepth) maxDepth = state.depth;
      if (state.boss) {
        sawBoss = true;
        bossNames.add(state.boss.name);
      } else if (sawBoss) {
        sawBossKill = true;
        sawBoss = false;
      }
      if (state.gameState === 'playing' && state.runSeed === lastRunSeed) {
        const at = g.act('testWorldAt', { x: state.hero.x, z: state.hero.z }).result;
        if (!at.floor) offFloor += 1;
      }
      if (state.goal) goalsSeen.add(state.goal);
      for (const beat of Object.keys(state.beats ?? {})) beatsSeen.add(beat);
      for (const roomId of state.clearedRooms ?? []) roomsVisited.add(roomId);
      if (t.enemies.count > maxEnemies) maxEnemies = t.enemies.count;
      const pickups = t.pickups.coinCount + t.pickups.potionCount + (t.pickups.keyPresent ? 1 : 0);
      if (pickups > maxPickups) maxPickups = pickups;
      if (t.combat.targetCount > maxCombatTargets) maxCombatTargets = t.combat.targetCount;
      const debris = t.vfx.debris ? Object.values(t.vfx.debris).reduce((sum, value) => sum + (value?.active ?? value?.count ?? 0), 0) : 0;
      if (debris > maxDebris) maxDebris = debris;
      if (ai.maxProgressAge > maxProgressAge) maxProgressAge = ai.maxProgressAge;
      last = state;
    }
    const final = g.state();
    const t = T();
    return {
      seed: initial.runSeed,
      duration,
      initial: {
        depth: initial.depth,
        time: initial.time,
      },
      final: {
        time: final.time,
        depth: final.depth,
        gold: final.gold,
        slain: final.slain,
        hero: final.hero,
        gameState: final.gameState,
        mode: final.mode,
        goal: final.goal,
        hasKey: final.hasKey,
        beats: final.beats,
      },
      maxDepth,
      floors,
      deaths,
      restarts,
      sawBoss,
      sawBossKill,
      bossNames: [...bossNames],
      purchases: t.progression.purchases,
      levels: t.progression.levels,
      keysCollected: t.pickups.keysCollected,
      coinCount: t.pickups.coinCount,
      potionCount: t.pickups.potionCount,
      enemiesCount: t.enemies.count,
      aliveCount: t.enemies.aliveCount,
      maxEnemies,
      maxPickups,
      maxCombatTargets,
      maxDebris,
      maxProgressAge: Number(maxProgressAge.toFixed(3)),
      watchdogTriggers: t.ai.watchdogTriggers,
      stuckEvents: t.ai.stuckEvents,
      oscillationEvents: t.ai.oscillationEvents,
      dodgePresses: t.ai.dodgePresses,
      potionPresses: t.ai.potionPresses,
      trapAvoids: t.ai.trapAvoids,
      guardBrokenSeen: t.ai.guardBrokenSeen,
      maxStep: Number(maxStep.toFixed(3)),
      offFloor,
      goalsSeen: [...goalsSeen],
      beatsSeen: [...beatsSeen],
      roomsCleared: roomsVisited.size,
      render: t.render,
      listeners: t.listeners,
      warnings: [],
    };
  }, { duration: options.duration, step: options.step });
  await page.close();
  result.consoleErrors = errors;
  result.consoleWarnings = warnings;
  result.failedRequests = failedRequests;
  return result;
}

function evaluateResult(result, options) {
  const failures = [];
  if (result.consoleErrors.length > 0) failures.push(`console/page errors: ${result.consoleErrors.slice(0, 3).join(' | ')}`);
  if (result.failedRequests.length > 0) failures.push(`failed requests: ${result.failedRequests.slice(0, 3).join(' | ')}`);
  if (result.offFloor > 0) failures.push(`hero left the floor ${result.offFloor} times`);
  if (result.final.time < options.duration - 0.5) failures.push(`simulation ended early at ${result.final.time}s`);
  if (result.maxDepth < 2) failures.push(`only reached depth ${result.maxDepth}`);
  if (result.purchases < 1) failures.push('no shrine purchases');
  if (!result.sawBossKill) failures.push('no boss encountered and defeated');
  if (result.maxProgressAge >= 6.1) failures.push(`progress age peaked at ${result.maxProgressAge}s`);
  if (result.watchdogTriggers > 5) failures.push(`watchdog fired ${result.watchdogTriggers} times`);
  if (result.stuckEvents > 5) failures.push(`stuck events: ${result.stuckEvents}`);
  if (result.oscillationEvents > 10) failures.push(`oscillation events: ${result.oscillationEvents}`);
  if (result.maxEnemies > 80) failures.push(`enemy count grew to ${result.maxEnemies}`);
  if (result.maxPickups > 64) failures.push(`pickup count grew to ${result.maxPickups}`);
  if (result.maxCombatTargets > 90) failures.push(`combat target count grew to ${result.maxCombatTargets}`);
  if (result.final.gameState !== 'playing') failures.push(`ended in ${result.final.gameState}`);
  return failures;
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const browser = await chromium.launch();
  const results = [];
  let failed = false;
  try {
    for (const seed of options.seeds) {
      const result = await runSeed(browser, seed, options);
      const failures = evaluateResult(result, options);
      result.failures = failures;
      if (failures.length > 0) failed = true;
      results.push(result);
      if (!options.json) {
        console.log(`soak seed=${seed} duration=${options.duration}s depth=${result.final.depth} slain=${result.final.slain} purchases=${result.purchases} boss=${result.sawBossKill ? 'yes' : 'no'} deaths=${result.deaths} restarts=${result.restarts} watchdog=${result.watchdogTriggers} stuck=${result.stuckEvents} osc=${result.oscillationEvents} maxProgressAge=${result.maxProgressAge} enemiesMax=${result.maxEnemies} pickupsMax=${result.maxPickups} errors=${result.consoleErrors.length}`);
        if (failures.length > 0) console.log(`  FAIL: ${failures.join('; ')}`);
      }
    }
  } finally {
    await browser.close();
  }
  if (options.json) console.log(JSON.stringify(results, null, 2));
  process.exit(failed ? 1 : 0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
