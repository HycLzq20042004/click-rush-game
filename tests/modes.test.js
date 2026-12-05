const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const config = require("../js/config.js");
const { createStorageAdapter } = require("../js/storage.js");
const { createInitialState } = require("../js/state.js");
const { createHuntingMode } = require("../js/modes/hunting.js");
const { createFarmMode } = require("../js/modes/farm.js");
const { createPkMode } = require("../js/modes/pk.js");

function createStubEnv() {
  global.cancelAnimationFrame = () => {};
  const map = new Map();
  const storage = createStorageAdapter({
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  });
  const stateApi = createInitialState();
  const events = { sounds: [], toasts: [], achievements: [], huntingResults: null, farmResults: null };

  const audio = {
    playSound: (type) => events.sounds.push(type),
    startMusic: () => {},
    stopMusic: () => {},
  };

  const ui = {
    getPlayerName: () => "Tester",
    getRoomInputValue: () => "TEST",
    setRoomInputValue: () => {},
    setMode: mode => { stateApi.game.selectedMode = mode; },
    enterPlayView: () => {},
    updateHud: () => {},
    renderFlockPanel: () => {},
    renderFarmPanel: () => {},
    renderOpponent: () => {},
    renderLeaderboard: () => {},
    showFlockDamage: () => {},
    clearFlockDamageText: () => {},
    showToast: (msg) => events.toasts.push(msg),
    setPkStatus: () => {},
    setReadyButtonLabel: () => {},
    unlockAchievement: (id) => events.achievements.push(id),
    checkRunAchievements: () => {},
    claimCompletedTasks: () => 0,
    showHuntingResults: (rank, reason) => {
      events.huntingResults = { rank, reason };
    },
    showFarmResults: (reason) => {
      events.farmResults = { reason };
    },
    showPkResults: () => {},
    backToMenu: () => {},
  };

  const pkProxy = { sendLobbyState: () => {} };
  const stopAllModes = () => {
    stateApi.game.running = false;
    stateApi.game.paused = false;
    stateApi.game.activeMode = "idle";
    stateApi.resetFarm();
    stateApi.resetPkMatch();
    stateApi.resetSharedEffects();
  };
  const startLoop = () => {};

  const hunting = createHuntingMode({
    stateApi, storage, audio, ui, pkApi: pkProxy, stopAllModes, startLoop,
  });
  const farm = createFarmMode({
    stateApi, storage, audio, ui, huntingApi: hunting, stopAllModes, startLoop,
  });
  const pk = createPkMode({
    stateApi, storage, audio, ui, huntingApi: hunting, stopAllModes, startLoop,
  });

  return { stateApi, storage, events, hunting, farm, pk };
}

test("hunting lifecycle: manual reload, floating texts, transition pause, quit keeps loot unranked", () => {
  const { stateApi, storage, events, hunting } = createStubEnv();
  const { game } = stateApi;
  game.maxAmmo = 4;
  game.weaponDamage = 2;

  hunting.startHunting();
  assert.equal(game.activeMode, "hunting");
  assert.equal(game.ammo, 4);

  // Place a guaranteed golden bird at (200, 150) and shoot it
  game.birds = [
    { id: "b1", x: 200, y: 150, startY: 150, radius: 22, direction: 1, speed: 1, phase: 0, flap: 0, type: "golden", color: "#f2b84b", hp: 2, maxHp: 2, hitFlash: 0 },
    { id: "b2", x: 500, y: 150, startY: 150, radius: 22, direction: 1, speed: 1, phase: 0, flap: 0, type: "normal", color: "#3282d8", hp: 1, maxHp: 1, hitFlash: 0 },
  ];
  hunting.clickHunting(200, 150);
  assert.equal(game.birds.length, 1);
  assert.equal(game.lootEarnedThisRun.golden_bird, 1);
  assert.equal(game.ammo, 3);
  assert.ok(game.floatingTexts.some((t) => t.text.startsWith("★ +")));

  // Manual reload works when ammo < maxAmmo
  assert.equal(hunting.manualReload(), true);
  assert.equal(game.reloading, true);
  assert.equal(hunting.manualReload(), false, "ignores duplicate reload while reloading");

  // Finish reload with dt
  hunting.updateHunting(1.0);
  assert.equal(game.reloading, false);
  assert.equal(game.ammo, 4);

  // Clear last bird -> enters flock transition; timer must pause during transition
  hunting.clickHunting(game.birds[0].x, game.birds[0].y);
  assert.ok(game.transition !== null);
  assert.ok(events.achievements.includes("perfect-flock"));
  const playTimeBeforeTransition = game.playTimeSec;
  hunting.updateHunting(0.5);
  assert.equal(game.playTimeSec, playTimeBeforeTransition, "transition must not eat into playTimeSec");

  // Quit early: keeps golden_bird loot in Hunting Bag, does NOT pollute leaderboard
  hunting.quitHunting();
  assert.equal(events.huntingResults.reason, "quit");
  assert.equal(events.huntingResults.rank, 0);
  assert.equal(storage.getHuntingBag().golden_bird, 1);
  assert.equal(storage.allHuntEntries().length, 0);
});

