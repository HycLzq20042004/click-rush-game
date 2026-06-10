const canvas = document.querySelector("#game");
const ctx = canvas.getContext("2d");
const scoreEl = document.querySelector("#score");
const timeEl = document.querySelector("#time");
const bestEl = document.querySelector("#best");
const comboEl = document.querySelector("#combo");
const powerStatusEl = document.querySelector("#powerStatus");
const overlay = document.querySelector("#overlay");
const startButton = document.querySelector("#startButton");
const restartPkButton = document.querySelector("#restartPkButton");
const backToMenuButton = document.querySelector("#backToMenuButton");
const pkResultActions = document.querySelector("#pkResultActions");
const restartButton = document.querySelector("#restartButton");
const quitButton = document.querySelector("#quitButton");
const leaderboardList = document.querySelector("#leaderboardList");
const leaderboardTitle = document.querySelector("#leaderboardTitle");
const clearLeaderboardButton = document.querySelector("#clearLeaderboardButton");
const playerNameInput = document.querySelector("#playerNameInput");
const pkRoomInput = document.querySelector("#pkRoomInput");
const connectPkButton = document.querySelector("#connectPkButton");
const leavePkButton = document.querySelector("#leavePkButton");
const readyPkButton = document.querySelector("#readyPkButton");
const pkStatus = document.querySelector("#pkStatus");
const opponentTitle = document.querySelector("#opponentTitle");
const pkOutcome = document.querySelector("#pkOutcome");
const opponentName = document.querySelector("#opponentName");
const opponentScore = document.querySelector("#opponentScore");
const opponentBosses = document.querySelector("#opponentBosses");
const opponentTime = document.querySelector("#opponentTime");
const pkPlayerOneName = document.querySelector("#pkPlayerOneName");
const pkPlayerOneScore = document.querySelector("#pkPlayerOneScore");
const pkPlayerTwoName = document.querySelector("#pkPlayerTwoName");
const pkPlayerTwoScore = document.querySelector("#pkPlayerTwoScore");
const pkRoleLabel = document.querySelector("#pkRoleLabel");
const pkFrenzyLabel = document.querySelector("#pkFrenzyLabel");
const modeButtons = [...document.querySelectorAll("[data-mode]")];
const difficultyButtons = [...document.querySelectorAll("[data-difficulty]")];
const resultPanel = document.querySelector("#resultPanel");
const resultPlayer = document.querySelector("#resultPlayer");
const resultScore = document.querySelector("#resultScore");
const resultBosses = document.querySelector("#resultBosses");
const resultCombo = document.querySelector("#resultCombo");
const resultTime = document.querySelector("#resultTime");
const resultDifficulty = document.querySelector("#resultDifficulty");
const resultCoins = document.querySelector("#resultCoins");
const resultAccuracy = document.querySelector("#resultAccuracy");
const resultLoot = document.querySelector("#resultLoot");
const bossIcon = document.querySelector("#bossIcon");
const bossStage = document.querySelector("#bossStage");
const bossName = document.querySelector("#bossName");
const bossSkillText = document.querySelector("#bossSkillText");
const bossHealthText = document.querySelector("#bossHealthText");
const bossHealthFill = document.querySelector("#bossHealthFill");
const bossDamageText = document.querySelector("#bossDamageText");
const achievementList = document.querySelector("#achievementList");
const achievementToast = document.querySelector("#achievementToast");
const claimDailyButton = document.querySelector("#claimDailyButton");
const dailyRewardText = document.querySelector("#dailyRewardText");
const taskList = document.querySelector("#taskList");
const tutorialOverlay = document.querySelector("#tutorialOverlay");
const tutorialCloseButton = document.querySelector("#tutorialCloseButton");
const appearanceSummary = document.querySelector("#appearanceSummary");
const openAppearanceButton = document.querySelector("#openAppearanceButton");
const selectedWeaponName = document.querySelector("#selectedWeaponName");
const coinBalance = document.querySelector("#coinBalance");
const openShopButton = document.querySelector("#openShopButton");
const openBagButton = document.querySelector("#openBagButton");
const openHuntingBagButton = document.querySelector("#openHuntingBagButton");
const openMarketButton = document.querySelector("#openMarketButton");
const openAchievementsButton = document.querySelector("#openAchievementsButton");
const openSettingsButton = document.querySelector("#openSettingsButton");
const menuOverlay = document.querySelector("#menuOverlay");
const menuEyebrow = document.querySelector("#menuEyebrow");
const menuTitle = document.querySelector("#menuTitle");
const menuCloseButton = document.querySelector("#menuCloseButton");
const menuCoinBalance = document.querySelector("#menuCoinBalance");
const menuContent = document.querySelector("#menuContent");

const supabaseUrl = "https://rsinnvatonswvvvaeila.supabase.co";
const supabasePublishableKey = "sb_publishable_nevhagAJS7LcGshDxTK0Hw_Qare-apH";
const supabaseClient = window.supabase
  ? window.supabase.createClient(supabaseUrl, supabasePublishableKey)
  : null;
const browserCrypto = window.crypto || {};

const pk = {
  clientId: browserCrypto.randomUUID ? browserCrypto.randomUUID() : `${Date.now()}-${Math.random()}`,
  channel: null,
  connected: false,
  roomCode: "",
  opponent: null,
  ready: false,
  countdownId: null,
  lastSentAt: 0,
  syncSentAt: 0,
  role: null,
  mode: "hunting",
  match: {
    active: false,
    phase: "idle",
    startedAt: 0,
    endsAt: 0,
    timeLeft: 60,
    frenzy: false,
    birds: [],
    scores: { player1: 0, player2: 0 },
    players: { player1: "Player 1", player2: "Player 2" },
    stats: {
      normal: { player1: 0, player2: 0 },
      golden: { player1: 0, player2: 0 },
      bomb: { player1: 0, player2: 0 },
    },
    nextBirdId: 1,
    nextSpawnAt: 0,
    endingStartedAt: 0,
    winner: "Draw",
  },
};

const pkConfig = {
  duration: 60,
  frenzyAt: 10,
  normalSpawnMs: 1050,
  frenzySpawnMs: 520,
  normalMaxBirds: 8,
  frenzyMaxBirds: 12,
  goldChance: 0.12,
  frenzyGoldChance: 0.3,
  bombChance: 0.14,
  scoreMultiplier: 2,
  syncMs: 240,
  resultDelayMs: 1000,
  birdHp: {
    normal: 1,
    golden: 1,
    bomb: 1,
  },
};

const farmConfig = {
  FARM_ROUND_TIME: 60,
  FARM_PLOT_COUNT: 5,
  CARROT_GROW_TIME: 30,
  CARROT_HP: 3,
  CARROT_SELL_PRICE: 5,
  FARM_BIRD_SPAWN_INTERVAL: 2400,
  FARM_BIRD_SPEED: 1.45,
  FARM_BIRD_DAMAGE: 1,
};

const farm = {
  active: false,
  phase: "idle",
  timeLeft: farmConfig.FARM_ROUND_TIME,
  startedAt: 0,
  plots: [],
  birds: [],
  nextCropId: 1,
  nextBirdId: 1,
  nextSpawnAt: 0,
  harvestedCarrot: 0,
  lostCrops: 0,
  birdsDefeated: 0,
  runHits: 0,
  runMisses: 0,
  bestCombo: 0,
  combo: 0,
  addedToBag: false,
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
  { id: "first-shot", title: "First Shot", description: "Hit your first bird." },
  { id: "combo-10", title: "Hot Streak", description: "Reach a 10-hit combo." },
  { id: "perfect-flock", title: "Clean Sweep", description: "Clear a flock without missing." },
  { id: "sharpshooter", title: "Sharpshooter", description: "Hit 20 birds in one run." },
  { id: "normal-clear", title: "Field Champion", description: "Clear Normal difficulty." },
  { id: "hard-clear", title: "Sky Master", description: "Clear Hard difficulty." },
];

const dailyTasks = [
  {
    id: "hits-20",
    title: "Steady Hunter",
    description: "Hit 20 birds in one run.",
    target: 20,
    reward: 8,
    progress: () => game.runHits,
  },
  {
    id: "combo-10",
    title: "Keep The Streak",
    description: "Reach a 10-hit combo.",
    target: 10,
    reward: 10,
    progress: () => game.bestCombo,
  },
  {
    id: "flocks-2",
    title: "Flock Cleaner",
    description: "Clear 2 flocks in one run.",
    target: 2,
    reward: 12,
    progress: () => game.bossesDefeated,
  },
];

const dailyRewardCoins = 20;

const marketItems = [
  { itemId: "normal_bird", name: "Normal Bird", type: "bird", category: "hunt", sellPrice: 1, sellable: true },
  { itemId: "golden_bird", name: "Golden Bird", type: "bird", category: "hunt", sellPrice: 5, sellable: true },
  { itemId: "tough_bird", name: "Tough Bird", type: "bird", category: "hunt", sellPrice: 3, sellable: true },
  { itemId: "bomb_bird", name: "Bomb Bird", type: "bird", category: "hunt", sellPrice: 0, sellable: false },
  { itemId: "carrot", name: "Carrot", type: "crop", category: "crop", sellPrice: 5, sellable: true },
];

const weaponCatalog = [
  { id: "starter-2", name: "Starter 2", magazine: 2, damage: 1, price: 0 },
  { id: "mag-3", name: "Pocket 3", magazine: 3, damage: 1, price: 12 },
  { id: "mag-4", name: "Field 4", magazine: 4, damage: 1, price: 18 },
  { id: "mag-5", name: "Trail 5", magazine: 5, damage: 1, price: 24 },
  { id: "mag-6", name: "Ranger 6", magazine: 6, damage: 1, price: 30 },
  { id: "mag-7", name: "Hawk 7", magazine: 7, damage: 1, price: 36 },
  { id: "mag-8", name: "Eagle 8", magazine: 8, damage: 1, price: 42 },
  { id: "mag-9", name: "Storm 9", magazine: 9, damage: 1, price: 48 },
  { id: "mag-10", name: "Sky 10", magazine: 10, damage: 1, price: 55 },
  { id: "dmg-2", name: "Power 2", magazine: 3, damage: 2, price: 32 },
  { id: "dmg-3", name: "Power 3", magazine: 3, damage: 3, price: 46 },
  { id: "dmg-4", name: "Power 4", magazine: 3, damage: 4, price: 60 },
  { id: "legend-10", name: "Legend 10", magazine: 10, damage: 10, price: 90 },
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
    hpMultiplier: 0.75,
    damageMultiplier: 2.15,
    scoreMultiplier: 0.9,
  },
  normal: {
    label: "Normal",
    duration: 65,
    radiusMin: 18,
    radiusRange: 30,
    missPenalty: 2,
    flockBonus: 2,
    speedMultiplier: 1,
    hpMultiplier: 1,
    damageMultiplier: 1.8,
    scoreMultiplier: 1,
  },
  hard: {
    label: "Hard",
    duration: 60,
    radiusMin: 14,
    radiusRange: 24,
    missPenalty: 4,
    flockBonus: 3,
    speedMultiplier: 1.18,
    hpMultiplier: 1.25,
    damageMultiplier: 1.55,
    scoreMultiplier: 1.25,
  },
};

const bossRosters = {
  easy: [
    { name: "Garden Sparrow", icon: "\u{1F426}", baseFlock: 5, className: "sparrow", skill: "steady", skillText: "Pattern: steady flight" },
    { name: "Blue Jay", icon: "\u{1F426}", baseFlock: 6, className: "jay", skill: "zigzag", skillText: "Pattern: small zigzags" },
    { name: "Red Cardinal", icon: "\u{1F426}", baseFlock: 7, className: "cardinal", skill: "dash", skillText: "Pattern: short speed bursts" },
    { name: "Night Owl", icon: "\u{1F989}", baseFlock: 7, className: "owl", skill: "swoop", skillText: "Pattern: slow swoops" },
    { name: "Sky Falcon", icon: "\u{1F985}", baseFlock: 8, className: "falcon", skill: "fast", skillText: "Pattern: fast crossing" },
  ],
  normal: [
    { name: "Garden Sparrow", icon: "\u{1F426}", baseFlock: 6, className: "sparrow", skill: "steady", skillText: "Pattern: steady flight" },
    { name: "Blue Jay", icon: "\u{1F426}", baseFlock: 7, className: "jay", skill: "zigzag", skillText: "Pattern: small zigzags" },
    { name: "Red Cardinal", icon: "\u{1F426}", baseFlock: 8, className: "cardinal", skill: "dash", skillText: "Pattern: short speed bursts" },
    { name: "Night Owl", icon: "\u{1F989}", baseFlock: 8, className: "owl", skill: "swoop", skillText: "Pattern: slow swoops" },
    { name: "Sky Falcon", icon: "\u{1F985}", baseFlock: 9, className: "falcon", skill: "fast", skillText: "Pattern: fast crossing" },
    { name: "Storm Eagle", icon: "\u{1F985}", baseFlock: 10, className: "eagle", skill: "storm", skillText: "Pattern: layered flight paths" },
  ],
  hard: [
    { name: "Blue Jay", icon: "\u{1F426}", baseFlock: 8, className: "jay", skill: "zigzag", skillText: "Pattern: small zigzags" },
    { name: "Red Cardinal", icon: "\u{1F426}", baseFlock: 9, className: "cardinal", skill: "dash", skillText: "Pattern: short speed bursts" },
    { name: "Night Owl", icon: "\u{1F989}", baseFlock: 9, className: "owl", skill: "swoop", skillText: "Pattern: slow swoops" },
    { name: "Sky Falcon", icon: "\u{1F985}", baseFlock: 10, className: "falcon", skill: "fast", skillText: "Pattern: fast crossing" },
    { name: "Storm Eagle", icon: "\u{1F985}", baseFlock: 11, className: "eagle", skill: "storm", skillText: "Pattern: layered flight paths" },
    { name: "Crimson Kite", icon: "\u{1F985}", baseFlock: 12, className: "kite", skill: "dive", skillText: "Pattern: diving attacks" },
  ],
};

const game = {
  running: false,
  score: 0,
  coinsEarned: 0,
  taskRewardCoins: 0,
  lootEarnedThisRun: {},
  timeLeft: difficulties.normal.duration,
  target: null,
  birds: [],
  bullets: [],
  fallingBirds: [],
  feathers: [],
  hitBursts: [],
  flockTotal: 0,
  transition: null,
  crosshair: { x: 0, y: 0, visible: false, kick: 0 },
  muzzleFlash: 0,
  shake: 0,
  ammo: 2,
  maxAmmo: 2,
  weaponId: "starter-2",
  weaponDamage: 1,
  reloading: false,
  reloadEndsAt: 0,
  decoy: null,
  powerUp: null,
  gender: "male",
  avatar: "classic",
  skin: "coral",
  musicEnabled: true,
  hitSoundEnabled: true,
  brightness: 1,
  difficulty: "normal",
  selectedMode: "hunting",
  playerName: "Player",
  combo: 0,
  bestCombo: 0,
  bossIndex: 0,
  bossHp: 0,
  bossesDefeated: 0,
  runHits: 0,
  runMisses: 0,
  flockMisses: 0,
  startedAt: 0,
  clearTime: null,
  timerId: null,
  animationId: null,
  audioContext: null,
  musicTimer: null,
  musicStep: 0,
  doubleDamageUntil: 0,
  shieldHits: 0,
};

