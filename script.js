const canvas = document.querySelector("#game");
const ctx = canvas.getContext("2d");
const scoreEl = document.querySelector("#score");
const timeEl = document.querySelector("#time");
const bestEl = document.querySelector("#best");
const comboEl = document.querySelector("#combo");
const powerStatusEl = document.querySelector("#powerStatus");
const overlay = document.querySelector("#overlay");
const startButton = document.querySelector("#startButton");
const restartButton = document.querySelector("#restartButton");
const leaderboardList = document.querySelector("#leaderboardList");
const leaderboardTitle = document.querySelector("#leaderboardTitle");
const clearLeaderboardButton = document.querySelector("#clearLeaderboardButton");
const playerNameInput = document.querySelector("#playerNameInput");
const soundToggle = document.querySelector("#soundToggle");
const soundButton = document.querySelector("#soundButton");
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
const difficultyButtons = [...document.querySelectorAll("[data-difficulty]")];
const resultPanel = document.querySelector("#resultPanel");
const resultPlayer = document.querySelector("#resultPlayer");
const resultScore = document.querySelector("#resultScore");
const resultBosses = document.querySelector("#resultBosses");
const resultCombo = document.querySelector("#resultCombo");
const resultTime = document.querySelector("#resultTime");
const resultDifficulty = document.querySelector("#resultDifficulty");
const bossIcon = document.querySelector("#bossIcon");
const bossStage = document.querySelector("#bossStage");
const bossName = document.querySelector("#bossName");
const bossSkillText = document.querySelector("#bossSkillText");
const bossHealthText = document.querySelector("#bossHealthText");
const bossHealthFill = document.querySelector("#bossHealthFill");
const bossDamageText = document.querySelector("#bossDamageText");
const avatarButtons = [...document.querySelectorAll("[data-avatar]")];
const skinButtons = [...document.querySelectorAll("[data-skin]")];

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
};

const avatarOptions = {
  spark: { label: "S", mark: "+", name: "Spark" },
  bolt: { label: "B", mark: ">", name: "Bolt" },
  leaf: { label: "L", mark: "*", name: "Leaf" },
  star: { label: "A", mark: "A", name: "Star" },
};

const skinOptions = {
  coral: { primary: "#e23d52", secondary: "#0f9f9a", name: "Coral" },
  teal: { primary: "#0f9f9a", secondary: "#f2b84b", name: "Teal" },
  gold: { primary: "#f2b84b", secondary: "#e23d52", name: "Gold" },
  violet: { primary: "#7c5cff", secondary: "#0f9f9a", name: "Violet" },
};

const powerUpTypes = [
  { type: "double", label: "2x DMG", color: "#7c5cff" },
  { type: "time", label: "+5s", color: "#0f9f9a" },
  { type: "shield", label: "Shield", color: "#f2b84b" },
  { type: "burst", label: "Burst", color: "#e23d52" },
];

const difficulties = {
  easy: {
    label: "Easy",
    duration: 35,
    radiusMin: 24,
    radiusRange: 24,
    missPenalty: 1,
    hpMultiplier: 0.75,
    damageMultiplier: 2.15,
    scoreMultiplier: 0.9,
  },
  normal: {
    label: "Normal",
    duration: 30,
    radiusMin: 18,
    radiusRange: 30,
    missPenalty: 2,
    hpMultiplier: 1,
    damageMultiplier: 1.8,
    scoreMultiplier: 1,
  },
  hard: {
    label: "Hard",
    duration: 25,
    radiusMin: 14,
    radiusRange: 24,
    missPenalty: 4,
    hpMultiplier: 1.25,
    damageMultiplier: 1.55,
    scoreMultiplier: 1.25,
  },
};

