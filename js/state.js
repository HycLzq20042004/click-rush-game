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
      matchSeed: 0,
      wave: 0,
      waveSeed: 0,
      waveFrenzy: false,
      birds: [],
      scores: { player1: 0, player2: 0 },
      players: { ...players },
      stats: {
        normal: { player1: 0, player2: 0 },
        golden: { player1: 0, player2: 0 },
        protected: { player1: 0, player2: 0 },
      },
      flocksCleared: { player1: 0, player2: 0 },
      claimedKills: {},
      yieldedIds: [],
      pendingConflicts: [],
      nextBirdId: 1,
      spawnCooldown: 0,
      endingElapsed: 0,
      winner: "",
      finishNote: "",
      earnings: 0,
      localSeq: 0,
      rivalSeq: 0,
      scoreDirty: false,
      rivalCombo: 0,
      rivalFrenzy: false,
      pendingCoins: 0,
      pendingCareer: { shots: 0, hits: 0, kills: 0, bestCombo: 0 },
      rivalAim: { x: 360, y: 175, drawX: 360, drawY: 175, flash: 0 },
    };
  }

  function createFreshFarmState() {
    return {
      active: false,
      phase: "idle",
      elapsedSec: 0,
      calmLeft: farmConfig.calmSeconds,
      raid: false,
      remaining: 0,
      repelled: 0,
      strayLeft: 3,
      dog: { x: 275, direction: 1, pose: "patrol", bubble: "", barkLeft: 0 },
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
      earnings: 0,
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
      difficulty: "normal", stage: 1, fines: 0, protectedHits: 0, stageReward: 0,
      playerName: "Player",
      score: 0,
      taskRewardCoins: 0,
      comboCoins: 0,
      flockCoins: 0,
      lootEarnedThisRun: {},
      timeLeft: difficulties.normal.duration,
      elapsedSec: 0,
      playTimeSec: 0,
      birds: [],
      bullets: [],
      fallingBirds: [],
      feathers: [],
      inkDrops: Array.from({length:96},()=>({life:0})),
      inkCursor: 0, driftClock: 0, rushWash: 0,
      hitBursts: [],
      floatingTexts: [],
      flockTotal: 0,
      transition: null,
      crosshair: { x: LOGICAL_WIDTH * 0.5, y: LOGICAL_HEIGHT * 0.4, visible: false, kick: 0 },
      muzzleFlash: 0,
      smoke: null,
      shake: 0,
      ammo: config.weaponCatalog[0].magazine,
      maxAmmo: config.weaponCatalog[0].magazine,
      weaponId: "starter-2",
      weaponDamage: config.weaponCatalog[0].damage,
      reloadDuration: config.weaponCatalog[0].reloadSec,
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
      huntHits: 0,
      huntBestCombo: 0,
      flockMisses: 0,
      clearTime: null,
      animationId: null,
      lastFrameTime: 0,
      huntBounds: config.viewport(LOGICAL_WIDTH, LOGICAL_HEIGHT).bounds,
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
      joinedAt: 0,
      lastRoundId: "",
      role: null,
      match: createFreshPkMatch(),
    };

    const farm = createFreshFarmState();

    const dailyTasks = [
      {
        id: "hits-20",
        title: "Hit 20 Birds",
        description: "Hit 20 birds in one run.",
        target: 20,
        reward: config.taskRewards["hits-20"],
        progress: () => game.huntHits,
      },
      {
        id: "combo-10",
        title: "Reach ×10 Combo",
        description: "Reach a 10-hit combo.",
        target: 10,
        reward: config.taskRewards["combo-10"],
        progress: () => game.huntBestCombo,
      },
      {
        id: "flocks-2",
        title: "Clear 2 Flocks",
        description: "Clear 2 flocks in one run.",
        target: 2,
        reward: config.taskRewards["flocks-2"],
        progress: () => game.flocksDefeated,
      },
    ];

    function getDifficulty() {
      return game.ghost && difficulties[game.ghost.difficulty] ? difficulties[game.difficulty] || difficulties.normal : config.stages[game.ghost?.difficulty?.startsWith("stage-") ? Number(game.ghost.difficulty.slice(6))-1 : game.stage-1];
    }

    function getFlocks() {
      return game.ghost && difficulties[game.ghost.difficulty] ? flockRosters[game.difficulty] || flockRosters.normal : getDifficulty().waves;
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
      return flock.hp;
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
      return buffsAllowed() && game.fastReloadLeft > 0 ? base * config.specialCrops.golden_carrot.reloadFactor : base;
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
      game.fastReloadLeft = config.specialCrops[id].reloadSeconds || 0;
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
      for(const p of game.inkDrops)p.life=0;
      game.rushWash=game.driftClock=0;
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

    function weaponTier() {
      const w = getEquippedWeapon();
      return game.activeMode === "pk" ? 2 : Math.min(4, Math.floor((w.magazine - 2)/2) + w.damage - 1);
    }
    function emit(kind,x,y,count=1) {
      for(let i=0;i<count;i++){
        const p=game.inkDrops[game.inkCursor++ % game.inkDrops.length];
        const a=i*2.4+game.inkCursor, speed=24+(i%5)*12;
        p.kind=kind; p.x=x; p.y=y; p.age=0; p.life=kind==="leaf"?4:.48+(i%3)*.09;
        p.vx=kind==="shell"?65:kind==="leaf"?26:Math.cos(a)*speed;
        p.vy=kind==="shell"?-55:kind==="leaf"?6:-18+Math.sin(a)*speed;
        p.angle=a;
      }
    }
    function feedback(bird, combo) {
      emit("ink",bird.x,bird.y,6);
      if ((bird.hp<=0 && (bird.type==="golden" || bird.maxHp>1)) || (combo>0 && combo%5===0)) {
        bird.stillX=bird.x;bird.stillY=bird.y;bird.stillFlap=bird.flap;bird.stillUntil=performance.now()+30;
      }
    }
    function pickBird(birds,x,y){
      let direct=null,near=null,dist=Infinity,edge=Infinity;
      for(const b of birds){
        if(b.alive===false) continue;
        const d=Math.hypot(x-b.x,y-b.y);
        if(d<=b.radius+3 && d<dist){direct=b;dist=d;}
        else if(b.type!=="protected" && (b.type==="golden" || (b.speed>=1.6 && b.radius<=23)) && d<=b.radius+5 && d<edge){near=b;edge=d;}
      }
      return direct || near;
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

      const { left, right, top } = game.huntBounds;
      // Allow the complete silhouette and health bar to leave the screen before wrapping.
      const clearance = 2 * bird.radius;
      if (bird.direction > 0 && bird.x > right + clearance) {
        bird.x = left - clearance;
      } else if (bird.direction < 0 && bird.x < left - clearance) {
        bird.x = right + clearance;
      }
      bird.y = Math.max(top + 28, Math.min(LOGICAL_HEIGHT * 0.74, bird.y));
      bird.hitFlash = Math.max(0, (bird.hitFlash || 0) - step60);
    }

    function updateSharedEffects(dt) {
      game.fastReloadLeft = Math.max(0, game.fastReloadLeft - dt);
      const step60 = dt * 60;
      game.rushWash += ((game.rushLeft>0 ? 1 : 0)-game.rushWash)*Math.min(1,dt*5);
      game.driftClock+=dt;
      if(game.driftClock>=.2){
        game.driftClock=0;
        const birds=game.activeMode==="pk"?pk.match.birds:game.birds;
        for(const b of birds) if(b.type==="golden" && b.alive!==false)emit("star",b.x-b.direction*b.radius,b.y);
        if(game.activeMode==="hunting" && !game.inkDrops.some(p=>p.kind==="leaf" && p.life>0))emit("leaf",10,270+game.inkCursor%110);
      }
      for(const p of game.inkDrops){
        if(p.life<=0)continue;
        p.age+=dt;p.life-=dt;
        if(p.kind!=="ring" && p.kind!=="smoke"){p.x+=p.vx*dt;p.y+=p.vy*dt;}
        if(p.kind==="shell" || p.kind==="soil" || p.kind==="water")p.vy+=220*dt;
        p.angle+=dt*3;
      }
      const decay = Math.pow(.78-.025*weaponTier(), step60);
      game.crosshair.kick *= decay;
      if (game.crosshair.kick < 0.2) game.crosshair.kick = 0;

      game.shake *= Math.pow(0.82, step60);
      if (game.shake < 0.1) game.shake = 0;
      if (game.smoke) {
        game.smoke.life -= step60;
        if (game.smoke.life <= 0) game.smoke = null;
      }
      game.muzzleFlash = Math.max(0, game.muzzleFlash - step60*(1+.09*weaponTier()));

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
      pointInside, pickBird, emit, feedback, weaponTier,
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
