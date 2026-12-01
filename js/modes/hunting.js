(function (root, factory) {
  const config =
    typeof module !== "undefined" && module.exports
      ? require("../config.js")
      : root.BirdRush.config;
  const exportsObj = factory(config);
  if (typeof module !== "undefined" && module.exports) {
    module.exports = exportsObj;
  }
  root.BirdRush = root.BirdRush || {};
  root.BirdRush.huntingModule = exportsObj;
})(typeof globalThis !== "undefined" ? globalThis : window, function (config) {
  const { LOGICAL_WIDTH, LOGICAL_HEIGHT, birdColor, lootItemForBird } = config;

  function computeHitScore({ damageDealt, combo, flockIndex, difficultyScoreMultiplier, comboMultiplier, killed, birdType }) {
    const baseHit = (18 + combo * 2 + flockIndex * 6) * Math.max(1, damageDealt);
    const killBonus = killed ? 25 + flockIndex * 8 + (birdType === "golden" ? 45 : 0) : 0;
    return Math.round((baseHit + killBonus) * difficultyScoreMultiplier * comboMultiplier);
  }

  function createHuntingMode(deps) {
    const { stateApi, storage, audio, ui, pkApi, stopAllModes, startLoop } = deps;
    const { game } = stateApi;

    function addLootThisRun(itemId, amount = 1) {
      if (!config.getMarketItem(itemId)) return;
      game.lootEarnedThisRun[itemId] = (game.lootEarnedThisRun[itemId] || 0) + amount;
    }

    function spawnFlock() {
      const flock = stateApi.currentFlock();
      const total = stateApi.flockSize();
      const difficulty = stateApi.getDifficulty();

      game.flockTotal = total;
      game.transition = null;
      game.flockMisses = 0;
      const baseHp = stateApi.birdMaxHp();

      game.birds = Array.from({ length: total }, (_, index) => {
        const radius = Math.max(
          16,
          Math.round(difficulty.radiusMin + Math.random() * difficulty.radiusRange * 0.35),
        );
        const direction = Math.random() > 0.5 ? 1 : -1;
        const isGolden = Math.random() < (difficulty.goldenChance || 0.08);
        const hp = isGolden ? Math.max(1, Math.min(2, baseHp)) : baseHp;
        const speedBase =
          (0.75 + Math.random() * 0.75 + game.flockIndex * 0.08 + (isGolden ? 0.3 : 0)) *
          difficulty.speedMultiplier;
        const skillBoost =
          flock.skill === "fast"
            ? 0.7
            : flock.skill === "storm"
              ? 0.35
              : flock.skill === "dive"
                ? 0.45
                : 0;
        const initialY = 44 + Math.random() * (LOGICAL_HEIGHT * 0.58);

        return {
          id: `${game.flockIndex}-${index}-${Date.now()}`,
          x: direction > 0 ? -radius - Math.random() * LOGICAL_WIDTH : LOGICAL_WIDTH + radius + Math.random() * LOGICAL_WIDTH,
          y: initialY,
          startY: initialY,
          radius,
          direction,
          speed: speedBase + skillBoost,
          phase: Math.random() * Math.PI * 2,
          flap: Math.random() * Math.PI * 2,
          type: isGolden ? "golden" : "normal",
          color: isGolden ? birdColor("golden") : birdColor(flock.className),
          hp,
          maxHp: hp,
          hitFlash: 0,
        };
      });

      ui.renderFlockPanel();
      ui.updateHud({ refreshTasks: true });
    }

    function resetFlocksForIdle() {
      game.flockIndex = 0;
      game.flocksDefeated = 0;
      game.flockTotal = 0;
      game.birds = [];
      stateApi.resetSharedEffects();
      game.ammo = game.maxAmmo;
      ui.clearFlockDamageText();
      spawnFlock();
    }

    function fireBullet(target) {
      const start = stateApi.hunterGunTip();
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
        color: stateApi.getSkin().primary,
      });
      audio.playSound("shot");
    }

    function startReload() {
      if (game.reloading) return;
      game.reloading = true;
      game.reloadRemaining = stateApi.getActiveReloadDuration();
      const hunter = stateApi.hunterPosition();
      stateApi.addFloatingText("Reloading...", hunter.x + 28, hunter.y - 76, "#f2b84b");
      ui.showFlockDamage("Reloading");
      ui.updateHud();
    }

    function manualReload() {
      if (!game.running || game.paused || game.reloading) return false;
      if (game.ammo >= stateApi.getActiveMagazine()) return false;
      startReload();
      return true;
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
      ui.updateHud();
      return true;
    }

    function updateReload(dt) {
      if (!game.reloading) return;
      game.reloadRemaining -= dt;
      if (game.reloadRemaining <= 0) {
        game.reloading = false;
        game.reloadRemaining = 0;
        game.ammo = stateApi.getActiveMagazine();
        ui.updateHud();
      }
    }

    function startHunting() {
      stopAllModes();
      game.activeMode = "hunting";
      game.viewMode = "hunting";
      game.running = true;
      game.playerName = ui.getPlayerName();
      storage.setItem(config.storageKeys.playerName, game.playerName);

      game.score = 0;
      game.taskRewardCoins = 0;
      game.lootEarnedThisRun = {};
      game.combo = 0;
      game.bestCombo = 0;
      game.runHits = 0;
      game.runMisses = 0;
      game.flockMisses = 0;
      game.elapsedSec = 0;
      game.playTimeSec = 0;
      game.timeLeft = stateApi.getDifficulty().duration;
      game.clearTime = null;
      game.ammo = game.maxAmmo;

      resetFlocksForIdle();
      ui.enterPlayView();
      ui.updateHud({ refreshTasks: true });
      audio.playSound("start");
      audio.startMusic();
      pkApi.sendLobbyState(true);
      startLoop();
    }

    function advanceFlock() {
      const flocks = stateApi.getFlocks();
      if (game.flockMisses === 0) ui.unlockAchievement("perfect-flock");
      game.flocksDefeated += 1;
      game.score += 120 + game.flockIndex * 80;
      game.flockIndex += 1;
      game.combo += 2;
      game.bestCombo = Math.max(game.bestCombo, game.combo);
      game.birds = [];
      game.flockTotal = game.flockIndex < flocks.length ? stateApi.flockSize() : game.flockTotal;
      audio.playSound("boss");

      if (game.flockIndex >= flocks.length) {
        ui.renderFlockPanel();
        endHunting("cleared");
        return;
      }

      const nextFlock = stateApi.currentFlock();
      game.transition = {
        title: `Next Flock: ${nextFlock.name}`,
        subtitle: nextFlock.skillText,
        remaining: 1.15,
      };
      ui.renderFlockPanel();
      ui.updateHud({ refreshTasks: true });
    }

    function hitBird(bird) {
      fireBullet(bird);
      game.hitBursts.push({ x: bird.x, y: bird.y, radius: 4, life: 18, color: bird.color });
      stateApi.createFeathers(bird);

      const damageDealt = Math.min(bird.hp, game.weaponDamage);
      bird.hp -= game.weaponDamage;
      bird.hitFlash = 7;

      const killed = bird.hp <= 0;
      game.runHits += 1;
      game.combo += 1;
      game.bestCombo = Math.max(game.bestCombo, game.combo);
      const points = computeHitScore({
        damageDealt,
        combo: game.combo,
        flockIndex: game.flockIndex,
        difficultyScoreMultiplier: stateApi.getDifficulty().scoreMultiplier,
        comboMultiplier: stateApi.comboScoreMultiplier(),
        killed,
        birdType: bird.type,
      });
      game.score += points;

      stateApi.addFloatingText(
        killed && bird.type === "golden" ? `★ +${points}` : `+${points}`,
        bird.x,
        bird.y - bird.radius - 6,
        bird.type === "golden" ? "#ffe066" : killed ? "#ffffff" : "#dbeafe",
      );

      ui.showFlockDamage(killed ? (bird.type === "golden" ? "Golden!" : "Down!") : `${Math.max(0, bird.hp)} HP`);
      audio.playSound("hit");
      ui.unlockAchievement("first-shot");
      if (game.combo >= 10) ui.unlockAchievement("combo-10");
      if (game.runHits >= 20) ui.unlockAchievement("sharpshooter");

      if (killed) {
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
        addLootThisRun(lootItemForBird(bird));
      }

      ui.updateHud({ refreshTasks: true });
      ui.renderFlockPanel();

      if (game.birds.length === 0) {
        advanceFlock();
      }
    }

    function handleMiss() {
      game.runMisses += 1;
      game.flockMisses += 1;
      game.shake = Math.max(game.shake, 1.8);
      game.combo = 0;
      game.score = Math.max(0, game.score - stateApi.getDifficulty().missPenalty);
      if (game.difficulty === "hard") {
        game.playTimeSec += 1;
        game.timeLeft = Math.max(0, Math.ceil(stateApi.getDifficulty().duration - game.playTimeSec));
      }
      ui.updateHud({ refreshTasks: true });
      audio.playSound("miss");
      if (game.timeLeft <= 0) endHunting("timeout");
    }

    function clickHunting(x, y) {
      if (!game.running || game.paused || game.activeMode !== "hunting" || game.transition) return;
      game.crosshair.x = x;
      game.crosshair.y = y;
      game.crosshair.visible = true;

      if (!spendShell()) return;

      const hit = [...game.birds]
        .sort((a, b) => Math.hypot(x - a.x, y - a.y) - Math.hypot(x - b.x, y - b.y))
        .find((bird) => stateApi.pointInside(bird, x, y));

      if (hit) {
        hitBird(hit);
        pkApi.sendLobbyState();
      } else {
        fireBullet({ x, y });
        stateApi.addFloatingText("Miss", x, Math.max(24, y - 10), "#ff8090");
        handleMiss();
      }
    }

    function updateHunting(dt) {
      updateReload(dt);
      stateApi.updateSharedEffects(dt);
      game.elapsedSec += dt;

      if (game.transition) {
        game.transition.remaining -= dt;
        if (game.transition.remaining <= 0) {
          spawnFlock();
          pkApi.sendLobbyState(true);
        }
        return;
      }

      const prevTimeLeft = game.timeLeft;
      game.playTimeSec += dt;
      game.timeLeft = Math.max(0, Math.ceil(stateApi.getDifficulty().duration - game.playTimeSec));
      if (game.timeLeft !== prevTimeLeft) {
        ui.updateHud();
        pkApi.sendLobbyState();
      }

      const step60 = dt * 60;
      const flock = stateApi.currentFlock();
      game.birds.forEach((bird) => stateApi.applyBirdMotion(bird, flock.skill, game.elapsedSec, step60));

      if (game.timeLeft <= 0) {
        endHunting("timeout");
      }
    }

    function endHunting(reason = "timeout") {
      if (!game.running || game.activeMode !== "hunting") return;
      game.running = false;
      game.paused = false;
      game.activeMode = "idle";
      game.viewMode = "hunting";
      cancelAnimationFrame(game.animationId);
      game.animationId = null;
      audio.stopMusic();

      if (reason === "cleared") {
        game.clearTime = Number(game.playTimeSec.toFixed(1));
      }

      // Quit runs keep their loot but are never ranked on the leaderboard.
      let rank = 0;
      if (reason !== "quit") {
        rank = storage.addLeaderboardEntry(game.difficulty, {
          name: game.playerName,
          score: game.score,
          difficulty: stateApi.getDifficulty().label,
          bosses: game.flocksDefeated,
          combo: game.bestCombo,
          clearTime: game.clearTime,
          date: new Date().toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          }),
        });
        storage.updateBestScoreIfHigher(game.difficulty, game.score);
      }

      storage.addLootToBag(game.lootEarnedThisRun);
      game.taskRewardCoins = ui.claimCompletedTasks();
      ui.checkRunAchievements(reason);
      ui.renderLeaderboard();
      ui.showHuntingResults(rank, reason);
      ui.updateHud({ refreshTasks: true, refreshLoadout: true });
      pkApi.sendLobbyState(true);
    }

    function quitHunting() {
      if (game.activeMode !== "hunting" || !game.running) return;
      endHunting("quit");
    }

    return {
      spawnFlock,
      resetFlocksForIdle,
      fireBullet,
      startReload,
      manualReload,
      spendShell,
      updateReload,
      startHunting,
      clickHunting,
      updateHunting,
      endHunting,
      quitHunting,
    };
  }

  return {
    computeHitScore,
    createHuntingMode,
  };
});