test("farm lifecycle: bird click priority over empty plot, dead crop replant, safe retargeting, harvest", () => {
  const { stateApi, storage, farm } = createStubEnv();
  const { farm: farmState } = stateApi;

  farm.startFarmDefense();
  const rects = farm.farmPlotRects();
  const plot0 = rects[0];
  const plot1 = rects[1];

  // Bird hovering directly over empty plot 0: clicking must shoot bird, NOT plant carrot
  farmState.birds.push({
    id: "fb-1",
    x: plot0.x + plot0.width / 2,
    y: plot0.y + plot0.height / 2,
    targetX: plot0.x + plot0.width / 2,
    targetY: plot0.y + plot0.height / 2,
    targetPlotId: plot0.plot.id,
    targetCropId: null,
    hp: 1,
    maxHp: 1,
    damage: 1,
    speed: 1.5,
    radius: 18,
    direction: 1,
    flap: 0,
    color: "#64748b",
    hitFlash: 0,
  });
  farm.clickFarm(plot0.x + plot0.width / 2, plot0.y + plot0.height / 2);
  assert.equal(farmState.birdsDefeated, 1);
  assert.equal(plot0.plot.crop, null, "bird click took priority over planting");

  // Plant on empty plot 0 and plot 1
  farm.clickFarm(plot0.x + plot0.width / 2, plot0.y + plot0.height / 2);
  farm.clickFarm(plot1.x + plot1.width / 2, plot1.y + plot1.height / 2);
  assert.equal(plot0.plot.crop.status, "growing");
  const originalCropId = plot0.plot.crop.id;

  // Damage plot 0 to death -> dead crop -> clicking plot 0 clears & replants
  farm.damageCrop(plot0.plot, originalCropId);
  assert.equal(plot0.plot.crop.status, "destroyed");
  assert.equal(farmState.lostCrops, 1);
  farm.clickFarm(plot0.x + 30, plot0.y + 30);
  assert.equal(plot0.plot.crop, null);

  farm.clickFarm(plot0.x + plot0.width / 2, plot0.y + plot0.height / 2);
  assert.equal(plot0.plot.crop.status, "growing");
  assert.notEqual(plot0.plot.crop.id, originalCropId);

  // Stale attack referencing old dead crop ID must NOT damage newly replanted carrot
  farm.damageCrop(plot0.plot, originalCropId, 2);
  assert.equal(plot0.plot.crop.status, "growing");
  assert.equal("hp" in plot0.plot.crop, false);

  // Advance through the configured growing cycle: ripe crops stay in their beds until clicked
  for(const bed of [plot0,plot1]) bed.plot.crop.ripeAt=Date.now();
  farm.updateFarm(.05);
  assert.equal(farmState.harvestedCarrot, 0);
  for (const r of [plot0, plot1]) farm.clickFarm(r.x + 30, r.y + 30);
  assert.equal(farmState.harvestedCarrot, 2);
  farm.quitFarm();
  assert.equal(storage.getHuntingBag().carrot, 8);
});

test("pk local adjudication: deterministic matchSeed, 0 ms local scoring, and Frenzy 2x", () => {
  const { createSeededRandom } = require("../js/modes/pk.js");
  const r1 = createSeededRandom(424242);
  const r2 = createSeededRandom(424242);
  assert.deepEqual(
    Array.from({ length: 8 }, () => r1()),
    Array.from({ length: 8 }, () => r2()),
    "identical matchSeed generates identical bird spawn sequences on both devices",
  );

  const { stateApi, pk: pkApi } = createStubEnv();
  const { pk } = stateApi;
  pk.connected = true;
  pk.roomCode = "ROOM1";
  pk.clientId = "bbb-guest";
  pk.opponent = { clientId: "aaa-host", name: "Host" };
  pk.role = "player2";
  pk.match.active = true;
  pk.match.phase = "playing";
  pk.match.frenzy = true;
  pk.match.birds = [
    { id: "bird-gold", x: 100, y: 100, radius: 20, direction: 1, type: "golden", hp: 1, maxHp: 1, scoreValue: 5, alive: true, color: "#f2b84b" },
    { id: "bird-protected", x: 200, y: 100, radius: 18, direction: 1, type: "protected", hp: 1, maxHp: 1, scoreValue: -3, alive: true, color: "#172033" },
  ];

  // Guest scores golden bird immediately (0 ms local adjudication) with Frenzy 2x -> +10
  pkApi.clickPkTarget(100, 100);
  assert.equal(pk.match.scores.player2, 10);
  assert.equal(pk.match.earnings, 8);
  assert.equal(pk.match.scoreDirty, true);

  // Protected bird applies Frenzy 2x penalty (-6) immediately and resets combo
  pkApi.clickPkTarget(200, 100);
  assert.equal(pk.match.scores.player2, 4);
  assert.equal(stateApi.game.combo, 0);
});

test("pk score packet validation rejects NaN, negative kills, out-of-order seq, and impossible score jumps", () => {
  const { validateScorePacket } = require("../js/modes/pk.js");
  const prev = { seq: 3, s: 5, n: 2, g: 1, b: 1 };
  // Valid normal + golden gain during Frenzy (+12)
  const ok = validateScorePacket({ seq: 4, s: 17, c: 4, f: 1, n: 3, g: 2, b: 1, t: 8 }, prev);
  assert.ok(ok);
  assert.equal(ok.s, 17);

  // Reject stale seq, NaN, negative counts, backwards kills, and impossible score spike
  for (const bad of [
    { seq: 3, s: 5, c: 0, f: 0, n: 2, g: 1, b: 1, t: 10 },
    { seq: 5, s: NaN, c: 0, f: 0, n: 2, g: 1, b: 1, t: 10 },
    { seq: 5, s: 5, c: -1, f: 0, n: 2, g: 1, b: 1, t: 10 },
    { seq: 5, s: 5, c: 0, f: 0, n: 1, g: 1, b: 1, t: 10 },
    { seq: 5, s: 500, c: 5, f: 1, n: 3, g: 1, b: 1, t: 10 },
    { seq: 5, s: -999, c: 0, f: 1, n: 2, g: 1, b: 2, t: 10 },
  ]) {
    assert.equal(validateScorePacket(bad, prev), null);
  }
});