const bestKey = "click-rush-best";
const leaderboardKey = "click-rush-leaderboard";
const playerNameKey = "click-rush-player-name";
const difficultyKey = "click-rush-difficulty";
const soundKey = "click-rush-sound-enabled";
const musicKey = "click-rush-music-enabled";
const hitSoundKey = "click-rush-hit-sound-enabled";
const brightnessKey = "click-rush-brightness";
const genderKey = "click-rush-gender";
const avatarKey = "click-rush-avatar";
const skinKey = "click-rush-skin";
const achievementKey = "bird-rush-achievements";
const tutorialKey = "bird-rush-tutorial-seen";
const coinKey = "bird-rush-coins";
const dailyStateKey = "bird-rush-daily-state";
const huntingBagKey = "bird-rush-hunting-bag";
const inventoryKey = "bird-rush-inventory";
const equippedWeaponKey = "bird-rush-equipped-weapon";

function getDifficulty() {
  return difficulties[game.difficulty];
}

function getSkin() {
  return skinOptions[game.skin] || skinOptions.coral;
}

function getGender() {
  return genderOptions[game.gender] || genderOptions.male;
}

function getAvatar() {
  return avatarOptions[game.avatar] || avatarOptions.classic;
}

function getWeapon(id = game.weaponId) {
  return weaponCatalog.find((weapon) => weapon.id === id) || weaponCatalog[0];
}

function getBosses() {
  return bossRosters[game.difficulty] || bossRosters.normal;
}

function bestStorageKey() {
  return `${bestKey}-${game.difficulty}`;
}

function leaderboardStorageKey() {
  return `${leaderboardKey}-${game.difficulty}`;
}

function bossMaxHp(index = game.bossIndex) {
  const bosses = getBosses();
  const boss = bosses[Math.min(index, bosses.length - 1)];
  return boss.baseFlock + getDifficulty().flockBonus + index;
}

function birdMaxHp(index = game.bossIndex) {
  return Math.min(3, 1 + Math.floor(index / 2));
}

function updateHud() {
  if (farm.active) {
    scoreEl.textContent = farm.birdsDefeated;
    timeEl.textContent = farm.timeLeft;
    comboEl.textContent = `x${farm.combo}`;
    powerStatusEl.textContent = getPowerStatus();
    quitButton.disabled = true;
    updateLoadoutDisplay();
    return;
  }

  if (pk.match.active) {
    scoreEl.textContent = pk.match.scores[pk.role] || 0;
    timeEl.textContent = pk.match.timeLeft;
    comboEl.textContent = pk.match.frenzy ? "Frenzy" : "PK";
    powerStatusEl.textContent = getPowerStatus();
    quitButton.disabled = true;
    updateLoadoutDisplay();
    updatePkPanel();
    return;
  }

  scoreEl.textContent = game.score;
  timeEl.textContent = game.timeLeft;
  comboEl.textContent = `x${game.combo}`;
  powerStatusEl.textContent = getPowerStatus();
  quitButton.disabled = !game.running;
  updateLoadoutDisplay();
  renderTasks();
}

function getPowerStatus() {
  if (!game.running) return "Ready";
  if (game.reloading) return "Reload";
  return `${game.ammo}/${game.maxAmmo}`;
}

function comboScoreMultiplier() {
  return 1 + Math.min(0.9, Math.floor(game.combo / 5) * 0.15);
}

function comboDamageMultiplier() {
  return 1 + Math.min(1.1, game.combo * 0.05);
}

function getLeaderboard() {
  try {
    return JSON.parse(localStorage.getItem(leaderboardStorageKey())) || [];
  } catch {
    return [];
  }
}

function saveLeaderboard(entries) {
  localStorage.setItem(leaderboardStorageKey(), JSON.stringify(entries));
}

function updateBestScore() {
  const scores = getLeaderboard().map((entry) => entry.score);
  const storedBest = Number(localStorage.getItem(bestStorageKey()) || 0);
  bestEl.textContent = Math.max(storedBest, ...scores, 0);
}

function renderLeaderboard() {
  const entries = getLeaderboard();
  leaderboardTitle.textContent = `${getDifficulty().label} Leaderboard`;
  leaderboardList.innerHTML = "";

  if (entries.length === 0) {
    const emptyItem = document.createElement("li");
    emptyItem.className = "empty-rank";
    emptyItem.textContent = "No scores yet. Play a round to set the pace.";
    leaderboardList.appendChild(emptyItem);
    updateBestScore();
    return;
  }

  entries.forEach((entry, index) => {
    const item = document.createElement("li");
    const name = entry.name || "Player";
    const isCleared = Number.isFinite(entry.clearTime);
    const mainResult = isCleared ? `Clear ${formatTime(entry.clearTime)}` : `${entry.score} pts`;
    item.innerHTML = `<span>#${index + 1} <strong>${name}</strong> ${mainResult}</span><span>${entry.date}</span>`;
    leaderboardList.appendChild(item);
  });

  updateBestScore();
}

function sortLeaderboard(entries) {
  return entries.sort((a, b) => {
    const aCleared = Number.isFinite(a.clearTime);
    const bCleared = Number.isFinite(b.clearTime);

    if (aCleared && bCleared) {
      return a.clearTime - b.clearTime || b.score - a.score;
    }

    if (aCleared !== bCleared) {
      return aCleared ? -1 : 1;
    }

    return b.score - a.score;
  });
}

function addLeaderboardEntry(score) {
  const entry = {
    name: game.playerName,
    score,
    difficulty: getDifficulty().label,
    bosses: game.bossesDefeated,
    combo: game.bestCombo,
    clearTime: game.clearTime,
    date: new Date().toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }),
  };
  const entries = sortLeaderboard([...getLeaderboard(), entry]).slice(0, 5);
  saveLeaderboard(entries);
  return entries.findIndex((rankedEntry) => rankedEntry === entry) + 1;
}

function getUnlockedAchievements() {
  try {
    return JSON.parse(localStorage.getItem(achievementKey)) || [];
  } catch {
    return [];
  }
}

function saveUnlockedAchievements(ids) {
  localStorage.setItem(achievementKey, JSON.stringify(ids));
}

function renderAchievements() {
  achievementList.innerHTML = achievementCardsMarkup();
}

function achievementCardsMarkup() {
  const unlocked = new Set(getUnlockedAchievements());
  return achievements.map((achievement) => {
    const isUnlocked = unlocked.has(achievement.id);
    return `
      <div class="achievement-item ${isUnlocked ? "unlocked" : "locked"}">
        <strong>${isUnlocked ? achievement.title : "Locked"}</strong>
        <span>${achievement.description}</span>
      </div>
    `;
  }).join("");
}

function unlockAchievement(id) {
  const achievement = achievements.find((item) => item.id === id);
  if (!achievement) return;

  const unlocked = new Set(getUnlockedAchievements());
  if (unlocked.has(id)) return;
  unlocked.add(id);
  saveUnlockedAchievements([...unlocked]);
  renderAchievements();
  renderCurrentMenu();
  showAchievementToast(achievement.title);
}

function showAchievementToast(title, prefix = "Achievement unlocked") {
  achievementToast.textContent = prefix ? `${prefix}: ${title}` : title;
  achievementToast.classList.remove("hidden");
  clearTimeout(showAchievementToast.timerId);
  showAchievementToast.timerId = setTimeout(() => {
    achievementToast.classList.add("hidden");
  }, 2600);
}

function checkRunAchievements(reason) {
  if (game.runHits >= 20) unlockAchievement("sharpshooter");
  if (game.bestCombo >= 10) unlockAchievement("combo-10");
  if (reason === "cleared" && game.difficulty === "normal") unlockAchievement("normal-clear");
  if (reason === "cleared" && game.difficulty === "hard") unlockAchievement("hard-clear");
}

function getCoins() {
  return Number(localStorage.getItem(coinKey) || 0);
}

function saveCoins(amount) {
  localStorage.setItem(coinKey, String(Math.max(0, amount)));
}

function addCoins(amount) {
  const earned = Math.max(0, Math.floor(amount));
  if (earned === 0) return 0;
  saveCoins(getCoins() + earned);
  updateLoadoutDisplay();
  return earned;
}

function getMarketItem(itemId) {
  return marketItems.find((item) => item.itemId === itemId) || null;
}

function emptyHuntingBag() {
  return {};
}

function getHuntingBag() {
  try {
    const saved = JSON.parse(localStorage.getItem(huntingBagKey)) || emptyHuntingBag();
    return Object.fromEntries(
      Object.entries(saved)
        .map(([itemId, quantity]) => [itemId, Math.max(0, Math.floor(Number(quantity) || 0))])
        .filter(([, quantity]) => quantity > 0),
    );
  } catch {
    return emptyHuntingBag();
  }
}

function saveHuntingBag(bag) {
  const cleaned = Object.fromEntries(
    Object.entries(bag)
      .map(([itemId, quantity]) => [itemId, Math.max(0, Math.floor(Number(quantity) || 0))])
      .filter(([, quantity]) => quantity > 0),
  );
  localStorage.setItem(huntingBagKey, JSON.stringify(cleaned));
}

function addLootToBag(loot) {
  const bag = getHuntingBag();
  Object.entries(loot || {}).forEach(([itemId, quantity]) => {
    const amount = Math.max(0, Math.floor(Number(quantity) || 0));
    if (amount <= 0) return;
    bag[itemId] = (bag[itemId] || 0) + amount;
  });
  saveHuntingBag(bag);
}

function addLootThisRun(itemId, amount = 1) {
  if (!getMarketItem(itemId)) return;
  game.lootEarnedThisRun[itemId] = (game.lootEarnedThisRun[itemId] || 0) + amount;
}

function lootItemForBird(bird) {
  if (bird.type === "golden") return "golden_bird";
  if (bird.type === "bomb") return "bomb_bird";
  if ((bird.maxHp || 1) > 1) return "tough_bird";
  return "normal_bird";
}

function formatLootList(loot, emptyText = "No hunt loot") {
  const entries = Object.entries(loot || {}).filter(([, quantity]) => quantity > 0);
  if (entries.length === 0) return emptyText;
  return entries
    .map(([itemId, quantity]) => `${getMarketItem(itemId)?.name || itemId} x ${quantity}`)
    .join(", ");
}

function bagTotalValue() {
  return Object.entries(getHuntingBag()).reduce((total, [itemId, quantity]) => {
    const item = getMarketItem(itemId);
    return total + (item?.sellable ? item.sellPrice * quantity : 0);
  }, 0);
}

function sellItem(itemId, amount) {
  const item = getMarketItem(itemId);
  if (!item || !item.sellable) return;

  const bag = getHuntingBag();
  const quantity = bag[itemId] || 0;
  const sold = amount === "all" ? quantity : Math.min(quantity, Math.max(1, Number(amount) || 1));
  if (sold <= 0) return;

  bag[itemId] = Math.max(0, quantity - sold);
  saveHuntingBag(bag);
  addCoins(sold * item.sellPrice);
  showAchievementToast(`Sold ${sold} ${item.name} for ${sold * item.sellPrice} coins`, "");
  renderCurrentMenu();
}

function todayId() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function freshDailyState() {
  return {
    date: todayId(),
    rewardClaimed: false,
    completedTasks: [],
  };
}

function getDailyState() {
  try {
    const state = JSON.parse(localStorage.getItem(dailyStateKey)) || freshDailyState();
    if (state.date !== todayId()) return freshDailyState();
    return {
      date: state.date,
      rewardClaimed: Boolean(state.rewardClaimed),
      completedTasks: Array.isArray(state.completedTasks) ? state.completedTasks : [],
    };
  } catch {
    return freshDailyState();
  }
}

function saveDailyState(state) {
  localStorage.setItem(dailyStateKey, JSON.stringify(state));
}

function claimDailyReward() {
  const state = getDailyState();
  if (state.rewardClaimed) {
    showAchievementToast("Daily bonus already claimed", "");
    return;
  }

  state.rewardClaimed = true;
  saveDailyState(state);
  addCoins(dailyRewardCoins);
  renderDailyReward();
  showAchievementToast(`Daily bonus +${dailyRewardCoins} coins`, "");
}

function completedTaskIds(state = getDailyState()) {
  return new Set(state.completedTasks);
}

function taskProgress(task) {
  return Math.min(task.target, Math.max(0, task.progress()));
}

function taskIsComplete(task) {
  return taskProgress(task) >= task.target;
}

function claimCompletedTasks() {
  const state = getDailyState();
  const completed = completedTaskIds(state);
  let earned = 0;

  dailyTasks.forEach((task) => {
    if (completed.has(task.id) || !taskIsComplete(task)) return;
    completed.add(task.id);
    earned += task.reward;
  });

  if (earned > 0) {
    state.completedTasks = [...completed];
    saveDailyState(state);
    addCoins(earned);
    showAchievementToast(`Daily tasks +${earned} coins`, "");
  }

  renderTasks();
  return earned;
}

function renderDailyReward() {
  const state = getDailyState();
  claimDailyButton.disabled = state.rewardClaimed;
  claimDailyButton.textContent = state.rewardClaimed ? "Claimed" : `Claim +${dailyRewardCoins}`;
  dailyRewardText.textContent = state.rewardClaimed
    ? "Daily bonus claimed. New bonus arrives tomorrow."
    : "Claim today's login bonus before starting a run.";
}

function renderTasks() {
  const completed = completedTaskIds();
  taskList.innerHTML = dailyTasks.map((task) => {
    const progress = taskProgress(task);
    const isClaimed = completed.has(task.id);
    const isReady = !isClaimed && progress >= task.target;
    return `
      <div class="task-item ${isClaimed ? "done" : isReady ? "ready" : ""}">
        <div>
          <strong>${task.title}</strong>
          <span>${task.description}</span>
        </div>
        <div class="task-progress">
          <span>${isClaimed ? "Done" : `${progress} / ${task.target}`}</span>
          <small>+${task.reward} coins</small>
        </div>
      </div>
    `;
  }).join("");
}

function getOwnedWeaponIds() {
  try {
    const saved = JSON.parse(localStorage.getItem(inventoryKey)) || [];
    return [...new Set(["starter-2", ...saved])];
  } catch {
    return ["starter-2"];
  }
}

function saveOwnedWeaponIds(ids) {
  localStorage.setItem(inventoryKey, JSON.stringify([...new Set(["starter-2", ...ids])]));
}

function ownsWeapon(id) {
  return getOwnedWeaponIds().includes(id);
}

function equipWeapon(id) {
  if (!ownsWeapon(id)) return;
  const weapon = getWeapon(id);
  game.weaponId = weapon.id;
  game.maxAmmo = weapon.magazine;
  game.weaponDamage = weapon.damage;
  game.ammo = Math.min(game.ammo || weapon.magazine, weapon.magazine);
  if (!game.running) game.ammo = weapon.magazine;
  localStorage.setItem(equippedWeaponKey, weapon.id);
  updateLoadoutDisplay();
  renderCurrentMenu();
}