const bossRosters = {
  easy: [
    { name: "Swift Rabbit", icon: "\u{1F430}", baseHp: 240, className: "rabbit", skill: "drift", skillText: "Target drifts while you aim" },
    { name: "Scarlet Fox", icon: "\u{1F98A}", baseHp: 300, className: "fox", skill: "decoy", skillText: "Fake target can appear" },
    { name: "Moss Bear", icon: "\u{1F43B}", baseHp: 420, className: "bear", skill: "armor", skillText: "Takes reduced damage" },
    { name: "Moon Panda", icon: "\u{1F43C}", baseHp: 520, className: "panda", skill: "calm", skillText: "Power-ups spawn a little less" },
    { name: "Thunder Tiger", icon: "\u{1F42F}", baseHp: 650, className: "tiger", skill: "pressure", skillText: "Misses also cost time" },
  ],
  normal: [
    { name: "Scarlet Fox", icon: "\u{1F98A}", baseHp: 360, className: "fox", skill: "decoy", skillText: "Fake target can appear" },
    { name: "Moss Bear", icon: "\u{1F43B}", baseHp: 560, className: "bear", skill: "armor", skillText: "Takes reduced damage" },
    { name: "Moon Panda", icon: "\u{1F43C}", baseHp: 720, className: "panda", skill: "calm", skillText: "Power-ups spawn a little less" },
    { name: "Thunder Tiger", icon: "\u{1F42F}", baseHp: 900, className: "tiger", skill: "pressure", skillText: "Misses also cost time" },
    { name: "Jungle Monkey", icon: "\u{1F435}", baseHp: 1060, className: "monkey", skill: "jump", skillText: "Target jumps after combo hits" },
    { name: "Crown Lion", icon: "\u{1F981}", baseHp: 1250, className: "lion", skill: "enrage", skillText: "Low HP makes targets smaller" },
  ],
  hard: [
    { name: "Scarlet Fox", icon: "\u{1F98A}", baseHp: 450, className: "fox", skill: "decoy", skillText: "Fake target can appear" },
    { name: "Moss Bear", icon: "\u{1F43B}", baseHp: 700, className: "bear", skill: "armor", skillText: "Takes reduced damage" },
    { name: "Thunder Tiger", icon: "\u{1F42F}", baseHp: 980, className: "tiger", skill: "pressure", skillText: "Misses also cost time" },
    { name: "Jungle Monkey", icon: "\u{1F435}", baseHp: 1180, className: "monkey", skill: "jump", skillText: "Target jumps after combo hits" },
    { name: "Crown Lion", icon: "\u{1F981}", baseHp: 1420, className: "lion", skill: "enrage", skillText: "Low HP makes targets smaller" },
    { name: "Moon Panda", icon: "\u{1F43C}", baseHp: 1680, className: "panda", skill: "calm", skillText: "Power-ups spawn a little less" },
  ],
};

const game = {
  running: false,
  score: 0,
  timeLeft: difficulties.normal.duration,
  target: null,
  decoy: null,
  powerUp: null,
  avatar: "spark",
  skin: "coral",
  difficulty: "normal",
  playerName: "Player",
  combo: 0,
  bestCombo: 0,
  bossIndex: 0,
  bossHp: 0,
  bossesDefeated: 0,
  startedAt: 0,
  clearTime: null,
  timerId: null,
  animationId: null,
  audioContext: null,
  doubleDamageUntil: 0,
  shieldHits: 0,
};

const bestKey = "click-rush-best";
const leaderboardKey = "click-rush-leaderboard";
const playerNameKey = "click-rush-player-name";
const difficultyKey = "click-rush-difficulty";
const soundKey = "click-rush-sound-enabled";
const avatarKey = "click-rush-avatar";
const skinKey = "click-rush-skin";

function getDifficulty() {
  return difficulties[game.difficulty];
}

function getSkin() {
  return skinOptions[game.skin] || skinOptions.coral;
}

function getAvatar() {
  return avatarOptions[game.avatar] || avatarOptions.spark;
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
  return Math.round(boss.baseHp * getDifficulty().hpMultiplier);
}

function updateHud() {
  scoreEl.textContent = game.score;
  timeEl.textContent = game.timeLeft;
  comboEl.textContent = `x${game.combo}`;
  powerStatusEl.textContent = getPowerStatus();
}