test("pk shared flock: identical wave birdIds, zero-teleport motion, bidirectional birdId sync, conflict resolution, and host pk-wave", () => {
  const { createWaveBirds, stepPkBird } = require("../js/modes/pk.js");
  const w1a = createWaveBirds(777777, 1, false);
  const w1b = createWaveBirds(777777, 1, false);
  assert.deepEqual(
    w1a.map((b) => [b.id, b.type, b.x, b.startY, b.hp, b.speed]),
    w1b.map((b) => [b.id, b.type, b.x, b.startY, b.hp, b.speed]),
    "shared wave generates identical birdIds and trajectories on both devices",
  );

  // stepPkBird must never call Math.random() and must never teleport (>60px) across 600 frames including wall bounces
  const origRandom = Math.random;
  Math.random = () => { throw new Error("stepPkBird must not call Math.random()"); };
  let maxStep = 0;
  try {
    for (let f = 0; f < 600; f += 1) {
      const dt = f % 25 === 0 ? 0.05 : 1 / 60;
      for (let i = 0; i < w1a.length; i += 1) {
        const px = w1a[i].x, py = w1a[i].y;
        stepPkBird(w1a[i], dt);
        stepPkBird(w1b[i], dt);
        maxStep = Math.max(maxStep, Math.abs(w1a[i].x - px), Math.abs(w1a[i].y - py));
        assert.equal(w1a[i].x, w1b[i].x);
        assert.equal(w1a[i].y, w1b[i].y);
      }
    }
  } finally {
    Math.random = origRandom;
  }
  assert.ok(maxStep < 15, `expected smooth flight (<15px/frame), got maxStep=${maxStep}`);

  // Wire two in-memory environments (Host = player1, Guest = player2) with a mock channel
  const hostEnv = createStubEnv();
  const guestEnv = createStubEnv();
  const hostSent = [];
  const guestSent = [];
  function setupPeer(env, clientId, oppId, role, outbox) {
    env.stateApi.pk.connected = true;
    env.stateApi.pk.roomCode = "SHARED1";
    env.stateApi.pk.clientId = clientId;
    env.stateApi.pk.opponent = { clientId: oppId, name: role === "player1" ? "Guest" : "Host" };
    env.stateApi.pk.role = role;
    env.stateApi.pk.channel = { send: (msg) => outbox.push(msg) };
    env.pk.startPkMatch({ roundId: "r-1", matchSeed: 777777, duration: 60 });
  }
  setupPeer(hostEnv, "aaa-host", "bbb-guest", "player1", hostSent);
  setupPeer(guestEnv, "bbb-guest", "aaa-host", "player2", guestSent);
  hostSent.length = 0;
  guestSent.length = 0;

  assert.deepEqual(
    hostEnv.stateApi.pk.match.birds.map((b) => b.id),
    guestEnv.stateApi.pk.match.birds.map((b) => b.id),
  );

  // 1. Host kills w1-b0 -> Guest removes w1-b0 at local coordinates and updates Host live score; zero coordinate keys sent
  const b0 = hostEnv.stateApi.pk.match.birds[0];
  hostEnv.pk.clickPkTarget(b0.x, b0.y);
  const hostHit = hostSent.find((m) => m.event === "pk-hit");
  assert.ok(hostHit, "Host broadcasts lightweight pk-hit immediately");
  assert.equal(hostHit.payload.birdId, b0.id);
  for (const forbidden of ["x", "y", "vx", "vy", "birds"]) {
    assert.equal(Object.hasOwn(hostHit.payload, forbidden), false, `pk-hit must never carry ${forbidden}`);
  }
  const guestB0Before = guestEnv.stateApi.pk.match.birds.find((b) => b.id === b0.id);
  const savedGuestPos = [guestB0Before.x, guestB0Before.y];
  assert.equal(guestEnv.pk.applyRemotePkHit(hostHit.payload), true);
  assert.equal(guestB0Before.alive, false);
  assert.deepEqual([guestB0Before.x, guestB0Before.y], savedGuestPos, "remote hit must never alter bird coordinates");
  assert.equal(guestEnv.stateApi.pk.match.scores.player1, hostEnv.stateApi.pk.match.scores.player1);

  // 2. Simultaneous kill conflict on the exact same birdId: Host wins, Guest silently rolls back
  const contested = hostEnv.stateApi.pk.match.birds.find((b) => b.alive && b.type !== "protected");
  hostSent.length = 0;
  guestSent.length = 0;
  hostEnv.pk.clickPkTarget(contested.x, contested.y);
  const guestContested = guestEnv.stateApi.pk.match.birds.find((b) => b.id === contested.id);
  guestEnv.pk.clickPkTarget(guestContested.x, guestContested.y);
  const guestConflictHit = guestSent.find((m) => m.event === "pk-hit");
  const hostConflictHit = hostSent.find((m) => m.event === "pk-hit");
  const hostScoreAfter = hostEnv.stateApi.pk.match.scores.player1;
  hostSent.length = 0;
  assert.equal(hostEnv.pk.applyRemotePkHit(guestConflictHit.payload), true);
  assert.equal(hostEnv.stateApi.pk.match.scores.player2, 0);
  const resolveMsg = hostSent.find((m) => m.event === "pk-resolve");
  assert.ok(resolveMsg && resolveMsg.payload.birdId === contested.id);
  assert.equal(guestEnv.pk.applyRemotePkHit(hostConflictHit.payload), true);
  guestEnv.pk.applyPkResolve(resolveMsg.payload);
  assert.equal(guestEnv.stateApi.pk.match.scores.player2, 0);
  assert.equal(guestEnv.stateApi.pk.match.scores.player1, hostScoreAfter);

  // 3. Subsequent clean kill by Guest syncs cleanly to Host with conflict ack
  guestSent.length = 0;
  const nextTarget = guestEnv.stateApi.pk.match.birds.find((b) => b.alive && b.type !== "protected");
  guestEnv.pk.clickPkTarget(nextTarget.x, nextTarget.y);
  const guestCleanHit = guestSent.find((m) => m.event === "pk-hit");
  assert.equal(hostEnv.pk.applyRemotePkHit(guestCleanHit.payload), true);
  assert.equal(hostEnv.stateApi.pk.match.birds.find((b) => b.id === nextTarget.id).alive, false);
  assert.equal(hostEnv.stateApi.pk.match.scores.player2, guestEnv.stateApi.pk.match.scores.player2);
  assert.equal(hostEnv.stateApi.pk.match.pendingConflicts.length, 0);

  // 4. Clearing remaining non-protected birds triggers Host pk-wave so both enter Wave 2 with identical birdIds
  while (true) {
    const target = hostEnv.stateApi.pk.match.birds.find((b) => b.alive && b.type !== "protected");
    if (!target || hostEnv.stateApi.pk.match.wave > 1) break;
    hostEnv.stateApi.game.ammo = 4;
    hostSent.length = 0;
    hostEnv.pk.clickPkTarget(target.x, target.y);
    for (const msg of hostSent) {
      if (msg.event === "pk-hit") guestEnv.pk.applyRemotePkHit(msg.payload);
      if (msg.event === "pk-wave") guestEnv.pk.applyRemotePkWave(msg.payload);
    }
  }
  assert.equal(hostEnv.stateApi.pk.match.wave, 2);
  assert.equal(guestEnv.stateApi.pk.match.wave, 2);
  assert.deepEqual(
    hostEnv.stateApi.pk.match.birds.map((b) => b.id),
    guestEnv.stateApi.pk.match.birds.map((b) => b.id),
  );
});