function buyWeapon(id) {
  const weapon = getWeapon(id);
  if (ownsWeapon(weapon.id)) {
    equipWeapon(weapon.id);
    return;
  }

  const coins = getCoins();
  if (coins < weapon.price) {
    showAchievementToast(`Need ${weapon.price - coins} more coins`, "");
    return;
  }

  saveCoins(coins - weapon.price);
  saveOwnedWeaponIds([...getOwnedWeaponIds(), weapon.id]);
  equipWeapon(weapon.id);
  showAchievementToast(`Purchased: ${weapon.name}`, "");
}

function updateLoadoutDisplay() {
  const weapon = getWeapon();
  selectedWeaponName.textContent = `${weapon.name} | ${weapon.magazine} shells | ${weapon.damage} dmg`;
  coinBalance.textContent = `${getCoins()} coins`;
  menuCoinBalance.textContent = `${getCoins()} coins`;
  appearanceSummary.textContent = `${getGender().name} | ${getAvatar().name} | ${getSkin().name}`;
}

function weaponCard(weapon, mode) {
  const owned = ownsWeapon(weapon.id);
  const equipped = weapon.id === game.weaponId;
  const action = equipped
    ? "Equipped"
    : owned
      ? "Equip"
      : `Buy ${weapon.price}`;
  const disabled = equipped ? "disabled" : "";
  const dataAttr = owned ? `data-equip="${weapon.id}"` : `data-buy="${weapon.id}"`;
  const buttonClass = owned && !equipped ? "" : "ghost-button";
  return `
    <div class="weapon-card ${equipped ? "equipped" : ""}">
      <div>
        <h3>${weapon.name}</h3>
        <p>${weapon.magazine} shells | ${weapon.damage} damage${owned ? " | Owned" : ` | ${weapon.price} coins`}</p>
      </div>
      <button class="${buttonClass}" type="button" ${dataAttr} ${disabled}>${action}</button>
    </div>
  `;
}

function renderShop() {
  menuEyebrow.textContent = "Coins";
  menuTitle.textContent = "Gun Shop";
  menuContent.innerHTML = `<div class="weapon-list">${weaponCatalog.map((weapon) => weaponCard(weapon, "shop")).join("")}</div>`;
  updateLoadoutDisplay();
  menuOverlay.dataset.menu = "shop";
}

function renderBag() {
  const owned = getOwnedWeaponIds().map(getWeapon);
  menuEyebrow.textContent = "Inventory";
  menuTitle.textContent = "Weapon Backpack";
  menuContent.innerHTML = `<div class="weapon-list">${owned.map((weapon) => weaponCard(weapon, "bag")).join("")}</div>`;
  updateLoadoutDisplay();
  menuOverlay.dataset.menu = "bag";
}

function itemCard(item, quantity, options = {}) {
  const totalValue = item.sellPrice * quantity;
  const sellable = item.sellable && quantity > 0;
  const actions = options.market
    ? `
      <div class="item-actions">
        <button type="button" data-sell-one="${item.itemId}" ${sellable ? "" : "disabled"}>Sell One</button>
        <button class="ghost-button" type="button" data-sell-all="${item.itemId}" ${sellable ? "" : "disabled"}>Sell All</button>
      </div>
    `
    : "";

  return `
    <div class="item-card ${quantity > 0 ? "" : "empty"}">
      <div>
        <h3>${item.name}</h3>
        <p>${item.category} | ${item.type} | ${item.sellable ? `${item.sellPrice} coins each` : "not sellable"}</p>
      </div>
      <div class="item-value">
        <strong>x${quantity}</strong>
        <span>Total ${totalValue}</span>
      </div>
      ${actions}
    </div>
  `;
}

function renderHuntingBag() {
  const bag = getHuntingBag();
  menuEyebrow.textContent = "Loot";
  menuTitle.textContent = "Hunting Bag";
  menuContent.innerHTML = `
    <div class="bag-summary">
      <strong>Total value: ${bagTotalValue()} coins</strong>
      <button type="button" data-open-market>Go to Market</button>
    </div>
    <div class="item-list">
      ${marketItems.map((item) => itemCard(item, bag[item.itemId] || 0)).join("")}
    </div>
  `;
  updateLoadoutDisplay();
  menuOverlay.dataset.menu = "hunting-bag";
}

function renderMarket() {
  const bag = getHuntingBag();
  menuEyebrow.textContent = "Trading";
  menuTitle.textContent = "Market";
  menuContent.innerHTML = `
    <div class="bag-summary">
      <strong>Sell loot for coins</strong>
      <span>Total bag value: ${bagTotalValue()} coins</span>
    </div>
    <div class="item-list">
      ${marketItems.map((item) => itemCard(item, bag[item.itemId] || 0, { market: true })).join("")}
    </div>
  `;
  updateLoadoutDisplay();
  menuOverlay.dataset.menu = "market";
}

function renderAchievementMenu() {
  menuEyebrow.textContent = "Progress";
  menuTitle.textContent = "Achievements";
  menuContent.innerHTML = `<div class="achievement-list">${achievementCardsMarkup()}</div>`;
  updateLoadoutDisplay();
  menuOverlay.dataset.menu = "achievements";
}

function optionButtons(options, current, dataName, className = "choice-button") {
  return Object.entries(options).map(([id, option]) => `
    <button class="${className} ${id === current ? "active" : ""}" type="button" data-${dataName}="${id}">
      ${option.label}
    </button>
  `).join("");
}

function skinButtonsMarkup() {
  return Object.entries(skinOptions).map(([id, skin]) => `
    <button class="skin-button ${id === game.skin ? "active" : ""}" type="button" data-skin="${id}" aria-label="${skin.name}"></button>
  `).join("");
}

function renderAppearanceMenu() {
  menuEyebrow.textContent = "Style";
  menuTitle.textContent = "Appearance";
  menuContent.innerHTML = `
    <div class="settings-list">
      <div class="setting-group">
        <span class="label">Gender</span>
        <div class="choice-grid two">${optionButtons(genderOptions, game.gender, "gender")}</div>
      </div>
      <div class="setting-group">
        <span class="label">Character Color</span>
        <div class="choice-grid">${optionButtons(avatarOptions, game.avatar, "avatar")}</div>
      </div>
      <div class="setting-group">
        <span class="label">Weapon Color</span>
        <div class="skin-picker menu-skin-picker">${skinButtonsMarkup()}</div>
      </div>
    </div>
  `;
  updateLoadoutDisplay();
  menuOverlay.dataset.menu = "appearance";
}

function renderSettingsMenu() {
  menuEyebrow.textContent = "Options";
  menuTitle.textContent = "Settings";
  menuContent.innerHTML = `
    <div class="settings-list">
      <label class="setting-row">
        <span>
          <strong>Game Music</strong>
          <small>Soft background music during a run.</small>
        </span>
        <input type="checkbox" data-setting="music" ${game.musicEnabled ? "checked" : ""}>
      </label>
      <label class="setting-row">
        <span>
          <strong>Hit Sounds</strong>
          <small>Shots, hits, misses, and flock clear sounds.</small>
        </span>
        <input type="checkbox" data-setting="hitSound" ${game.hitSoundEnabled ? "checked" : ""}>
      </label>
      <label class="setting-row range-row">
        <span>
          <strong>Brightness</strong>
          <small data-brightness-value>${Math.round(game.brightness * 100)}%</small>
        </span>
        <input type="range" min="80" max="130" value="${Math.round(game.brightness * 100)}" data-brightness>
      </label>
    </div>
  `;
  updateLoadoutDisplay();
  menuOverlay.dataset.menu = "settings";
}

function renderCurrentMenu() {
  if (menuOverlay.classList.contains("hidden")) return;
  if (menuOverlay.dataset.menu === "shop") renderShop();
  if (menuOverlay.dataset.menu === "bag") renderBag();
  if (menuOverlay.dataset.menu === "hunting-bag") renderHuntingBag();
  if (menuOverlay.dataset.menu === "market") renderMarket();
  if (menuOverlay.dataset.menu === "achievements") renderAchievementMenu();
  if (menuOverlay.dataset.menu === "appearance") renderAppearanceMenu();
  if (menuOverlay.dataset.menu === "settings") renderSettingsMenu();
}

function openMenu(renderFn) {
  menuOverlay.classList.remove("hidden");
  renderFn();
}

function closeMenu() {
  menuOverlay.classList.add("hidden");
}

function formatTime(seconds) {
  return `${seconds.toFixed(1)}s`;
}

function normalizeRoomCode(value) {
  const cleaned = value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12);
  return cleaned || Math.random().toString(36).slice(2, 8).toUpperCase();
}

function setMode(mode) {
  game.selectedMode = mode;
  modeButtons.forEach((button) => {
    button.classList.toggle("active", button.dataset.mode === mode);
  });

  startButton.textContent = mode === "pk" ? "Ready for PK" : mode === "farm" ? "Start Farm" : "Start";
  pkStatus.textContent = mode === "pk"
    ? "Connect to a room, then both players press Ready."
    : mode === "farm"
      ? "Farm Defense: plant carrots, protect crops, then sell harvest in Market."
      : "Enter the same room code on two devices.";
}

function pkPlayers() {
  const localName = getPlayerName();
  const opponentNameValue = pk.opponent?.name || "Waiting";
  const localIsPlayerOne = pk.role === "player1";
  return {
    player1: localIsPlayerOne ? localName : opponentNameValue,
    player2: localIsPlayerOne ? opponentNameValue : localName,
  };
}

function resolvePkRole() {
  if (!pk.opponent?.clientId) {
    pk.role = "player1";
    return pk.role;
  }

  pk.role = pk.clientId < pk.opponent.clientId ? "player1" : "player2";
  return pk.role;
}

function isPkHost() {
  return resolvePkRole() === "player1";
}

function sendPkEvent(event, payload = {}) {
  if (!pk.connected || !pk.channel) return;
  pk.channel.send({
    type: "broadcast",
    event,
    payload: {
      roomCode: pk.roomCode,
      clientId: pk.clientId,
      ...payload,
    },
  });
}

function resetPkMatchState() {
  pk.match = {
    active: false,
    phase: "idle",
    startedAt: 0,
    endsAt: 0,
    timeLeft: pkConfig.duration,
    frenzy: false,
    birds: [],
    scores: { player1: 0, player2: 0 },
    players: pkPlayers(),
    stats: {
      normal: { player1: 0, player2: 0 },
      golden: { player1: 0, player2: 0 },
      bomb: { player1: 0, player2: 0 },
    },
    nextBirdId: 1,
    nextSpawnAt: 0,
    endingStartedAt: 0,
    winner: "Draw",
  };
}

function pkBirdColor(type) {
  return {
    normal: "#3282d8",
    golden: "#f2b84b",
    bomb: "#172033",
  }[type] || "#3282d8";
}

function pickPkBirdType() {
  const frenzy = pk.match.frenzy;
  const goldChance = frenzy ? pkConfig.frenzyGoldChance : pkConfig.goldChance;
  const roll = Math.random();
  if (roll < pkConfig.bombChance) return "bomb";
  if (roll < pkConfig.bombChance + goldChance) return "golden";
  return "normal";
}

function pkBirdScore(type) {
  return {
    normal: 1,
    golden: 5,
    bomb: -3,
  }[type] || 1;
}

function makePkBird(type = pickPkBirdType()) {
  const rect = canvas.getBoundingClientRect();
  const width = Math.max(320, rect.width || 720);
  const height = Math.max(220, rect.height || 480);
  const radius = type === "golden" ? 20 : type === "bomb" ? 18 : 19;
  const direction = Math.random() > 0.5 ? 1 : -1;
  const speed = (type === "golden" ? 1.55 : type === "bomb" ? 1.18 : 1.32) + Math.random() * 0.7;

  return {
    id: `pk-${pk.roomCode}-${pk.match.nextBirdId++}`,
    x: direction > 0 ? -radius - Math.random() * width : width + radius + Math.random() * width,
    y: 46 + Math.random() * (height * 0.58),
    startY: 46 + Math.random() * (height * 0.58),
    type,
    hp: pkConfig.birdHp[type] || 1,
    maxHp: pkConfig.birdHp[type] || 1,
    scoreValue: pkBirdScore(type),
    alive: true,
    claimedBy: null,
    removedAt: null,
    radius,
    direction,
    speed,
    phase: Math.random() * Math.PI * 2,
    flap: Math.random() * Math.PI * 2,
    color: pkBirdColor(type),
    hitFlash: 0,
  };
}

function serializePkMatch() {
  return {
    phase: pk.match.phase,
    startedAt: pk.match.startedAt,
    endsAt: pk.match.endsAt,
    timeLeft: pk.match.timeLeft,
    frenzy: pk.match.frenzy,
    birds: pk.match.birds,
    scores: pk.match.scores,
    players: pk.match.players,
    stats: pk.match.stats,
    nextBirdId: pk.match.nextBirdId,
    endingStartedAt: pk.match.endingStartedAt,
    winner: pk.match.winner,
  };
}

function applyPkSync(matchState) {
  if (!matchState) return;
  const previous = new Map(pk.match.birds.map((bird) => [bird.id, bird]));
  pk.match.active = true;
  pk.match.phase = matchState.phase;
  pk.match.startedAt = matchState.startedAt;
  pk.match.endsAt = matchState.endsAt;
  pk.match.timeLeft = matchState.timeLeft;
  pk.match.frenzy = matchState.frenzy;
  pk.match.scores = matchState.scores || pk.match.scores;
  pk.match.players = matchState.players || pk.match.players;
  pk.match.stats = matchState.stats || pk.match.stats;
  pk.match.nextBirdId = matchState.nextBirdId || pk.match.nextBirdId;
  pk.match.endingStartedAt = matchState.endingStartedAt || 0;
  pk.match.winner = matchState.winner || "Draw";
  pk.match.birds = (matchState.birds || []).map((bird) => {
    const oldBird = previous.get(bird.id);
    if (oldBird?.alive && !bird.alive) {
      createPkKillVisual(bird);
      createFeathers(bird);
    }
    return { ...oldBird, ...bird };
  });
  updateHud();
}

function sendPkSync(force = false) {
  if (!isPkHost()) return;
  const now = Date.now();
  if (!force && now - pk.syncSentAt < pkConfig.syncMs) return;
  pk.syncSentAt = now;
  sendPkEvent("pk-sync", { match: serializePkMatch() });
}

