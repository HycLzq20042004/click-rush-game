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
  const { LOGICAL_WIDTH, LOGICAL_HEIGHT, huntingConfig, birdColor, lootItemForBird } = config;

  function computeHitScore({ damageDealt, combo, flockIndex, difficultyScoreMultiplier, comboMultiplier, killed, birdType }) {
    const pointsPerHp = Math.round((18 + flockIndex * 6) * difficultyScoreMultiplier);
    const killBonus = killed ? 25 + combo * 2 + flockIndex * 8 + (birdType === "golden" ? 45 : 0) : 0;
    return pointsPerHp * damageDealt + Math.round(killBonus * difficultyScoreMultiplier * comboMultiplier);
  }

  function rollSeed(goldenKill, combo, random = Math.random) {
    const comboDrop = combo > 0 && combo % 10 === 0;
    const chance = goldenKill ? huntingConfig.goldenSeedChance : comboDrop ? huntingConfig.comboSeedChance : 0;
    if (chance === 0 || random() >= chance) return "";
    return random() < 0.5 ? "gold_seed" : "berry_seed";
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
        const isGolden = Math.random() < difficulty.goldenChance;
        const hp = isGolden ? Math.max(1, Math.min(huntingConfig.goldenHpCap, baseHp)) : baseHp;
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
        const initialY = game.huntBounds.top + 44 + Math.random() * (LOGICAL_HEIGHT * 0.58 - game.huntBounds.top);

        return {
          id: `${game.flockIndex}-${index}-${Date.now()}`,
          x: direction > 0 ? game.huntBounds.left - 2 * radius - Math.random() * LOGICAL_WIDTH : game.huntBounds.right + 2 * radius + Math.random() * LOGICAL_WIDTH,
          y: initialY,
          startY: initialY,
          flight: difficulty.mixedFlight && index % 3 === 0 ? "dive" : flock.skill,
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

      // Hazards are optional targets and never count toward clearing a flock.
      if (Math.random() < (difficulty.protectedChance ?? .55)) {
        const template = game.birds[0];
        game.birds.push({ ...template, id: template.id + "-hazard", type: "protected", hp: huntingConfig.hazardHp, maxHp: huntingConfig.hazardHp,
          y: 85, startY: 85, x: template.direction > 0 ? game.huntBounds.left - 2 * template.radius : game.huntBounds.right + 2 * template.radius, color: "#c7b399" });
      }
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
      stateApi.emit("shell",start.x,start.y);
      stateApi.emit("smoke",start.x,start.y);
      game.smoke = { ...start, life: 26 };
      game.shake = Math.max(game.shake, huntingConfig.shotShake);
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
      if (game.reloading || game.rushLeft > 0) return;
      audio.playSound("reload");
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
      if (game.activeMode === "hunting" && game.rushLeft > 0) {
        game.crosshair.kick = 9-stateApi.weaponTier();
        return true;
      }
      if (game.reloading) {
        if (!game.ammo) audio.playSound("empty");
        return false;
      }
      if (game.ammo <= 0) {
        startReload();
        return false;
      }
      game.ammo -= 1;
      game.crosshair.kick = 9-stateApi.weaponTier();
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

    function startHunting(ghost = null) {
      stopAllModes();
      game.ghost = ghost;
      game.difficulty = ghost && config.difficulties[ghost.difficulty] ? ghost.difficulty : "normal";
      game.fleeingIbis = null;
      game.activeMode = "hunting";
      game.viewMode = "hunting";
      game.running = true;
      game.playerName = ui.getPlayerName();
      storage.setItem(config.storageKeys.playerName, game.playerName);

      game.score = 0;
      game.taskRewardCoins = 0;
      game.fines = game.protectedHits = game.stageReward = game.conservation = game.stars = 0;
      game.comboCoins = 0;
      game.flockCoins = 0;
      game.lootEarnedThisRun = {};
      game.combo = 0;
      game.bestCombo = 0;
      game.runHits = 0;
      game.runMisses = 0;
      game.huntHits = 0;
      game.huntBestCombo = 0;
      game.flockMisses = 0;
      game.elapsedSec = 0;
      game.playTimeSec = 0;
      game.timeLeft = stateApi.getDifficulty().duration;
      game.clearTime = null;
      game.ammo = game.maxAmmo;

      resetFlocksForIdle();
      stateApi.equipRunBuff(storage);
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
      game.flockCoins += storage.addCoins(config.economy.flockCoins);
      ui.refreshWallet?.();
      game.score += (120 + game.flockIndex * 80) * (game.rushLeft > 0 ? 2 : 1);
      game.flockIndex += 1;
      game.combo += 2;
      storage.recordCareer({ bestCombo: game.combo }, ui.unlockAchievement);
      game.bestCombo = Math.max(game.bestCombo, game.combo);
      game.huntBestCombo = Math.max(game.huntBestCombo, game.combo);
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
        remaining: game.rushLeft > 0 ? 0.35 : 1.15,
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
      game.huntHits += 1;
      game.combo += 1;
      game.bestCombo = Math.max(game.bestCombo, game.combo);
      game.huntBestCombo = Math.max(game.huntBestCombo, game.combo);
      const wasRushing = game.rushLeft > 0;
      game.sinceHit = 0;
      if (!wasRushing) {
        game.rushEnergy = Math.min(huntingConfig.rushThreshold, game.rushEnergy + huntingConfig.rushEnergyPerHit);
        if (game.rushEnergy === huntingConfig.rushThreshold) {
          game.rushLeft = huntingConfig.rushDuration;
          audio.playSound("rush");
          game.reloading = false;
          game.reloadRemaining = 0;
          game.ammo = game.maxAmmo;
          stateApi.addFloatingText("RUSH ×2", bird.x, bird.y - 44, "#ffcc52");
        }
      }
      const seed = rollSeed(killed && bird.type === "golden", game.combo, deps.random);
      if (seed) {
        addLootThisRun(seed);
        storage.addLootToBag({ [seed]: 1 });
        stateApi.addFloatingText("+ " + config.getMarketItem(seed).name, bird.x, bird.y + 24, "#aff58c");
      }
      storage.recordCareer({ shots: 1, hits: 1, kills: Number(killed), bestCombo: game.combo,
        rushes: Number(!wasRushing && game.rushLeft > 0), seeds: Number(Boolean(seed)) }, ui.unlockAchievement);
      // Price each target at first contact so extra shots never inflate its value.
      if (!bird.scoreBasis) {
        bird.scoreBasis = { combo: game.combo, comboMultiplier: stateApi.comboScoreMultiplier() };
      }
      const points = (game.rushLeft > 0 ? 2 : 1) * computeHitScore({
        damageDealt,
        combo: bird.scoreBasis.combo,
        flockIndex: game.flockIndex,
        difficultyScoreMultiplier: stateApi.getDifficulty().scoreMultiplier,
        comboMultiplier: bird.scoreBasis.comboMultiplier,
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
      stateApi.feedback(bird,game.combo);
      audio.playSound("hit", game.combo);
      ui.unlockAchievement("first-shot");
      if (game.combo >= 10) ui.unlockAchievement("combo-10");
      if (game.runHits >= 20) ui.unlockAchievement("sharpshooter");

      if (killed) {
        if (bird.type === "golden") {
          audio.playSound("golden");
          ui.unlockAchievement("golden-kill");
        }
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
        const lootId = lootItemForBird(bird);
        addLootThisRun(lootId);
        storage.addLootToBag({ [lootId]: 1 });
      }

      ui.updateHud({ refreshTasks: true });
      ui.renderFlockPanel();

      if (game.birds.every(target => target.type === "protected")) {
        advanceFlock();
      }
    }

    function handleMiss(hazard = false) {
      game.runMisses += 1;
      game.flockMisses += 1;
      storage.recordCareer({ shots: 1 }, ui.unlockAchievement);
      if (hazard) game.combo = 0;
      else stateApi.breakCombo();
      if (game.rushLeft <= 0) game.rushEnergy = Math.max(0, game.rushEnergy - 40);
      game.score = Math.max(0, game.score - stateApi.getDifficulty().missPenalty);
      if (game.difficulty === "hard") {
        game.playTimeSec += 1;
        game.timeLeft = Math.max(0, Math.ceil(stateApi.getDifficulty().duration - game.playTimeSec));
        ui.penalizeChallenge?.(1);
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

      const hit = stateApi.pickBird(game.birds, x, y);

      if (hit?.type === "protected") {
        fireBullet(hit);
        game.birds = game.birds.filter(b => b !== hit);
        game.fleeingIbis = { ...hit, hp: 0, time: 0 };
        const stage = config.stages[game.stage - 1];
        const fine = game.ghost ? 0 : Math.min(storage.getCoins(), stage.fine);
        storage.saveCoins(storage.getCoins() - fine);
        game.fines += fine;
        game.protectedHits++;
        stateApi.createFeathers(hit);
        stateApi.addFloatingText("Protected Bird! -$" + fine, hit.x, hit.y, "#905c29");
        ui.refreshWallet?.();
        audio.playSound("hazard");
        handleMiss(true);
      } else if (hit) {
        hitBird(hit);
        pkApi.sendLobbyState();
      } else {
        stateApi.emit("ring",x,y);
        fireBullet({ x, y });
        stateApi.addFloatingText("Miss", x, Math.max(24, y - 10), "#ff8090");
        handleMiss();
      }
    }

    function updateHunting(dt) {
      const ibis = game.fleeingIbis;
      if (ibis) {
        ibis.time += dt; ibis.x += ibis.direction * dt * 390; ibis.y -= dt * 125; ibis.flap += dt * 14;
        if (ibis.time > 1.5) game.fleeingIbis = null;
      }
      updateReload(dt);
      stateApi.updateSharedEffects(dt);
      game.elapsedSec += dt;
      game.sinceHit += dt;
      if (game.rushLeft > 0) {
        game.rushLeft = Math.max(0, game.rushLeft - dt);
        if (!game.rushLeft) {
          game.rushEnergy = 0;
          ui.updateHud();
        }
      } else if (game.sinceHit > 2) {
        game.rushEnergy = Math.max(0, game.rushEnergy - dt * 12);
      }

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
      const wind = (stateApi.getDifficulty().wind || 0) * Math.sin(game.elapsedSec * .7);
      for (const bird of game.birds) {
        stateApi.applyBirdMotion(bird, bird.flight || flock.skill, game.elapsedSec, step60);
        bird.x += wind * step60;
      }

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
        if (!game.ghost) {
          const stage = config.stages[game.stage-1];
          game.stars = 1 + Number(!game.protectedHits) + Number(game.runHits > 0 && game.runHits >= 3 * game.runMisses);
          game.stageReward = storage.completeStage(game.stage, game.stars);
          game.conservation = game.protectedHits ? 0 : storage.addCoins(stage.bonus);
          ui.refreshStages?.();
        }
        game.clearTime = Number(game.playTimeSec.toFixed(1));
      }

      // Quit runs keep their loot but are never ranked on the leaderboard.
      let rank = 0;
      if (reason !== "quit" && !game.ghost) {
        rank = storage.addLeaderboardEntry("woodland", {
          name: game.playerName,
          score: game.score,
          stage: game.stage,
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
        storage.updateBestScoreIfHigher("woodland", game.score);
      }

      game.comboCoins = reason === "quit" ? 0 : storage.addCoins(config.comboReward(game.bestCombo));
      game.taskRewardCoins += ui.claimCompletedTasks();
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
    rollSeed,
    createHuntingMode,
  };
});
