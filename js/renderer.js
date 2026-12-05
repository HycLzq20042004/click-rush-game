(function (root) {
  root.BirdRush = root.BirdRush || {};

  function createRenderer(canvas, stateApi, farmApi) {
    const ctx = canvas.getContext("2d");
    const { LOGICAL_WIDTH, LOGICAL_HEIGHT, huntingConfig } = root.BirdRush.config;
    const { game, pk, farm } = stateApi;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    const art = root.BirdRush.art;
    const { paint, oval, line, ink, cream } = art;
    let scenery = art.createScenery(canvas);
    const speciesByColor = new Map(
      Object.keys(art.plumage).map((name) => [root.BirdRush.config.birdColor(name), name]),
    );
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
      const box = root.BirdRush.config.viewport(rect.width,rect.height);
      canvas.parentElement.style.setProperty("--world-width", (720*box.scale)+"px");
      canvas.parentElement.style.setProperty("--world-height", (480*box.scale)+"px");
      draw();
    }

    function clientToStage(event) {
      const rect = game.stageRect;
      return root.BirdRush.config.viewport(rect.width,rect.height).point(event.clientX-rect.left,event.clientY-rect.top);
    }

    function drawBackground(mode) {
      const clock = mode === "farm" ? farm.elapsedSec : mode === "pk" ? pk.match.elapsedSec : game.elapsedSec;
      scenery(
        ctx,
        mode === "farm",
        reducedMotion.matches ? 0 : clock,
        mode === "pk" ? pk.match.frenzy : mode === "hunting" && game.rushWash,
        mode === "hunting" ? stateApi.getDifficulty() : null,
      );
    }


    // Compact sprite sheet per PK species (wing cycle repeats every 2π).
    const wingFrames = 12, cell = 72, density = 1.5;
    const sheets = new Map();
    function pkSprite(kind, flap) {
      if (!sheets.has(kind)) {
        const sheet = document.createElement("canvas");
        sheet.width = Math.round(cell * density * 4);
        sheet.height = Math.round(cell * density * 3);
        const pen = sheet.getContext("2d");
        for (let i = 0; i < wingFrames; i++) {
          pen.setTransform(density, 0, 0, density,
            (i % 4 + .5) * cell * density, (Math.floor(i / 4) + .5) * cell * density);
          art.bird(pen, kind, i * 2 * Math.PI / wingFrames, 0);
        }
        sheet.addEventListener("contextrestored", () => {
          if (sheets.get(kind) === sheet) sheets.delete(kind);
        }, { once: true });
        sheets.set(kind, sheet);
      }
      const frame = ((Math.round(flap * wingFrames / (2 * Math.PI)) % wingFrames) + wingFrames) % wingFrames;
      const size = Math.round(cell * density);
      ctx.drawImage(sheets.get(kind), (frame % 4) * size, Math.floor(frame / 4) * size,
        size, size, -cell / 2, -cell / 2, cell, cell);
    }

    function drawBird(bird, falling = false) {
      const kind =
        bird.type === "golden" || bird.type === "protected"
          ? bird.type
          : speciesByColor.get(bird.color) || (bird.maxHp > 1 ? "eagle" : "sparrow");
      const r = bird.radius;
      ctx.save();
      const held = !reducedMotion.matches && performance.now()<bird.stillUntil;
      ctx.translate(held?bird.stillX:bird.x,held?bird.stillY:bird.y);
      ctx.save();
      ctx.scale(((bird.direction >= 0 ? 1 : -1) * r) / 19, r / 19);
      const flap = (held ? bird.stillFlap : bird.flap) || 0;
      if ((game.viewMode === "pk" || game.viewMode === "farm") && !bird.hitFlash) pkSprite(kind, flap);
      else art.bird(ctx, kind, flap, bird.hitFlash);
      ctx.restore();
      if (!falling && bird.hp > 0) {
        const width = Math.max(22, Math.min(40, r * 1.55));
        const left = -width / 2;
        const top = Math.max(2 - bird.y, -r * 1.4 - 3);
        const fraction = Math.min(1, bird.hp / (bird.maxHp || 1));
        ctx.fillStyle = "#51483c";
        ctx.fillRect(left - 1, top - 1, width + 2, 5);
        ctx.fillStyle = "#e7dfcc";
        ctx.fillRect(left, top, width, 3);
        ctx.fillStyle = fraction <= .33 ? "#ab5940" : "#699766";
        ctx.fillRect(left, top, width * fraction, 3);
      }
      if (!falling && game.viewMode === "pk" && (kind === "protected" || kind === "golden")) {
        ctx.font = "bold 11px Georgia, serif";
        ctx.textAlign = "center";
        ctx.strokeStyle = cream;
        ctx.lineWidth = 2.5;
        ctx.fillStyle = ink;
        const label = kind === "protected"
          ? pk.match.frenzy ? "−6" : "−3"
          : pk.match.frenzy ? "+10" : "+5";
        ctx.strokeText(label, 0, r * 0.94);
        ctx.fillText(label, 0, r * 0.94);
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
        drawBird(bird, true);
        ctx.restore();
      });
    }

    function drawFeathers() {
      game.feathers.forEach((f, index) => {
        ctx.save();
        ctx.globalAlpha = Math.min(1, f.life / 16);
        ctx.translate(f.x + Math.sin(f.rotation * 2) * 2, f.y);
        ctx.rotate(f.rotation);
        ctx.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(f.rotation)));
        const kind = speciesByColor.get(f.color);
        art.feather(ctx, kind ? art.plumage[kind][0] : "#e7d9c0", index % 3);
        ctx.restore();
      });
    }

    function drawBullets() {
      game.bullets.forEach((bullet) => {
        ctx.strokeStyle = art.skinInk[game.skin];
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
        ctx.strokeStyle = "#a37554";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(burst.x, burst.y, burst.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      });
    }

    function drawHunter(rival = false) {
      const config = root.BirdRush.config;
      const look = pk.opponent || {};
      const avatar = rival ? (Object.hasOwn(config.avatarOptions, look.avatar) ? config.avatarOptions[look.avatar] : config.avatarOptions.night) : stateApi.getAvatar();
      const gender = rival && Object.hasOwn(config.genderOptions, look.gender) ? config.genderOptions[look.gender] : stateApi.getGender();
      const weapon = rival ? config.getWeapon(look.weapon) : stateApi.getEquippedWeapon();
      const skin = rival && Object.hasOwn(art.skinInk, look.skin) ? look.skin : rival ? "teal" : game.skin;
      const aim = pk.match.rivalAim;
      const hunter = stateApi.hunterPosition();
      const recoil = reducedMotion.matches ? 0 : rival ? aim.flash * 18 : game.muzzleFlash * 0.4;
      ctx.save();
      if (rival) {
        ctx.translate(LOGICAL_WIDTH, 0);
        ctx.scale(-1, 1);
      }
      ctx.translate(hunter.x, hunter.y);
      oval(ctx, 1, 37, 21, 3, "rgba(77,76,58,.26)");
      paint(ctx, "M-13 1 L14 0 L12 21 L15 33 L7 35 L1 13 L-4 34 L-13 34 L-10 17Z", "#67716a");
      paint(ctx, "M-14 29 L-4 30 L-5 36 L-17 36Z M6 30 L14 28 L20 34 L19 36 L7 36Z", "#675749");
      ctx.save();
      ctx.translate(-recoil * 0.3, -9);
      art.portrait(ctx, avatar, gender);
      ctx.restore();
      ctx.save();
      ctx.translate(16, -38);
      const angle = rival ? Math.atan2(aim.drawY - hunter.y + 38, aim.drawX - hunter.x - 16) : stateApi.getAimAngle();
      ctx.rotate(angle);
      art.gun(ctx, weapon, art.skinInk[skin], recoil);
      if (rival && aim.flash > 0 && !reducedMotion.matches) {
        ctx.globalAlpha = Math.min(1, aim.flash * 8);
        line(ctx, 44, 0, Math.hypot(aim.drawX - hunter.x - 16, aim.drawY - hunter.y + 38), 0, "#c29a60", 1);
        art.sparkle(ctx, 44, 0, 5);
        ctx.globalAlpha = 1;
      }
      oval(ctx, -2 - recoil, 3, 3.8, 2.8, "#ddb38e", -0.35);
      ctx.restore();
      paint(
        ctx,
        "M-11 -31 Q-8 -35 -4 -31 L1 -23 L12 -32 L16 -28 Q10 -18 1 -17 Q-5 -17 -11 -28Z",
        avatar.shirt,
      );
      paint(ctx, "M10 -30 l6 -5 3 3 -5 6Z", "#dab08c");
      ctx.restore();
    }

    function drawMuzzleFlash() {
      if (game.smoke && !reducedMotion.matches) {
        const puff = game.smoke,
          t = 1 - puff.life / 26;
        ctx.save();
        ctx.globalAlpha = 0.42 * (1 - t);
        for (let i = 0; i < 3; i++) {
          const travel = 4 + t * (10 + i * 5);
          oval(
            ctx,
            puff.x + Math.cos(puff.angle) * travel + Math.sin(i + t * 4) * 2,
            puff.y + Math.sin(puff.angle) * travel - t * (5 + i * 3),
            1.4 + t * (2 + i),
            1.2 + t * (2 + i),
            "#adae9d",
          );
        }
        ctx.restore();
      }
      if (game.muzzleFlash <= 0) return;
      const tip = game.smoke || stateApi.hunterGunTip();
      ctx.save();
      ctx.translate(tip.x, tip.y);
      ctx.rotate(tip.angle);
      ctx.scale(0.4 + game.muzzleFlash / 8 + stateApi.weaponTier()*.12, 0.45 + game.muzzleFlash / 9);
      paint(ctx, "M0 0 L7 -5 L6 -2 L21 -7 L13 -1 L25 0 L12 2 L16 6 L5 3Z", "#dc9d56", "#ab7754", 0.8);
      paint(ctx, "M0 0 L14 -2 L9 0 L14 2 L4 2Z", cream, null);
      ctx.restore();
    }

    function drawNotice(title, subtitle) {
      ctx.save();
      ctx.fillStyle = "rgba(59,65,53,.40)";
      ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
      plate(103, 163, 514, 118);
      ctx.textAlign = "center";
      ctx.fillStyle = ink;
      ctx.font = "bold 34px Georgia, serif";
      ctx.fillText(title, 360, 213, 465);
      ctx.font = "16px Georgia, serif";
      ctx.fillText(subtitle, 360, 249, 465);
      ctx.restore();
    }

    function drawTransition() {
      if (game.transition) drawNotice(game.transition.title, game.transition.subtitle);
    }

    function drawCrosshair() {
      if (!game.crosshair.visible || !game.running) return;
      const { x, y, kick } = game.crosshair;
      const gap = 8 + kick;
      const length = 14 + kick * 0.4;

      ctx.save();
      ctx.strokeStyle = game.reloading ? "#ac624a" : art.skinInk[game.skin];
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

      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4 + Math.PI / 8;
        line(ctx, x + Math.cos(a) * 14, y + Math.sin(a) * 14, x + Math.cos(a) * 16, y + Math.sin(a) * 16, ink, 0.9);
      }
      if (game.reloading) {
        const total = stateApi.getActiveReloadDuration();
        const pct = Math.max(0, Math.min(1, 1 - game.reloadRemaining / total));
        ctx.strokeStyle = "#bc8a43";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(x, y, 16, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
        ctx.stroke();
      }
      ctx.restore();
    }

    function plate(x, y, w, h) {
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 4);
      ctx.fillStyle = "rgba(249,239,212,.94)";
      ctx.fill();
      ctx.strokeStyle = "#837e67";
      ctx.lineWidth = 0.85;
      ctx.stroke();
      line(ctx, x + 5, y + 5, x + 5, y + h - 5, "#b89360", 2);
    }

    function applyScreenShake() {
      if (!game.screenShakeEnabled || reducedMotion.matches || !game.shake) return;
      ctx.translate((Math.random() - 0.5) * game.shake, (Math.random() - 0.5) * game.shake);
    }

    function actors(birds) {
      ctx.save();
      applyScreenShake();
      for (const bird of birds) if (bird.alive !== false) drawBird(bird);
      drawFallingBirds();
      drawFeathers();
      drawBullets();
      drawHitBursts();
      if (game.viewMode === "pk") drawHunter(true);
      drawHunter();
      drawMuzzleFlash();
      ctx.restore();
    }

    function drawFarmScene() {
      drawBackground("farm");
      const time = reducedMotion.matches ? 0 : farm.elapsedSec;
      for (const item of farmApi.farmPlotRects()) {
        const threatened = farm.birds.some(b => b.plot === item.plot.index && b.cropId === item.plot.crop?.id &&
          (b.stage === "warning" || b.stage === "dive"));
        art.plot(ctx, item, farmApi.cropProgress(item.plot.crop), time, threatened);
      }
      art.farmDog(ctx, farm.dog, time);
      if (farm.dog.bubble) {
        ctx.save();
        ctx.font = "bold 12px Georgia, serif";
        const width = ctx.measureText(farm.dog.bubble).width + 16;
        const x = Math.max(4, Math.min(LOGICAL_WIDTH - width - 4, farm.dog.x - width / 2));
        plate(x, 186, width, 22);
        ctx.fillStyle = ink;
        ctx.fillText(farm.dog.bubble, x + 9, 201);
        ctx.restore();
      }
      actors(farm.birds);
      drawCrosshair();
    }

    function drawPkScene() {
      ctx.save();
      if (pk.role === "player2") {
        ctx.translate(LOGICAL_WIDTH, 0);
        ctx.scale(-1, 1);
      }
      drawBackground("pk");
      ctx.restore();
      actors(pk.match.birds);
      drawCrosshair();
    }

    function drawHuntingScene() {
      drawBackground("hunting");
      ctx.fillStyle = root.BirdRush.config.stages[game.stage-1].tint + "28"; ctx.fillRect(0,0,720,480);
      actors(game.birds);
      if (game.fleeingIbis) drawBird(game.fleeingIbis);
      drawTransition();
      drawCrosshair();
    }

    const floatingInk = {
      "#ff8090": "#974f41",
      "#ffbe7a": "#974f41",
      "#ffe066": "#9a6518",
      "#ffcc52": "#9a6518",
      "#f2b84b": "#9a6518",
      "#fde047": "#9a6518",
      "#86efac": "#346244",
      "#aff58c": "#346244",
    };

    function drawFloatingTexts() {
      if (!game.floatingTexts || game.floatingTexts.length === 0) return;
      ctx.save();
      ctx.textAlign = "center";
      ctx.font = "italic bold 16px Georgia, serif";
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = "#fff1cf";
      game.floatingTexts.forEach((item) => {
        ctx.globalAlpha = Math.max(0, Math.min(1, item.life / item.maxLife));
        ctx.strokeText(item.text, item.x, item.y);
        ctx.fillStyle = item.text.startsWith("-") ? "#974f41" : (floatingInk[item.color] || "#4a5346");
        ctx.fillText(item.text, item.x, item.y);
      });
      ctx.restore();
    }

    function drawPausedOverlay() {
      if (game.running && game.paused) drawNotice("Paused", "Press P or click Resume to continue");
    }

    let marginKey = "", margins;
    function paintMargins(view, mode) {
      const key = [canvas.width,canvas.height,mode,game.stage].join("/");
      if (marginKey !== key) {
        margins = document.createElement("canvas");
        margins.width = canvas.width; margins.height = canvas.height;
        const pen = margins.getContext("2d");
        pen.fillStyle = "#d5d0ab"; pen.fillRect(0,0,margins.width,margins.height);
        const tile = document.createElement("canvas");
        tile.width = 720; tile.height = 480;
        const t = tile.getContext("2d");
        if (mode !== "room") scenery(t, mode === "farm", 0, false, mode === "hunting" ? stateApi.getDifficulty() : null);
        pen.setTransform(view.scale,0,0,view.scale,view.left,view.top);
        const xMargin = Math.ceil(view.left/view.scale), yMargin = Math.ceil(view.top/view.scale);
        // Reflect narrow edge strips so floorboards, fence rails and paper washes meet at the seam.
        if(mode === "room") art.cottageRoom(pen,{left:-xMargin,right:720+xMargin,top:-yMargin,bottom:480+yMargin});
        else {
        for(let x=0;x<xMargin;x+=48) {
          const flip = (x/48)%2 === 0;
          for(const right of [false,true]) {
            pen.save();
            pen.translate(right ? 720+x : -x,0); pen.scale(right ? 1 : -1,1);
            if (right === flip) { pen.translate(48,0); pen.scale(-1,1); }
            pen.drawImage(tile,right?672:0,0,48,480,0,0,48,480); pen.restore();
          }
        }
        if (yMargin > 0) {
          pen.drawImage(tile,0,0,720,1,0,-yMargin,720,yMargin);
          pen.fillStyle=mode === "farm" ? "#abb387" : "#aab187"; pen.fillRect(0,480,720,yMargin);
          for(let y=488;y<480+yMargin;y+=27) for(let x=(y%41);x<720;x+=47) {
            const dx=7*Math.sin(x+y);
            line(pen,x,y,x+dx,y-4,"#8d9a76",.9);
            line(pen,x,y,x+dx+2,y-7,"#bdc29a",.7);
          }
        }
        if (mode === "hunting") { pen.fillStyle=root.BirdRush.config.stages[game.stage-1].tint+"28"; pen.fillRect(-xMargin,-yMargin,720+2*xMargin,480+2*yMargin); }
        }
        marginKey=key;
      }
      const mirrored = mode === "pk" && pk.role === "player2";
      ctx.setTransform(mirrored ? -1 : 1,0,0,1,mirrored ? canvas.width : 0,0);
      ctx.drawImage(margins,0,0);
    }
    function draw() {
      // Context restoration resets the transform even when the canvas dimensions stay the same.
      const view = root.BirdRush.config.viewport(canvas.width,canvas.height);
      const scene = document.body.dataset.scene;
      const mode = ["home","edit","visit","map"].includes(scene) ? "room" : scene==="visitfarm" ? "farm" : game.viewMode;
      paintMargins(view,mode);
      ctx.setTransform(view.scale,0,0,view.scale,view.left,view.top);
      ctx.save(); ctx.beginPath(); ctx.rect(0,0,720,480); ctx.clip();
      ctx.lineJoin = ctx.lineCap = "round";
      if (stateApi.drawCottage?.(ctx, Math.round(720*view.scale), Math.round(480*view.scale), drawBackground)) { ctx.restore(); return; }
      const modeToRender = game.activeMode !== "idle" ? game.activeMode : game.viewMode;
      if (modeToRender === "farm") {
        drawFarmScene();
      } else if (modeToRender === "pk") {
        drawPkScene();
      } else {
        drawHuntingScene();
      }
      if(!reducedMotion.matches)for(const p of game.inkDrops){
        if(p.life<=0)continue;
        ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.angle);ctx.globalAlpha=Math.min(.8,p.life*2);
        if(p.kind==="ring" || p.kind==="smoke"){
          ctx.strokeStyle=p.kind==="smoke"?"#a8a895":"#c5b59c";ctx.lineWidth=.9;
          ctx.beginPath();ctx.ellipse(0,0,3+p.age*22,2+p.age*18,0,0,Math.PI*2);ctx.stroke();
        }else if(p.kind==="star") art.sparkle(ctx,0,0,2.4);
        else if(p.kind==="shell"){ctx.fillStyle="#b49357";ctx.fillRect(-3,-1.4,6,2.8);}
        else oval(ctx,0,0,p.kind==="leaf"?5:2.8,1.6,({leaf:"#899b74",soil:"#926f54",water:"#86acb6",ink:"#78685a"})[p.kind]);
        ctx.restore();
      }
      drawFloatingTexts();
      drawPausedOverlay();
      ctx.restore();
    }

    return {
      resizeCanvas,
      clientToStage,
      restoreContext() {
        stateApi.invalidateCottage?.();
        sheets.clear(); marginKey = "";
        scenery = art.createScenery(canvas);
        resizeCanvas();
      },
      draw,
    };
  }

  root.BirdRush.createRenderer = createRenderer;
})(typeof globalThis !== "undefined" ? globalThis : window);
