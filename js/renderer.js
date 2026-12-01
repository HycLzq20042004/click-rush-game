(function (root) {
  root.BirdRush = root.BirdRush || {};

  function createRenderer(canvas, stateApi, farmApi) {
    const ctx = canvas.getContext("2d");
    const { LOGICAL_WIDTH, LOGICAL_HEIGHT } = root.BirdRush.config;
    const { game, pk, farm } = stateApi;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    function resizeCanvas() {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      game.stageRect = {
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
      };
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.max(1, Math.round(rect.width * dpr));
      const targetH = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      ctx.setTransform(canvas.width / LOGICAL_WIDTH, 0, 0, canvas.height / LOGICAL_HEIGHT, 0, 0);
      draw();
    }

    function clientToStage(event) {
      const rect = canvas.getBoundingClientRect();
      const width = rect.width || game.stageRect.width || LOGICAL_WIDTH;
      const height = rect.height || game.stageRect.height || LOGICAL_HEIGHT;
      game.stageRect = { left: rect.left, top: rect.top, width, height };
      return {
        x: ((event.clientX - rect.left) / width) * LOGICAL_WIDTH,
        y: ((event.clientY - rect.top) / height) * LOGICAL_HEIGHT,
      };
    }

    function drawCloud(x, y, size) {
      ctx.beginPath();
      ctx.arc(x, y, size * 0.48, 0, Math.PI * 2);
      ctx.arc(x + size * 0.42, y - size * 0.14, size * 0.58, 0, Math.PI * 2);
      ctx.arc(x + size * 0.92, y, size * 0.42, 0, Math.PI * 2);
      ctx.fill();
    }

    function drawBackground() {
      const sky = ctx.createLinearGradient(0, 0, 0, LOGICAL_HEIGHT);
      sky.addColorStop(0, "#7fc7ff");
      sky.addColorStop(0.62, "#d7f0ff");
      sky.addColorStop(1, "#d8f3c8");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

      ctx.fillStyle = "rgba(255,255,255,0.58)";
      drawCloud(LOGICAL_WIDTH * 0.18, LOGICAL_HEIGHT * 0.18, 42);
      drawCloud(LOGICAL_WIDTH * 0.68, LOGICAL_HEIGHT * 0.24, 52);

      ctx.fillStyle = "#7aa55a";
      ctx.fillRect(0, LOGICAL_HEIGHT - 38, LOGICAL_WIDTH, 38);
    }

    function drawCombo() {
      if (!game.running || game.combo < 2) return;

      ctx.fillStyle = "rgba(255,255,255,0.94)";
      ctx.font = "700 22px Arial";
      ctx.fillText(`Combo x${game.combo}`, 18, 34);
      if (game.combo >= 5) {
        ctx.fillStyle = "rgba(242,184,75,0.98)";
        ctx.font = "700 14px Arial";
        ctx.fillText(`Bonus ${stateApi.comboScoreMultiplier().toFixed(2)}x`, 18, 56);
      }
    }

    function drawBird(bird) {
      const wing = Math.sin(bird.flap) * bird.radius * 0.38;
      const direction = bird.direction >= 0 ? 1 : -1;

      ctx.save();
      ctx.translate(bird.x, bird.y);

      if (bird.type === "golden") {
        ctx.save();
        ctx.strokeStyle = "rgba(255, 244, 179, 0.8)";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, bird.radius * 1.24, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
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
      ctx.ellipse(
        -bird.radius * 0.2,
        -bird.radius * 0.08,
        bird.radius * 0.9,
        Math.max(5, Math.abs(wing)),
        -0.25,
        0,
        Math.PI * 2,
      );
      ctx.fill();

      ctx.fillStyle = "#172033";
      ctx.beginPath();
      ctx.arc(bird.radius * 0.84, -bird.radius * 0.22, 2.4, 0, Math.PI * 2);
      ctx.fill();

      if (bird.type === "bomb") {
        ctx.strokeStyle = "#f2b84b";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -bird.radius * 0.6);
        ctx.lineTo(-4, -bird.radius * 0.98);
        ctx.stroke();
        ctx.fillStyle = "#e23d52";
        ctx.beginPath();
        ctx.arc(-4, -bird.radius * 1.02, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Draw labels and HP bar upright (never horizontally mirrored)
      if (bird.type === "golden" || bird.type === "bomb") {
        ctx.fillStyle = bird.type === "golden" ? "#172033" : "#f2b84b";
        ctx.font = `800 ${Math.max(11, Math.round(bird.radius * 0.65))}px Arial`;
        ctx.textAlign = "center";
        const label =
          bird.type === "bomb"
            ? (game.viewMode === "pk" ? "-3" : "⚠")
            : game.activeMode === "pk" || game.viewMode === "pk"
              ? "+5"
              : "★";
        ctx.fillText(label, 0, bird.radius * 0.22);
        ctx.textAlign = "start";
      }

      if (bird.maxHp > 1) {
        const hpWidth = bird.radius * 1.75;
        const hpLeft = -hpWidth / 2;
        const hpTop = -bird.radius * 1.08;
        ctx.fillStyle = "rgba(23,32,51,0.28)";
        ctx.fillRect(hpLeft, hpTop, hpWidth, 4);
        ctx.fillStyle = "#e23d52";
        ctx.fillRect(hpLeft, hpTop, hpWidth * Math.max(0, bird.hp / bird.maxHp), 4);
      }

      ctx.restore();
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
      const hunter = stateApi.hunterPosition();
      const skin = stateApi.getSkin();
      const character = stateApi.getAvatar();
      const gender = stateApi.getGender();
      const angle = stateApi.getAimAngle();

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

      // Barrel pivots smoothly toward the crosshair and matches hunterGunTip()
      ctx.save();
      ctx.translate(16, -38);
      ctx.rotate(angle);

      ctx.strokeStyle = character.accent;
      ctx.lineWidth = 8;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(44, 0);
      ctx.stroke();

      ctx.strokeStyle = skin.primary;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(4, 2);
      ctx.lineTo(44, 2);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = "#1f2937";
      ctx.fillRect(-15, 4, 11, 36);
      ctx.fillRect(6, 4, 11, 36);

      ctx.restore();
    }

    function drawMuzzleFlash() {
      if (game.muzzleFlash <= 0) return;
      const tip = stateApi.hunterGunTip();
      const size = 10 + game.muzzleFlash * 2;
      ctx.save();
      ctx.translate(tip.x, tip.y);
      ctx.rotate(tip.angle);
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
      ctx.save();
      ctx.fillStyle = "rgba(11,18,32,0.58)";
      ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "center";
      ctx.font = "700 34px Arial";
      ctx.fillText(game.transition.title, LOGICAL_WIDTH / 2, LOGICAL_HEIGHT * 0.42);
      ctx.font = "700 16px Arial";
      ctx.fillStyle = "#dbe5f2";
      ctx.fillText(game.transition.subtitle, LOGICAL_WIDTH / 2, LOGICAL_HEIGHT * 0.5);
      ctx.restore();
    }

    function drawCrosshair() {
      if (!game.crosshair.visible || !game.running) return;
      const { x, y, kick } = game.crosshair;
      const gap = 8 + kick;
      const length = 14 + kick * 0.4;

      ctx.save();
      ctx.strokeStyle = game.reloading ? "rgba(226,61,82,0.85)" : stateApi.getSkin().primary;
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

      if (game.reloading) {
        const total = stateApi.getActiveReloadDuration();
        const pct = Math.max(0, Math.min(1, 1 - game.reloadRemaining / total));
        ctx.strokeStyle = "#f2b84b";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(x, y, 16, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawFarmPlot(item) {
      const { plot, x, y, width, height } = item;
      const crop = plot.crop;
      ctx.save();
      ctx.fillStyle = crop?.status === "dead" ? "#5a3d28" : "#6f4a2d";
      ctx.strokeStyle = crop?.status === "dead" ? "rgba(226,61,82,0.72)" : "rgba(23,32,51,0.28)";
      ctx.lineWidth = 2;
      ctx.fillRect(x, y, width, height);
      ctx.strokeRect(x, y, width, height);

      ctx.fillStyle = "rgba(255,255,255,0.16)";
      for (let row = 1; row < 4; row += 1) {
        ctx.fillRect(x + 6, y + row * (height / 4), width - 12, 2);
      }

      if (!crop) {
        ctx.fillStyle = "rgba(255,255,255,0.9)";
        ctx.font = "700 12px Arial";
        ctx.textAlign = "center";
        ctx.fillText("Click to Plant", x + width / 2, y + height / 2 + 4);
        ctx.restore();
        return;
      }

      const progress = farmApi.cropProgress(crop);
      const centerX = x + width / 2;
      const baseY = y + height - 28;
      const stemHeight = 10 + progress * 0.16;

      ctx.strokeStyle = crop.status === "dead" ? "#8b5a2b" : "#2f7d42";
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(centerX, baseY);
      ctx.lineTo(centerX, baseY - stemHeight);
      ctx.stroke();

      ctx.fillStyle = crop.status === "dead" ? "#9ca3af" : "#2f9f5f";
      ctx.beginPath();
      ctx.ellipse(centerX - 7, baseY - stemHeight + 6, 10, 4, -0.45, 0, Math.PI * 2);
      ctx.ellipse(centerX + 7, baseY - stemHeight + 7, 10, 4, 0.45, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = crop.status === "dead" ? "#8b5a2b" : "#f97316";
      ctx.beginPath();
      ctx.moveTo(centerX - 8, baseY - 2);
      ctx.lineTo(centerX + 8, baseY - 2);
      ctx.lineTo(centerX + 2, baseY + 11);
      ctx.lineTo(centerX - 2, baseY + 11);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "rgba(23,32,51,0.28)";
      ctx.fillRect(x + 8, y + 7, width - 16, 4);
      ctx.fillStyle = crop.status === "dead" ? "#9ca3af" : "#2f9f5f";
      ctx.fillRect(x + 8, y + 7, (width - 16) * (progress / 100), 4);

      ctx.fillStyle = "rgba(23,32,51,0.28)";
      ctx.fillRect(x + 8, y + 14, width - 16, 4);
      ctx.fillStyle = crop.hp <= 1 ? "#e23d52" : "#f2b84b";
      ctx.fillRect(x + 8, y + 14, (width - 16) * Math.max(0, crop.hp / crop.maxHp), 4);

      ctx.fillStyle = crop.status === "dead" ? "#ffd6db" : "rgba(255,255,255,0.94)";
      ctx.font = "700 11px Arial";
      ctx.textAlign = "center";
      const cropLabel = crop.cropType === "shield_berry" ? "Berry" : crop.cropType === "golden_carrot" ? "Gold" : "";
      ctx.fillText(crop.status === "dead" ? "Replant" : `${cropLabel} ${progress}%`.trim(), centerX, y + height - 6);
      ctx.restore();
    }

    function drawFarmScene() {
      const shakeX = !reducedMotion.matches && game.shake ? (Math.random() - 0.5) * game.shake : 0;
      const shakeY = !reducedMotion.matches && game.shake ? (Math.random() - 0.5) * game.shake : 0;

      drawBackground();
      ctx.save();
      ctx.fillStyle = "rgba(82,121,73,0.34)";
      ctx.fillRect(0, LOGICAL_HEIGHT - 126, LOGICAL_WIDTH, 88);
      ctx.restore();

      ctx.save();
      ctx.translate(shakeX, shakeY);
      farmApi.farmPlotRects().forEach((item) => drawFarmPlot(item));
      farm.birds.forEach((bird) => drawBird(bird));
      drawFallingBirds();
      drawFeathers();
      drawBullets();
      drawHitBursts();
      drawHunter();
      drawMuzzleFlash();
      ctx.restore();

      ctx.save();
      ctx.fillStyle = "rgba(23,32,51,0.68)";
      ctx.fillRect(10, 10, 320, 56);
      ctx.fillRect(LOGICAL_WIDTH - 210, 10, 200, 32);
      ctx.fillStyle = "rgba(255,255,255,0.96)";
      ctx.font = "700 16px Arial";
      ctx.fillText(`Farm Defense | ${farm.timeLeft}s`, 18, 32);
      ctx.fillText(`Harvest ×${Object.values(farm.harvest).reduce((sum, n) => sum + n, 0)} | Lost ${farm.lostCrops} | Birds ${farm.birdsDefeated}`, 18, 54);
      ctx.textAlign = "right";
      ctx.fillText(`${stateApi.getEquippedWeapon().name} | ${stateApi.getPowerStatus()}`, LOGICAL_WIDTH - 18, 31);
      ctx.restore();

      drawCrosshair();
    }

    function drawPkScene() {
      const shakeX = !reducedMotion.matches && game.shake ? (Math.random() - 0.5) * game.shake : 0;
      const shakeY = !reducedMotion.matches && game.shake ? (Math.random() - 0.5) * game.shake : 0;

      drawBackground();
      if (pk.match.frenzy) {
        ctx.save();
        ctx.strokeStyle = "rgba(242,184,75,0.88)";
        ctx.lineWidth = 8;
        ctx.strokeRect(4, 4, LOGICAL_WIDTH - 8, LOGICAL_HEIGHT - 8);
        ctx.fillStyle = "rgba(226,61,82,0.16)";
        ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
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
      ctx.fillStyle = "rgba(23,32,51,0.68)";
      ctx.fillRect(10, 10, 220, 56);
      ctx.fillRect(LOGICAL_WIDTH - 160, 10, 150, pk.match.frenzy ? 64 : 34);
      ctx.fillStyle = "rgba(255,255,255,0.96)";
      ctx.font = "700 17px Arial";
      ctx.fillText(`${pk.match.players.player1}: ${pk.match.scores.player1}`, 18, 32);
      ctx.fillText(`${pk.match.players.player2}: ${pk.match.scores.player2}`, 18, 56);
      ctx.textAlign = "right";
      ctx.fillText(`${pk.match.timeLeft}s`, LOGICAL_WIDTH - 18, 32);
      if (pk.match.frenzy) {
        ctx.fillStyle = "#f2b84b";
        ctx.font = "800 18px Arial";
        ctx.fillText("FRENZY x2", LOGICAL_WIDTH - 18, 60);
      }
      ctx.restore();

      drawCrosshair();
    }

    function drawHuntingScene() {
      const shakeX = !reducedMotion.matches && game.shake ? (Math.random() - 0.5) * game.shake : 0;
      const shakeY = !reducedMotion.matches && game.shake ? (Math.random() - 0.5) * game.shake : 0;

      drawBackground();
      ctx.save();
      ctx.translate(shakeX, shakeY);
      drawCombo();
      game.birds.forEach((bird) => drawBird(bird));
      drawFallingBirds();
      drawFeathers();
      drawBullets();
      drawHitBursts();
      drawHunter();
      drawMuzzleFlash();
      ctx.restore();
      if (game.running) {
        ctx.save();
        ctx.fillStyle = "rgba(23,32,51,.82)";
        ctx.fillRect(12, 12, 156, 32);
        ctx.fillStyle = "#ffce67";
        ctx.fillRect(12, 40, 156 * (game.rushLeft > 0 ? game.rushLeft / 8 : game.rushEnergy / 100), 4);
        ctx.font = "bold 14px Arial";
        ctx.fillText(game.rushLeft > 0 ? `RUSH ×2  ·  ${Math.ceil(game.rushLeft)}s` : `Rush  ${Math.floor(game.rushEnergy)}%`, 20, 32);
        if (game.rushLeft > 0) {
          ctx.strokeStyle = "#ff9940";
          ctx.shadowColor = "#dc3c20";
          ctx.shadowBlur = 12;
          ctx.lineWidth = 7;
          ctx.strokeRect(3, 3, LOGICAL_WIDTH - 6, LOGICAL_HEIGHT - 6);
        }
        ctx.restore();
      }
      drawTransition();
      drawCrosshair();
    }

    function drawFloatingTexts() {
      if (!game.floatingTexts || game.floatingTexts.length === 0) return;
      ctx.save();
      ctx.textAlign = "center";
      ctx.font = "800 15px Arial";
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = "rgba(15,23,42,0.78)";
      game.floatingTexts.forEach((item) => {
        ctx.globalAlpha = Math.max(0, Math.min(1, item.life / item.maxLife));
        ctx.strokeText(item.text, item.x, item.y);
        ctx.fillStyle = item.color || "#ffffff";
        ctx.fillText(item.text, item.x, item.y);
      });
      ctx.restore();
    }

    function drawPausedOverlay() {
      if (!game.running || !game.paused) return;
      ctx.save();
      ctx.fillStyle = "rgba(11,18,32,0.58)";
      ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "center";
      ctx.font = "800 38px Arial";
      ctx.fillText("PAUSED", LOGICAL_WIDTH / 2, LOGICAL_HEIGHT * 0.45);
      ctx.font = "700 16px Arial";
      ctx.fillStyle = "#dbe5f2";
      ctx.fillText("Press P or click Resume to continue", LOGICAL_WIDTH / 2, LOGICAL_HEIGHT * 0.54);
      ctx.restore();
    }

    function draw() {
      const modeToRender = game.activeMode !== "idle" ? game.activeMode : game.viewMode;
      if (modeToRender === "farm") {
        drawFarmScene();
      } else if (modeToRender === "pk") {
        drawPkScene();
      } else {
        drawHuntingScene();
      }
      drawFloatingTexts();
      drawPausedOverlay();
    }

    return {
      resizeCanvas,
      clientToStage,
      draw,
    };
  }

  root.BirdRush.createRenderer = createRenderer;
})(typeof globalThis !== "undefined" ? globalThis : window);