function startPkMatch(options = {}) {
  if (!pk.connected) {
    pkStatus.textContent = "Connect to a room before starting PK.";
    return;
  }

  resolvePkRole();
  clearInterval(game.timerId);
  cancelAnimationFrame(game.animationId);
  clearInterval(pk.countdownId);
  pk.countdownId = null;

  const now = Date.now();
  resetPkMatchState();
  pk.match.active = true;
  pk.match.phase = "playing";
  pk.match.startedAt = options.startedAt || now;
  pk.match.endsAt = options.endsAt || now + pkConfig.duration * 1000;
  pk.match.timeLeft = pkConfig.duration;
  pk.match.players = options.players || pkPlayers();
  pk.match.nextSpawnAt = now;

  game.running = true;
  game.score = 0;
  game.combo = 0;
  game.bestCombo = 0;
  game.runHits = 0;
  game.runMisses = 0;
  game.bullets = [];
  game.fallingBirds = [];
  game.feathers = [];
  game.hitBursts = [];
  game.crosshair.visible = false;
  game.ammo = game.maxAmmo;
  game.reloading = false;
  game.reloadEndsAt = 0;
  game.transition = null;
  overlay.classList.add("hidden");
  resultPanel.classList.add("hidden");
  pkResultActions.classList.add("hidden");
  startButton.classList.remove("hidden");
  pkStatus.textContent = `${pk.role === "player1" ? "You are Player 1" : "You are Player 2"}. PK started.`;
  playSound("start");
  startMusic();

  if (isPkHost()) {
    for (let i = 0; i < 5; i += 1) pk.match.birds.push(makePkBird());
    sendPkEvent("pk-start", {
      startedAt: pk.match.startedAt,
      endsAt: pk.match.endsAt,
      players: pk.match.players,
    });
    sendPkSync(true);
  }

  updateHud();
  game.animationId = requestAnimationFrame(pkLoop);
}

function pkLoop() {
  if (!pk.match.active) return;
  updateReload();
  updateCrosshair();
  updatePkMatch();
  updateBullets();
  updateFallingBirds();
  updateFeathers();
  draw();
  game.animationId = requestAnimationFrame(pkLoop);
}

function updatePkMatch() {
  const now = Date.now();
  pk.match.timeLeft = Math.max(0, Math.ceil((pk.match.endsAt - now) / 1000));
  pk.match.frenzy = pk.match.timeLeft <= pkConfig.frenzyAt && pk.match.phase === "playing";

  if (pk.match.phase === "playing") {
    updatePkBirds();
    if (isPkHost()) {
      maybeSpawnPkBird(now);
      sendPkSync();
      if (pk.match.timeLeft <= 0) {
        pk.match.phase = "ending";
        pk.match.endingStartedAt = now;
        pk.match.birds = pk.match.birds.map((bird) => ({ ...bird, alive: false, removedAt: now }));
        sendPkSync(true);
      }
    }
  } else if (pk.match.phase === "ending") {
    if (isPkHost() && now - pk.match.endingStartedAt >= pkConfig.resultDelayMs) {
      finishPkMatch();
    }
  }

  updateHud();
}

function maybeSpawnPkBird(now) {
  const aliveCount = pk.match.birds.filter((bird) => bird.alive).length;
  const maxBirds = pk.match.frenzy ? pkConfig.frenzyMaxBirds : pkConfig.normalMaxBirds;
  if (aliveCount >= maxBirds || now < pk.match.nextSpawnAt) return;

  pk.match.birds.push(makePkBird());
  pk.match.nextSpawnAt = now + (pk.match.frenzy ? pkConfig.frenzySpawnMs : pkConfig.normalSpawnMs);
}

function updatePkBirds() {
  const rect = canvas.getBoundingClientRect();
  const width = rect.width || 720;
  const height = rect.height || 480;
  const now = Date.now();

  pk.match.birds.forEach((bird) => {
    if (!bird.alive) return;
    birdMotion(bird, { skill: bird.type === "golden" ? "dash" : bird.type === "bomb" ? "swoop" : "zigzag" });
    if (bird.direction > 0 && bird.x > width + bird.radius) bird.x = -bird.radius;
    if (bird.direction < 0 && bird.x < -bird.radius) bird.x = width + bird.radius;
    bird.y = Math.max(28, Math.min(height * 0.74, bird.y));
    bird.hitFlash = Math.max(0, (bird.hitFlash || 0) - 1);
  });

  if (isPkHost()) {
    pk.match.birds = pk.match.birds.filter((bird) => bird.alive || !bird.removedAt || now - bird.removedAt < 650);
  }
}

function clickPkTarget(event) {
  if (!pk.match.active || pk.match.phase !== "playing") return;
  const rect = canvas.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  game.crosshair.x = x;
  game.crosshair.y = y;
  game.crosshair.visible = true;

  if (!spendShell()) return;

  const hit = [...pk.match.birds]
    .filter((bird) => bird.alive)
    .sort((a, b) => Math.hypot(x - a.x, y - a.y) - Math.hypot(x - b.x, y - b.y))
    .find((bird) => pointInside(bird, x, y));

  fireBullet({ x, y });
  if (!hit) {
    game.runMisses += 1;
    return;
  }

  game.runHits += 1;
  if (isPkHost()) {
    applyPkHit(hit.id, pk.role);
    sendPkSync(true);
  } else {
    hit.hitFlash = 5;
    sendPkEvent("pk-hit", { birdId: hit.id, playerRole: pk.role });
  }
}

function applyPkHit(birdId, playerRole) {
  const bird = pk.match.birds.find((item) => item.id === birdId);
  if (!bird || !bird.alive) return false;

  bird.hitFlash = 7;
  bird.hp -= 1;
  if (bird.type === "bomb") bird.hp = 0;
  if (bird.hp > 0) return true;

  bird.alive = false;
  bird.claimedBy = playerRole;
  bird.removedAt = Date.now();
  const multiplier = pk.match.frenzy ? pkConfig.scoreMultiplier : 1;
  const value = bird.scoreValue * multiplier;
  pk.match.scores[playerRole] = (pk.match.scores[playerRole] || 0) + value;
  pk.match.stats[bird.type][playerRole] = (pk.match.stats[bird.type][playerRole] || 0) + 1;
  createPkKillVisual(bird);
  createFeathers(bird);
  game.hitBursts.push({ x: bird.x, y: bird.y, radius: 8, life: 18, color: bird.type === "bomb" ? "#e23d52" : pkBirdColor(bird.type) });
  playSound(bird.type === "bomb" ? "miss" : "hit");
  return true;
}

function createPkKillVisual(bird) {
  if (!bird || bird.visualized) return;
  bird.visualized = true;
  game.fallingBirds.push({
    ...bird,
    vx: -bird.direction * (1 + Math.random() * 1.8),
    vy: -2.2 - Math.random() * 1.6,
    gravity: 0.18,
    rotation: 0,
    spin: -0.12 + Math.random() * 0.24,
    life: 90,
  });
}

function handlePkHitRequest(payload) {
  if (!payload || payload.clientId === pk.clientId || !isPkHost()) return;
  if (payload.roomCode !== pk.roomCode || pk.match.phase !== "playing") return;
  if (payload.playerRole !== "player1" && payload.playerRole !== "player2") return;
  applyPkHit(payload.birdId, payload.playerRole);
  sendPkSync(true);
}

function finishPkMatch() {
  if (pk.match.phase === "ended") return;
  pk.match.phase = "ended";
  pk.match.active = false;
  pk.match.timeLeft = 0;
  game.running = false;
  stopMusic();

  const p1Score = pk.match.scores.player1 || 0;
  const p2Score = pk.match.scores.player2 || 0;
  pk.match.winner = p1Score > p2Score ? "Player 1 Wins" : p2Score > p1Score ? "Player 2 Wins" : "Draw";
  sendPkEvent("pk-finish", { match: serializePkMatch() });
  showPkResults();
}

function showPkResults(matchState = null) {
  if (matchState) applyPkSync(matchState);
  pk.match.phase = "ended";
  pk.match.active = false;
  game.running = false;
  stopMusic();
  const stats = pk.match.stats;
  const p1Score = pk.match.scores.player1 || 0;
  const p2Score = pk.match.scores.player2 || 0;
  const winner = p1Score > p2Score ? "Player 1 Wins" : p2Score > p1Score ? "Player 2 Wins" : "Draw";
  pk.match.winner = winner;

  resultPanel.classList.add("hidden");
  startButton.classList.add("hidden");
  pkResultActions.classList.remove("hidden");
  overlay.querySelector("h1").textContent = winner;
  overlay.querySelector("p").textContent =
    `${pk.match.players.player1}: ${p1Score} | ${pk.match.players.player2}: ${p2Score}. ` +
    `Normal birds ${stats.normal.player1 + stats.normal.player2}, golden birds ${stats.golden.player1 + stats.golden.player2}, bomb birds ${stats.bomb.player1 + stats.bomb.player2}.`;
  overlay.classList.remove("hidden");
  updateHud();
  updatePkPanel();
}

function backToMenu() {
  pk.match.active = false;
  pk.match.phase = "idle";
  if (farm.active || farm.phase === "ended") resetFarmState();
  game.running = false;
  cancelAnimationFrame(game.animationId);
  stopMusic();
  pkResultActions.classList.add("hidden");
  startButton.classList.remove("hidden");
  startButton.textContent = game.selectedMode === "pk" ? "Ready for PK" : game.selectedMode === "farm" ? "Start Farm" : "Start";
  overlay.querySelector("h1").textContent = "Bird Rush";
  overlay.querySelector("p").textContent = "Pick a difficulty, tune your hunter, and clear every flying flock.";
  overlay.classList.remove("hidden");
  renderBoss();
  updateHud();
  draw();
}

function updatePkPanel() {
  const players = pk.match.players || pkPlayers();
  const aliveCount = pk.match.birds.filter((bird) => bird.alive).length;
  pkPlayerOneName.textContent = players.player1 || "Player 1";
  pkPlayerTwoName.textContent = players.player2 || "Player 2";
  pkPlayerOneScore.textContent = pk.match.scores.player1 || 0;
  pkPlayerTwoScore.textContent = pk.match.scores.player2 || 0;
  pkRoleLabel.textContent = pk.connected ? `You are ${pk.role === "player2" ? "Player 2" : "Player 1"}` : "Not joined";
  pkFrenzyLabel.textContent = pk.match.frenzy ? "Frenzy Time" : "Off";
  if (pk.match.active || pk.match.phase === "ended") {
    bossIcon.className = `boss-icon ${pk.match.frenzy ? "cardinal" : "jay"}`;
    bossIcon.textContent = pk.match.frenzy ? "PK!" : "PK";
    bossStage.textContent = `Room ${pk.roomCode || "-"}`;
    bossName.textContent = "Two Player PK";
    bossSkillText.textContent = pk.match.frenzy ? "Last 10 seconds: score is doubled" : "Shared birds: first hit claims the score";
    bossHealthText.textContent = `${aliveCount} shared birds`;
    bossHealthFill.style.width = `${pk.match.phase === "ended" ? 100 : Math.max(0, Math.min(100, (pkConfig.duration - pk.match.timeLeft) / pkConfig.duration * 100))}%`;
  }
}

function resetFarmState() {
  farm.active = false;
  farm.phase = "idle";
  farm.timeLeft = farmConfig.FARM_ROUND_TIME;
  farm.startedAt = 0;
  farm.plots = Array.from({ length: farmConfig.FARM_PLOT_COUNT }, (_, index) => ({
    id: `plot-${index + 1}`,
    index,
    crop: null,
  }));
  farm.birds = [];
  farm.nextCropId = 1;
  farm.nextBirdId = 1;
  farm.nextSpawnAt = 0;
  farm.harvestedCarrot = 0;
  farm.lostCrops = 0;
  farm.birdsDefeated = 0;
  farm.runHits = 0;
  farm.runMisses = 0;
  farm.bestCombo = 0;
  farm.combo = 0;
  farm.addedToBag = false;
}

function cropProgress(crop, now = Date.now()) {
  if (!crop) return 0;
  return Math.min(100, Math.floor(((now - crop.plantedAt) / 1000 / crop.growTime) * 100));
}

function plantCarrot(plot) {
  if (!farm.active || farm.phase !== "playing" || plot.crop) return;
  plot.crop = {
    id: `carrot-${farm.nextCropId++}`,
    cropType: "carrot",
    growth: 0,
    plantedAt: Date.now(),
    growTime: farmConfig.CARROT_GROW_TIME,
    hp: farmConfig.CARROT_HP,
    maxHp: farmConfig.CARROT_HP,
    status: "growing",
  };
  showAchievementToast("Carrot planted", "");
}

function harvestCrop(plot) {
  const crop = plot.crop;
  if (!crop || crop.status !== "mature") return;
  crop.status = "harvested";
  farm.harvestedCarrot += 1;
  plot.crop = null;
  showAchievementToast("Carrot harvested into Bag", "");
}

function damageCrop(plot, damage = farmConfig.FARM_BIRD_DAMAGE) {
  const crop = plot?.crop;
  if (!crop || crop.status === "dead" || crop.status === "harvested") return;
  crop.hp = Math.max(0, crop.hp - damage);
  if (crop.hp <= 0) {
    crop.status = "dead";
    farm.lostCrops += 1;
  }
}

function farmPlotRects() {
  const rect = canvas.getBoundingClientRect();
  const gap = 10;
  const plotWidth = Math.min(112, (rect.width - gap * (farmConfig.FARM_PLOT_COUNT + 1)) / farmConfig.FARM_PLOT_COUNT);
  const plotHeight = 78;
  const totalWidth = plotWidth * farmConfig.FARM_PLOT_COUNT + gap * (farmConfig.FARM_PLOT_COUNT - 1);
  const startX = (rect.width - totalWidth) / 2;
  const y = rect.height - plotHeight - 14;
  return farm.plots.map((plot, index) => ({
    plot,
    x: startX + index * (plotWidth + gap),
    y,
    width: plotWidth,
    height: plotHeight,
  }));
}

function plotCenter(plotId) {
  const found = farmPlotRects().find((item) => item.plot.id === plotId);
  if (!found) return { x: 0, y: 0 };
  return { x: found.x + found.width / 2, y: found.y + found.height / 2 };
}

function farmTargets() {
  return farm.plots.filter((plot) => plot.crop && plot.crop.status !== "dead" && plot.crop.status !== "harvested");
}

function makeFarmBird() {
  const targets = farmTargets();
  if (targets.length === 0) return null;
  const rect = canvas.getBoundingClientRect();
  const targetPlot = targets[Math.floor(Math.random() * targets.length)];
  const target = plotCenter(targetPlot.id);
  const radius = 18;
  const direction = Math.random() > 0.5 ? 1 : -1;
  return {
    id: `farm-bird-${farm.nextBirdId++}`,
    x: direction > 0 ? -radius : rect.width + radius,
    y: 48 + Math.random() * (rect.height * 0.46),
    targetX: target.x,
    targetY: target.y,
    targetPlotId: targetPlot.id,
    hp: 1,
    maxHp: 1,
    damage: farmConfig.FARM_BIRD_DAMAGE,
    speed: farmConfig.FARM_BIRD_SPEED + Math.random() * 0.35,
    radius,
    direction,
    flap: Math.random() * Math.PI * 2,
    color: "#64748b",
    hitFlash: 0,
  };
}

