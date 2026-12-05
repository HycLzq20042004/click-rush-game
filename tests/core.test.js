const test = require("node:test");
const assert = require("node:assert/strict");

const config = require("../js/config.js");
const { createStorageAdapter } = require("../js/storage.js");
const { createInitialState } = require("../js/state.js");
const { computeHitScore } = require("../js/modes/hunting.js");
const { cropProgress, computeFarmPlotRects } = require("../js/modes/farm.js");
const pkModule = require("../js/modes/pk.js");

function memoryStore() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    _map: map,
  };
}

function throwingStore() {
  const err = () => {
    throw new Error("SecurityError");
  };
  return { getItem: err, setItem: err, removeItem: err };
}

test("storage survives a localStorage that throws (private mode / file://)", () => {
  const storage = createStorageAdapter(throwingStore());
  assert.equal(storage.getCoins(), 0);
  storage.addCoins(15);
  assert.equal(storage.getCoins(), 15, "falls back to in-memory values");
  assert.deepEqual(storage.getLeaderboard("normal"), []);
  assert.equal(storage.addLeaderboardEntry("normal", { name: "A", score: 10, clearTime: null }), 1);
});

test("corrupted saved data never crashes or yields NaN", () => {
  const backing = memoryStore();
  backing.setItem(config.storageKeys.coins, "abc");
  backing.setItem(`${config.storageKeys.leaderboard}-normal`, "{not json");
  backing.setItem(config.storageKeys.achievements, JSON.stringify({ evil: true }));
  backing.setItem(config.storageKeys.huntingBag, JSON.stringify(["x"]));
  const storage = createStorageAdapter(backing);
  assert.equal(storage.getCoins(), 0);
  assert.deepEqual(storage.getLeaderboard("normal"), []);
  assert.deepEqual(storage.getUnlockedAchievements(), []);
  assert.deepEqual(storage.getHuntingBag(), {});
});

test("leaderboard ranks clears by time, then scores; outside top 5 returns rank 0", () => {
  const storage = createStorageAdapter(memoryStore());
  for (let i = 0; i < 5; i += 1) {
    storage.addLeaderboardEntry("hard", { name: `P${i}`, score: 1000 + i, clearTime: 30 + i });
  }
  const rank = storage.addLeaderboardEntry("hard", { name: "Slow", score: 5, clearTime: null });
  assert.equal(rank, 0, "previously reported as #0 via findIndex(-1)+1; now explicitly 0");
  const fast = storage.addLeaderboardEntry("hard", { name: "Fast", score: 1, clearTime: 12.3 });
  assert.equal(fast, 1);
  const names = storage.getLeaderboard("hard").map((e) => e.name);
  assert.equal(names.length, 5);
  assert.equal(names[0], "Fast");
});

test("best score uses the higher of stored best and leaderboard", () => {
  const storage = createStorageAdapter(memoryStore());
  storage.updateBestScoreIfHigher("easy", 300);
  storage.updateBestScoreIfHigher("easy", 100);
  assert.equal(storage.getBestScore("easy"), 300);
  storage.clearLeaderboard("easy");
  assert.equal(storage.getBestScore("easy"), 0);
});

test("market: carrot price comes from farmConfig (single source of truth)", () => {
  const carrot = config.getMarketItem("carrot");
  assert.equal(carrot.sellPrice, config.farmConfig.CARROT_SELL_PRICE);
  const original = config.farmConfig.CARROT_SELL_PRICE;
  config.farmConfig.CARROT_SELL_PRICE = 9;
  assert.equal(carrot.sellPrice, 9);
  config.farmConfig.CARROT_SELL_PRICE = original;
});

test("selling loot moves items into coins and ignores unknown items", () => {
  const storage = createStorageAdapter(memoryStore());
  storage.addLootToBag({ normal_bird: 3, golden_bird: 2, carrot: 1 });
  assert.equal(storage.bagTotalValue(), 3 + 2 * 8 + config.farmConfig.CARROT_SELL_PRICE);
  const r1 = storage.sellBagItem("golden_bird", 1);
  assert.equal(r1.coins, 8);
  const r2 = storage.sellBagItem("normal_bird", "all");
  assert.equal(r2.sold, 3);
  assert.equal(storage.sellBagItem("protected_bird", 1).sold, 0);
  assert.equal(storage.getCoins(), 11);
  assert.deepEqual(storage.getHuntingBag(), { golden_bird: 1, carrot: 1 });
});