test("DOM & CSS integrity: every ID referenced in ui.js exists in index.html and no unused CSS classes", () => {
  const rootDir = path.resolve(__dirname, "..");
  const html = fs.readFileSync(path.join(rootDir, "index.html"), "utf8");
  const css = fs.readFileSync(path.join(rootDir, "style.css"), "utf8");
  const uiJs = fs.readFileSync(path.join(rootDir, "js", "ui.js"), "utf8");

  const htmlIds = new Set([...html.matchAll(/id="([^"]+)"/g)].map((m) => m[1]));
  const idListMatch = uiJs.match(/const ids = \[([\s\S]*?)\];/);
  assert.ok(idListMatch, "ui.js ids array found");
  const uiIds = [...idListMatch[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  const missing = uiIds.filter((id) => !htmlIds.has(id));
  assert.deepEqual(missing, [], `missing DOM IDs in index.html: ${missing.join(", ")}`);

  // Ensure leaderboard rendering never uses innerHTML
  const progressJs = fs.readFileSync(path.join(rootDir, "js", "ui-progress.js"), "utf8");
  const renderLbMatch = progressJs.match(/function renderLeaderboard\(\) \{([\s\S]*?)\n    \}/);
  assert.ok(renderLbMatch, "renderLeaderboard found");
  assert.equal(renderLbMatch[1].includes("innerHTML"), false, "renderLeaderboard must not use innerHTML");

  // Ensure every CSS class selector appears in HTML or JS
  const jsDir = path.join(rootDir, "js");
  const allJs = [];
  const walk = (d) => {
    for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith(".js")) allJs.push(fs.readFileSync(full, "utf8"));
    }
  };
  walk(jsDir);
  const jsBlob = allJs.join("\n");
  const cssClasses = new Set([...css.matchAll(/\.([a-zA-Z_-][a-zA-Z0-9_-]*)/g)].map((m) => m[1]));
  const unused = [...cssClasses].filter((cls) => !html.includes(cls) && !jsBlob.includes(cls));
  assert.deepEqual(unused, [], `unused CSS classes: ${unused.join(", ")}`);
});

test("room timeout and active disconnect clean up once and ignore late replies", async t => {
  const oldWindow = global.window;
  const timeout = config.pkConfig.connectTimeoutMs;
  global.window = {};
  require("./connection-fixture.cjs")();
  const transport = window.pkTransport;
  const { pk: api, stateApi: { game, pk } } = createStubEnv();
  t.after(() => {
    api.leavePkRoom();
    config.pkConfig.connectTimeoutMs = timeout;
    if (oldWindow === undefined) delete global.window;
    else global.window = oldWindow;
  });
  config.pkConfig.connectTimeoutMs = 30;
  await api.connectPkRoom();
  const [stalled] = transport.attempts;
  assert.ok(pk.connectTimer);
  await new Promise(resolve => setTimeout(resolve, 50));
  assert.equal(pk.connectionFailed, true);
  assert.equal(pk.channel, null);
  assert.equal(pk.connectTimer, null);
  await api.connectPkRoom();
  const current = transport.attempts[1];
  await stalled.notify("SUBSCRIBED");
  await stalled.notify("CLOSED");
  assert.equal(pk.channel, current);
  await current.notify("SUBSCRIBED");
  assert.equal(pk.connectTimer, null);
  assert.equal(pk.connected, true);
  api.startPkMatch();
  assert.ok(game.running);
  await current.notify("CLOSED");
  await current.notify("CHANNEL_ERROR");
  assert.deepEqual(transport.removed, [stalled, current]);
  assert.equal(transport.disconnected, 2);
  assert.equal(pk.connectionFailed, true);
  assert.equal(pk.channel, null);
  assert.equal(pk.connected, false);
  assert.equal(pk.countdownTimerId, null);
  assert.equal(pk.match.active, false);
  assert.equal(game.running, false);
});

test("Bot uses local host scoring and the normal timed match lifecycle", async () => {
  const { pk, stateApi } = createStubEnv();
  await pk.challengeBot("hard");
  assert.equal(stateApi.pk.countdownActive, true);
  assert.equal(stateApi.pk.connected, false);
  pk.startPkMatch();
  assert.equal(stateApi.pk.countdownTimerId, null);
  for (let i = 0; i < 1250; i++) pk.updatePkMatch(0.05);
  assert.equal(stateApi.pk.match.phase, "ended");
  assert.ok(stateApi.pk.match.scores.player2 > 0);
  await pk.readyForRematch();
  assert.equal(stateApi.pk.countdownActive, true);
  await pk.leavePkRoom();
  assert.equal(stateApi.pk.countdownTimerId, null);
  assert.equal(stateApi.pk.botDifficulty, null);
});

test("eight hits bank 96 energy, the ninth starts six seconds of Rush", () => {
  const { hunting, stateApi, storage } = createStubEnv();
  const { game } = stateApi;
  game.maxAmmo = 9;
  hunting.startHunting();
  const bird = { ...game.birds[0], type: "normal", x: 240, y: 150, hp: 100, maxHp: 100 };
  game.birds = [bird];
  for (let i = 0; i < 8; i++) hunting.clickHunting(240, 150);
  assert.equal(game.rushEnergy, 96);
  assert.equal(game.rushLeft, 0);
  hunting.clickHunting(240, 150);
  assert.equal(game.rushLeft, 6);
  assert.equal(game.reloading, false);
  const score = game.score;
  hunting.clickHunting(240, 150);
  const { computeHitScore } = require("../js/modes/hunting.js");
  assert.equal(game.score - score, 2 * computeHitScore({ damageDealt: 1, combo: 10, flockIndex: 0,
    difficultyScoreMultiplier: config.difficulties.normal.scoreMultiplier, comboMultiplier: stateApi.comboScoreMultiplier(),
    killed: false, birdType: "normal" }));
  assert.equal(game.ammo, 9);
  for (let i = 0; i < 119; i++) hunting.updateHunting(0.05);
  assert.ok(game.rushLeft > 0 && game.rushLeft < 0.051);
  hunting.updateHunting(0.05);
  hunting.updateHunting(0.001);
  assert.equal(game.rushLeft, 0);
  assert.equal(game.rushEnergy, 0);
  assert.equal(storage.getCareer().rushes, 1);
});

test("hazards break streaks without blocking flock clears, idle and misses drain energy", () => {
  const { hunting, stateApi, storage } = createStubEnv();
  const { game } = stateApi;
  game.maxAmmo = 8;
  hunting.startHunting();
  const bird = { ...game.birds[0], x: 220, y: 180, type: "golden", hp: 2 };
  const ibis = { ...bird, x: 380, type: "protected" };
  game.birds = [bird, ibis];
  hunting.clickHunting(bird.x, bird.y);
  assert.equal(game.rushEnergy, 12);
  for (let i = 0; i < 50; i++) hunting.updateHunting(0.05);
  assert.ok(game.rushEnergy > 0 && game.rushEnergy < 12);
  hunting.clickHunting(ibis.x, ibis.y);
  assert.equal(game.combo, 0);
  assert.equal(game.rushEnergy, 0);
  assert.equal(storage.getCareer().kills, 0);
  game.birds.push({ ...ibis, x: 520 });
  hunting.clickHunting(bird.x, bird.y);
  assert.ok(game.transition);
  assert.equal(game.lootEarnedThisRun.golden_bird, 1);
});

test("rare seeds yield consumable crops, Bot and hunting buffs never apply to human PK", async () => {
  const { hunting, farm, pk, stateApi, storage, events } = createStubEnv();
  const { game } = stateApi;
  const { rollSeed } = require("../js/modes/hunting.js");
  assert.equal(rollSeed(false, 9, () => 0), "");
  assert.equal(rollSeed(false, 10, () => 1), "");
  assert.equal(rollSeed(false, 10, () => 0), "gold_seed");
  const seededHunt = createHuntingMode({ stateApi, storage, random: () => 0,
    ui: { showFlockDamage() {}, updateHud() {}, renderFlockPanel() {}, unlockAchievement: id => events.achievements.push(id) },
    pkApi: { sendLobbyState() {} }, audio: { playSound() {} } });
  hunting.startHunting();
  game.birds = [{ ...game.birds[0], hp: 1, type: "golden", x: 220, y: 150 },
    { ...game.birds[1], x: 350, type: "normal" }];
  seededHunt.clickHunting(220, 150);
  assert.ok(events.achievements.includes("golden-kill"));
  assert.equal(storage.getHuntingBag().gold_seed, 1);
  storage.addLootToBag({ berry_seed: 1 });
  farm.startFarmDefense();
  for (const [i, crop] of ["golden_carrot", "shield_berry"].entries()) {
    game.selectedCrop = crop;
    farm.plantCrop(stateApi.farm.plots[i]);
    assert.equal(stateApi.farm.plots[i].crop.cropType, crop);
  }
  for(const p of stateApi.farm.plots.slice(0,2))p.crop.ripeAt=Date.now();
  farm.updateFarm(.05);
  for (const r of farm.farmPlotRects().slice(0, 2)) farm.clickFarm(r.x + 30, r.y + 30);
  assert.equal(storage.getCareer().harvests, 2);
  assert.ok(events.achievements.includes("first-harvest"));
  assert.ok(events.achievements.includes("golden-harvest"));
  assert.ok(events.achievements.includes("berry-harvest"));
  farm.quitFarm();
  game.selectedBuff = "golden_carrot";
  hunting.startHunting();
  assert.equal(stateApi.getActiveReloadDuration(), game.reloadDuration / 2);
  assert.equal(storage.getHuntingBag().golden_carrot, 4);
  for (let i = 0; i < 301; i++) hunting.updateHunting(0.05);
  assert.equal(stateApi.getActiveReloadDuration(), game.reloadDuration);
  hunting.quitHunting();
  game.selectedBuff = "shield_berry";
  stateApi.pk.connected = true;
  pk.startPkMatch();
  assert.equal(game.shield, false);
  assert.equal(storage.getHuntingBag().shield_berry, 5);
  pk.quitPkMatch();
  await pk.challengeBot("easy");
  pk.startPkMatch();
  assert.equal(game.shield, true);
  game.combo = 4;
  pk.clickPkTarget(360, 455);
  assert.equal(game.combo, 4);
  assert.equal(game.shield, false);
  pk.clickPkTarget(360, 455);
  assert.equal(game.combo, 0);
  assert.equal(storage.getHuntingBag().shield_berry, 4);
});

test("direct hits outrank the five-pixel gold margin and feedback stays bounded",()=>{
  const api=createInitialState(), gold={x:0,y:0,radius:12,type:"golden"}, hazard={...gold,type:"protected",x:29};
  assert.equal(api.pickBird([gold],17,0),gold);
  assert.equal(api.pickBird([hazard],46,0),null);
  assert.equal(api.pickBird([gold,hazard],16,0),hazard);
  api.emit("ink",0,0,200);assert.equal(api.game.inkDrops.length,96);
  api.game.weaponId="starter-2";assert.equal(api.weaponTier(),0);
  api.game.weaponId="legend-10";assert.equal(api.weaponTier(),4);
});

test("weapon progression preserves reload and handling within each upgrade line", () => {
  const state = createInitialState();
  const weapons = config.weaponCatalog;
  assert.equal(weapons.length, 13);
  assert.equal(weapons[0].reloadSec, 0.76);
  assert.equal(weapons.at(-1).reloadSec, 0.42);
  for (const prefix of ["mag-", "dmg-"]) {
    let previous = weapons[0], previousTier = 0;
    for (const weapon of weapons.filter(w => w.id.startsWith(prefix) || w.id === "legend-10")) {
      state.game.weaponId = weapon.id;
      assert.ok(weapon.reloadSec <= previous.reloadSec);
      assert.ok(state.weaponTier() >= previousTier);
      previousTier = state.weaponTier();
      previous = weapon;
    }
  }
  state.game.activeMode = "pk";
  assert.equal(state.getActiveReloadDuration(), config.pkConfig.reloadSec);
});

test("hunting pays a capped best-combo bonus once on completion and none on quit", () => {
  for (const [combo, reason, reward] of [[7, "timeout", 0], [8, "timeout", 2],
    [16, "cleared", 4], [80, "timeout", 10], [16, "quit", 0]]) {
    const { hunting, stateApi, storage } = createStubEnv();
    hunting.startHunting();
    stateApi.game.bestCombo = combo;
    hunting.endHunting(reason);
    hunting.endHunting(reason);
    assert.equal(stateApi.game.comboCoins, reward);
    assert.equal(storage.getCoins(), reward + (reason === "cleared" ? config.stages[0].firstReward + config.stages[0].bonus : 0));
  }
});

test("a heavy gun matches the total kill score of multiple shots across a combo threshold", () => {
  function score(damage) {
    const { hunting, stateApi } = createStubEnv();
    const game = stateApi.game;
    hunting.startHunting();
    game.weaponDamage = damage;
    game.combo = 3;
    game.ammo = 10;
    const target = { ...game.birds[0], x: 200, y: 150, type: "normal", hp: 4, maxHp: 4 };
    game.birds = [target, { ...target, x: 500 }];
    while (target.hp > 0) hunting.clickHunting(200, 150);
    return game.score;
  }
  assert.equal(score(1), score(4));
  assert.equal(score(2), score(4));
});

test("guest leaves a stalled live match after the host stops sending snapshots", () => {
  const { stateApi, pk: mode } = createStubEnv();
  const { pk, game } = stateApi;
  Object.assign(pk, { connected: true, clientId: "z", opponent: { clientId: "a", name: "Host" } });
  mode.startPkMatch({ roundId: "silent-host" });
  assert.equal(pk.role, "player2");
  const steps = Math.floor(config.pkConfig.hostSilenceSeconds / .05);
  for (let i = 0; i < steps - 1; i++) mode.updatePkMatch(.05);
  assert.equal(pk.match.active, true);
  for (let i = 0; i < 3 && pk.match.active; i++) mode.updatePkMatch(.05);
  assert.equal(game.running, false);
  assert.equal(pk.connectionFailed, true);
  assert.equal(pk.connected, false);
});

test("hunting saves bird loot and rare seeds immediately so mid-run restarts never drop loot", () => {
  const { stateApi, storage, hunting } = createStubEnv();
  const { game } = stateApi;
  hunting.startHunting();
  game.birds = [
    { id: "g1", x: 200, y: 150, startY: 150, radius: 22, direction: 1, speed: 1, phase: 0, flap: 0, type: "golden", color: "#f2b84b", hp: 1, maxHp: 1, hitFlash: 0 },
    { id: "n1", x: 500, y: 150, startY: 150, radius: 22, direction: 1, speed: 1, phase: 0, flap: 0, type: "normal", color: "#3282d8", hp: 1, maxHp: 1, hitFlash: 0 },
  ];
  hunting.clickHunting(200, 150);
  assert.equal(storage.getHuntingBag().golden_bird, 1, "loot persisted immediately on kill");
  hunting.startHunting();
  assert.equal(storage.getHuntingBag().golden_bird, 1, "mid-run restart retains previously shot bird");
});

test("daily tasks track hunting runs only and are unaffected by PK hits or combos", () => {
  const { stateApi, pk: pkMode } = createStubEnv();
  const { game, pk, dailyTasks } = stateApi;
  pk.connected = true;
  pk.roomCode = "TASK1";
  pk.clientId = "aaa-host";
  pk.opponent = { clientId: "bbb-guest", name: "Guest" };
  pk.role = "player1";
  pkMode.startPkMatch();
  for (let i = 0; i < 20; i += 1) {
    game.ammo = 4;
    pk.match.birds = [{ id: `b-${i}`, x: 200, y: 150, radius: 25, direction: 1, type: "normal", hp: 1, maxHp: 1, scoreValue: 1, alive: true, color: "#3282d8" }];
    pkMode.clickPkTarget(200, 150);
  }
  assert.equal(game.runHits, 20);
  assert.equal(game.bestCombo, 20);
  assert.deepEqual(dailyTasks.map((t) => t.progress()), [0, 0, 0]);
});

test("PK room eviction keeps earlier joiners over a lower-UUID newcomer and prevents stale guest combo", async () => {
  const oldWindow = global.window;
  let presenceHandler = null;
  let presenceState = {};
  global.window = {
    supabase: {
      createClient: () => ({
        channel: () => ({
          on(type, filter, cb) {
            if (type === "presence" && filter.event === "sync") presenceHandler = cb;
            return this;
          },
          subscribe(cb) { queueMicrotask(() => cb("SUBSCRIBED")); },
          async track(entry) { presenceState[entry.clientId] = [entry]; return "ok"; },
          presenceState: () => presenceState,
          send() {},
        }),
        async removeAllChannels() {},
      }),
    },
  };
  try {
    const { stateApi, pk: pkMode } = createStubEnv();
    const { pk, game } = stateApi;
    pk.clientId = "zzz-early";
    await pkMode.connectPkRoom();
    await new Promise((r) => setTimeout(r, 10));
    presenceState["mmm-peer"] = [{ clientId: "mmm-peer", name: "Peer", joinedAt: pk.joinedAt + 50 }];
    presenceState["000-late"] = [{ clientId: "000-late", name: "Late", joinedAt: pk.joinedAt + 5000 }];
    presenceHandler();
    assert.equal(pk.connected, true, "earlier joiner must not be evicted by smaller-UUID newcomer");

    // Verify immediate local guest hit and combo break on miss, plus auto-finish if host stalls in ending phase.
    pk.role = "player2";
    pk.opponent = { clientId: "mmm-peer", name: "Peer" };
    pkMode.startPkMatch({ roundId: "r-combo", matchSeed: 99 });
    pk.match.birds = [{ id: "g1", x: 200, y: 150, radius: 22, direction: 1, type: "normal", hp: 1, maxHp: 1, scoreValue: 1, alive: true, color: "#3282d8" }];
    pkMode.clickPkTarget(200, 150);
    assert.equal(game.combo, 1);
    assert.equal(pk.match.scores.player2, 1);
    pkMode.clickPkTarget(600, 420);
    assert.equal(game.combo, 0);
    // Simulate guest auto-finish if host stalls in ending phase
    pk.match.phase = "ending";
    pk.match.endingElapsed = 0;
    for (let i = 0; i < 80; i += 1) pkMode.updatePkMatch(0.05);
    assert.equal(pk.match.phase, "ended");
    pkMode.leavePkRoom();
  } finally {
    if (oldWindow === undefined) delete global.window;
    else global.window = oldWindow;
  }
});

test("PK Waiting Lobby state machine: join, weapon sync & whitelist, ready lock/reset, countdown start, leave reset, rematch to lobby", async () => {
  const { sanitizeOpponentState } = require("../js/modes/pk.js");
  // Illegal weapon/avatar/skin injection is sanitized to whitelisted defaults.
  const cleaned = sanitizeOpponentState({
    clientId: "peer-1",
    name: "  <script>alert(1)</script>  ",
    weapon: "bfg-9999",
    avatar: "__proto__",
    gender: "robot",
    skin: "neon",
    ready: 1,
  });
  assert.equal(cleaned.weapon, "starter-2");
  assert.equal(cleaned.avatar, "classic");
  assert.equal(cleaned.gender, "male");
  assert.equal(cleaned.skin, "coral");
  assert.equal(cleaned.name.length, 14);
  assert.equal(cleaned.ready, true);

  const oldWindow = global.window;
  const handlers = new Map();
  const sent = [];
  const tracked = [];
  let presenceState = {};
  let openedLobby = 0;
  let showedWaiting = 0;

  global.window = {
    supabase: {
      createClient: () => ({
        channel: () => ({
          on(type, { event }, cb) { handlers.set(`${type}:${event}`, cb); return this; },
          subscribe(cb) { queueMicrotask(() => cb("SUBSCRIBED")); },
          async track(entry) { tracked.push(entry); presenceState[entry.clientId] = [entry]; return "ok"; },
          presenceState: () => presenceState,
          send(msg) { sent.push(msg); },
        }),
        async removeAllChannels() {},
      }),
    },
  };
  try {
    const env = createStubEnv();
    const { stateApi, storage } = env;
    const { pk, game } = stateApi;
    const pkApi = createPkMode({
      stateApi,
      storage,
      audio: { playSound() {}, startMusic() {}, stopMusic() {} },
      ui: {
        getPlayerName: () => "HostPlayer",
        safeName: (v, fb) => String(v || "").trim().slice(0, 14) || fb,
        getRoomInputValue: () => "LOBBY1",
        setRoomInputValue: () => {},
        setMode: (mode) => { game.selectedMode = mode; },
        enterPlayView: () => {},
        updateHud: () => {},
        renderOpponent: () => {},
        showToast: () => {},
        setPkStatus: () => {},
        setReadyButtonLabel: () => {},
        unlockAchievement: () => {},
        showPkResults: () => {},
        showPkLobbyWaiting: () => { showedWaiting += 1; },
        openLobby: () => { openedLobby += 1; },
        backToMenu: () => {},
      },
      huntingApi: env.hunting,
      stopAllModes: () => { game.running = false; game.activeMode = "idle"; },
      startLoop: () => {},
    });

    pk.clientId = "aaa-host";
    await pkApi.connectPkRoom();
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(pk.connected, true);
    assert.equal(openedLobby, 1, "connecting opens the Waiting Lobby");

    // Opponent joins and broadcasts a valid weapon followed by an invalid weapon ID.
    handlers.get("broadcast:state")({
      payload: { clientId: "bbb-guest", roomCode: "LOBBY1", name: "Rival", weapon: "mag-5", avatar: "ranger", ready: false },
    });
    assert.equal(pk.opponent.weapon, "mag-5");
    assert.equal(pk.opponent.avatar, "ranger");
    handlers.get("broadcast:state")({
      payload: { clientId: "bbb-guest", roomCode: "LOBBY1", name: "Rival", weapon: "illegal-gun", ready: false },
    });
    assert.equal(pk.opponent.weapon, "mag-5", "illegal weapon ID never overwrites previous valid weapon");

    // Local player swaps weapon and syncs gear to opponent.
    game.weaponId = "dmg-2";
    pkApi.syncLobbyGear();
    assert.equal(sent.at(-1).event, "state");
    assert.equal(sent.at(-1).payload.weapon, "dmg-2");
    assert.equal(tracked.at(-1).weapon, "dmg-2");

    // Ready + gear change resets Ready and cancels active countdown.
    pkApi.togglePkReady();
    assert.equal(pk.ready, true);
    handlers.get("broadcast:state")({
      payload: { clientId: "bbb-guest", roomCode: "LOBBY1", name: "Rival", weapon: "mag-5", ready: true },
    });
    assert.equal(pk.countdownActive, true, "both Ready starts synchronized countdown");
    assert.equal(pkApi.cancelReadyForGearChange(), true);
    assert.equal(pk.ready, false);
    assert.equal(pk.countdownActive, false, "changing gear resets Ready and cancels countdown");

    // Opponent leaving resets opponent card state and cancels countdown.
    pkApi.togglePkReady();
    assert.equal(pk.countdownActive, true);
    handlers.get("broadcast:pk-leave")({
      payload: { clientId: "bbb-guest", roomCode: "LOBBY1", name: "Rival" },
    });
    assert.equal(pk.opponent, null);
    assert.equal(pk.countdownActive, false);

    // Opponent rejoins, both ready, match runs and finishes, then Rematch returns to Waiting Lobby with Ready cleared.
    handlers.get("broadcast:state")({
      payload: { clientId: "bbb-guest", roomCode: "LOBBY1", name: "Rival", weapon: "mag-6", ready: true },
    });
    assert.equal(pk.countdownActive, true);
    pkApi.startPkMatch();
    assert.equal(pk.match.active, true);
    pkApi.quitPkMatch();
    assert.equal(pk.match.phase, "ended");
    pkApi.readyForRematch();
    assert.equal(pk.connected, true);
    assert.equal(pk.roomCode, "LOBBY1");
    assert.equal(pk.ready, false, "Rematch returns to Waiting Lobby with Ready cleared for gear swaps");
    assert.equal(showedWaiting, 1);

    pkApi.leavePkRoom();
  } finally {
    if (oldWindow === undefined) delete global.window;
    else global.window = oldWindow;
  }
});

test("nine permanent beds, one-time supplies and purchased seeds survive quit, save transfer and re-entry", () => {
  const {stateApi: { farm: field, game }, storage, farm} = createStubEnv();
  farm.startFarmDefense();
  const beds = farm.farmPlotRects();
  assert.equal(beds.length, 9);
  assert.deepEqual([new Set(beds.map(r => r.x)).size, new Set(beds.map(r => r.y)).size], [3, 3]);
  for (const r of beds) assert.ok(r.y >= 240 && r.x + r.width <= 720 && r.y + r.height <= 480);
  storage.saveCoins(8);
  assert.equal(storage.buySeed("gold_seed"), true);
  assert.equal(storage.getCoins(), 3);
  assert.equal(storage.getHuntingBag().carrot_seed, 3);
  for (const plot of field.plots.slice(0, 3)) assert.ok(farm.plantCrop(plot));
  assert.equal(farm.plantCrop(field.plots[3]), false);
  assert.equal(storage.getHuntingBag().carrot_seed, undefined);
  game.selectedCrop = "golden_carrot";
  assert.ok(farm.plantCrop(field.plots[8]));
  farm.updateFarm(.045);
  farm.damageCrop(field.plots[1], field.plots[1].crop.id);
  farm.quitFarm();
  const saved = storage.loadField();
  assert.equal(saved.plots[1].status, "destroyed");
  assert.equal(saved.plots[8].cropId, "golden_carrot");
  assert.equal(saved.plots[8].ripeAt-saved.plots[8].plantedAt, 1800000);
  assert.equal(saved.plots[4].status, "empty");
  const target = createStubEnv();
  assert.equal(target.storage.importSave(storage.exportSave()).ok, true);
  assert.deepEqual(target.storage.loadField(), saved);
  target.farm.startFarmDefense();
  assert.equal(target.storage.getHuntingBag().carrot_seed, undefined);
  assert.equal(target.stateApi.farm.calmLeft, saved.calmLeft);
  assert.equal(target.stateApi.farm.plots[8].crop.ripeAt, saved.plots[8].ripeAt);
});

test("guard dog disperses strays, warns before the raid, and a defended wave pays only once", () => {
  const {farm, stateApi: {farm: field, game}, storage, events} = createStubEnv();
  farm.startFarmDefense();
  const poses = new Set();
  for (let i = 0; i < 1350; i++) { farm.updateFarm(.05); poses.add(field.dog.pose); }
  assert.equal(field.calmLeft, config.farmConfig.calmSeconds);
  assert.ok(field.active && poses.has("sit") && poses.has("patrol") && poses.has("chase"));
  assert.ok(events.sounds.includes("bark"));
  farm.plantCrop(field.plots[0]);
  for (let i = 0; i < 340; i++) farm.updateFarm(.05);
  assert.equal(field.dog.pose, "alert");
  assert.match(field.dog.bubble, /Big Flock in/);
  assert.equal(field.lostCrops, 0);
  const deadline=field.plots[0].crop.ripeAt;
  while (!field.raid) farm.updateFarm(.05);
  const species = new Set(), before = storage.getCoins();
  const original = Math.random;
  try {
    Math.random = () => .2;
    for (let i = 0; field.raid && i < 320; i++) {
      farm.updateFarm(.05);
      for (const b of field.birds.slice()) {
        if (b.stray) continue;
        species.add(b.color);
        game.ammo = 12;
        game.weaponDamage = 3;
        farm.clickFarm(b.x, b.y);
      }
    }
  } finally { Math.random = original; }
  assert.equal(field.plots[0].crop.ripeAt,deadline-120000);
  assert.equal(species.size, 3);
  assert.equal(field.birdsDefeated, config.farmConfig.waveSize);
  assert.equal(field.raid, false);
  assert.equal(storage.getCoins(), before + config.farmConfig.waveCoins);
  assert.equal(storage.getHuntingBag().gold_seed, 1);
  farm.updateFarm(.05);
  assert.equal(storage.getCoins(), before + config.farmConfig.waveCoins);
});

test("an ibis fine stops at the wallet balance and forfeits conservation on that run only",()=>{
  for (const balance of [0,7,91]) {
    const {hunting,stateApi:{game},storage}=createStubEnv();
    storage.saveCoins(balance); hunting.startHunting();
    const ibis={...game.birds[0],type:"protected",x:300,y:160};
    game.birds=[ibis];game.combo=4;
    hunting.clickHunting(300,160);
    assert.equal(game.fines,Math.min(20,balance));
    assert.equal(storage.getCoins(),Math.max(0,balance-20));
    assert.equal(game.protectedHits,1); assert.equal(game.combo,0); assert.equal(game.running,true);
    hunting.endHunting("cleared"); assert.equal(game.conservation,0);
    hunting.startHunting(); hunting.endHunting("cleared");
    assert.equal(game.conservation,config.stages[0].bonus); assert.equal(game.stageReward,0);
  }
});