function startFarmDefense() {
  clearInterval(game.timerId);
  cancelAnimationFrame(game.animationId);
  clearInterval(pk.countdownId);
  pk.countdownId = null;

  resetFarmState();
  farm.active = true;
  farm.phase = "playing";
  farm.startedAt = Date.now();
  farm.nextSpawnAt = Date.now() + 900;

  game.running = true;
  game.score = 0;
  game.combo = 0;
  game.bestCombo = 0;
  game.runHits = 0;
  game.runMisses = 0;
  game.bullets = [];
  game.fallingBirds = [];
  game.feathers = [];
  game.hitBursts = [];
  game.crosshair.visible = false;
  game.ammo = game.maxAmmo;
  game.reloading = false;
  game.reloadEndsAt = 0;
  game.transition = null;
  resultPanel.classList.add("hidden");
  pkResultActions.classList.add("hidden");
  startButton.classList.remove("hidden");
  overlay.classList.add("hidden");
  pkStatus.textContent = "Farm Defense started. Click empty plots to plant carrots.";
  playSound("start");
  startMusic();
  updateFarmPanel();
  updateHud();
  game.animationId = requestAnimationFrame(farmLoop);
}

function farmLoop() {
  if (!farm.active) return;
  updateReload();
  updateCrosshair();
  updateFarm();
  updateBullets();
  updateFallingBirds();
  updateFeathers();
  draw();
  game.animationId = requestAnimationFrame(farmLoop);
}

function updateFarm() {
  const now = Date.now();
  farm.timeLeft = Math.max(0, farmConfig.FARM_ROUND_TIME - Math.floor((now - farm.startedAt) / 1000));

  farm.plots.forEach((plot) => {
    const crop = plot.crop;
    if (!crop || crop.status !== "growing") return;
    crop.growth = cropProgress(crop, now);
    if (crop.growth >= 100) {
      crop.status = "mature";
      harvestCrop(plot);
    }
  });

  if (now >= farm.nextSpawnAt) {
    const bird = makeFarmBird();
    if (bird) farm.birds.push(bird);
    farm.nextSpawnAt = now + farmConfig.FARM_BIRD_SPAWN_INTERVAL;
  }

  updateFarmBirds();
  updateFarmPanel();
  updateHud();
  if (farm.timeLeft <= 0) endFarmDefense();
}

function updateFarmBirds() {
  farm.birds.forEach((bird) => {
    const dx = bird.targetX - bird.x;
    const dy = bird.targetY - bird.y;
    const distance = Math.max(1, Math.hypot(dx, dy));
    bird.x += (dx / distance) * bird.speed;
    bird.y += (dy / distance) * bird.speed;
    bird.flap += 0.24;
    bird.hitFlash = Math.max(0, (bird.hitFlash || 0) - 1);
    if (distance <= bird.radius + 8) {
      const plot = farm.plots.find((item) => item.id === bird.targetPlotId);
      damageCrop(plot, bird.damage);
      bird.done = true;
    }
  });
  farm.birds = farm.birds.filter((bird) => !bird.done);
}

function clickFarm(event) {
  if (!farm.active || farm.phase !== "playing") return;
  const rect = canvas.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  game.crosshair.x = x;
  game.crosshair.y = y;
  game.crosshair.visible = true;

  const plotHit = farmPlotRects().find((item) => (
    x >= item.x && x <= item.x + item.width && y >= item.y && y <= item.y + item.height
  ));
  if (plotHit && !plotHit.plot.crop) {
    plantCarrot(plotHit.plot);
    updateFarmPanel();
    draw();
    return;
  }

  if (!spendShell()) return;
  const hit = [...farm.birds]
    .sort((a, b) => Math.hypot(x - a.x, y - a.y) - Math.hypot(x - b.x, y - b.y))
    .find((bird) => pointInside(bird, x, y));

  fireBullet({ x, y });
  if (!hit) {
    farm.runMisses += 1;
    farm.combo = 0;
    return;
  }

  hit.hp -= game.weaponDamage;
  hit.hitFlash = 7;
  farm.runHits += 1;
  farm.combo += 1;
  farm.bestCombo = Math.max(farm.bestCombo, farm.combo);
  if (hit.hp <= 0) {
    farm.birdsDefeated += 1;
    farm.birds = farm.birds.filter((bird) => bird !== hit);
    game.fallingBirds.push({
      ...hit,
      vx: hit.direction * (1.2 + Math.random()),
      vy: -1.8 - Math.random(),
      gravity: 0.24,
      rotation: 0,
      spin: hit.direction * 0.18,
      life: 80,
    });
    createFeathers(hit);
    game.hitBursts.push({ x: hit.x, y: hit.y, radius: 8, life: 18, color: hit.color });
    playSound("hit");
  }
}

function addFarmHarvestToBag() {
  if (farm.addedToBag || farm.harvestedCarrot <= 0) return;
  addLootToBag({ carrot: farm.harvestedCarrot });
  farm.addedToBag = true;
}

function endFarmDefense() {
  if (!farm.active) return;
  farm.phase = "ended";
  farm.active = false;
  game.running = false;
  cancelAnimationFrame(game.animationId);
  stopMusic();
  addFarmHarvestToBag();
  showFarmResults();
  updateHud();
  draw();
}

function showFarmResults() {
  const totalShots = farm.runHits + farm.runMisses;
  const accuracy = totalShots > 0 ? Math.round((farm.runHits / totalShots) * 100) : 0;
  const totalValue = farm.harvestedCarrot * farmConfig.CARROT_SELL_PRICE;

  resultPanel.classList.add("hidden");
  pkResultActions.classList.remove("hidden");
  startButton.classList.add("hidden");
  restartPkButton.textContent = "Play Again";
  backToMenuButton.textContent = "Back to Menu";
  overlay.querySelector("h1").textContent = "Farm Defense Complete";
  overlay.querySelector("p").textContent =
    `Harvested Carrot x ${farm.harvestedCarrot}. Potential value ${totalValue} coins. ` +
    `Lost crops ${farm.lostCrops}, birds defeated ${farm.birdsDefeated}, best combo x${farm.bestCombo}, accuracy ${accuracy}%. Harvest added to Bag.`;
  overlay.classList.remove("hidden");
  pkStatus.textContent = "Farm harvest was added to Bag. Open Market to sell crops.";
}

function updateFarmPanel() {
  if (!farm.active && farm.phase !== "ended") return;
  bossIcon.className = "boss-icon sparrow";
  bossIcon.textContent = "FD";
  bossStage.textContent = "Farm Defense";
  bossName.textContent = "Carrot Field";
  bossSkillText.textContent = `Harvested ${farm.harvestedCarrot} | Lost ${farm.lostCrops} | Birds defeated ${farm.birdsDefeated}`;
  bossHealthText.textContent = `${farm.timeLeft}s | ${getWeapon().name} | ${getPowerStatus()}`;
  bossHealthFill.style.width = `${Math.max(0, Math.min(100, (farmConfig.FARM_ROUND_TIME - farm.timeLeft) / farmConfig.FARM_ROUND_TIME * 100))}%`;
}

function phaseLabel(state) {
  if (!state) return "-";
  if (state.clearTime) return formatTime(state.clearTime);
  if (state.phase === "playing") return `${state.timeLeft}s left`;
  if (state.phase === "ended") return "Not cleared";
  return "Ready";
}

function localPkState() {
  const bosses = getBosses();
  resolvePkRole();
  return {
    clientId: pk.clientId,
    roomCode: pk.roomCode,
    name: game.playerName || getPlayerName(),
    score: game.score,
    difficulty: getDifficulty().label,
    bossIndex: game.bossIndex,
    bossesDefeated: game.bossesDefeated,
    totalBosses: bosses.length,
    timeLeft: game.timeLeft,
    clearTime: game.clearTime,
    ready: pk.ready,
    gender: getGender().name,
    avatar: getAvatar().name,
    skin: getSkin().name,
    pkMode: true,
    role: pk.role,
    pkScore: pk.match.scores[pk.role] || 0,
    pkPhase: pk.match.phase,
    phase: pk.match.phase === "playing" ? "playing" : pk.ready ? "ready" : game.running ? "playing" : game.startedAt ? "ended" : "ready",
    updatedAt: Date.now(),
  };
}

function comparePkResults(localState, opponentState) {
  if (!opponentState) return "Waiting for opponent";
  if (localState.phase !== "ended" || opponentState.phase !== "ended") {
    if (localState.phase === "ended") return "Waiting for result";
    if (opponentState.phase === "ended") return "Opponent finished";
    return "Live match";
  }

  const localCleared = Number.isFinite(localState.clearTime);
  const opponentCleared = Number.isFinite(opponentState.clearTime);
  let result = 0;

  if (localCleared && opponentCleared) {
    result = opponentState.clearTime - localState.clearTime;
  } else if (localCleared !== opponentCleared) {
    result = localCleared ? 1 : -1;
  } else {
    result = localState.score - opponentState.score;
  }

  if (result > 0) return "You win";
  if (result < 0) return "You lose";
  return "Tie";
}

function renderOpponent() {
  const opponent = pk.opponent;

  if (!pk.connected) {
    opponentTitle.textContent = "No opponent connected";
    pkOutcome.textContent = "Solo mode";
    opponentName.textContent = "Waiting";
    opponentScore.textContent = "0";
    opponentBosses.textContent = "0 / 0";
    opponentTime.textContent = "-";
    updatePkPanel();
    return;
  }

  opponentTitle.textContent = `Room ${pk.roomCode}`;
  if (!opponent) {
    pkOutcome.textContent = "Waiting";
    opponentName.textContent = "Waiting";
    opponentScore.textContent = "0";
    opponentBosses.textContent = "0 / 0";
    opponentTime.textContent = "-";
    updatePkPanel();
    return;
  }

  opponentName.textContent = opponent.name || "Opponent";
  opponentScore.textContent = pk.match.active || pk.match.phase === "ended" ? opponent.pkScore || 0 : opponent.score || 0;
  opponentBosses.textContent = `${opponent.bossesDefeated || 0} / ${opponent.totalBosses || 0}`;
  opponentTime.textContent = pk.match.active
    ? `${pk.match.timeLeft}s`
    : opponent.ready && opponent.phase === "ready" ? "Ready" : phaseLabel(opponent);
  pkOutcome.textContent = pk.match.active || pk.match.phase === "ended"
    ? pk.match.winner || "Live PK"
    : comparePkResults(localPkState(), opponent);
  updatePkPanel();
  if (pk.countdownId && (!pk.ready || !opponent.ready || opponent.phase !== "ready")) {
    cancelPkCountdown("Countdown canceled. Waiting for both players.");
  }
  maybeStartPkCountdown();
}

function sendPkState(force = false) {
  if (!pk.connected || !pk.channel) return;

  const now = Date.now();
  if (!force && now - pk.lastSentAt < 350) return;
  pk.lastSentAt = now;

  pk.channel.send({
    type: "broadcast",
    event: "state",
    payload: localPkState(),
  });
  renderOpponent();
}

async function leavePkRoom() {
  if (pk.channel && supabaseClient) {
    await supabaseClient.removeChannel(pk.channel);
  }
  pk.channel = null;
  pk.connected = false;
  pk.opponent = null;
  pk.roomCode = "";
  pk.ready = false;
  pk.role = null;
  resetPkMatchState();
  game.running = false;
  cancelAnimationFrame(game.animationId);
  stopMusic();
  clearInterval(pk.countdownId);
  pk.countdownId = null;
  readyPkButton.textContent = "Ready";
  pkStatus.textContent = "Disconnected. Enter a room code to play online.";
  renderOpponent();
}

async function connectPkRoom() {
  if (!supabaseClient) {
    pkStatus.textContent = "Online PK is unavailable. Supabase could not load.";
    return;
  }

  await leavePkRoom();
  const roomCode = normalizeRoomCode(pkRoomInput.value);
  pkRoomInput.value = roomCode;
  pk.roomCode = roomCode;
  pkStatus.textContent = `Connecting to room ${roomCode}...`;

  pk.channel = supabaseClient.channel(`click-rush-pk-${roomCode}`, {
    config: { broadcast: { self: false } },
  });

  pk.channel.on("broadcast", { event: "state" }, ({ payload }) => {
    if (!payload || payload.clientId === pk.clientId) return;
    pk.opponent = payload;
    resolvePkRole();
    renderOpponent();
  });

  pk.channel.on("broadcast", { event: "pk-start" }, ({ payload }) => {
    if (!payload || payload.clientId === pk.clientId || payload.roomCode !== pk.roomCode) return;
    startPkMatch({
      startedAt: payload.startedAt,
      endsAt: payload.endsAt,
      players: payload.players,
    });
  });

  pk.channel.on("broadcast", { event: "pk-sync" }, ({ payload }) => {
    if (!payload || payload.clientId === pk.clientId || payload.roomCode !== pk.roomCode) return;
    if (!isPkHost()) applyPkSync(payload.match);
  });

  pk.channel.on("broadcast", { event: "pk-hit" }, ({ payload }) => {
    handlePkHitRequest(payload);
  });

  pk.channel.on("broadcast", { event: "pk-finish" }, ({ payload }) => {
    if (!payload || payload.clientId === pk.clientId || payload.roomCode !== pk.roomCode) return;
    showPkResults(payload.match);
  });

  pk.channel.subscribe((status) => {
    if (status === "SUBSCRIBED") {
      pk.connected = true;
      pk.ready = false;
      readyPkButton.textContent = "Ready";
      pkStatus.textContent = `Connected to room ${roomCode}. Share this code with your opponent.`;
      sendPkState(true);
      renderOpponent();
    } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
      pkStatus.textContent = "Could not connect. Try again or use another room code.";
    }
  });
}

function togglePkReady() {
  if (!pk.connected) {
    pkStatus.textContent = "Connect to a room before readying up.";
    return;
  }
  if (game.running) return;
  setMode("pk");
  pk.ready = !pk.ready;
  readyPkButton.textContent = pk.ready ? "Cancel" : "Ready";
  pkStatus.textContent = pk.ready ? "Ready. Waiting for opponent..." : "Ready canceled.";
  if (!pk.ready) cancelPkCountdown("Ready canceled.");
  sendPkState(true);
  maybeStartPkCountdown();
}

function cancelPkCountdown(message) {
  clearInterval(pk.countdownId);
  pk.countdownId = null;
  if (message) pkStatus.textContent = message;
}

function maybeStartPkCountdown() {
  if (!pk.connected || pk.countdownId || game.running) return;
  if (!pk.ready || !pk.opponent || !pk.opponent.ready || pk.opponent.phase !== "ready") return;

  let count = 3;
  pkStatus.textContent = `Both ready. Starting in ${count}...`;
  pk.countdownId = setInterval(() => {
    count -= 1;
    if (count > 0) {
      pkStatus.textContent = `Both ready. Starting in ${count}...`;
      return;
    }

    clearInterval(pk.countdownId);
    pk.countdownId = null;
    pk.ready = false;
    readyPkButton.textContent = "Ready";
    pkStatus.textContent = "Go!";
    startPkMatch();
  }, 1000);
}

function currentBoss() {
  const bosses = getBosses();
  return bosses[Math.min(game.bossIndex, bosses.length - 1)];
}

