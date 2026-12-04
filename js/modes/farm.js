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
  root.BirdRush.farmModule = exportsObj;
})(typeof globalThis !== "undefined" ? globalThis : window, function (config) {
  const { LOGICAL_WIDTH, LOGICAL_HEIGHT, farmConfig } = config;

  function cropProgress(crop) {
    if (!crop) return 0;
    if (crop.status === "mature" || crop.status === "harvested") return 100;
    return Math.min(100, Math.floor((crop.elapsedSec / crop.growTime) * 100));
  }

  function computeFarmPlotRects(plots) {
    const gap = 10;
    const count = farmConfig.FARM_PLOT_COUNT;
    const plotWidth = Math.min(112, (LOGICAL_WIDTH - gap * (count + 1)) / count);
    const plotHeight = 78;
    const totalWidth = plotWidth * count + gap * (count - 1);
    const startX = (LOGICAL_WIDTH - totalWidth) / 2;
    const y = LOGICAL_HEIGHT - plotHeight - 14;

    return plots.map((plot, index) => ({
      plot,
      x: startX + index * (plotWidth + gap),
      y,
      width: plotWidth,
      height: plotHeight,
    }));
  }

  function createFarmMode(deps) {
    const { stateApi, storage, audio, ui, huntingApi, stopAllModes, startLoop } = deps;
    const { game, farm } = stateApi;

    function farmPlotRects() {
      return computeFarmPlotRects(farm.plots);
    }

    function plotCenter(plotId) {
      const found = farmPlotRects().find((item) => item.plot.id === plotId);
      if (!found) return { x: LOGICAL_WIDTH / 2, y: LOGICAL_HEIGHT - 50 };
      return { x: found.x + found.width / 2, y: found.y + found.height / 2 };
    }

    function liveCropPlots() {
      return farm.plots.filter(
        (plot) => plot.crop && plot.crop.status === "growing",
      );
    }

    function plantCarrot(plot, replanted = false) {
      if (!farm.active || farm.phase !== "playing") return false;
      if (plot.crop && plot.crop.status !== "dead") return false;

      const special = config.specialCrops[game.selectedCrop];
      const consumed = Boolean(special && storage.consumeItem(special.seed));
      const cropType = consumed ? game.selectedCrop : "carrot";
      const cropName = config.getMarketItem(cropType).name;
      const exhaustedSelected = Boolean(special && (!consumed || !(storage.getHuntingBag()[special.seed] > 0)));
      if (exhaustedSelected) game.selectedCrop = "carrot";
      plot.crop = {
        id: `carrot-${farm.nextCropId++}`,
        cropType,
        growth: 0,
        elapsedSec: 0,
        growTime: config.specialCrops[cropType]?.growTime || farmConfig.CARROT_GROW_TIME,
        hp: farmConfig.CARROT_HP,
        maxHp: farmConfig.CARROT_HP,
        status: "growing",
      };
      const center = plotCenter(plot.id);
      stateApi.addFloatingText(replanted ? "Replanted!" : "Planted!", center.x, center.y - 26, replanted ? "#ffe066" : "#86efac");
      stateApi.emit("soil",center.x,center.y,7);
      audio.playSound("plant");
      const toastMsg = special && !consumed
        ? `Out of ${special.name} seeds — planted Carrot`
        : exhaustedSelected
          ? `${cropName} planted (last seed — switched to Carrot)`
          : `${cropName} planted`;
      ui.showToast(toastMsg, "");
      ui.refreshFarmOptions?.();
      return true;
    }

    function harvestCrop(plot) {
      const crop = plot.crop;
      if (!crop || crop.status !== "mature") return;
      crop.status = "harvested";
      if (crop.cropType === "carrot") farm.harvestedCarrot += 1;
      farm.harvest[crop.cropType] = (farm.harvest[crop.cropType] || 0) + 1;
      storage.addLootToBag({ [crop.cropType]: 1 });
      const name = config.getMarketItem(crop.cropType).name;
      plot.crop = null;
      const center = plotCenter(plot.id);
      stateApi.addFloatingText(`+1 ${name}!`, center.x, center.y - 28, "#86efac");
      stateApi.emit("soil",center.x,center.y,8);
      farm.earnings += storage.addCoins(config.economy.harvestCoins);
      ui.refreshWallet?.();
      ui.coinFlight?.(center);
      audio.playSound("harvest");
      ui.showToast(`${name} stored · +${config.economy.harvestCoins} coin`, "");
      storage.recordCareer({ harvests: 1 }, ui.unlockAchievement);
      if (crop.cropType === "golden_carrot") ui.unlockAchievement("golden-harvest");
      if (crop.cropType === "shield_berry") ui.unlockAchievement("berry-harvest");
    }

    function damageCrop(plot, expectedCropId, damage = farmConfig.FARM_BIRD_DAMAGE) {
      const crop = plot?.crop;
      if (!crop || crop.status !== "growing") return;
      if (expectedCropId && crop.id !== expectedCropId) return;
      crop.hp = Math.max(0, crop.hp - damage);
      const center = plotCenter(plot.id);
      if (crop.hp <= 0) {
        crop.status = "dead";
        farm.lostCrops += 1;
        stateApi.addFloatingText("Crop Lost!", center.x, center.y - 26, "#ff8090");
        const lostName = config.getMarketItem(crop.cropType)?.name || "Crop";
        ui.showToast(`${lostName} was lost — click plot to replant`, "");
      } else {
        stateApi.addFloatingText(`-${damage} HP`, center.x, center.y - 24, "#fde047");
      }
    }

    function makeFarmBird() {
      const targets = liveCropPlots();
      if (targets.length === 0) return null;
      const targetPlot = targets[Math.floor(Math.random() * targets.length)];
      const target = plotCenter(targetPlot.id);
      const radius = 18;
      const direction = Math.random() > 0.5 ? 1 : -1;

      return {
        id: `farm-bird-${farm.nextBirdId++}`,
        x: direction > 0 ? -radius : LOGICAL_WIDTH + radius,
        y: 48 + Math.random() * (LOGICAL_HEIGHT * 0.44),
        targetX: target.x,
        targetY: target.y,
        targetPlotId: targetPlot.id,
        targetCropId: targetPlot.crop.id,
        hp: farmConfig.FARM_BIRD_HP,
        maxHp: farmConfig.FARM_BIRD_HP,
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
      stopAllModes();
      stateApi.resetFarm();
      farm.active = true;
      farm.phase = "playing";
      farm.spawnCooldown = 0.9;

      game.activeMode = "farm";
      game.viewMode = "farm";
      game.running = true;
      game.ammo = game.maxAmmo;

      ui.enterPlayView();
      ui.renderFarmPanel();
      ui.updateHud({ refreshLoadout: true });
      audio.playSound("start");
      audio.startMusic();
      startLoop();
    }

    function updateFarmBirds(dt) {
      const step60 = dt * 60;
      const activeTargets = liveCropPlots();

      farm.birds.forEach((bird) => {
        // Verify original target crop still exists; if not, retarget or depart
        const assignedPlot = farm.plots.find((p) => p.id === bird.targetPlotId);
        const validOriginal =
          assignedPlot?.crop &&
          assignedPlot.crop.status === "growing" &&
          assignedPlot.crop.id === bird.targetCropId;

        if (!validOriginal) {
          if (activeTargets.length > 0) {
            const nextPlot = activeTargets[Math.floor(Math.random() * activeTargets.length)];
            const center = plotCenter(nextPlot.id);
            bird.targetPlotId = nextPlot.id;
            bird.targetCropId = nextPlot.crop.id;
            bird.targetX = center.x;
            bird.targetY = center.y;
          } else {
            // No live crops left: fly off screen safely
            bird.targetCropId = null;
            bird.targetX = bird.direction > 0 ? LOGICAL_WIDTH + 60 : -60;
            bird.targetY = 60;
          }
        }

        const dx = bird.targetX - bird.x;
        const dy = bird.targetY - bird.y;
        const distance = Math.max(1, Math.hypot(dx, dy));
        bird.direction = dx >= 0 ? 1 : -1;
        bird.x += (dx / distance) * bird.speed * step60;
        bird.y += (dy / distance) * bird.speed * step60;
        bird.flap += 0.24 * step60;
        bird.hitFlash = Math.max(0, (bird.hitFlash || 0) - step60);

        if (distance <= bird.radius + 8) {
          if (bird.targetCropId) {
            const plot = farm.plots.find((item) => item.id === bird.targetPlotId);
            damageCrop(plot, bird.targetCropId, bird.damage);
          }
          bird.done = true;
        }
      });

      farm.birds = farm.birds.filter((bird) => !bird.done);
    }

    function updateFarm(dt) {
      huntingApi.updateReload(dt);
      stateApi.updateSharedEffects(dt);

      const prevTimeLeft = farm.timeLeft;
      farm.elapsedSec += dt;
      farm.timeLeft = Math.max(0, Math.ceil(farmConfig.FARM_ROUND_TIME - farm.elapsedSec));

      let panelDirty = farm.timeLeft !== prevTimeLeft;

      farm.plots.forEach((plot) => {
        const crop = plot.crop;
        if (!crop || crop.status !== "growing") return;
        crop.elapsedSec += dt;
        crop.growth = cropProgress(crop);
        if (crop.growth >= 100) {
          crop.status = "mature";
          harvestCrop(plot);
          panelDirty = true;
        }
      });

      farm.spawnCooldown -= dt;
      if (farm.spawnCooldown <= 0) {
        const bird = makeFarmBird();
        if (bird) farm.birds.push(bird);
        farm.spawnCooldown = farmConfig.FARM_BIRD_SPAWN_INTERVAL;
      }

      const prevLost = farm.lostCrops;
      updateFarmBirds(dt);
      if (farm.lostCrops !== prevLost) panelDirty = true;

      if (panelDirty) {
        ui.renderFarmPanel();
        ui.updateHud();
      }

      if (farm.timeLeft <= 0) {
        endFarmDefense("timeout");
      }
    }

    function clickFarm(x, y) {
      if (!farm.active || farm.phase !== "playing" || game.paused) return;
      game.crosshair.x = x;
      game.crosshair.y = y;
      game.crosshair.visible = true;

      // Priority 1: check flying birds first so birds flying over plots can always be shot
      const birdHit = stateApi.pickBird(farm.birds, x, y);

      if (birdHit) {
        if (!huntingApi.spendShell()) return;
        huntingApi.fireBullet({ x, y });
        birdHit.hp -= game.weaponDamage;
        birdHit.hitFlash = 7;
        stateApi.feedback(birdHit,farm.combo);
        farm.runHits += 1;
        storage.recordCareer({ shots: 1, hits: 1, kills: Number(birdHit.hp <= 0), bestCombo: farm.combo + 1 }, ui.unlockAchievement);
        farm.combo += 1;
        farm.bestCombo = Math.max(farm.bestCombo, farm.combo);
        ui.unlockAchievement("first-shot");
        if (farm.combo >= 10) ui.unlockAchievement("combo-10");
        if (farm.runHits >= 20) ui.unlockAchievement("sharpshooter");

        if (birdHit.hp <= 0) {
          farm.birdsDefeated += 1;
          farm.birds = farm.birds.filter((bird) => bird !== birdHit);
          game.fallingBirds.push({
            ...birdHit,
            vx: birdHit.direction * (1.2 + Math.random()),
            vy: -1.8 - Math.random(),
            gravity: 0.24,
            rotation: 0,
            spin: birdHit.direction * 0.18,
            life: 80,
          });
          stateApi.createFeathers(birdHit);
          game.hitBursts.push({ x: birdHit.x, y: birdHit.y, radius: 8, life: 18, color: birdHit.color });
          stateApi.addFloatingText("Down!", birdHit.x, birdHit.y - birdHit.radius - 6, "#ffffff");
          audio.playSound("hit", farm.combo);
        }
        ui.renderFarmPanel();
        ui.updateHud();
        return;
      }

      // Priority 2: plot interaction (plant empty or replant dead crop; don't waste shells on healthy crop)
      const plotHit = farmPlotRects().find(
        (item) => x >= item.x && x <= item.x + item.width && y >= item.y && y <= item.y + item.height,
      );
      if (plotHit) {
        if (!plotHit.plot.crop) {
          plantCarrot(plotHit.plot, false);
          ui.renderFarmPanel();
          return;
        }
        if (plotHit.plot.crop.status === "dead") {
          plantCarrot(plotHit.plot, true);
          ui.renderFarmPanel();
          return;
        }
        stateApi.emit("water",x,y,7);
        audio.playSound("water");
        return;
      }

      // Priority 3: missed shot in sky
      if (!huntingApi.spendShell()) return;
      huntingApi.fireBullet({ x, y });
      stateApi.emit("ring",x,y);
      farm.runMisses += 1;
      storage.recordCareer({ shots: 1 }, ui.unlockAchievement);
      farm.combo = 0;
      stateApi.addFloatingText("Miss", x, Math.max(24, y - 10), "#ff8090");
      audio.playSound("miss");
      ui.updateHud();
    }

    function endFarmDefense(reason = "timeout") {
      if (!farm.active) return;
      farm.phase = "ended";
      farm.active = false;
      game.running = false;
      game.paused = false;
      game.activeMode = "idle";
      game.viewMode = "farm";
      cancelAnimationFrame(game.animationId);
      game.animationId = null;
      audio.stopMusic();
      ui.showFarmResults(reason);
      ui.renderFarmPanel();
      ui.updateHud({ refreshLoadout: true });
    }

    function quitFarm() {
      if (!farm.active) return;
      endFarmDefense("quit");
    }

    return {
      cropProgress,
      farmPlotRects,
      plantCarrot,
      damageCrop,
      startFarmDefense,
      updateFarm,
      clickFarm,
      endFarmDefense,
      quitFarm,
    };
  }

  return {
    cropProgress,
    computeFarmPlotRects,
    createFarmMode,
  };
});