test("weapon purchase checks coins and inventory", () => {
  const storage = createStorageAdapter(memoryStore());
  assert.equal(storage.purchaseWeapon("mag-3").status, "insufficient");
  storage.addCoins(30);
  assert.equal(storage.purchaseWeapon("mag-3").status, "purchased");
  assert.equal(storage.getCoins(), 4);
  assert.equal(storage.purchaseWeapon("mag-3").status, "owned");
  assert.ok(storage.ownsWeapon("starter-2"));
});

test("daily bonus can only be claimed once per day", () => {
  const storage = createStorageAdapter(memoryStore());
  const day = new Date(2026, 10, 29, 12);
  assert.equal(storage.claimDailyBonus(day).claimed, true);
  assert.equal(storage.claimDailyBonus(day).claimed, false);
  assert.equal(storage.claimDailyBonus(new Date(2026, 10, 30, 9)).claimed, true);
  assert.equal(storage.getCoins(), config.dailyRewardCoins * 2);
});

test("every catalog weapon is useful: no damage tier exceeds the toughest bird for free", () => {
  const maxHp = Math.max(
    ...Object.values(config.flockRosters).flat().map((f) => f.hp),
  );
  const byDamage = new Map();
  config.weaponCatalog.forEach((w) => {
    assert.ok(w.damage <= maxHp, `${w.name} damage ${w.damage} > max bird hp ${maxHp}`);
    byDamage.set(w.damage, true);
  });
  assert.ok(byDamage.has(4) && maxHp >= 4, "Power 4 is distinct from Power 3");
});

test("higher damage weapons never earn fewer points per kill", () => {
  const args = { combo: 3, flockIndex: 2, difficultyScoreMultiplier: 1, comboMultiplier: 1, birdType: "normal" };
  const hp = 3;
  // Weak gun: 3 hits of 1 damage
  let weak = 0;
  for (let i = 1; i <= hp; i += 1) {
    weak += computeHitScore({ ...args, damageDealt: 1, killed: i === hp });
  }
  // Strong gun: one hit of 3 damage
  const strong = computeHitScore({ ...args, damageDealt: 3, killed: true });
  assert.ok(strong >= weak, `strong ${strong} vs weak ${weak}`);
  const golden = computeHitScore({ ...args, damageDealt: 1, killed: true, birdType: "golden" });
  const normal = computeHitScore({ ...args, damageDealt: 1, killed: true });
  assert.ok(golden > normal);
});

test("bird motion is frame-rate independent (60Hz vs 144Hz)", () => {
  const api = createInitialState();
  const make = () => ({ x: 100, y: 200, startY: 200, radius: 20, direction: 1, speed: 1.4, phase: 0.3, flap: 0, hitFlash: 0 });
  const a = make();
  const b = make();
  let t = 0;
  for (let i = 0; i < 60; i += 1) {
    t += 1 / 60;
    api.applyBirdMotion(a, "steady", t, 1);
  }
  t = 0;
  for (let i = 0; i < 144; i += 1) {
    t += 1 / 144;
    api.applyBirdMotion(b, "steady", t, 60 / 144);
  }
  assert.ok(Math.abs(a.x - b.x) < 3, `60Hz x=${a.x.toFixed(2)} vs 144Hz x=${b.x.toFixed(2)}`);
});

test("hunting birds cross the former field edges and wrap only outside the visible viewport", () => {
  const api = createInitialState();
  const bounds = config.viewport(2040, 1124).bounds;
  api.game.huntBounds = bounds;
  for (const dir of [-1, 1]) {
    const bird = { x: dir > 0 ? 745 : -25, startY: 140, radius: 18, direction: dir, speed: 1, phase: 0, flap: 0 };
    const previous = bird.x;
    api.applyBirdMotion(bird, "steady", 0, 1);
    assert.equal(bird.x, previous + dir);
    bird.x = dir > 0 ? bounds.right + 40 : bounds.left - 40;
    api.applyBirdMotion(bird, "steady", 0, 1);
    assert.ok(dir > 0 ? bird.x < bounds.left - bird.radius : bird.x > bounds.right + bird.radius);
  }
});