function renderBoss() {
  const bosses = getBosses();
  const boss = currentBoss();
  const remaining = game.birds.length;
  const total = Math.max(1, game.flockTotal || bossMaxHp());
  const progressPercent = game.bossIndex >= bosses.length ? 100 : ((total - remaining) / total) * 100;

  bossIcon.className = `boss-icon ${game.bossIndex >= bosses.length ? "cleared" : boss.className}`;
  bossIcon.textContent = game.bossIndex >= bosses.length ? "KO" : boss.icon;
  bossStage.textContent = game.bossIndex >= bosses.length
    ? "All clear"
    : `Flock ${game.bossIndex + 1} / ${bosses.length}`;
  bossName.textContent = game.bossIndex >= bosses.length ? "Bird Rush Cleared" : boss.name;
  bossSkillText.textContent = game.bossIndex >= bosses.length ? "Pattern: cleared" : boss.skillText;
  bossHealthText.textContent = game.bossIndex >= bosses.length
    ? `${game.bossesDefeated} flocks cleared`
    : `${total - remaining} / ${total} birds | ${birdMaxHp()} HP`;
  bossHealthFill.style.width = `${Math.max(0, Math.min(100, progressPercent))}%`;
}

function resetBosses() {
  game.bossIndex = 0;
  game.bossesDefeated = 0;
  game.bossHp = 0;
  game.flockTotal = 0;
  game.birds = [];
  game.bullets = [];
  game.fallingBirds = [];
  game.feathers = [];
  game.hitBursts = [];
  game.transition = null;
  game.muzzleFlash = 0;
  game.shake = 0;
  game.ammo = game.maxAmmo;
  game.reloading = false;
  game.reloadEndsAt = 0;
  game.decoy = null;
  game.powerUp = null;
  game.doubleDamageUntil = 0;
  game.shieldHits = 0;
  bossDamageText.textContent = "";
  spawnFlock();
  renderBoss();
}

function showBossDamage(damage) {
  bossDamageText.textContent = damage;
  bossDamageText.classList.remove("pop");
  bossIcon.classList.add("hit");
  bossHealthFill.classList.add("hit");

  requestAnimationFrame(() => bossDamageText.classList.add("pop"));
  setTimeout(() => {
    bossIcon.classList.remove("hit");
    bossHealthFill.classList.remove("hit");
  }, 160);
}

function spawnFlock() {
  const boss = currentBoss();
  const total = bossMaxHp();
  const rect = canvas.getBoundingClientRect();
  const width = Math.max(320, rect.width || 720);
  const height = Math.max(220, rect.height || 480);
  const difficulty = getDifficulty();

  game.flockTotal = total;
  game.transition = null;
  game.flockMisses = 0;
  const hp = birdMaxHp();
  game.birds = Array.from({ length: total }, (_, index) => {
    const radius = Math.max(16, Math.round(difficulty.radiusMin + Math.random() * difficulty.radiusRange * 0.35));
    const direction = Math.random() > 0.5 ? 1 : -1;
    const speedBase = (0.75 + Math.random() * 0.75 + game.bossIndex * 0.08) * difficulty.speedMultiplier;
    const skillBoost = boss.skill === "fast" ? 0.7 : boss.skill === "storm" ? 0.35 : boss.skill === "dive" ? 0.45 : 0;
    return {
      id: `${game.bossIndex}-${index}-${Date.now()}`,
      x: direction > 0 ? -radius - Math.random() * width : width + radius + Math.random() * width,
      y: 44 + Math.random() * (height * 0.58),
      startY: 44 + Math.random() * (height * 0.58),
      radius,
      direction,
      speed: speedBase + skillBoost,
      phase: Math.random() * Math.PI * 2,
      flap: Math.random() * Math.PI * 2,
      color: birdColor(boss.className),
      hp,
      maxHp: hp,
      hitFlash: 0,
      hit: false,
    };
  });
  updateHud();
}

function birdColor(className) {
  return {
    sparrow: "#b7791f",
    jay: "#3282d8",
    cardinal: "#d92d43",
    owl: "#8d6e63",
    falcon: "#64748b",
    eagle: "#7c4a24",
    kite: "#b8324a",
  }[className] || "#94a3b8";
}

function birdMotion(bird, boss) {
  const time = Date.now() / 1000;
  let wave = Math.sin(time * 2 + bird.phase) * 0.7;
  let vertical = Math.sin(time * 1.7 + bird.phase) * 0.55;

  if (boss.skill === "zigzag") {
    wave *= 2.2;
    vertical *= 1.4;
  } else if (boss.skill === "dash") {
    wave += Math.sin(time * 5 + bird.phase) * 1.1;
  } else if (boss.skill === "swoop") {
    vertical += Math.sin(time * 1.1 + bird.phase) * 1.8;
  } else if (boss.skill === "storm") {
    wave += Math.cos(time * 3.2 + bird.phase) * 1.4;
    vertical += Math.sin(time * 2.8 + bird.phase) * 1.2;
  } else if (boss.skill === "dive") {
    vertical += Math.max(0, Math.sin(time * 2.4 + bird.phase)) * 2.1;
  }

  bird.x += bird.direction * (bird.speed + Math.max(0, wave * 0.3));
  bird.y = bird.startY + vertical * bird.radius * 0.85;
  bird.flap += 0.22 + bird.speed * 0.02;
}

function updateBirds() {
  const rect = canvas.getBoundingClientRect();
  const width = rect.width || 720;
  const height = rect.height || 480;
  const boss = currentBoss();

  game.birds.forEach((bird) => {
    birdMotion(bird, boss);
    if (bird.direction > 0 && bird.x > width + bird.radius) bird.x = -bird.radius;
    if (bird.direction < 0 && bird.x < -bird.radius) bird.x = width + bird.radius;
    bird.y = Math.max(28, Math.min(height * 0.74, bird.y));
    bird.hitFlash = Math.max(0, (bird.hitFlash || 0) - 1);
  });
}

function fireBullet(target) {
  const start = hunterGunTip();
  game.muzzleFlash = 7;
  game.shake = Math.max(game.shake, 3.5);
  game.bullets.push({
    x: start.x,
    y: start.y,
    fromX: start.x,
    fromY: start.y,
    toX: target.x,
    toY: target.y,
    progress: 0,
    color: getSkin().primary,
  });
  playSound("shot");
}

function spendShell() {
  if (game.reloading) return false;
  if (game.ammo <= 0) {
    startReload();
    return false;
  }

  game.ammo -= 1;
  game.crosshair.kick = 9;
  if (game.ammo === 0) startReload();
  updateHud();
  return true;
}

function startReload() {
  if (game.reloading) return;
  game.reloading = true;
  game.reloadEndsAt = Date.now() + 820;
  bossDamageText.textContent = "Reloading";
  bossDamageText.classList.remove("pop");
  requestAnimationFrame(() => bossDamageText.classList.add("pop"));
  updateHud();
}

function updateReload() {
  if (!game.reloading || Date.now() < game.reloadEndsAt) return;
  game.reloading = false;
  game.ammo = game.maxAmmo;
  updateHud();
}

function hunterGunTip() {
  const rect = canvas.getBoundingClientRect();
  const hunter = hunterPosition();
  return {
    x: hunter.x + 48,
    y: hunter.y - 35,
  };
}

function hunterPosition() {
  const rect = canvas.getBoundingClientRect();
  return {
    x: Math.max(70, rect.width * 0.17),
    y: rect.height - 46,
  };
}

function updateBullets() {
  game.bullets.forEach((bullet) => {
    bullet.progress += 0.22;
    const eased = Math.min(1, bullet.progress);
    bullet.x = bullet.fromX + (bullet.toX - bullet.fromX) * eased;
    bullet.y = bullet.fromY + (bullet.toY - bullet.fromY) * eased;
  });
  game.bullets = game.bullets.filter((bullet) => bullet.progress < 1);
  game.hitBursts.forEach((burst) => {
    burst.life -= 1;
    burst.radius += 1.4;
  });
  game.hitBursts = game.hitBursts.filter((burst) => burst.life > 0);
}

function updateFallingBirds() {
  const rect = canvas.getBoundingClientRect();
  const height = rect.height || 480;
  game.fallingBirds.forEach((bird) => {
    bird.x += bird.vx;
    bird.y += bird.vy;
    bird.vy += bird.gravity;
    bird.rotation += bird.spin;
    bird.flap += 0.26;
    bird.life -= 1;
  });
  game.fallingBirds = game.fallingBirds.filter((bird) => bird.life > 0 && bird.y < height + bird.radius * 3);
}

function createFeathers(bird) {
  for (let i = 0; i < 8; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 1.2 + Math.random() * 2.4;
    game.feathers.push({
      x: bird.x,
      y: bird.y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 0.8,
      rotation: Math.random() * Math.PI,
      spin: -0.12 + Math.random() * 0.24,
      color: i % 2 === 0 ? bird.color : "rgba(255,255,255,0.92)",
      life: 34 + Math.random() * 18,
    });
  }
}

function updateFeathers() {
  game.feathers.forEach((feather) => {
    feather.x += feather.vx;
    feather.y += feather.vy;
    feather.vy += 0.045;
    feather.vx *= 0.985;
    feather.rotation += feather.spin;
    feather.life -= 1;
  });
  game.feathers = game.feathers.filter((feather) => feather.life > 0);
}

function updateCrosshair() {
  game.crosshair.kick *= 0.78;
  if (game.crosshair.kick < 0.2) game.crosshair.kick = 0;
  game.shake *= 0.82;
  if (game.shake < 0.1) game.shake = 0;
  game.muzzleFlash = Math.max(0, game.muzzleFlash - 1);
}

function updateTransition() {
  if (!game.transition || Date.now() < game.transition.endsAt || game.birds.length === 0) return;
  game.transition = null;
}

function hitBird(bird) {
  fireBullet(bird);
  game.hitBursts.push({ x: bird.x, y: bird.y, radius: 4, life: 18, color: bird.color });
  createFeathers(bird);
  bird.hp -= game.weaponDamage;
  bird.hitFlash = 7;
  game.runHits += 1;
  game.combo += 1;
  game.bestCombo = Math.max(game.bestCombo, game.combo);
  game.score += Math.round((18 + game.combo * 2 + game.bossIndex * 6) * getDifficulty().scoreMultiplier);
  showBossDamage(bird.hp > 0 ? `${Math.max(0, bird.hp)} HP` : "Down!");
  playSound("hit");
  unlockAchievement("first-shot");
  if (game.combo >= 10) unlockAchievement("combo-10");
  if (game.runHits >= 20) unlockAchievement("sharpshooter");

  if (bird.hp <= 0) {
    game.fallingBirds.push({
      ...bird,
      vx: bird.direction * (1.4 + Math.random() * 1.2),
      vy: -1.5 - Math.random() * 1.2,
      gravity: 0.28,
      rotation: 0,
      spin: bird.direction * (0.16 + Math.random() * 0.1),
      life: 90,
    });
    game.birds = game.birds.filter((item) => item !== bird);
    game.score += Math.round((25 + game.bossIndex * 8) * getDifficulty().scoreMultiplier);
    addLootThisRun(lootItemForBird(bird));
  }

  updateHud();
  renderBoss();

  if (game.birds.length === 0) {
    advanceFlock();
  }
}

function advanceFlock() {
  const bosses = getBosses();
  if (game.flockMisses === 0) unlockAchievement("perfect-flock");
  game.bossesDefeated += 1;
  game.score += 120 + game.bossIndex * 80;
  game.bossIndex += 1;
  game.combo += 2;
  game.birds = [];
  game.flockTotal = game.bossIndex < bosses.length ? bossMaxHp() : game.flockTotal;
  playSound("boss");

  if (game.bossIndex >= bosses.length) {
    renderBoss();
    endGame("cleared");
    return;
  }

  const nextBoss = currentBoss();
  game.transition = {
    title: `Next Flock: ${nextBoss.name}`,
    subtitle: nextBoss.skillText,
    endsAt: Date.now() + 1150,
  };
  setTimeout(() => {
    if (!game.running || !game.transition) return;
    spawnFlock();
    renderBoss();
    updateHud();
    sendPkState(true);
  }, 1150);
  renderBoss();
  updateHud();
}

function getPlayerName() {
  const trimmedName = playerNameInput.value.trim().slice(0, 14);
  return trimmedName || "Player";
}

function setDifficulty(difficulty) {
  if (!difficulties[difficulty]) return;
  game.difficulty = difficulty;
  localStorage.setItem(difficultyKey, difficulty);
  difficultyButtons.forEach((button) => {
    button.classList.toggle("active", button.dataset.difficulty === difficulty);
  });

  if (!game.running) {
    game.timeLeft = getDifficulty().duration;
    resetBosses();
    updateHud();
    renderLeaderboard();
    sendPkState(true);
  }
}

function setGender(gender) {
  if (!genderOptions[gender]) return;
  game.gender = gender;
  localStorage.setItem(genderKey, gender);
  updateLoadoutDisplay();
  renderCurrentMenu();
  draw();
  sendPkState(true);
}

function setAvatar(avatar) {
  if (!avatarOptions[avatar]) return;
  game.avatar = avatar;
  localStorage.setItem(avatarKey, avatar);
  updateLoadoutDisplay();
  renderCurrentMenu();
  draw();
  sendPkState(true);
}

function setSkin(skin) {
  if (!skinOptions[skin]) return;
  game.skin = skin;
  localStorage.setItem(skinKey, skin);
  updateLoadoutDisplay();
  renderCurrentMenu();
  draw();
  sendPkState(true);
}

function setMusicEnabled(enabled) {
  game.musicEnabled = enabled;
  localStorage.setItem(musicKey, enabled ? "true" : "false");
  if (enabled && game.running) startMusic();
  if (!enabled) stopMusic();
  renderCurrentMenu();
}

function setHitSoundEnabled(enabled) {
  game.hitSoundEnabled = enabled;
  localStorage.setItem(hitSoundKey, enabled ? "true" : "false");
  localStorage.setItem(soundKey, enabled ? "true" : "false");
  renderCurrentMenu();
}

function setBrightness(value) {
  const brightness = Math.min(1.3, Math.max(0.8, Number(value) || 1));
  game.brightness = brightness;
  document.documentElement.style.setProperty("--game-brightness", String(brightness));
  localStorage.setItem(brightnessKey, String(brightness));
  const brightnessValue = menuContent.querySelector("[data-brightness-value]");
  if (brightnessValue) brightnessValue.textContent = `${Math.round(brightness * 100)}%`;
}

function ensureAudioContext() {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return null;
  if (!game.audioContext) game.audioContext = new AudioContext();
  if (game.audioContext.state === "suspended") game.audioContext.resume();
  return game.audioContext;
}

