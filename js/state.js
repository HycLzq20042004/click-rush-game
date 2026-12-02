(function (root, factory) {
  const config =
    typeof module !== "undefined" && module.exports
      ? require("./config.js")
      : root.BirdRush.config;
  const exportsObj = factory(config);
  if (typeof module !== "undefined" && module.exports) {
    module.exports = exportsObj;
  }
  root.BirdRush = root.BirdRush || {};
  root.BirdRush.stateFactory = exportsObj;
})(typeof globalThis !== "undefined" ? globalThis : window, function (config) {
  const {
    LOGICAL_WIDTH,
    LOGICAL_HEIGHT,
    difficulties,
    flockRosters,
    genderOptions,
    avatarOptions,
    skinOptions,
    pkConfig,
    farmConfig,
    getWeapon,
  } = config;

  function makeClientId() {
    const cryptoObj = typeof globalThis !== "undefined" && globalThis.crypto;
    if (cryptoObj && typeof cryptoObj.randomUUID === "function") {
      return cryptoObj.randomUUID();
    }
    return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }

  function createFreshPkMatch(players = { player1: "Player 1", player2: "Player 2" }) {
    return {
      active: false,
      phase: "idle",
      elapsedSec: 0,
      duration: pkConfig.duration,
      timeLeft: pkConfig.duration,
      frenzy: false,
      birds: [],
      scores: { player1: 0, player2: 0 },
      players: { ...players },
      stats: {
        normal: { player1: 0, player2: 0 },
        golden: { player1: 0, player2: 0 },
        bomb: { player1: 0, player2: 0 },
      },
      nextBirdId: 1,
      spawnCooldown: 0,
      endingElapsed: 0,
      winner: "",
      lastOpponentHitAt: 0,
    };
  }

  function createFreshFarmState() {
    return {
      active: false,
      phase: "idle",
      elapsedSec: 0,
      timeLeft: farmConfig.FARM_ROUND_TIME,
      plots: Array.from({ length: farmConfig.FARM_PLOT_COUNT }, (_, index) => ({
        id: `plot-${index + 1}`,
        index,
        crop: null,
      })),
      birds: [],
      nextCropId: 1,
      nextBirdId: 1,
      spawnCooldown: 0.9,
      harvestedCarrot: 0,
      lostCrops: 0,
      birdsDefeated: 0,
      runHits: 0,
      runMisses: 0,
      bestCombo: 0,
      combo: 0,
      harvest: {},
    };
  }

  function createInitialState() {
    const game = {
      activeMode: "idle", // "idle" | "hunting" | "pk" | "farm"
      viewMode: "hunting", // which scene canvas draws while idle/ended
      running: false,
      ghost: null,
      paused: false,
      rushEnergy: 0,
      rushLeft: 0,
      sinceHit: 0,
      selectedBuff: "",
      selectedCrop: "carrot",
      fastReloadLeft: 0,
      shield: false,
      selectedMode: "hunting",
      difficulty: "normal",
      playerName: "Player",
      score: 0,
      taskRewardCoins: 0,
      lootEarnedThisRun: {},
      timeLeft: difficulties.normal.duration,
      elapsedSec: 0,
      playTimeSec: 0,
      birds: [],
      bullets: [],
      fallingBirds: [],
      feathers: [],
      hitBursts: [],
      floatingTexts: [],
      flockTotal: 0,
      transition: null,
      crosshair: { x: LOGICAL_WIDTH * 0.5, y: LOGICAL_HEIGHT * 0.4, visible: false, kick: 0 },
      muzzleFlash: 0,
      smoke: null,
      shake: 0,
      ammo: 2,
      maxAmmo: 2,
      weaponId: "starter-2",
      weaponDamage: 1,
      reloadDuration: 0.82,
      reloading: false,
      reloadRemaining: 0,
      gender: "male",
      avatar: "classic",
      skin: "coral",
      musicEnabled: true,
      hitSoundEnabled: true,
      screenShakeEnabled: true,
      brightness: 1,
      combo: 0,
      bestCombo: 0,
      flockIndex: 0,
      flocksDefeated: 0,
      runHits: 0,
      runMisses: 0,
      flockMisses: 0,
      clearTime: null,
      animationId: null,
      lastFrameTime: 0,
      stageRect: { left: 0, top: 0, width: LOGICAL_WIDTH, height: LOGICAL_HEIGHT },
    };

    const pk = {
      clientId: makeClientId(),
      channel: null,
      connected: false,
      connectTimer: null,
      connectionFailed: false,
      roomCode: "",
      opponent: null,
      ready: false,
      countdownRemaining: 0,
      countdownActive: false,
      countdownTimerId: null,
      lastSentAt: 0,
      syncSentAt: 0,
      role: null,
      match: createFreshPkMatch(),
    };

    const farm = createFreshFarmState();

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
        progress: () => game.flocksDefeated,
      },
    ];

    function getDifficulty() {
      return difficulties[game.difficulty] || difficulties.normal;
    }

    function getFlocks() {
      return flockRosters[game.difficulty] || flockRosters.normal;
    }

    function currentFlock() {
      const flocks = getFlocks();
      return flocks[Math.min(game.flockIndex, flocks.length - 1)];
    }

    function flockSize(index = game.flockIndex) {
      const flocks = getFlocks();
      const flock = flocks[Math.min(index, flocks.length - 1)];
      return flock.baseFlock + getDifficulty().flockBonus + index;
    }

    function birdMaxHp(index = game.flockIndex) {
      const flocks = getFlocks();
      const flock = flocks[Math.min(index, flocks.length - 1)];
      return flock.hp || Math.min(getDifficulty().maxBirdHp, 1 + Math.floor(index / 2));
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

    function getEquippedWeapon() {
      return getWeapon(game.weaponId);
    }

    function getActiveMagazine() {
      return game.activeMode === "pk" ? pkConfig.magazine : game.maxAmmo;
    }

    function getActiveReloadDuration() {
      const base = game.activeMode === "pk" ? pkConfig.reloadSec : game.reloadDuration;
      return buffsAllowed() && game.fastReloadLeft > 0 ? base / 2 : base;
    }

    function buffsAllowed() {
      if (game.ghost) return false;
      return game.activeMode === "hunting" || (game.activeMode === "pk" && !!pk.botDifficulty && !pk.connected);
    }

    function equipRunBuff(storage) {
      game.fastReloadLeft = 0;
      game.shield = false;
      if (!buffsAllowed() || !Object.hasOwn(config.specialCrops, game.selectedBuff)) return;
      const id = game.selectedBuff;
      game.selectedBuff = "";
      if (!storage.consumeItem(id)) return;
      game.fastReloadLeft = id === "golden_carrot" ? 15 : 0;
      game.shield = id === "shield_berry";
    }

    function breakCombo() {
      if (buffsAllowed() && game.shield) {
        game.shield = false;
        addFloatingText("Shield saved combo!", game.crosshair.x, game.crosshair.y, "#86efac");
      } else game.combo = 0;
    }

    function getPowerStatus() {
      if (!game.running) return "Ready";
      if (game.rushLeft > 0 && game.activeMode === "hunting") return "∞ Rush";
      if (game.reloading) return "Reload";
      return `${game.ammo}/${getActiveMagazine()}`;
    }

    function comboScoreMultiplier() {
      return 1 + Math.min(0.9, Math.floor(game.combo / 5) * 0.15);
    }

    function hunterPosition() {
      return {
        x: game.viewMode === "farm" ? 30 : Math.max(70, LOGICAL_WIDTH * 0.17),
        y: LOGICAL_HEIGHT - 46,
      };
    }

    function getAimAngle() {
      const hunter = hunterPosition();
      const pivotX = hunter.x + 16;
      const pivotY = hunter.y - 38;
      if (!game.crosshair.visible) return -0.28;
      const dx = game.crosshair.x - pivotX;
      const dy = game.crosshair.y - pivotY;
      const raw = Math.atan2(dy, dx);
      return Math.max(-Math.PI * 0.88, Math.min(0.35, raw));
    }

    function hunterGunTip() {
      const hunter = hunterPosition();
      const pivotX = hunter.x + 16;
      const pivotY = hunter.y - 38;
      const barrelLen = 44;
      const angle = getAimAngle();
      return {
        x: pivotX + Math.cos(angle) * barrelLen,
        y: pivotY + Math.sin(angle) * barrelLen,
        angle,
      };
    }

    function resetSharedEffects() {
      game.rushEnergy = game.rushLeft = game.sinceHit = 0;
      game.fastReloadLeft = 0;
      game.shield = false;
      game.paused = false;
      game.bullets = [];
      game.fallingBirds = [];
      game.feathers = [];
      game.hitBursts = [];
      game.floatingTexts = [];
      game.muzzleFlash = 0;
      game.smoke = null;
      game.shake = 0;
      game.crosshair.kick = 0;
      game.transition = null;
      game.reloading = false;
      game.reloadRemaining = 0;
    }

    function addFloatingText(text, x, y, color = "#ffffff") {
      game.floatingTexts.push({
        text: String(text),
        x,
        y,
        color,
        life: 0.85,
        maxLife: 0.85,
      });
      if (game.floatingTexts.length > 24) {
        game.floatingTexts.shift();
      }
    }

    function resetFarm() {
      Object.assign(farm, createFreshFarmState());
    }

    function resetPkMatch(players) {
      pk.match = createFreshPkMatch(players);
    }

    function pointInside(circle, x, y) {
      if (!circle) return false;
      return Math.hypot(x - circle.x, y - circle.y) <= circle.radius + 3;
    }

    function applyBirdMotion(bird, skill, elapsedSec, step60) {
      let wave = Math.sin(elapsedSec * 2 + bird.phase) * 0.7;
      let vertical = Math.sin(elapsedSec * 1.7 + bird.phase) * 0.55;

      if (skill === "zigzag") {
        wave *= 2.2;
        vertical *= 1.4;
      } else if (skill === "dash") {
        wave += Math.sin(elapsedSec * 5 + bird.phase) * 1.1;
      } else if (skill === "swoop") {
        vertical += Math.sin(elapsedSec * 1.1 + bird.phase) * 1.8;
      } else if (skill === "storm") {
        wave += Math.cos(elapsedSec * 3.2 + bird.phase) * 1.4;
        vertical += Math.sin(elapsedSec * 2.8 + bird.phase) * 1.2;
      } else if (skill === "dive") {
        vertical += Math.max(0, Math.sin(elapsedSec * 2.4 + bird.phase)) * 2.1;
      }

      bird.x += bird.direction * (bird.speed + Math.max(0, wave * 0.3)) * step60;
      bird.y = bird.startY + vertical * bird.radius * 0.85;
      bird.flap += (0.22 + bird.speed * 0.02) * step60;

      if (bird.direction > 0 && bird.x > LOGICAL_WIDTH + bird.radius) {
        bird.x = -bird.radius;
      } else if (bird.direction < 0 && bird.x < -bird.radius) {
        bird.x = LOGICAL_WIDTH + bird.radius;
      }
      bird.y = Math.max(28, Math.min(LOGICAL_HEIGHT * 0.74, bird.y));
      bird.hitFlash = Math.max(0, (bird.hitFlash || 0) - step60);
    }

    function updateSharedEffects(dt) {
      game.fastReloadLeft = Math.max(0, game.fastReloadLeft - dt);
      const step60 = dt * 60;
      const decay = Math.pow(0.78, step60);
      game.crosshair.kick *= decay;
      if (game.crosshair.kick < 0.2) game.crosshair.kick = 0;

      game.shake *= Math.pow(0.82, step60);
      if (game.shake < 0.1) game.shake = 0;
      if (game.smoke) {
        game.smoke.life -= step60;
        if (game.smoke.life <= 0) game.smoke = null;
      }
      game.muzzleFlash = Math.max(0, game.muzzleFlash - step60);

      game.bullets.forEach((bullet) => {
        bullet.progress += 0.22 * step60;
        const eased = Math.min(1, bullet.progress);
        bullet.x = bullet.fromX + (bullet.toX - bullet.fromX) * eased;
        bullet.y = bullet.fromY + (bullet.toY - bullet.fromY) * eased;
      });
      game.bullets = game.bullets.filter((bullet) => bullet.progress < 1);

      game.hitBursts.forEach((burst) => {
        burst.life -= step60;
        burst.radius += 1.4 * step60;
      });
      game.hitBursts = game.hitBursts.filter((burst) => burst.life > 0);

      game.fallingBirds.forEach((bird) => {
        bird.x += bird.vx * step60;
        bird.y += bird.vy * step60;
        bird.vy += bird.gravity * step60;
        bird.rotation += bird.spin * step60;
        bird.flap += 0.26 * step60;
        bird.life -= step60;
      });
      game.fallingBirds = game.fallingBirds.filter(
        (bird) => bird.life > 0 && bird.y < LOGICAL_HEIGHT + bird.radius * 3,
      );

      const drag = Math.pow(0.985, step60);
      game.feathers.forEach((feather) => {
        feather.x += feather.vx * step60;
        feather.y += feather.vy * step60;
        feather.vy += 0.045 * step60;
        feather.vx *= drag;
        feather.rotation += feather.spin * step60;
        feather.life -= step60;
      });
      game.feathers = game.feathers.filter((feather) => feather.life > 0);

      game.floatingTexts.forEach((item) => {
        item.y -= 34 * dt;
        item.life -= dt;
      });
      game.floatingTexts = game.floatingTexts.filter((item) => item.life > 0);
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

    return {
      game,
      pk,
      farm,
      dailyTasks,
      getDifficulty,
      getFlocks,
      currentFlock,
      flockSize,
      birdMaxHp,
      getSkin,
      getGender,
      getAvatar,
      getEquippedWeapon,
      getActiveMagazine,
      getActiveReloadDuration,
      getPowerStatus,
      equipRunBuff,
      breakCombo,
      comboScoreMultiplier,
      hunterPosition,
      getAimAngle,
      hunterGunTip,
      resetSharedEffects,
      resetFarm,
      resetPkMatch,
      pointInside,
      applyBirdMotion,
      updateSharedEffects,
      createFeathers,
      addFloatingText,
    };
  }

  return {
    createInitialState,
    createFreshPkMatch,
    createFreshFarmState,
  };
});
