(function (root, factory) {
  const exportsObj = factory();
  if (typeof module !== "undefined" && module.exports) {
    module.exports = exportsObj;
  }
  root.BirdRush = root.BirdRush || {};
  root.BirdRush.config = exportsObj;
})(typeof globalThis !== "undefined" ? globalThis : window, function () {
  const LOGICAL_WIDTH = 720;
  const LOGICAL_HEIGHT = 480;

  const userConfig =
    typeof window !== "undefined" && window.BIRD_RUSH_CONFIG
      ? window.BIRD_RUSH_CONFIG
      : {};

  const defaultSupabaseConfig = {
    url: userConfig.supabaseUrl || "https://hgoeyswwtlufodlrbdjt.supabase.co",
    publishableKey:
      userConfig.supabasePublishableKey ||
      "sb_publishable_mkw7MBlMsSxCWbXuEXphXQ__GhkPVbi",
  };

  const supabaseConfig = { ...defaultSupabaseConfig };

  const huntingConfig = {
    shotShake: 3.5,
    goldenHpCap: 2,
    hazardHp: 1,
    rushThreshold: 100,
    rushEnergyPerHit: 12,
    rushDuration: 6,
    goldenSeedChance: 0.5,
    comboSeedChance: 0.35,
  };

  const pkConfig = {
    connectTimeoutMs: 9000,
    duration: 60,
    frenzyAt: 10,
    normalSpawnMs: 1050,
    frenzySpawnMs: 520,
    normalMaxBirds: 8,
    frenzyMaxBirds: 12,
    waveSize: 6,
    frenzyWaveSize: 8,
    goldChance: 0.12,
    frenzyGoldChance: 0.3,
    protectedChance: 0.14,
    scoreMultiplier: 2,
    scoreSyncMs: 120,
    heartbeatMs: 1000,
    hostSilenceSeconds: 12,
    resultDelayMs: 1000,
    magazine: 4,
    damage: 1,
    reloadSec: 0.78,
    birdHp: {
      normal: 1,
      golden: 1,
      protected: 1,
    },
  };

  const farmConfig = {
    FARM_PLOT_COUNT: 9,
    waveGrowthMs: 120000,
    CARROT_GROW_TIME: 600,
    CARROT_SELL_PRICE: 6,
    starterSeeds: 3,
    calmSeconds: 25,
    warningSeconds: 10,
    waveSize: 15,
    batchSize: 5,
    batchInterval: 1.25,
    waveCoins: 8,
    seedChance: 0.35,
    raiders: [
      { species: "sparrow", hp: 1, radius: 16, dive: 2.1 },
      { species: "jay", hp: 1, radius: 14, dive: 1.8 },
      { species: "eagle", hp: 3, radius: 23, dive: 2.4 },
    ],
    activePet: "farm_dog",
    pets: { farm_dog: { name: "Farm Dog", strayInterval: 6, chaseSpeed: 210 } },
  };

  const genderOptions = {
    male: { label: "Male", name: "Male", hair: "#263241", shoulder: 36 },
    female: { label: "Female", name: "Female", hair: "#5a3825", shoulder: 32 },
  };

  const avatarOptions = {
    classic: { label: "Classic", stock: "#8b5a2b", shirt: "#365243", accent: "#d7dee8", name: "Classic" },
    ranger: { label: "Ranger", stock: "#365243", shirt: "#2f5f4e", accent: "#cbd5e1", name: "Ranger" },
    gold: { label: "Gold", stock: "#f2b84b", shirt: "#b7791f", accent: "#fee9a6", name: "Gold" },
    night: { label: "Night", stock: "#172033", shirt: "#263241", accent: "#94a3b8", name: "Night" },
  };

  const skinOptions = {
    coral: { primary: "#e23d52", secondary: "#0f9f9a", name: "Coral" },
    teal: { primary: "#0f9f9a", secondary: "#f2b84b", name: "Teal" },
    gold: { primary: "#f2b84b", secondary: "#e23d52", name: "Gold" },
    violet: { primary: "#7c5cff", secondary: "#0f9f9a", name: "Violet" },
  };

  const achievements = [
    { id: "golden-kill", title: "Golden Wings", description: "Down a golden bird in Hunting." },
    { id: "golden-harvest", title: "Golden Harvest", description: "Harvest a Golden Carrot." },
    { id: "berry-harvest", title: "Berry Picker", description: "Harvest a Shield Berry." },
    { id: "easy-clear", title: "Wildlife Guardian", description: "Clear a stage without fines." },
    { id: "first-rush", title: "Gold Fever", description: "Activate Rush once.", stat: "rushes", goal: 1 },
    { id: "seed-finder", title: "Seed Finder", description: "Catch a rare seed.", stat: "seeds", goal: 1 },
    { id: "first-harvest", title: "Green Thumb", description: "Harvest your first crop.", stat: "harvests", goal: 1 },
    { id: "harvest-10", title: "Market Gardener", description: "Harvest ten crops.", stat: "harvests", goal: 10 },
    { id: "birds-50", title: "Seasoned Hunter", description: "Down fifty birds.", stat: "kills", goal: 50 },
    { id: "pk-win", title: "Duelist", description: "Win a duel.", stat: "pkWins", goal: 1 },
    { id: "first-shot", title: "First Shot", description: "Hit your first bird." },
    { id: "combo-10", title: "Hot Streak", description: "Reach a 10-hit combo." },
    { id: "perfect-flock", title: "Clean Sweep", description: "Clear a flock without missing." },
    { id: "sharpshooter", title: "Sharpshooter", description: "Hit 20 birds in one run." },
    { id: "normal-clear", title: "Field Champion", description: "Clear Misty Marsh." },
    { id: "hard-clear", title: "Sky Master", description: "Clear Sky Sanctuary." },
  ];

  const dailyRewardCoins = 8;
  const taskRewards = { "hits-20": 5, "combo-10": 6, "flocks-2": 7 };
  const economy = { flockCoins: 3, comboStep: 8, coinsPerStep: 2, maxComboCoins: 10, harvestCoins: 1 };

  function comboReward(bestCombo) {
    return Math.min(economy.maxComboCoins, Math.floor(bestCombo / economy.comboStep) * economy.coinsPerStep);
  }

  const specialCrops = {
    golden_carrot: { seed: "gold_seed", name: "Golden Carrot", growTime: 1800, baseYield: 5, sellPrice: 16, reloadSeconds: 15, reloadFactor: 0.5,
      get effect() { return "Fast reload for " + this.reloadSeconds + "s"; } },
    shield_berry: { seed: "berry_seed", name: "Shield Berry", growTime: 3600, baseYield: 5, sellPrice: 24, effect: "Protect one missed shot" },
  };
  const farmCrops = { carrot: { seed: "carrot_seed", name: "Carrot", baseYield: 4, growTime: farmConfig.CARROT_GROW_TIME }, ...specialCrops };
  const marketItems = [
    { itemId: "carrot_seed", name: "Carrot Seed", type: "seed", category: "farm", buyPrice: 1, sellable: false, sellPrice: 0 },
    ...Object.entries(specialCrops).flatMap(([id, crop]) => [
      { itemId: crop.seed, name: crop.name + " Seed", type: "seed", category: "farm", buyPrice: 5, sellable: false, sellPrice: 0 },
      { itemId: id, name: crop.name, type: "buff", category: "crop", sellable: true, sellPrice: crop.sellPrice },
    ]),
    { itemId: "normal_bird", name: "Normal Bird", type: "bird", category: "hunt", sellPrice: 1, sellable: true },
    { itemId: "tough_bird", name: "Tough Bird", type: "bird", category: "hunt", sellPrice: 3, sellable: true },
    { itemId: "golden_bird", name: "Golden Bird", type: "bird", category: "hunt", sellPrice: 8, sellable: true },
    {
      itemId: "carrot",
      name: "Carrot",
      type: "crop",
      category: "crop",
      get sellPrice() {
        return farmConfig.CARROT_SELL_PRICE;
      },
      sellable: true,
    },
  ];

  const weaponCatalog = [
    { id: "starter-2", name: "Starter 2", role: "Starter", magazine: 2, damage: 1, reloadSec: 0.76, price: 0 },
    { id: "mag-3", name: "Pocket 3", role: "Fast Reload", magazine: 3, damage: 1, reloadSec: 0.68, price: 26 },
    { id: "mag-4", name: "Field 4", role: "Balanced", magazine: 4, damage: 1, reloadSec: 0.62, price: 48 },
    { id: "mag-5", name: "Trail 5", role: "Fast Reload", magazine: 5, damage: 1, reloadSec: 0.56, price: 76 },
    { id: "dmg-2", name: "Power 2", role: "Heavy Hit", magazine: 3, damage: 2, reloadSec: 0.70, price: 110 },
    { id: "mag-6", name: "Ranger 6", role: "Balanced", magazine: 6, damage: 2, reloadSec: 0.55, price: 150 },
    { id: "mag-7", name: "Hawk 7", role: "Fast Reload", magazine: 7, damage: 2, reloadSec: 0.52, price: 198 },
    { id: "dmg-3", name: "Power 3", role: "Heavy Hit", magazine: 4, damage: 3, reloadSec: 0.63, price: 254 },
    { id: "mag-8", name: "Eagle 8", role: "Balanced", magazine: 8, damage: 3, reloadSec: 0.51, price: 318 },
    { id: "mag-9", name: "Storm 9", role: "Fast Reload", magazine: 9, damage: 3, reloadSec: 0.48, price: 390 },
    { id: "dmg-4", name: "Power 4", role: "Heavy Hit", magazine: 6, damage: 4, reloadSec: 0.57, price: 472 },
    { id: "mag-10", name: "Sky 10", role: "Balanced", magazine: 10, damage: 4, reloadSec: 0.46, price: 564 },
    { id: "legend-10", name: "Legend 10", role: "All-Rounder", magazine: 10, damage: 5, reloadSec: 0.42, price: 668 },
  ];

  const difficulties = {
    easy: {
      label: "Easy",
      duration: 70,
      radiusMin: 24,
      radiusRange: 24,
      missPenalty: 1,
      flockBonus: 1,
      speedMultiplier: 0.82,
      scoreMultiplier: 0.9,
      goldenChance: 0.08,
      maxBirdHp: 3,
    },
    normal: {
      label: "Normal",
      duration: 65,
      radiusMin: 18,
      radiusRange: 30,
      missPenalty: 2,
      flockBonus: 2,
      speedMultiplier: 1,
      scoreMultiplier: 1,
      goldenChance: 0.1,
      maxBirdHp: 4,
    },
    hard: {
      label: "Hard",
      duration: 60,
      radiusMin: 14,
      radiusRange: 24,
      missPenalty: 4,
      flockBonus: 3,
      speedMultiplier: 1.18,
      scoreMultiplier: 1.25,
      goldenChance: 0.12,
      maxBirdHp: 5,
    },
  };

  const flockRosters = {
    easy: [
      { name: "Garden Sparrow", icon: "\u{1F426}", baseFlock: 5, className: "sparrow", skill: "steady", skillText: "Pattern: steady flight", hp: 1 },
      { name: "Blue Jay", icon: "\u{1F426}", baseFlock: 6, className: "jay", skill: "zigzag", skillText: "Pattern: small zigzags", hp: 1 },
      { name: "Red Cardinal", icon: "\u{1F426}", baseFlock: 7, className: "cardinal", skill: "dash", skillText: "Pattern: short speed bursts", hp: 2 },
      { name: "Night Owl", icon: "\u{1F989}", baseFlock: 7, className: "owl", skill: "swoop", skillText: "Pattern: slow swoops", hp: 2 },
      { name: "Sky Falcon", icon: "\u{1F985}", baseFlock: 8, className: "falcon", skill: "fast", skillText: "Pattern: fast crossing", hp: 3 },
    ],
    normal: [
      { name: "Garden Sparrow", icon: "\u{1F426}", baseFlock: 6, className: "sparrow", skill: "steady", skillText: "Pattern: steady flight", hp: 1 },
      { name: "Blue Jay", icon: "\u{1F426}", baseFlock: 7, className: "jay", skill: "zigzag", skillText: "Pattern: small zigzags", hp: 2 },
      { name: "Red Cardinal", icon: "\u{1F426}", baseFlock: 8, className: "cardinal", skill: "dash", skillText: "Pattern: short speed bursts", hp: 2 },
      { name: "Night Owl", icon: "\u{1F989}", baseFlock: 8, className: "owl", skill: "swoop", skillText: "Pattern: slow swoops", hp: 3 },
      { name: "Sky Falcon", icon: "\u{1F985}", baseFlock: 9, className: "falcon", skill: "fast", skillText: "Pattern: fast crossing", hp: 3 },
      { name: "Storm Eagle", icon: "\u{1F985}", baseFlock: 10, className: "eagle", skill: "storm", skillText: "Pattern: layered flight paths", hp: 4 },
    ],
    hard: [
      { name: "Blue Jay", icon: "\u{1F426}", baseFlock: 8, className: "jay", skill: "zigzag", skillText: "Pattern: small zigzags", hp: 2 },
      { name: "Red Cardinal", icon: "\u{1F426}", baseFlock: 9, className: "cardinal", skill: "dash", skillText: "Pattern: short speed bursts", hp: 2 },
      { name: "Night Owl", icon: "\u{1F989}", baseFlock: 9, className: "owl", skill: "swoop", skillText: "Pattern: slow swoops", hp: 3 },
      { name: "Sky Falcon", icon: "\u{1F985}", baseFlock: 10, className: "falcon", skill: "fast", skillText: "Pattern: fast crossing", hp: 4 },
      { name: "Storm Eagle", icon: "\u{1F985}", baseFlock: 11, className: "eagle", skill: "storm", skillText: "Pattern: layered flight paths", hp: 4 },
      { name: "Crimson Kite", icon: "\u{1F985}", baseFlock: 12, className: "kite", skill: "dive", skillText: "Pattern: diving attacks", hp: 5 },
    ],
  };

  const route = [...flockRosters.normal, flockRosters.hard.at(-1)];
  const stages = [
    ["Morning Meadow", [0,0,1], .86, 0, 20, 12, 6, "#ffdc87", .30],
    ["Whispering Woods", [0,1,2,3], 1, 0, 30, 20, 9, "#648967", .42],
    ["Misty Marsh", [1,0,2,1,3], 1.05, 1, 40, 30, 12, "#d0e3df", .54],
    ["Sunset Ridge", [1,2,3,6,4,6], 1.12, 1, 50, 45, 15, "#ec9876", .66],
    ["Sky Sanctuary", [0,2,1,3,6,4,5], 1.2, 2, 60, 70, 20, "#a79fc3", .78],
  ].map(([name, roster, speedMultiplier, flockBonus, fine, firstReward, bonus, tint, protectedChance], i) => ({
    ...difficulties.normal, id: i + 1, label: name, waves: roster.map(index => route[index]),
    duration: 55 + 24 * i, speedMultiplier, flockBonus, fine, firstReward, bonus, tint,
    protectedChance, goldenChance: i < 2 ? .03 : .12,
    sky: ["#abd3dd","#92b9a7","#a6bbbd","#d79986","#989dbd"][i],
    horizon: ["#efdeb1","#dce1ba","#dfe4db","#edc19c","#e1def0"][i],
    wind: [0,.28,.17,.36,.48][i], mist: i === 2,
    mixedFlight: i >= 3,
  }));
  function viewport(width, height) {
    const scale = Math.min(width / LOGICAL_WIDTH, height / LOGICAL_HEIGHT);
    const left = (width - LOGICAL_WIDTH * scale) / 2, top = (height - LOGICAL_HEIGHT * scale) / 2;
    const bounds = { left: -left / scale, top: -top / scale, right: (width-left) / scale,
      bottom: (height-top) / scale, width: width / scale, height: height / scale };
    return { scale, left, top, bounds, point: (x,y) => ({ x: (x-left)/scale, y: (y-top)/scale }),
      project: (x,y) => ({ x: left+x*scale, y: top+y*scale }) };
  }
  const furniture = [
    ["hearth-rug", "Braided Hearth Rug", "floor", 2, 1, 5], ["fern", "Potted Fern", "floor", 1, 1, 8],
    ["dog-bed", "Hound's Basket", "floor", 2, 1, 12], ["tea-table", "Tea Table", "floor", 2, 1, 16],
    ["bench", "Oak Bench", "floor", 2, 1, 18], ["bookcase", "Bookcase", "floor", 2, 2, 26],
    ["hearth", "Stone Fireplace", "floor", 2, 2, 38], ["stool", "Milking Stool", "floor", 1, 1, 7],
    ["landscape", "Mountain Study", "wall", 2, 1, 10], ["lantern", "Brass Lantern", "wall", 1, 1, 9],
    ["trophies", "Trophy Shelf", "wall", 2, 1, 22], ["clock", "Cottage Clock", "wall", 1, 1, 13],
    ["quilt", "Patchwork Hanging", "wall", 2, 2, 20], ["herbs", "Drying Herbs", "wall", 1, 1, 6],
  ].map(([id, name, zone, w, h, price]) => ({ id, name, zone, w, h, price }));
  function fitsFurniture(item, x, y, layout) {
    if (!item || !Number.isInteger(x) || !Number.isInteger(y) || x < 0 || x + item.w > 10 ||
        y < (item.zone === "wall" ? 0 : 4) || y + item.h > (item.zone === "wall" ? 4 : 8)) return false;
    const overlaps = (a,b,w,h) => x < a+w && a < x+item.w && y < b+h && b < y+item.h;
    if (overlaps(1,0,3,3) || overlaps(8,1,2,4)) return false;
    return !layout.some(other => {
      const spec = furniture.find(f => f.id === other.id);
      return other.id !== item.id && spec && overlaps(other.x,other.y,spec.w,spec.h);
    });
  }
  const storageKeys = {
    stages: "bird-rush-stage-progress",
    cottage: "bird-rush-cottage",
    best: "click-rush-best",
    leaderboard: "click-rush-leaderboard",
    playerName: "click-rush-player-name",
    difficulty: "click-rush-difficulty",
    soundLegacy: "click-rush-sound-enabled",
    music: "click-rush-music-enabled",
    hitSound: "click-rush-hit-sound-enabled",
    screenShake: "click-rush-screen-shake",
    brightness: "click-rush-brightness",
    gender: "click-rush-gender",
    avatar: "click-rush-avatar",
    skin: "click-rush-skin",
    achievements: "bird-rush-achievements",
    tutorialSeen: "bird-rush-tutorial-seen",
    coins: "bird-rush-coins",
    dailyState: "bird-rush-daily-state",
    field: "bird-rush-field",
    huntingBag: "bird-rush-hunting-bag",
    inventory: "bird-rush-inventory",
    equippedWeapon: "bird-rush-equipped-weapon",
    career: "bird-rush-career",
    audioMuted: "bird-rush-audio-muted",
    bgmVolume: "bird-rush-volume-bgm",
    sfxVolume: "bird-rush-volume-sfx",
    seenBadges: "bird-rush-seen-badges",
  };

  function fieldPlot(index,cropId,now = Date.now()) {
    const crop = farmCrops[cropId];
    return {index, status:"growing", cropId, harvestId:crypto.randomUUID(), plantedAt:now,
      ripeAt:now+crop.growTime*1000, baseYield:crop.baseYield, stolenCount:0,
      maxSteals:Math.floor(crop.baseYield/2), stolenBy:[]};
  }
  function mergeThefts(plot, remote) {
    if (!plot.harvestId || remote?.harvestId !== plot.harvestId) return plot;
    const stolenBy = [...new Set([...plot.stolenBy,...(Array.isArray(remote.stolenBy)?remote.stolenBy:[])])];
    return {...plot, stolenBy, stolenCount:Math.min(plot.maxSteals,Math.max(plot.stolenCount,Number(remote.stolenCount)||0,stolenBy.length))};
  }
  function plotLabel(p,now=Date.now()) {
    if (!p?.ripeAt || p.status==="destroyed") return "";
    const seconds=Math.max(0,Math.ceil((p.ripeAt-now)/1000));
    return seconds ? Math.floor(seconds/60)+":"+String(seconds%60).padStart(2,"0") :
      "Ripe! ("+(p.baseYield-p.stolenCount)+"/"+p.baseYield+" left)";
  }
  function getMarketItem(itemId) {
    return marketItems.find((item) => item.itemId === itemId) || null;
  }

  function getWeapon(id) {
    return weaponCatalog.find((weapon) => weapon.id === id) || weaponCatalog[0];
  }

  function birdColor(className) {
    return (
      {
        sparrow: "#b7791f",
        jay: "#3282d8",
        cardinal: "#d92d43",
        owl: "#8d6e63",
        falcon: "#64748b",
        eagle: "#7c4a24",
        kite: "#b8324a",
        golden: "#f2b84b",
      }[className] || "#94a3b8"
    );
  }

  function pkBirdColor(type) {
    return (
      {
        normal: "#3282d8",
        golden: "#f2b84b",
        protected: "#172033",
      }[type] || "#3282d8"
    );
  }

  function pkBirdScore(type) {
    return (
      {
        normal: 1,
        golden: 5,
        protected: -3,
      }[type] || 1
    );
  }

  function lootItemForBird(bird) {
    if (bird.type === "golden") return "golden_bird";
    if ((bird.maxHp || 1) > 1) return "tough_bird";
    return "normal_bird";
  }

  return {
    LOGICAL_WIDTH,
    LOGICAL_HEIGHT,
    clientVersion: "3.2.0-journal2",
    defaultSupabaseConfig,
    supabaseConfig,
    huntingConfig,
    pkConfig,
    farmConfig,
    genderOptions,
    avatarOptions,
    skinOptions,
    achievements,
    dailyRewardCoins,
    taskRewards,
    economy,
    comboReward,
    marketItems,
    specialCrops,
    farmCrops,
    weaponCatalog,
    difficulties,
    flockRosters, stages, viewport,
    fieldPlot, mergeThefts, plotLabel, storageKeys, furniture, fitsFurniture,
    getMarketItem,
    getWeapon,
    birdColor,
    pkBirdColor,
    pkBirdScore,
    lootItemForBird,
  };
});