test("gun tip follows the drawn barrel and aims at the crosshair", () => {
  const api = createInitialState();
  api.game.crosshair = { x: 600, y: 80, visible: true, kick: 0 };
  const tip = api.hunterGunTip();
  const hunter = api.hunterPosition();
  const len = Math.hypot(tip.x - (hunter.x + 16), tip.y - (hunter.y - 38));
  assert.ok(Math.abs(len - 44) < 0.001);
  assert.ok(tip.angle < 0, "points upward toward the target");
});

test("farm: crop growth uses simulated time and plots fit the logical stage", () => {
  const crop = { elapsedSec: 15, growTime: 30, status: "growing" };
  assert.equal(cropProgress(crop), 50);
  assert.equal(cropProgress({ ...crop, status: "ripe" }), 100);
  const api = createInitialState();
  const rects = computeFarmPlotRects(api.farm.plots);
  assert.equal(rects.length, config.farmConfig.FARM_PLOT_COUNT);
  rects.forEach((r) => {
    assert.ok(r.x >= 0 && r.x + r.width <= config.LOGICAL_WIDTH);
    assert.ok(r.y + r.height <= config.LOGICAL_HEIGHT);
  });
});

test("pk: room codes are sanitized", () => {
  assert.equal(pkModule.normalizeRoomCode("ab-c 12<script>"), "ABC12SCRIPT");
  assert.match(pkModule.normalizeRoomCode(""), /^[A-Z0-9]{4,8}$/);
});

test("pk: host derives shooter role from clientId, never from payload", () => {
  const hostClientId = "aaa";
  const opponentClientId = "bbb";
  assert.equal(pkModule.resolveShooterRole({ hostClientId, opponentClientId, senderClientId: "bbb" }), "player2");
  assert.equal(pkModule.resolveShooterRole({ hostClientId, opponentClientId, senderClientId: "intruder" }), null);
  assert.equal(pkModule.resolveRoleFromIds("aaa", "bbb"), "player1");
  assert.equal(pkModule.resolveRoleFromIds("bbb", "aaa"), "player2");
  assert.equal(pkModule.resolveRoleFromIds("zzz", undefined), "player1");
});

test("pk: winner labels", () => {
  assert.equal(pkModule.computePkWinner(5, 3), "Player 1 Wins");
  assert.equal(pkModule.computePkWinner(1, 9), "Player 2 Wins");
  assert.equal(pkModule.computePkWinner(4, 4), "Draw");
});

test("fresh PK match has no premature winner text", () => {
  const api = createInitialState();
  assert.equal(api.pk.match.winner, "");
});

test("portable saves round-trip UTF-8 progress cleanly", () => {
  const src = createStorageAdapter(memoryStore());
  src.setItem(config.storageKeys.playerName, "小鸟 🐦");
  src.saveCoins(234);
  src.addLootToBag({ golden_bird: 7 });
  src.purchaseWeapon("mag-3");
  const dst = createStorageAdapter(memoryStore());
  assert.equal(dst.importSave(src.exportSave()).ok, true);
  assert.equal(dst.exportSave(), src.exportSave());
  assert.equal(dst.getItem(config.storageKeys.playerName), "小鸟 🐦");
});

test("invalid checksum, schema, bounds and pollution keys leave progress intact", () => {
  const storage = createStorageAdapter(memoryStore());
  storage.saveCoins(45);
  const valid = storage.exportSave();
  const envelope = JSON.parse(Buffer.from(valid, "base64").toString());
  for (const edit of [
    e => { e.data.coins = -1; }, e => { delete e.data.inventory; },
    e => { e.data.settings.brightness = "Infinity"; }, e => { e.data.bag.constructor = {}; },
    e => { e.data.bag = JSON.parse('{"__proto__":{"coins":99}}'); },
    e => { e.data.field.plots.pop(); },
    e => { e.data.field.plots[2] = { status: "growing", cropType: "golden_carrot", elapsedSec: -1 }; },
    e => { e.data.field.plots[5] = { status: "empty", hp: 3 }; },
    e => { e.data.field.calmLeft = 90; },
    e => { e.data.coins = NaN; }, e => { e.version = 99; },
  ]) {
    const copy = structuredClone(envelope);
    edit(copy);
    let hash = 2166136261;
    for (const byte of Buffer.from(JSON.stringify(copy.data))) hash = Math.imul(hash ^ byte, 16777619);
    copy.checksum = (hash >>> 0).toString(16).padStart(8, "0");
    assert.equal(storage.importSave(Buffer.from(JSON.stringify(copy)).toString("base64")).ok, false);
    assert.equal(storage.exportSave(), valid);
  }
  for (const bad of ["%%%", "eA==", valid.slice(0, -6), valid.replace(/.{8}$/, "AAAAAAAA")]) {
    assert.equal(storage.importSave(bad).ok, false);
  }
});

