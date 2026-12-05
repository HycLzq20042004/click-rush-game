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
  const { LOGICAL_WIDTH, farmConfig } = config;

  function cropProgress(crop) {
    if (!crop) return 0;
    if (crop.status === "ripe") return 100;
    return Math.min(100, Math.floor(crop.elapsedSec / crop.growTime * 100));
  }

  const beds = Array.from({ length: farmConfig.FARM_PLOT_COUNT }, (_, i) => ({
    x: 128 + (i % 3) * 157, y: 262 + Math.floor(i / 3) * 70, width: 148, height: 61,
  }));
  const layouts = new WeakMap();
  function computeFarmPlotRects(plots) {
    if (!layouts.has(plots)) layouts.set(plots, plots.map((plot, i) => ({ ...beds[i], plot })));
    return layouts.get(plots);
  }

  function createFarmMode(deps) {
    const { stateApi, storage, audio, ui, huntingApi, stopAllModes, startLoop } = deps;
    const { game, farm } = stateApi;

    function farmPlotRects() {
      return computeFarmPlotRects(farm.plots);
    }

    function plotCenter(plot) {
      const bed = beds[plot.index];
      return { x: bed.x + bed.width / 2, y: bed.y + bed.height / 2 };
    }

    const pet = farmConfig.pets[farmConfig.activePet];
    function live(plot) {
      return plot.crop?.status === "growing" || plot.crop?.status === "ripe";
    }
    function save() {
      if (!farm.active) return;
      storage.saveField({
        plots: farm.plots.map(({ crop,index }) => {
          if (!crop) return {index,status:"empty"};
          const {id,cropType,elapsedSec,growTime,...saved}=crop;
          return saved;
        }),
        calmLeft: farm.calmLeft,
      });
    }
    function plantCrop(plot) {
      if (!farm.active || plot.crop) return false;
      const cropType = game.selectedCrop;
      const variety = config.farmCrops[cropType];
      if (!variety || !storage.consumeItem(variety.seed)) {
        ui.showToast("No seeds — buy in Market", "");
        return false;
      }
      plot.crop = { ...config.fieldPlot(plot.index,cropType), id: farm.nextCropId++, cropType, elapsedSec: 0, growTime: variety.growTime, status: "growing" };
      save();
      const center = plotCenter(plot);
      stateApi.emit("soil", center.x, center.y, 7);
      audio.playSound("plant");
      const last = !storage.getHuntingBag()[variety.seed];
      ui.showToast(variety.name + (last ? " planted · last seed" : " planted"), "");
      ui.refreshFarmOptions?.();
      return true;
    }

    function harvestCrop(plot) {
      const crop = plot.crop;
      if (!crop || crop.status !== "ripe") return;

      if(storage.player?.()) {
        if(cropPending.has(crop))return;
        cropPending.add(crop);
        deps.account().publishField({index:plot.index,harvestId:crop.harvestId,finish:saved=>{
          crop.stolenCount=saved.stolenCount;
          const current=storage.loadField();
          if(current.plots[plot.index]?.harvestId===crop.harvestId){
            current.plots[plot.index]={index:plot.index,status:"empty"};storage.saveField(current);
          }
          const active=farm.plots[plot.index];
          collect(active?.crop?.harvestId===crop.harvestId?active:plot,crop);
        }}).catch(()=>ui.showToast("Reconnect to collect this harvest.","")).finally(()=>cropPending.delete(crop));
      } else collect(plot,crop);
    }
    const cropPending=new WeakSet();
    function collect(plot,crop) {
      if (crop.cropType === "carrot") farm.harvestedCarrot += 1;
      farm.harvest[crop.cropType] = (farm.harvest[crop.cropType] || 0) + Math.max(1,crop.baseYield-crop.stolenCount);
      const quantity=Math.max(1,crop.baseYield-crop.stolenCount);
      storage.addLootToBag({ [crop.cropType]: quantity });
      const name = config.getMarketItem(crop.cropType).name;
      if(plot.crop?.harvestId===crop.harvestId)plot.crop = null;
      save();
      const center = plotCenter(plot);
      stateApi.addFloatingText(`+${quantity} ${name}!`, center.x, center.y - 28, "#86efac");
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

    function damageCrop(plot, expectedCropId) {
      if (!plot || !live(plot) || plot.crop.id !== expectedCropId) return false;
      plot.crop.status = "destroyed";
      farm.lostCrops++;
      const center = plotCenter(plot);
      stateApi.emit("leaf", center.x, center.y, 7);
      stateApi.createFeathers({ ...center, color: "#9e9360" });
      stateApi.addFloatingText("Crop lost", center.x, center.y - 17, "#99462d");
      audio.playSound("hazard");
      save();
      return true;
    }

    function spawnBird(stray, index) {
      const spec = farmConfig.raiders[stray ? 0 : index % farmConfig.raiders.length];
      const direction = Math.random() < .5 ? -1 : 1;
      const perchX = 60 + Math.random() * 600;
      const perchY = 58 + Math.random() * 126;
      farm.birds.push({ id: farm.nextBirdId++, stray, stage: "approach", age: 0, direction,
        x: direction > 0 ? -24 : LOGICAL_WIDTH + 24, y: perchY - 20, perchX, perchY,
        duration: 1.5 + Math.random() * 1.3, survey: 1.2 + index * .48, dive: spec.dive, radius: spec.radius, hp: spec.hp,
        maxHp: spec.hp, color: config.birdColor(spec.species), flap: Math.random() * 6, hitFlash: 0 });
    }
    function launchWave() {
      farm.raid = true;
      farm.remaining = farmConfig.waveSize;
      farm.repelled = 0;
      farm.spawnCooldown = 0;
      farm.birds.forEach(b => { b.stage = "flee"; });
      audio.playSound("bark");
    }
    function finishWave() {
      if (farm.repelled === farmConfig.waveSize) {
        for(const {crop} of farm.plots) if(crop?.status==="growing") crop.ripeAt=Math.max(Date.now(),crop.ripeAt-farmConfig.waveGrowthMs);
        storage.addCoins(farmConfig.waveCoins);
        let reward = "Wave Defense Bonus · +" + farmConfig.waveCoins + " coins";
        if (Math.random() < farmConfig.seedChance) {
          const seed = Math.random() < .5 ? "gold_seed" : "berry_seed";
          storage.addLootToBag({ [seed]: 1 });
          storage.recordCareer({ seeds: 1 }, ui.unlockAchievement);
          reward += " + " + config.getMarketItem(seed).name;
        }
        ui.showToast(reward, "");
        ui.refreshWallet?.();
        ui.refreshFarmOptions?.();
        audio.playSound("achievement");
      }
      farm.raid = false;
      farm.calmLeft = farmConfig.calmSeconds;
      save();
    }

    function startFarmDefense() {
      stopAllModes();
      stateApi.resetFarm();
      farm.active = true;
      farm.phase = "playing";
      const field = storage.loadField();
      farm.calmLeft = field.calmLeft;
      field.plots.forEach((saved, i) => {
        if (saved.status !== "empty") farm.plots[i].crop = { ...saved, id: farm.nextCropId++,
          cropType:saved.cropId, elapsedSec:Math.max(0,(Date.now()-saved.plantedAt)/1000), growTime: config.farmCrops[saved.cropId].growTime };
      });

      game.activeMode = "farm";
      game.viewMode = "farm";
      game.running = true;
      game.ammo = game.maxAmmo;

      ui.enterPlayView();
      ui.renderFarmPanel();
      ui.updateHud({ refreshLoadout: true });
      audio.playSound("start");
      audio.startMusic();
      if(storage.player?.()) deps.account().publishField().catch(()=>{});
      startLoop();
    }

    function updateBird(bird, dt) {
      bird.flap += dt * 13;
      bird.hitFlash = Math.max(0, bird.hitFlash - dt * 60);
      bird.age += dt;
      if (bird.stage === "flee") {
        bird.x += bird.direction * dt * 260;
        bird.y -= dt * 100;
        return bird.y > -35 && bird.x > -60 && bird.x < LOGICAL_WIDTH + 60;
      }
      if (bird.stage === "approach") {
        const t = Math.min(1, bird.age / bird.duration);
        const entry = bird.direction > 0 ? -24 : LOGICAL_WIDTH + 24;
        bird.x = entry + (bird.perchX - entry) * t;
        bird.y = bird.perchY - 20 * (1 - t) + Math.sin(t * Math.PI) * 12;
        if (bird.stray || t < 1) return true;
        bird.stage = "survey";
        bird.age = 0;
      } else if (bird.stage === "survey") {
        bird.x = bird.perchX + Math.sin(bird.age * 1.4) * 16;
        bird.y = bird.perchY + Math.sin(bird.age * 2) * 7;
        if (bird.age < bird.survey) return true;
        bird.perchX = bird.x;
        bird.perchY = bird.y;
        const targets = farm.plots.filter(live);
        if (!targets.length) { bird.stage = "flee"; return true; }
        const target = targets[Math.floor(Math.random() * targets.length)];
        bird.plot = target.index;
        bird.cropId = target.crop.id;
        bird.stage = "warning";
        bird.age = 0;
      } else if (bird.stage === "warning") {
        if (bird.age >= 0.95) { bird.stage = "dive"; bird.age = 0; }
      } else if (bird.stage === "dive") {
        const plot = farm.plots[bird.plot], bed = beds[bird.plot];
        const t = Math.min(1, bird.age / bird.dive);
        bird.direction = bird.perchX < bed.x + bed.width / 2 ? 1 : -1;
        bird.x = bird.perchX + (bed.x + bed.width / 2 - bird.perchX) * t;
        bird.y = bird.perchY + (bed.y + bed.height / 2 - bird.perchY) * t * t;
        if (t === 1) { damageCrop(plot, bird.cropId); return false; }
      }
      return true;
    }

    function updateDog(dt, oldSeconds, planted) {
      const dog = farm.dog;
      const seconds = Math.ceil(farm.calmLeft);
      const alert = farm.raid || (planted && seconds <= farmConfig.warningSeconds);
      dog.barkLeft = Math.max(0, dog.barkLeft - dt);
      const stray = farm.birds.find(b => b.stray && b.stage === "approach");
      if (alert && stray) {
        for (const b of farm.birds) if (b.stray) b.stage = "flee";
        audio.playSound("bark");
      }
      if (!alert && stray && stray.age >= .75) {
        dog.pose = "chase";
        const target = Math.max(55, Math.min(665, stray.x));
        dog.direction = target >= dog.x ? 1 : -1;
        dog.x += dog.direction * Math.min(Math.abs(target - dog.x), pet.chaseSpeed * dt);
        if (Math.abs(target - dog.x) < 30) {
          farm.birds.filter(b => b.stray).forEach(b => { b.stage = "flee"; b.direction = dog.direction; });
          dog.barkLeft = 1.3;
          audio.playSound("bark");
        }
      } else if (alert) {
        dog.pose = "alert";
        if (seconds !== oldSeconds && (seconds <= 3 || seconds % 3 === 0)) audio.playSound("bark");
      } else if (dog.barkLeft > 0) dog.pose = "chase";
      else if (farm.elapsedSec % 9 > 6) dog.pose = "sit";
      else {
        dog.pose = "patrol";
        if (dog.x <= 70 || dog.x >= 650) dog.direction = dog.x <= 70 ? 1 : -1;
        dog.x += dog.direction * 36 * dt;
      }
      dog.bubble = farm.raid ? "Guard the field!" : alert ? (seconds <= 3 ? seconds + "!" : "Big Flock in " + seconds + "s!")
        : dog.barkLeft > 0 ? "Woof!" : "";
    }

    function updateFarm(dt) {
      if (typeof document !== "undefined" && document.hidden) return;
      huntingApi.updateReload(dt);
      stateApi.updateSharedEffects(dt);
      const previous = Math.floor(farm.elapsedSec);
      const oldSeconds = Math.ceil(farm.calmLeft);
      const wasRaid = farm.raid;
      farm.elapsedSec += dt;
      let planted = false;
      for (const plot of farm.plots) {
        if (!live(plot)) continue;
        planted = true;
        const crop = plot.crop;
        if (crop.status === "growing") {
          crop.elapsedSec = Math.min(crop.growTime, Math.max(0,crop.growTime-(crop.ripeAt-Date.now())/1000));
          if (crop.elapsedSec >= crop.growTime) { crop.status = "ripe"; save(); }
        }
      }
      if (!farm.raid) {
        if (planted) farm.calmLeft = Math.max(0, farm.calmLeft - dt);
        if (planted && !farm.calmLeft) launchWave();
        else {
          farm.strayLeft -= dt;
          if (farm.strayLeft <= 0) {
            if ((!planted || farm.calmLeft > farmConfig.warningSeconds) && !farm.birds.some(b => b.stray)) {
              spawnBird(true, 0);
              if (Math.random() < .5) spawnBird(true, 1);
            }
            farm.strayLeft = pet.strayInterval;
          }
        }
      }
      if (farm.raid && !planted) {
        farm.remaining = 0;
        for (const bird of farm.birds) bird.stage = "flee";
        finishWave();
      }
      if (farm.raid) {
        farm.spawnCooldown -= dt;
        if (farm.remaining && farm.spawnCooldown <= 0) {
          const batch = Math.min(farm.remaining, farmConfig.batchSize);
          for (let i = 0; i < batch; i++) {
            spawnBird(false, farmConfig.waveSize - farm.remaining);
            farm.remaining--;
          }
          farm.spawnCooldown = farmConfig.batchInterval;
        }
      }
      updateDog(dt, oldSeconds, planted);
      farm.birds = farm.birds.filter(b => updateBird(b, dt));
      if (farm.raid && !farm.remaining && !farm.birds.some(b => !b.stray)) finishWave();
      if (previous !== Math.floor(farm.elapsedSec) || wasRaid !== farm.raid) {
        // Crop deadlines persist at planting; the calm countdown is saved when leaving.
        ui.renderFarmPanel();
        ui.updateHud();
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
          if (farm.raid && !birdHit.stray) farm.repelled++;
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
          plantCrop(plotHit.plot);
          ui.renderFarmPanel();
          return;
        }
        if (plotHit.plot.crop.status === "destroyed") {
          plotHit.plot.crop = null;
          save();
          audio.playSound("plant");
          ui.renderFarmPanel();
          return;
        }
        if (plotHit.plot.crop.status === "ripe") {
          harvestCrop(plotHit.plot);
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

    function quitFarm() {
      if (!farm.active) return;
      save();
      stopAllModes();
      ui.backToMenu();
    }

    return {
      cropProgress,
      farmPlotRects,
      plantCrop,
      damageCrop,
      startFarmDefense,
      updateFarm,
      clickFarm,
      save,
      quitFarm,
    };
  }

  return {
    cropProgress,
    computeFarmPlotRects,
    createFarmMode,
  };
});