function playSound(type) {
  if (!game.hitSoundEnabled) return;

  const audioContext = ensureAudioContext();
  if (!audioContext) return;

  const settings = {
    hit: { frequency: 520, duration: 0.05, gain: 0.045 },
    miss: { frequency: 160, duration: 0.08, gain: 0.035 },
    boss: { frequency: 760, duration: 0.16, gain: 0.055 },
    start: { frequency: 420, duration: 0.1, gain: 0.04 },
    shot: { frequency: 96, duration: 0.055, gain: 0.05 },
  }[type];
  if (!settings) return;

  const oscillator = audioContext.createOscillator();
  const gainNode = audioContext.createGain();
  oscillator.type = "triangle";
  oscillator.frequency.value = settings.frequency;
  gainNode.gain.setValueAtTime(settings.gain, audioContext.currentTime);
  gainNode.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + settings.duration);
  oscillator.connect(gainNode);
  gainNode.connect(audioContext.destination);
  oscillator.start();
  oscillator.stop(audioContext.currentTime + settings.duration);
}

function playMusicNote() {
  if (!game.musicEnabled || !game.running) return;
  const audioContext = ensureAudioContext();
  if (!audioContext) return;
  const notes = [220, 277, 330, 370, 330, 277];
  const frequency = notes[game.musicStep % notes.length];
  game.musicStep += 1;

  const oscillator = audioContext.createOscillator();
  const gainNode = audioContext.createGain();
  oscillator.type = "sine";
  oscillator.frequency.value = frequency;
  gainNode.gain.setValueAtTime(0.018, audioContext.currentTime);
  gainNode.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + 0.55);
  oscillator.connect(gainNode);
  gainNode.connect(audioContext.destination);
  oscillator.start();
  oscillator.stop(audioContext.currentTime + 0.58);
}

function startMusic() {
  if (game.musicTimer || !game.musicEnabled) return;
  playMusicNote();
  game.musicTimer = setInterval(playMusicNote, 900);
}

function stopMusic() {
  clearInterval(game.musicTimer);
  game.musicTimer = null;
}

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  const scale = window.devicePixelRatio || 1;
  canvas.width = Math.floor(rect.width * scale);
  canvas.height = Math.floor(rect.height * scale);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  draw();
}

function pointInside(circle, x, y) {
  if (!circle) return false;
  return Math.hypot(x - circle.x, y - circle.y) <= circle.radius;
}

function startGame(options = {}) {
  clearInterval(game.timerId);
  cancelAnimationFrame(game.animationId);
  clearInterval(pk.countdownId);
  pk.countdownId = null;
  if (farm.active || farm.phase === "ended") resetFarmState();

  game.running = true;
  pk.ready = false;
  readyPkButton.textContent = "Ready";
  game.playerName = getPlayerName();
  game.score = 0;
  game.coinsEarned = 0;
  game.taskRewardCoins = 0;
  game.lootEarnedThisRun = {};
  game.combo = 0;
  game.bestCombo = 0;
  game.runHits = 0;
  game.runMisses = 0;
  game.flockMisses = 0;
  game.timeLeft = getDifficulty().duration;
  game.startedAt = Date.now();
  game.clearTime = null;
  localStorage.setItem(playerNameKey, game.playerName);
  resetBosses();
  game.target = null;
  updateHud();
  resultPanel.classList.add("hidden");
  pkResultActions.classList.add("hidden");
  startButton.classList.remove("hidden");
  overlay.classList.add("hidden");
  playSound("start");
  if (options.fromPk) {
    pkStatus.textContent = "PK match started.";
  }
  sendPkState(true);
  startMusic();

  game.timerId = setInterval(() => {
    game.timeLeft -= 1;
    updateHud();
    sendPkState();
    if (game.timeLeft <= 0) endGame();
  }, 1000);

  loop();
}

function renderResults(rank, reason) {
  const bosses = getBosses();
  const totalShots = game.runHits + game.runMisses;
  const accuracy = totalShots > 0 ? Math.round((game.runHits / totalShots) * 100) : 0;
  const lootText = formatLootList(game.lootEarnedThisRun, "No birds collected");
  resultPlayer.textContent = game.playerName;
  resultScore.textContent = game.score;
  resultBosses.textContent = `${game.bossesDefeated} / ${bosses.length}`;
  resultCombo.textContent = `x${game.bestCombo}`;
  resultTime.textContent = game.clearTime ? formatTime(game.clearTime) : "Not cleared";
  resultDifficulty.textContent = getDifficulty().label;
  resultCoins.textContent = `+${game.taskRewardCoins}`;
  resultAccuracy.textContent = `${accuracy}%`;
  resultLoot.textContent = lootText;
  resultPanel.classList.remove("hidden");

  overlay.querySelector("h1").textContent = reason === "cleared"
    ? "Bird Rush Cleared"
    : reason === "quit" ? "Run Ended" : rank === 1 ? "New Top Score" : "Time Up";
  overlay.querySelector("p").textContent = game.clearTime
    ? `${game.playerName}, cleared every flock in ${formatTime(game.clearTime)}. Loot: ${lootText}. Added to Hunting Bag. Task reward coins: +${game.taskRewardCoins}. Reached #${rank}.`
    : reason === "quit"
      ? `${game.playerName}, you quit with ${game.score} points. Loot: ${lootText}. Added to Hunting Bag. Task reward coins: +${game.taskRewardCoins}. Reached #${rank}.`
    : `${game.playerName}, final score ${game.score}. Loot: ${lootText}. Added to Hunting Bag. Task reward coins: +${game.taskRewardCoins}. Reached #${rank}.`;
  startButton.textContent = "Play Again";
}

function quitGame() {
  if (pk.match.active) return;
  if (farm.active) return;
  if (!game.running) return;
  endGame("quit");
}

function endGame(reason = "timeout") {
  if (!game.running) return;
  game.running = false;
  clearInterval(game.timerId);
  cancelAnimationFrame(game.animationId);
  stopMusic();

  if (reason === "cleared") {
    game.clearTime = Number(((Date.now() - game.startedAt) / 1000).toFixed(1));
  }

  const rank = addLeaderboardEntry(game.score);
  const best = Number(localStorage.getItem(bestStorageKey()) || 0);
  if (game.score > best) {
    localStorage.setItem(bestStorageKey(), String(game.score));
  }
  addLootToBag(game.lootEarnedThisRun);
  game.taskRewardCoins = claimCompletedTasks();
  game.coinsEarned = game.taskRewardCoins;
  checkRunAchievements(reason);
  renderLeaderboard();
  renderResults(rank, reason);
  updateHud();
  overlay.classList.remove("hidden");
  draw();
  sendPkState(true);
  renderOpponent();
}

function drawBackground(width, height) {
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, "#7fc7ff");
  sky.addColorStop(0.62, "#d7f0ff");
  sky.addColorStop(1, "#d8f3c8");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = "rgba(255,255,255,0.58)";
  drawCloud(width * 0.18, height * 0.18, 42);
  drawCloud(width * 0.68, height * 0.24, 52);

  ctx.fillStyle = "#7aa55a";
  ctx.fillRect(0, height - 38, width, 38);
}

function drawCloud(x, y, size) {
  ctx.beginPath();
  ctx.arc(x, y, size * 0.48, 0, Math.PI * 2);
  ctx.arc(x + size * 0.42, y - size * 0.14, size * 0.58, 0, Math.PI * 2);
  ctx.arc(x + size * 0.92, y, size * 0.42, 0, Math.PI * 2);
  ctx.fill();
}

function drawCombo() {
  if (!game.running || game.combo < 2) return;

  ctx.fillStyle = "rgba(255,255,255,0.92)";
  ctx.font = "700 22px Arial";
  ctx.fillText(`Combo x${game.combo}`, 18, 34);
  if (game.combo >= 5) {
    ctx.fillStyle = "rgba(242,184,75,0.95)";
    ctx.font = "700 14px Arial";
    ctx.fillText(`Bonus ${comboScoreMultiplier().toFixed(2)}x`, 18, 56);
  }
}

function drawDecoy() {
  return;
}

function drawPowerUp() {
  if (!game.powerUp) return;
  const power = game.powerUp;
  power.pulse += 0.08;
  const size = power.radius + Math.sin(power.pulse) * 2;

  ctx.save();
  ctx.translate(power.x, power.y);
  ctx.rotate(Math.PI / 4);
  ctx.shadowBlur = 20;
  ctx.shadowColor = power.color;
  ctx.fillStyle = power.color;
  ctx.fillRect(-size * 0.72, -size * 0.72, size * 1.44, size * 1.44);
  ctx.restore();

  ctx.fillStyle = "#ffffff";
  ctx.font = "700 12px Arial";
  ctx.textAlign = "center";
  ctx.fillText(power.label, power.x, power.y + 4);
  ctx.textAlign = "start";
}

function draw() {
  if (farm.active || farm.phase === "ended") {
    drawFarm();
    return;
  }

  if (pk.match.active || pk.match.phase === "ended") {
    drawPk();
    return;
  }

  const rect = canvas.getBoundingClientRect();
  const shakeX = game.shake ? (Math.random() - 0.5) * game.shake : 0;
  const shakeY = game.shake ? (Math.random() - 0.5) * game.shake : 0;

  drawBackground(rect.width, rect.height);
  ctx.save();
  ctx.translate(shakeX, shakeY);
  drawCombo();
  drawBirds();
  drawFallingBirds();
  drawFeathers();
  drawBullets();
  drawHitBursts();
  drawHunter();
  drawMuzzleFlash();
  ctx.restore();
  drawTransition();
  drawCrosshair();
}

function drawFarmPlot(item, now) {
  const { plot, x, y, width, height } = item;
  const crop = plot.crop;
  ctx.save();
  ctx.fillStyle = "#6f4a2d";
  ctx.strokeStyle = "rgba(23,32,51,0.28)";
  ctx.lineWidth = 2;
  ctx.fillRect(x, y, width, height);
  ctx.strokeRect(x, y, width, height);

  ctx.fillStyle = "rgba(255,255,255,0.16)";
  for (let row = 1; row < 4; row += 1) {
    ctx.fillRect(x + 6, y + row * (height / 4), width - 12, 2);
  }

  if (!crop) {
    ctx.fillStyle = "rgba(255,255,255,0.86)";
    ctx.font = "700 12px Arial";
    ctx.textAlign = "center";
    ctx.fillText("Plant", x + width / 2, y + height / 2 + 4);
    ctx.restore();
    return;
  }

  const progress = crop.status === "mature" || crop.status === "harvested" ? 100 : cropProgress(crop, now);
  const stemHeight = 14 + progress * 0.28;
  const centerX = x + width / 2;
  const baseY = y + height - 15;

  ctx.strokeStyle = crop.status === "dead" ? "#8b5a2b" : "#2f7d42";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(centerX, baseY);
  ctx.lineTo(centerX, baseY - stemHeight);
  ctx.stroke();

  ctx.fillStyle = crop.status === "dead" ? "#9ca3af" : "#2f9f5f";
  ctx.beginPath();
  ctx.ellipse(centerX - 8, baseY - stemHeight + 8, 12, 5, -0.45, 0, Math.PI * 2);
  ctx.ellipse(centerX + 8, baseY - stemHeight + 9, 12, 5, 0.45, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = crop.status === "dead" ? "#8b5a2b" : "#f97316";
  ctx.beginPath();
  ctx.moveTo(centerX - 9, baseY - 5);
  ctx.lineTo(centerX + 9, baseY - 5);
  ctx.lineTo(centerX + 2, baseY + 16);
  ctx.lineTo(centerX - 2, baseY + 16);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "rgba(23,32,51,0.24)";
  ctx.fillRect(x + 8, y + 8, width - 16, 5);
  ctx.fillStyle = crop.status === "dead" ? "#9ca3af" : "#2f9f5f";
  ctx.fillRect(x + 8, y + 8, (width - 16) * (progress / 100), 5);

  ctx.fillStyle = "rgba(23,32,51,0.24)";
  ctx.fillRect(x + 8, y + 18, width - 16, 5);
  ctx.fillStyle = crop.hp <= 1 ? "#e23d52" : "#f2b84b";
  ctx.fillRect(x + 8, y + 18, (width - 16) * Math.max(0, crop.hp / crop.maxHp), 5);

  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ctx.font = "700 11px Arial";
  ctx.textAlign = "center";
  ctx.fillText(crop.status === "dead" ? "Lost" : `${progress}%`, centerX, y + height - 7);
  ctx.restore();
}

function drawFarm() {
  const rect = canvas.getBoundingClientRect();
  const shakeX = game.shake ? (Math.random() - 0.5) * game.shake : 0;
  const shakeY = game.shake ? (Math.random() - 0.5) * game.shake : 0;
  const now = Date.now();

  drawBackground(rect.width, rect.height);
  ctx.save();
  ctx.fillStyle = "rgba(82,121,73,0.34)";
  ctx.fillRect(0, rect.height - 126, rect.width, 88);
  ctx.restore();

  ctx.save();
  ctx.translate(shakeX, shakeY);
  farmPlotRects().forEach((item) => drawFarmPlot(item, now));
  farm.birds.forEach((bird) => drawBird(bird));
  drawFallingBirds();
  drawFeathers();
  drawBullets();
  drawHitBursts();
  drawHunter();
  drawMuzzleFlash();
  ctx.restore();

  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,0.94)";
  ctx.font = "700 17px Arial";
  ctx.fillText(`Farm Defense | ${farm.timeLeft}s`, 18, 32);
  ctx.fillText(`Carrot x${farm.harvestedCarrot} | Lost ${farm.lostCrops} | Birds ${farm.birdsDefeated}`, 18, 56);
  ctx.textAlign = "right";
  ctx.fillText(`${getWeapon().name} | ${getPowerStatus()}`, rect.width - 18, 32);
  ctx.restore();

  drawCrosshair();
}

function drawPk() {
  const rect = canvas.getBoundingClientRect();
  const shakeX = game.shake ? (Math.random() - 0.5) * game.shake : 0;
  const shakeY = game.shake ? (Math.random() - 0.5) * game.shake : 0;

  drawBackground(rect.width, rect.height);
  if (pk.match.frenzy) {
    ctx.save();
    ctx.strokeStyle = "rgba(242,184,75,0.88)";
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, rect.width - 8, rect.height - 8);
    ctx.fillStyle = "rgba(226,61,82,0.16)";
    ctx.fillRect(0, 0, rect.width, rect.height);
    ctx.restore();
  }

  ctx.save();
  ctx.translate(shakeX, shakeY);
  pk.match.birds.filter((bird) => bird.alive).forEach((bird) => drawBird(bird));
  drawFallingBirds();
  drawFeathers();
  drawBullets();
  drawHitBursts();
  drawHunter();
  drawMuzzleFlash();
  ctx.restore();

  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,0.94)";
  ctx.font = "700 18px Arial";
  ctx.fillText(`${pk.match.players.player1}: ${pk.match.scores.player1}`, 18, 32);
  ctx.fillText(`${pk.match.players.player2}: ${pk.match.scores.player2}`, 18, 56);
  ctx.textAlign = "right";
  ctx.fillText(`${pk.match.timeLeft}s`, rect.width - 18, 32);
  if (pk.match.frenzy) {
    ctx.fillStyle = "#f2b84b";
    ctx.font = "800 26px Arial";
    ctx.fillText("FRENZY TIME", rect.width - 18, 64);
  }
  ctx.restore();

  drawCrosshair();
}