test("invite parser rejects malformed, duplicate and oversized room parameters", () => {
  assert.equal(pkModule.roomFromSearch("?room=sky-01"), "SKY-01");
  for (const search of ["?room=a%20b", "?room=abc!","?room=<x>", "?room=a&room=b", "?room=1234567890123"]) {
    assert.equal(pkModule.roomFromSearch(search), "");
  }
});

test("v1, v2 and v3 transfers and pre-career browser saves preserve progress and known best combo", () => {
  const src = createStorageAdapter(memoryStore());
  src.saveCoins(71);
  src.saveLeaderboard("easy", [{ name: "Old", score: 42, combo: 7, difficulty: "Easy", bosses: 1, clearTime: null, date: "Nov 30" }]);
  const packLegacy = (envelope) => {
    let hash = 2166136261;
    for (const byte of Buffer.from(JSON.stringify(envelope.data))) hash = Math.imul(hash ^ byte, 16777619);
    envelope.checksum = (hash >>> 0).toString(16).padStart(8, "0");
    return Buffer.from(JSON.stringify(envelope)).toString("base64");
  };
  const v2Envelope = JSON.parse(Buffer.from(src.exportSave(), "base64"));
  delete v2Envelope.data.boards.woodland;
  v2Envelope.data.settings.difficulty="normal";
  delete v2Envelope.data.stages;
  delete v2Envelope.data.cottage;
  delete v2Envelope.data.field;
  v2Envelope.data.bag = { carrot: 4, berry_seed: 2 };
  v2Envelope.data.inventory.push("mag-3");
  const v3Envelope = structuredClone(v2Envelope);
  v3Envelope.version = 3;
  delete v2Envelope.data.seenBadges;
  for (const key of ["screenShake", "audioMuted", "bgmVolume", "sfxVolume"]) delete v2Envelope.data.settings[key];
  v2Envelope.version = 2;
  const v1Envelope = structuredClone(v2Envelope);
  delete v1Envelope.data.career;
  v1Envelope.version = 1;

  for (const code of [packLegacy(v1Envelope), packLegacy(v2Envelope), packLegacy(v3Envelope)]) {
    const dst = createStorageAdapter(memoryStore());
    assert.equal(dst.importSave(code).ok, true);
    assert.equal(dst.getCareer().bestCombo, 7);
    assert.equal(dst.getCareer().shots, 0);
    assert.equal(dst.getCoins(), 71);
    assert.ok(dst.ownsWeapon("mag-3"));
    assert.equal(dst.loadField().plots.length, 9);
    assert.deepEqual(dst.getHuntingBag(), { carrot: 4, berry_seed: 2, carrot_seed: 3 });
    assert.deepEqual(dst.getLeaderboard("easy"), src.getLeaderboard("easy"));
  }
  assert.equal(src.getCareer().bestCombo, 7);
});