function getPowerStatus() {
  const active = [];
  if (Date.now() < game.doubleDamageUntil) active.push("2x");
  if (game.shieldHits > 0) active.push("Shield");
  if (game.powerUp) active.push(game.powerUp.label);
  return active.join(" ") || "Ready";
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

function formatTime(seconds) {
  return `${seconds.toFixed(1)}s`;
}

function normalizeRoomCode(value) {
  const cleaned = value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12);
  return cleaned || Math.random().toString(36).slice(2, 8).toUpperCase();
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
    avatar: getAvatar().name,
    skin: getSkin().name,
    phase: game.running ? "playing" : pk.ready ? "ready" : game.startedAt ? "ended" : "ready",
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
    return;
  }

  opponentTitle.textContent = `Room ${pk.roomCode}`;
  if (!opponent) {
    pkOutcome.textContent = "Waiting";
    opponentName.textContent = "Waiting";
    opponentScore.textContent = "0";
    opponentBosses.textContent = "0 / 0";
    opponentTime.textContent = "-";
    return;
  }

  opponentName.textContent = opponent.name || "Opponent";
  opponentScore.textContent = opponent.score || 0;
  opponentBosses.textContent = `${opponent.bossesDefeated || 0} / ${opponent.totalBosses || 0}`;
  opponentTime.textContent = opponent.ready && opponent.phase === "ready" ? "Ready" : phaseLabel(opponent);
  pkOutcome.textContent = comparePkResults(localPkState(), opponent);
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
    renderOpponent();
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
    startGame({ fromPk: true });
  }, 1000);
}

function currentBoss() {
  const bosses = getBosses();
  return bosses[Math.min(game.bossIndex, bosses.length - 1)];
}

function renderBoss() {
  const bosses = getBosses();
  const boss = currentBoss();
  const hp = Math.max(0, game.bossHp);
  const maxHp = bossMaxHp();
  const hpPercent = boss ? (hp / maxHp) * 100 : 0;

  bossIcon.className = `boss-icon ${game.bossIndex >= bosses.length ? "cleared" : boss.className}`;
  bossIcon.textContent = game.bossIndex >= bosses.length ? "KO" : boss.icon;
  bossStage.textContent = game.bossIndex >= bosses.length
    ? "All clear"
    : `Boss ${game.bossIndex + 1} / ${bosses.length}`;
  bossName.textContent = game.bossIndex >= bosses.length ? "Boss Rush Cleared" : boss.name;
  bossSkillText.textContent = game.bossIndex >= bosses.length ? "Skill: cleared" : `Skill: ${boss.skillText}`;
  bossHealthText.textContent = game.bossIndex >= bosses.length
    ? `${game.bossesDefeated} defeated`
    : `${hp} / ${maxHp} HP`;
  bossHealthFill.style.width = `${Math.max(0, Math.min(100, hpPercent))}%`;
}

function resetBosses() {
  game.bossIndex = 0;
  game.bossesDefeated = 0;
  game.bossHp = bossMaxHp(0);
  game.decoy = null;
  game.powerUp = null;
  game.doubleDamageUntil = 0;
  game.shieldHits = 0;
  bossDamageText.textContent = "";
  renderBoss();
}

function showBossDamage(damage) {
  bossDamageText.textContent = `-${damage} HP`;
  bossDamageText.classList.remove("pop");
  bossIcon.classList.add("hit");
  bossHealthFill.classList.add("hit");

  requestAnimationFrame(() => bossDamageText.classList.add("pop"));
  setTimeout(() => {
    bossIcon.classList.remove("hit");
    bossHealthFill.classList.remove("hit");
  }, 160);
}