function loop() {
  if (!game.running) return;
  updateReload();
  updateCrosshair();
  updateTransition();
  updateBirds();
  updateBullets();
  updateFallingBirds();
  updateFeathers();
  draw();
  game.animationId = requestAnimationFrame(loop);
}

function drawBirds() {
  game.birds.forEach((bird) => drawBird(bird));
}

function drawFallingBirds() {
  game.fallingBirds.forEach((bird) => {
    ctx.save();
    ctx.globalAlpha = Math.max(0.2, bird.life / 90);
    ctx.translate(bird.x, bird.y);
    ctx.rotate(bird.rotation);
    ctx.translate(-bird.x, -bird.y);
    drawBird(bird);
    ctx.restore();
  });
}

function drawFeathers() {
  game.feathers.forEach((feather) => {
    ctx.save();
    ctx.globalAlpha = Math.max(0, feather.life / 52);
    ctx.translate(feather.x, feather.y);
    ctx.rotate(feather.rotation);
    ctx.fillStyle = feather.color;
    ctx.beginPath();
    ctx.ellipse(0, 0, 7, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });
}

function drawBird(bird) {
  const wing = Math.sin(bird.flap) * bird.radius * 0.38;
  const direction = bird.direction;

  ctx.save();
  ctx.translate(bird.x, bird.y);
  ctx.scale(direction, 1);
  ctx.fillStyle = bird.color;
  ctx.strokeStyle = "rgba(23,32,51,0.28)";
  ctx.lineWidth = 2;

  ctx.beginPath();
  ctx.ellipse(0, 0, bird.radius * 1.08, bird.radius * 0.62, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (bird.hitFlash > 0) {
    ctx.fillStyle = `rgba(255,255,255,${Math.min(0.72, bird.hitFlash / 9)})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, bird.radius * 1.15, bird.radius * 0.68, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = bird.color;
  }

  ctx.beginPath();
  ctx.arc(bird.radius * 0.72, -bird.radius * 0.12, bird.radius * 0.42, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#f2b84b";
  ctx.beginPath();
  ctx.moveTo(bird.radius * 1.08, -bird.radius * 0.1);
  ctx.lineTo(bird.radius * 1.48, 0);
  ctx.lineTo(bird.radius * 1.08, bird.radius * 0.12);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "rgba(255,255,255,0.78)";
  ctx.beginPath();
  ctx.ellipse(-bird.radius * 0.2, -bird.radius * 0.08, bird.radius * 0.9, Math.max(5, Math.abs(wing)), -0.25, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#172033";
  ctx.beginPath();
  ctx.arc(bird.radius * 0.84, -bird.radius * 0.22, 2.4, 0, Math.PI * 2);
  ctx.fill();

  if (bird.type === "golden" || bird.type === "bomb") {
    ctx.fillStyle = bird.type === "golden" ? "#ffffff" : "#f2b84b";
    ctx.font = `700 ${Math.max(11, bird.radius * 0.7)}px Arial`;
    ctx.textAlign = "center";
    ctx.fillText(bird.type === "golden" ? "+5" : "-3", -bird.radius * 0.08, bird.radius * 0.22);
    ctx.textAlign = "start";
  }

  if (bird.maxHp > 1) {
    const hpWidth = bird.radius * 1.75;
    const hpLeft = -hpWidth / 2;
    const hpTop = -bird.radius * 1.05;
    ctx.fillStyle = "rgba(23,32,51,0.22)";
    ctx.fillRect(hpLeft, hpTop, hpWidth, 4);
    ctx.fillStyle = "#e23d52";
    ctx.fillRect(hpLeft, hpTop, hpWidth * Math.max(0, bird.hp / bird.maxHp), 4);
  }
  ctx.restore();
}

function drawBullets() {
  game.bullets.forEach((bullet) => {
    ctx.strokeStyle = bullet.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(bullet.fromX, bullet.fromY);
    ctx.lineTo(bullet.x, bullet.y);
    ctx.stroke();

    ctx.fillStyle = "#fff7cc";
    ctx.beginPath();
    ctx.arc(bullet.x, bullet.y, 4, 0, Math.PI * 2);
    ctx.fill();
  });
}

function drawHitBursts() {
  game.hitBursts.forEach((burst) => {
    ctx.save();
    ctx.globalAlpha = Math.max(0, burst.life / 18);
    ctx.strokeStyle = burst.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(burst.x, burst.y, burst.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  });
}

function drawHunter() {
  const hunter = hunterPosition();
  const skin = getSkin();
  const character = getAvatar();
  const gender = getGender();

  ctx.save();
  ctx.translate(hunter.x, hunter.y);

  ctx.fillStyle = gender.hair;
  ctx.beginPath();
  ctx.arc(0, -58, 19, Math.PI, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#f4c7a1";
  ctx.beginPath();
  ctx.arc(0, -54, 16, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = character.shirt;
  ctx.fillRect(-gender.shoulder / 2, -38, gender.shoulder, 42);

  ctx.fillStyle = character.stock;
  ctx.fillRect(-22, -70, 44, 10);
  ctx.fillRect(-10, -82, 20, 14);

  ctx.strokeStyle = character.accent;
  ctx.lineWidth = 8;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(16, -38);
  ctx.lineTo(58, -50);
  ctx.stroke();

  ctx.strokeStyle = skin.primary;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(18, -36);
  ctx.lineTo(58, -48);
  ctx.stroke();

  ctx.fillStyle = "#1f2937";
  ctx.fillRect(-15, 4, 11, 36);
  ctx.fillRect(6, 4, 11, 36);

  ctx.restore();
}

function drawMuzzleFlash() {
  if (game.muzzleFlash <= 0) return;
  const tip = hunterGunTip();
  const size = 10 + game.muzzleFlash * 2;
  ctx.save();
  ctx.translate(tip.x + 4, tip.y - 1);
  ctx.fillStyle = "rgba(255,247,153,0.92)";
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(size, -size * 0.35);
  ctx.lineTo(size * 0.74, 0);
  ctx.lineTo(size, size * 0.35);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(226,61,82,0.65)";
  ctx.beginPath();
  ctx.arc(2, 0, size * 0.36, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawTransition() {
  if (!game.transition) return;
  const rect = canvas.getBoundingClientRect();
  ctx.save();
  ctx.fillStyle = "rgba(11,18,32,0.58)";
  ctx.fillRect(0, 0, rect.width, rect.height);
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.font = "700 34px Arial";
  ctx.fillText(game.transition.title, rect.width / 2, rect.height * 0.42);
  ctx.font = "700 16px Arial";
  ctx.fillStyle = "#dbe5f2";
  ctx.fillText(game.transition.subtitle, rect.width / 2, rect.height * 0.5);
  ctx.restore();
}

function drawCrosshair() {
  if (!game.crosshair.visible || !game.running) return;
  const { x, y, kick } = game.crosshair;
  const gap = 8 + kick;
  const length = 14 + kick * 0.4;

  ctx.save();
  ctx.strokeStyle = game.reloading ? "rgba(226,61,82,0.75)" : getSkin().primary;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - gap - length, y);
  ctx.lineTo(x - gap, y);
  ctx.moveTo(x + gap, y);
  ctx.lineTo(x + gap + length, y);
  ctx.moveTo(x, y - gap - length);
  ctx.lineTo(x, y - gap);
  ctx.moveTo(x, y + gap);
  ctx.lineTo(x, y + gap + length);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(x, y, 5 + kick * 0.12, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function clickTarget(event) {
  if (farm.active) {
    clickFarm(event);
    return;
  }

  if (pk.match.active) {
    clickPkTarget(event);
    return;
  }

  if (!game.running || game.transition) return;

  const rect = canvas.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  game.crosshair.x = x;
  game.crosshair.y = y;
  game.crosshair.visible = true;

  if (!spendShell()) return;

  const hit = [...game.birds]
    .sort((a, b) => Math.hypot(x - a.x, y - a.y) - Math.hypot(x - b.x, y - b.y))
    .find((bird) => pointInside(bird, x, y));

  if (hit) {
    hitBird(hit);
    sendPkState(true);
  } else {
    fireBullet({ x, y });
    handleMiss();
  }
}

function handleMiss() {
  game.runMisses += 1;
  game.flockMisses += 1;
  game.shake = Math.max(game.shake, 1.8);
  game.combo = 0;
  game.score = Math.max(0, game.score - getDifficulty().missPenalty);
  game.timeLeft = Math.max(0, game.timeLeft - (game.difficulty === "hard" ? 1 : 0));
  updateHud();
  playSound("miss");
  sendPkState();
  if (game.timeLeft <= 0) endGame();
}

function moveCrosshair(event) {
  const rect = canvas.getBoundingClientRect();
  game.crosshair.x = event.clientX - rect.left;
  game.crosshair.y = event.clientY - rect.top;
  game.crosshair.visible = true;
  if (!game.running) draw();
}

function showTutorialIfNeeded() {
  if (localStorage.getItem(tutorialKey) === "true") return;
  tutorialOverlay.classList.remove("hidden");
}

function closeTutorial() {
  localStorage.setItem(tutorialKey, "true");
  tutorialOverlay.classList.add("hidden");
}

function restoreSettings() {
  playerNameInput.value = localStorage.getItem(playerNameKey) || "";
  const savedDifficulty = localStorage.getItem(difficultyKey) || "normal";
  const savedSound = localStorage.getItem(soundKey);
  const savedMusic = localStorage.getItem(musicKey);
  const savedHitSound = localStorage.getItem(hitSoundKey);
  const savedBrightness = localStorage.getItem(brightnessKey);
  const savedGender = localStorage.getItem(genderKey) || "male";
  const savedAvatar = localStorage.getItem(avatarKey) || "classic";
  const savedSkin = localStorage.getItem(skinKey) || "coral";
  const savedWeapon = localStorage.getItem(equippedWeaponKey) || "starter-2";
  setMusicEnabled(savedMusic !== "false");
  setHitSoundEnabled(savedHitSound === null ? savedSound !== "false" : savedHitSound !== "false");
  setBrightness(savedBrightness || 1);
  setGender(genderOptions[savedGender] ? savedGender : "male");
  setAvatar(avatarOptions[savedAvatar] ? savedAvatar : "classic");
  setSkin(savedSkin);
  equipWeapon(ownsWeapon(savedWeapon) ? savedWeapon : "starter-2");
  setDifficulty(savedDifficulty);
}

function handleStartButton() {
  if (game.selectedMode === "pk") {
    pkStatus.textContent = pk.connected
      ? "Press Ready. PK starts when both players are ready."
      : "Connect to a room before starting Two Player PK.";
    return;
  }

  if (game.selectedMode === "farm") {
    startFarmDefense();
    return;
  }

  startGame();
}

startButton.addEventListener("click", handleStartButton);
restartPkButton.addEventListener("click", () => {
  if (game.selectedMode === "farm" || farm.phase === "ended") {
    startFarmDefense();
    return;
  }

  pkResultActions.classList.add("hidden");
  startButton.classList.remove("hidden");
  pk.ready = true;
  readyPkButton.textContent = "Cancel";
  sendPkState(true);
  maybeStartPkCountdown();
});
backToMenuButton.addEventListener("click", backToMenu);
restartButton.addEventListener("click", () => {
  if (pk.match.active || game.selectedMode === "pk") {
    pkStatus.textContent = "Use Restart PK or Back to Menu for PK rounds.";
    return;
  }
  if (farm.active || game.selectedMode === "farm") {
    pkStatus.textContent = "Use Play Again or Back to Menu for Farm Defense.";
    return;
  }
  startGame();
});
quitButton.addEventListener("click", quitGame);
canvas.addEventListener("click", clickTarget);
canvas.addEventListener("mousemove", moveCrosshair);
canvas.addEventListener("mouseleave", () => {
  game.crosshair.visible = false;
  draw();
});
window.addEventListener("resize", resizeCanvas);
clearLeaderboardButton.addEventListener("click", () => {
  localStorage.removeItem(leaderboardStorageKey());
  localStorage.removeItem(bestStorageKey());
  renderLeaderboard();
});
claimDailyButton.addEventListener("click", claimDailyReward);
modeButtons.forEach((button) => {
  button.addEventListener("click", () => setMode(button.dataset.mode));
});
difficultyButtons.forEach((button) => {
  button.addEventListener("click", () => setDifficulty(button.dataset.difficulty));
});
connectPkButton.addEventListener("click", connectPkRoom);
leavePkButton.addEventListener("click", leavePkRoom);
readyPkButton.addEventListener("click", togglePkReady);
pkRoomInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") connectPkRoom();
});
pkRoomInput.addEventListener("input", () => {
  pkRoomInput.value = pkRoomInput.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12);
});
openAppearanceButton.addEventListener("click", () => openMenu(renderAppearanceMenu));
openShopButton.addEventListener("click", () => openMenu(renderShop));
openBagButton.addEventListener("click", () => openMenu(renderBag));
openHuntingBagButton.addEventListener("click", () => openMenu(renderHuntingBag));
openMarketButton.addEventListener("click", () => openMenu(renderMarket));
openAchievementsButton.addEventListener("click", () => openMenu(renderAchievementMenu));
openSettingsButton.addEventListener("click", () => openMenu(renderSettingsMenu));
menuCloseButton.addEventListener("click", closeMenu);
menuOverlay.addEventListener("click", (event) => {
  if (event.target === menuOverlay) closeMenu();
});
menuContent.addEventListener("click", (event) => {
  const buyButton = event.target.closest("[data-buy]");
  const equipButton = event.target.closest("[data-equip]");
  const genderButton = event.target.closest("[data-gender]");
  const avatarButton = event.target.closest("[data-avatar]");
  const skinButton = event.target.closest("[data-skin]");
  const sellOneButton = event.target.closest("[data-sell-one]");
  const sellAllButton = event.target.closest("[data-sell-all]");
  const openMarketLink = event.target.closest("[data-open-market]");
  if (buyButton) buyWeapon(buyButton.dataset.buy);
  if (equipButton) equipWeapon(equipButton.dataset.equip);
  if (genderButton) setGender(genderButton.dataset.gender);
  if (avatarButton) setAvatar(avatarButton.dataset.avatar);
  if (skinButton) setSkin(skinButton.dataset.skin);
  if (sellOneButton) sellItem(sellOneButton.dataset.sellOne, 1);
  if (sellAllButton) sellItem(sellAllButton.dataset.sellAll, "all");
  if (openMarketLink) renderMarket();
});
menuContent.addEventListener("change", (event) => {
  if (event.target.matches("[data-setting='music']")) setMusicEnabled(event.target.checked);
  if (event.target.matches("[data-setting='hitSound']")) setHitSoundEnabled(event.target.checked);
});
menuContent.addEventListener("input", (event) => {
  if (event.target.matches("[data-brightness]")) setBrightness(Number(event.target.value) / 100);
});
tutorialCloseButton.addEventListener("click", closeTutorial);
tutorialOverlay.addEventListener("click", (event) => {
  if (event.target === tutorialOverlay) closeTutorial();
});

restoreSettings();
updateHud();
renderLeaderboard();
renderAchievements();
renderDailyReward();
renderTasks();
renderBoss();
renderOpponent();
resizeCanvas();
showTutorialIfNeeded();