test("v3 saves sanitize dirty local data, migrate bare audio keys, tolerate whitespace, and surface storage failures", () => {
  const backing = memoryStore();
  backing.setItem("audio-muted", "true");
  backing.setItem("volume-bgm", "42");
  backing.setItem("volume-sfx", "18");
  backing.setItem(config.storageKeys.screenShake, "false");
  backing.setItem(config.storageKeys.equippedWeapon, "not-owned");
  backing.setItem(config.storageKeys.playerName, "A".repeat(30));
  backing.setItem(config.storageKeys.achievements, JSON.stringify(["first-shot", "first-shot", "legacy-removed"]));
  backing.setItem(`${config.storageKeys.leaderboard}-normal`, JSON.stringify([
    { name: "LongNameExceedingFourteen", score: 120, extraLegacyField: true },
  ]));
  const src = createStorageAdapter(backing);
  assert.equal(src.getItem(config.storageKeys.audioMuted), "true");
  assert.equal(src.getItem(config.storageKeys.bgmVolume), "42");
  src.setItem(config.storageKeys.bgmVolume, "55");
  assert.equal(backing.getItem("volume-bgm"), null, "writing prefixed key cleans up bare legacy key");

  const exported = src.exportSave();
  const wrapped = exported.match(/.{1,32}/g).join("\n  ");
  const dst = createStorageAdapter(memoryStore());
  assert.equal(dst.parseSave(wrapped).ok, true);
  assert.equal(dst.importSave(wrapped).ok, true);
  assert.equal(dst.getItem(config.storageKeys.screenShake), "false");
  assert.equal(dst.getItem(config.storageKeys.audioMuted), "true");
  assert.equal(dst.getItem(config.storageKeys.bgmVolume), "55");
  assert.equal(dst.getItem(config.storageKeys.sfxVolume), "18");
  assert.equal(dst.getItem(config.storageKeys.equippedWeapon), "starter-2");
  assert.deepEqual(dst.getUnlockedAchievements(), ["first-shot"]);

  let warned = 0;
  const broken = createStorageAdapter(throwingStore());
  broken.setFailureHandler(() => { warned += 1; });
  broken.addCoins(5);
  broken.addCoins(5);
  assert.equal(broken.hasStorageWarning(), true);
  assert.equal(warned, 1);
});

test("career milestones trigger at thresholds and hit rate counts accepted shots", () => {
  const store = createStorageAdapter(memoryStore());
  const earned = new Set();
  const unlock = id => earned.add(id);
  store.recordCareer({ shots: 60, hits: 49, kills: 49, harvests: 9 }, unlock);
  assert.deepEqual([...earned], ["first-harvest"]);
  store.recordCareer({ shots: 1, hits: 1, kills: 1, harvests: 1, pkWins: 1, seeds: 1, rushes: 1 }, unlock);
  assert.equal(store.getCareer().hits, 50);
  assert.equal(store.getCareer().shots, 61);
  assert.equal(earned.size, 6);
});

test("paid weapon tiers increase in price and effective mixed-flock throughput", () => {
  const health = [...new Set(Object.values(config.flockRosters).flat().map(flock => flock.hp))];
  let previousPrice = -1, previousRate = 0;
  for (const weapon of config.weaponCatalog) {
    assert.ok(Number.isSafeInteger(weapon.price) && weapon.price > previousPrice);
    assert.equal(weapon.price === 0, weapon.id === "starter-2");
    for (const value of [weapon.damage, weapon.magazine, weapon.reloadSec]) {
      assert.ok(Number.isFinite(value) && value > 0);
    }
    // Four aimed shots per second; include wasted overkill and amortized magazine reloads.
    const shots = health.reduce((sum, hp) => sum + Math.ceil(hp / weapon.damage), 0);
    const seconds = shots * (0.25 + weapon.reloadSec / weapon.magazine);
    const rate = health.reduce((sum, hp) => sum + hp, 0) / seconds;
    assert.ok(rate > previousRate, weapon.name + " mixed-flock DPS " + rate);
    previousRate = rate;
    previousPrice = weapon.price;
  }
});

test("ordinary hunting, farming and daily income support the first two upgrades", () => {
  const storage = createStorageAdapter(memoryStore());
  const hunt = storage.bagTotalValue({ normal_bird: 7, tough_bird: 4, golden_bird: 1 }) +
    config.economy.flockCoins + config.comboReward(8);
  assert.equal(hunt, 32);
  assert.deepEqual(config.weaponCatalog.slice(1, 3).map(w => Math.ceil(w.price / hunt)), [1, 2]);
  const farm = config.farmConfig;
  for (const [id, expected] of [["carrot", 1296], ["golden_carrot", 1368], ["shield_berry", 1044]]) {
    const crop = config.farmCrops[id];
    const cycles = Math.floor(3600 / crop.growTime);
    const seedCost = config.getMarketItem(crop.seed).buyPrice;
    const net = cycles * farm.FARM_PLOT_COUNT * (crop.baseYield * config.getMarketItem(id).sellPrice + config.economy.harvestCoins - seedCost);
    assert.equal(net, expected);
  }
  assert.equal(config.dailyRewardCoins + Object.values(config.taskRewards).reduce((a, b) => a + b), 26);
});