function damageBoss(points) {
  const bosses = getBosses();
  if (game.bossIndex >= bosses.length) return false;

  const boss = currentBoss();
  const powerBoost = Date.now() < game.doubleDamageUntil ? 2 : 1;
  const armorPenalty = boss.skill === "armor" ? 0.82 : 1;
  const damage = Math.max(
    12,
    Math.round(points * getDifficulty().damageMultiplier * comboDamageMultiplier() * powerBoost * armorPenalty)
  );
  game.bossHp = Math.max(0, game.bossHp - damage);
  showBossDamage(damage);
  playSound("hit");

  if (game.bossHp === 0) {
    game.bossesDefeated += 1;
    game.score += 75 + game.bossIndex * 50;
    updateHud();
    game.bossIndex += 1;
    playSound("boss");

    if (game.bossIndex < bosses.length) {
      game.bossHp = bossMaxHp(game.bossIndex);
      game.decoy = null;
    } else {
      renderBoss();
      endGame("cleared");
      return true;
    }
  }

  renderBoss();
  return false;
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

function setSoundEnabled(enabled) {
  soundToggle.checked = enabled;
  soundButton.textContent = enabled ? "Sound On" : "Sound Off";
  localStorage.setItem(soundKey, enabled ? "true" : "false");
}

function setAvatar(avatar) {
  if (!avatarOptions[avatar]) return;
  game.avatar = avatar;
  localStorage.setItem(avatarKey, avatar);
  avatarButtons.forEach((button) => {
    button.classList.toggle("active", button.dataset.avatar === avatar);
  });
  draw();
  sendPkState(true);
}

function setSkin(skin) {
  if (!skinOptions[skin]) return;
  game.skin = skin;
  localStorage.setItem(skinKey, skin);
  skinButtons.forEach((button) => {
    button.classList.toggle("active", button.dataset.skin === skin);
  });
  draw();
  sendPkState(true);
}

function playSound(type) {
  if (!soundToggle.checked) return;

  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return;
  if (!game.audioContext) game.audioContext = new AudioContext();

  const settings = {
    hit: { frequency: 520, duration: 0.05, gain: 0.045 },
    miss: { frequency: 160, duration: 0.08, gain: 0.035 },
    boss: { frequency: 760, duration: 0.16, gain: 0.055 },
    start: { frequency: 420, duration: 0.1, gain: 0.04 },
  }[type];

  const oscillator = game.audioContext.createOscillator();
  const gainNode = game.audioContext.createGain();
  oscillator.type = "triangle";
  oscillator.frequency.value = settings.frequency;
  gainNode.gain.setValueAtTime(settings.gain, game.audioContext.currentTime);
  gainNode.gain.exponentialRampToValueAtTime(0.001, game.audioContext.currentTime + settings.duration);
  oscillator.connect(gainNode);
  gainNode.connect(game.audioContext.destination);
  oscillator.start();
  oscillator.stop(game.audioContext.currentTime + settings.duration);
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

function keepInsideStage(circle) {
  const rect = canvas.getBoundingClientRect();
  circle.x = Math.max(circle.radius, Math.min(rect.width - circle.radius, circle.x));
  circle.y = Math.max(circle.radius, Math.min(rect.height - circle.radius, circle.y));
}

function maybeCreateDecoy(target) {
  if (currentBoss().skill !== "decoy") return null;
  const rect = canvas.getBoundingClientRect();
  const radius = Math.max(14, target.radius * 0.92);
  return {
    x: radius + Math.random() * (rect.width - radius * 2),
    y: radius + Math.random() * (rect.height - radius * 2),
    radius,
  };
}

function maybeSpawnPowerUp() {
  if (game.powerUp || currentBoss().skill === "calm" && Math.random() < 0.5) return;
  if (Math.random() > 0.24) return;

  const rect = canvas.getBoundingClientRect();
  const option = powerUpTypes[Math.floor(Math.random() * powerUpTypes.length)];
  const radius = 22;
  game.powerUp = {
    ...option,
    x: radius + Math.random() * (rect.width - radius * 2),
    y: radius + Math.random() * (rect.height - radius * 2),
    radius,
    expiresAt: Date.now() + 5200,
    pulse: 0,
  };
  updateHud();
}

function activatePowerUp() {
  if (!game.powerUp) return;
  const type = game.powerUp.type;
  game.powerUp = null;

  if (type === "double") {
    game.doubleDamageUntil = Date.now() + 6500;
  } else if (type === "time") {
    game.timeLeft += 5;
  } else if (type === "shield") {
    game.shieldHits = Math.min(2, game.shieldHits + 1);
  } else if (type === "burst") {
    damageBoss(80);
  }

  playSound("boss");
  updateHud();
  sendPkState(true);
}

function applyBossMotion() {
  if (!game.target || currentBoss().skill !== "drift") return;
  game.target.x += Math.sin(Date.now() / 360) * 0.8;
  game.target.y += Math.cos(Date.now() / 420) * 0.55;
  keepInsideStage(game.target);
}

function randomTarget() {
  const rect = canvas.getBoundingClientRect();
  const difficulty = getDifficulty();
  let radius = Math.floor(difficulty.radiusMin + Math.random() * difficulty.radiusRange);
  if (currentBoss().skill === "enrage" && game.bossHp < bossMaxHp() * 0.4) {
    radius = Math.max(10, Math.round(radius * 0.78));
  }
  const target = {
    x: radius + Math.random() * (rect.width - radius * 2),
    y: radius + Math.random() * (rect.height - radius * 2),
    radius,
    pulse: 0,
    color: Math.random() > 0.45 ? getSkin().primary : getSkin().secondary,
  };
  game.decoy = maybeCreateDecoy(target);
  return target;
}

function startGame(options = {}) {
  clearInterval(game.timerId);
  cancelAnimationFrame(game.animationId);
  clearInterval(pk.countdownId);
  pk.countdownId = null;

  game.running = true;
  pk.ready = false;
  readyPkButton.textContent = "Ready";
  game.playerName = getPlayerName();
  game.score = 0;
  game.combo = 0;
  game.bestCombo = 0;
  game.timeLeft = getDifficulty().duration;
  game.startedAt = Date.now();
  game.clearTime = null;
  localStorage.setItem(playerNameKey, game.playerName);
  resetBosses();
  game.target = randomTarget();
  updateHud();
  resultPanel.classList.add("hidden");
  overlay.classList.add("hidden");
  playSound("start");
  if (options.fromPk) {
    pkStatus.textContent = "PK match started.";
  }
  sendPkState(true);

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
  resultPlayer.textContent = game.playerName;
  resultScore.textContent = game.score;
  resultBosses.textContent = `${game.bossesDefeated} / ${bosses.length}`;
  resultCombo.textContent = `x${game.bestCombo}`;
  resultTime.textContent = game.clearTime ? formatTime(game.clearTime) : "Not cleared";
  resultDifficulty.textContent = getDifficulty().label;
  resultPanel.classList.remove("hidden");

  overlay.querySelector("h1").textContent = reason === "cleared"
    ? "Boss Rush Cleared"
    : rank === 1 ? "New Top Score" : "Time Up";
  overlay.querySelector("p").textContent = game.clearTime
    ? `${game.playerName}, cleared in ${formatTime(game.clearTime)} and reached #${rank}.`
    : `${game.playerName}, final score ${game.score}. You reached #${rank}.`;
  startButton.textContent = "Play Again";
}

function endGame(reason = "timeout") {
  if (!game.running) return;
  game.running = false;
  clearInterval(game.timerId);
  cancelAnimationFrame(game.animationId);

  if (reason === "cleared") {
    game.clearTime = Number(((Date.now() - game.startedAt) / 1000).toFixed(1));
  }

  const rank = addLeaderboardEntry(game.score);
  const best = Number(localStorage.getItem(bestStorageKey()) || 0);
  if (game.score > best) {
    localStorage.setItem(bestStorageKey(), String(game.score));
  }
  renderLeaderboard();
  renderResults(rank, reason);
  overlay.classList.remove("hidden");
  draw();
  sendPkState(true);
  renderOpponent();
}

function drawBackground(width, height) {
  ctx.fillStyle = "#0b1220";
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = "rgba(255,255,255,0.08)";
  ctx.lineWidth = 1;
  for (let x = 0; x < width; x += 36) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = 0; y < height; y += 36) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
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
  if (!game.decoy) return;
  ctx.save();
  ctx.globalAlpha = 0.62;
  ctx.shadowBlur = 16;
  ctx.shadowColor = "#94a3b8";
  ctx.fillStyle = "#94a3b8";
  ctx.beginPath();
  ctx.arc(game.decoy.x, game.decoy.y, game.decoy.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "rgba(255,255,255,0.62)";
  ctx.setLineDash([5, 5]);
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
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
  const rect = canvas.getBoundingClientRect();
  drawBackground(rect.width, rect.height);
  drawCombo();
  drawPowerUp();
  drawDecoy();

  if (!game.target) return;

  const target = game.target;
  const glow = 8 + Math.sin(target.pulse) * 4;
  ctx.shadowBlur = 24 + glow;
  ctx.shadowColor = target.color;
  ctx.fillStyle = target.color;
  ctx.beginPath();
  ctx.arc(target.x, target.y, target.radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.lineWidth = 4;
  ctx.strokeStyle = "rgba(255,255,255,0.85)";
  ctx.beginPath();
  ctx.arc(target.x, target.y, Math.max(6, target.radius - 8), 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = "#ffffff";
  ctx.font = "700 14px Arial";
  ctx.textAlign = "center";
  ctx.fillText(getAvatar().mark, target.x, target.y + 5);
  ctx.textAlign = "start";
}

function loop() {
  if (!game.running) return;
  applyBossMotion();
  if (game.powerUp && Date.now() > game.powerUp.expiresAt) {
    game.powerUp = null;
    updateHud();
  }
  game.target.pulse += 0.08;
  draw();
  game.animationId = requestAnimationFrame(loop);
}

function clickTarget(event) {
  if (!game.running || !game.target) return;

  const rect = canvas.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;

  if (pointInside(game.powerUp, x, y)) {
    activatePowerUp();
    return;
  }

  if (pointInside(game.decoy, x, y)) {
    handleMiss();
    return;
  }

  if (pointInside(game.target, x, y)) {
    const difficulty = getDifficulty();
    const basePoints = Math.max(1, Math.round(55 - game.target.radius));
    game.combo += 1;
    game.bestCombo = Math.max(game.bestCombo, game.combo);
    const points = Math.round(basePoints * difficulty.scoreMultiplier * comboScoreMultiplier());
    game.score += points;
    const cleared = damageBoss(points);
    if (cleared) {
      updateHud();
      sendPkState(true);
      return;
    }
    maybeSpawnPowerUp();
    updateHud();
    sendPkState();
    game.target = randomTarget();
  } else {
    handleMiss();
  }
}

function handleMiss() {
  if (game.shieldHits > 0) {
    game.shieldHits -= 1;
    playSound("boss");
    updateHud();
    sendPkState();
    return;
  }

  game.combo = 0;
  game.score = Math.max(0, game.score - getDifficulty().missPenalty);
  if (currentBoss().skill === "pressure") {
    game.timeLeft = Math.max(0, game.timeLeft - 1);
  }
  updateHud();
  playSound("miss");
  sendPkState();
  if (game.timeLeft <= 0) endGame();
}

function restoreSettings() {
  playerNameInput.value = localStorage.getItem(playerNameKey) || "";
  const savedDifficulty = localStorage.getItem(difficultyKey) || "normal";
  const savedSound = localStorage.getItem(soundKey);
  const savedAvatar = localStorage.getItem(avatarKey) || "spark";
  const savedSkin = localStorage.getItem(skinKey) || "coral";
  setSoundEnabled(savedSound !== "false");
  setAvatar(savedAvatar);
  setSkin(savedSkin);
  setDifficulty(savedDifficulty);
}

startButton.addEventListener("click", startGame);
restartButton.addEventListener("click", startGame);
canvas.addEventListener("click", clickTarget);
window.addEventListener("resize", resizeCanvas);
clearLeaderboardButton.addEventListener("click", () => {
  localStorage.removeItem(leaderboardStorageKey());
  localStorage.removeItem(bestStorageKey());
  renderLeaderboard();
});
soundToggle.addEventListener("change", () => setSoundEnabled(soundToggle.checked));
soundButton.addEventListener("click", () => setSoundEnabled(!soundToggle.checked));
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
avatarButtons.forEach((button) => {
  button.addEventListener("click", () => setAvatar(button.dataset.avatar));
});
skinButtons.forEach((button) => {
  button.addEventListener("click", () => setSkin(button.dataset.skin));
});

restoreSettings();
updateHud();
renderLeaderboard();
renderBoss();
renderOpponent();
resizeCanvas();