test("pre-balance wallets, equipment and records survive repricing; bulk sale keeps seeds", () => {
  const backing = memoryStore(), keys = config.storageKeys;
  backing.setItem(keys.coins, "71");
  backing.setItem(keys.inventory, '["mag-10","dmg-3"]');
  backing.setItem(keys.equippedWeapon, "dmg-3");
  backing.setItem(keys.career, '{"shots":42,"hits":30,"bestCombo":6,"kills":17,"harvests":2,"pkWins":1,"rushes":1,"seeds":3}');
  const storage = createStorageAdapter(backing);
  assert.deepEqual(storage.getOwnedWeaponIds(), ["starter-2", "mag-10", "dmg-3"]);
  assert.equal(storage.getItem(keys.equippedWeapon), "dmg-3");
  assert.equal(storage.getCareer().shots, 42);
  assert.equal(storage.purchaseWeapon("dmg-3").status, "owned");
  assert.equal(storage.getCoins(), 71);
  storage.addLootToBag({ gold_seed: 3, normal_bird: 2, carrot: 2, shield_berry: 1 });
  const quote = storage.bagTotalValue();
  assert.equal(storage.sellAllLoot(), quote);
  assert.equal(storage.sellAllLoot(), 0);
  assert.deepEqual(storage.getHuntingBag(), {gold_seed: 3});
  assert.equal(storage.getCoins(), 71 + quote);
  assert.equal(storage.nextUnownedWeapon().id, "mag-3");
});

test("five routes preserve first clears, best stars and legacy wealth across a save transfer", () => {
  const s=createStorageAdapter(memoryStore()), copy=createStorageAdapter(memoryStore());
  assert.deepEqual(config.stages.map(x=>x.waves.length),[3,4,5,6,7]);
  assert.deepEqual(config.stages.map(x=>x.fine),[20,30,40,50,60]);
  assert.equal(s.completeStage(4,3),0);
  for(const stage of config.stages) {
    assert.equal(s.completeStage(stage.id,2),stage.firstReward);
    assert.equal(s.completeStage(stage.id,1),0);
    assert.equal(s.completeStage(stage.id,3),0);
  }
  assert.ok(copy.importSave(s.exportSave()).ok);
  assert.deepEqual(copy.stageProgress(), {unlockedStage:5,stageStars:[3,3,3,3,3]});
  assert.equal(copy.getCoins(),s.getCoins());
});
test("viewport projection and pointer inversion share one uniform scale", () => {
  for(const [w,h] of [[1920,1080],[1440,900],[1280,720],[390,844],[844,390]]) {
    const view=config.viewport(w,h);
    for(const [x,y] of [[0,0],[720,480],[202,293],[360,240]]) {
      const p=view.project(x,y), q=view.point(p.x,p.y);
      assert.ok(p.x>=0 && p.x<=w && p.y>=0 && p.y<=h);
      assert.ok(Math.abs(q.x-x)<1e-8 && Math.abs(q.y-y)<1e-8);
    }
  }
});

test("a v5 cottage save imports without changing its fields or wallet while opening the meadow",()=>{
  const old=createStorageAdapter(memoryStore());old.saveCoins(28);
  old.buyFurniture("hearth-rug"); old.saveLayout([{id:"hearth-rug",x:4,y:6}]);
  const envelope=JSON.parse(Buffer.from(old.exportSave(),"base64"));
  delete envelope.data.stages;delete envelope.data.boards.woodland;envelope.data.settings.difficulty="normal";envelope.version=5;
  let hash=2166136261;for(const byte of Buffer.from(JSON.stringify(envelope.data)))hash=Math.imul(hash^byte,16777619);
  envelope.checksum=(hash>>>0).toString(16).padStart(8,"0");
  const upgraded=createStorageAdapter(memoryStore());
  assert.ok(upgraded.importSave(Buffer.from(JSON.stringify(envelope)).toString("base64")).ok);
  assert.deepEqual(upgraded.stageProgress(),{unlockedStage:1,stageStars:[0,0,0,0,0]});
  assert.deepEqual(upgraded.cottage(),old.cottage());assert.deepEqual(upgraded.loadField(),old.loadField());
  assert.equal(upgraded.getCoins(),old.getCoins());
});
