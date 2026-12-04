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
  root.BirdRush.pkModule = exportsObj;
})(typeof globalThis !== "undefined" ? globalThis : window, function (config) {
  const { LOGICAL_WIDTH, LOGICAL_HEIGHT, pkConfig, pkBirdColor, pkBirdScore, supabaseConfig } = config;

  function roomFromSearch(search) {
    if (search.length > 1800) return "";
    const params = new URLSearchParams(search);
    if (["challenge", "__proto__", "constructor", "prototype"].some(key => params.has(key))) return "";
    const rooms = params.getAll("room");
    return rooms.length === 1 && /^[a-z0-9-]{1,12}$/i.test(rooms[0]) &&
      !/^(constructor|prototype)$/i.test(rooms[0]) ? rooms[0].toUpperCase() : "";
  }

  function normalizeRoomCode(value) {
    if (/^[a-z0-9-]{1,12}$/i.test(value)) return value.toUpperCase();
    const cleaned = String(value || "")
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, 12);
    return cleaned || Math.random().toString(36).slice(2, 8).toUpperCase();
  }

  function resolveRoleFromIds(localClientId, opponentClientId) {
    if (!opponentClientId) return "player1";
    return localClientId < opponentClientId ? "player1" : "player2";
  }

  function resolveShooterRole({ hostClientId, opponentClientId, senderClientId }) {
    if (!senderClientId) return null;
    if (senderClientId === hostClientId) return "player1";
    if (senderClientId === opponentClientId) return "player2";
    return null;
  }

  function computePkWinner(p1Score, p2Score) {
    if (p1Score > p2Score) return "Player 1 Wins";
    if (p2Score > p1Score) return "Player 2 Wins";
    return "Draw";
  }

  const validWeaponIds = new Set(config.weaponCatalog.map((w) => w.id));
  const validPhases = new Set(["idle", "ready", "playing", "ending", "ended"]);

  function sanitizeOpponentState(payload, prev = {}) {
    if (!payload || typeof payload.clientId !== "string" || !payload.clientId) return null;
    const rawName = typeof payload.name === "string" ? payload.name.trim().slice(0, 14) : "";
    const weapon = typeof payload.weapon === "string" && validWeaponIds.has(payload.weapon)
      ? payload.weapon
      : (typeof prev.weapon === "string" && validWeaponIds.has(prev.weapon) ? prev.weapon : "starter-2");
    const avatar = typeof payload.avatar === "string" && Object.hasOwn(config.avatarOptions, payload.avatar)
      ? payload.avatar
      : (Object.hasOwn(config.avatarOptions, prev.avatar) ? prev.avatar : "classic");
    const gender = typeof payload.gender === "string" && Object.hasOwn(config.genderOptions, payload.gender)
      ? payload.gender
      : (Object.hasOwn(config.genderOptions, prev.gender) ? prev.gender : "male");
    const skin = typeof payload.skin === "string" && Object.hasOwn(config.skinOptions, payload.skin)
      ? payload.skin
      : (Object.hasOwn(config.skinOptions, prev.skin) ? prev.skin : "coral");
    const safeInt = (val, fallback = 0) => (Number.isFinite(Number(val)) && Number(val) >= 0 ? Math.floor(Number(val)) : fallback);
    return {
      clientId: payload.clientId,
      roomCode: typeof payload.roomCode === "string" ? payload.roomCode : prev.roomCode || "",
      name: rawName || prev.name || "Opponent",
      weapon,
      avatar,
      gender,
      skin,
      ready: payload.ready !== undefined ? Boolean(payload.ready) : Boolean(prev.ready),
      score: payload.score !== undefined ? safeInt(payload.score) : (prev.score || 0),
      bossesDefeated: payload.bossesDefeated !== undefined ? safeInt(payload.bossesDefeated) : (prev.bossesDefeated || 0),
      totalBosses: payload.totalBosses !== undefined ? safeInt(payload.totalBosses) : (prev.totalBosses || 0),
      phase: validPhases.has(payload.phase) ? payload.phase : (prev.phase || "ready"),
      pkPhase: validPhases.has(payload.pkPhase) ? payload.pkPhase : (prev.pkPhase || "idle"),
      updatedAt: Number.isFinite(payload.updatedAt) ? payload.updatedAt : Date.now(),
    };
  }

  function createPkMode(deps) {
    const { stateApi, storage, audio, ui, huntingApi, stopAllModes, startLoop } = deps;
    const { game, pk } = stateApi;

    function getActiveServerConfig() {
      const custom = storage && typeof storage.getCustomPkServer === "function"
        ? storage.getCustomPkServer()
        : null;
      return custom || config.defaultSupabaseConfig || supabaseConfig;
    }

    function createClient(onOpen) {
      if (typeof window === "undefined" || !window.supabase) return null;
      const cfg = getActiveServerConfig();
      try {
        return window.supabase.createClient(cfg.url, cfg.publishableKey, {
          // PK uses anonymous Presence and Broadcast, without a browser auth session.
          accessToken: async () => null,
          realtime: window.WebSocket ? {
            transport: class extends window.WebSocket {
              constructor(...args) {
                super(...args);
                this.addEventListener("open", onOpen, { once: true });
              }
            },
          } : {},
        });
      } catch {
        return null;
      }
    }

    let supabaseClient = null;
    let cancelLibraryLoad;
    let roomRequest = 0;
    let missingPeerTimer = null;
    let finishRetryTimer = null;

    async function loadLibrary() {
      if (typeof document === "undefined" || window.supabase) return;
      await new Promise(resolve => {
        const source = document.getElementById("pkLibrary").content.querySelector("script");
        const preconnect = document.createElement("link");
        preconnect.rel = "preconnect";
        preconnect.href = getActiveServerConfig().url;
        preconnect.crossOrigin = "anonymous";
        document.head.append(preconnect);
        const script = document.createElement("script");
        script.src = source.src;
        script.integrity = source.integrity;
        script.crossOrigin = source.crossOrigin;
        cancelLibraryLoad = script.onload = script.onerror = () => {
          script.onload = script.onerror = cancelLibraryLoad = null;
          preconnect.remove();
          script.remove();
          resolve();
        };
        document.head.append(script);
      });
    }

    function reconfigureServer() {
      if (pk.channel || pk.connectTimer !== null || pk.connectionFailed) {
        leavePkRoom("Switched Online PK server. Connect to a room to play.");
      }
    }

    function resolvePkRole() {
      if (pk.botDifficulty || game.ghost?.mode === "pk") return (pk.role = "player1");
      pk.role = resolveRoleFromIds(pk.clientId, pk.opponent?.clientId);
      return pk.role;
    }

    function isPkHost() {
      return resolvePkRole() === "player1";
    }

    function pkPlayers() {
      const localName = ui.getPlayerName();
      const rawOpponent = pk.opponent?.name;
      const safeOpponent = typeof ui.safeName === "function" ? ui.safeName(rawOpponent, "Waiting") : rawOpponent || "Waiting";
      const opponentNameValue = pk.botDifficulty ? `Bot (${pk.botDifficulty})` : safeOpponent;
      const localIsPlayerOne = resolvePkRole() === "player1";
      return {
        player1: localIsPlayerOne ? localName : opponentNameValue,
        player2: localIsPlayerOne ? opponentNameValue : localName,
      };
    }

    function sendPkEvent(event, payload = {}) {
      if (!pk.connected || !pk.channel) return;
      pk.channel.send({
        type: "broadcast",
        event,
        payload: {
          roomCode: pk.roomCode,
          clientId: pk.clientId,
          roundId: pk.match.roundId,
          ...payload,
        },
      });
    }

    function buildLobbyState() {
      const flocks = stateApi.getFlocks();
      resolvePkRole();
      return {
        clientId: pk.clientId,
        roomCode: pk.roomCode,
        name: ui.getPlayerName(),
        avatar: game.avatar,
        gender: game.gender,
        weapon: game.weaponId,
        skin: game.skin,
        score: game.score,
        difficulty: stateApi.getDifficulty().label,
        bossesDefeated: game.flocksDefeated,
        totalBosses: flocks.length,
        timeLeft: game.timeLeft,
        clearTime: game.clearTime,
        ready: pk.ready,
        role: pk.role,
        pkScore: pk.match.scores[pk.role] || 0,
        pkPhase: pk.match.phase,
        phase:
          pk.match.phase === "playing"
            ? "playing"
            : pk.ready
              ? "ready"
              : game.running
                ? "playing"
                : "ready",
        updatedAt: Date.now(),
      };
    }

    function updateLobbyPrompt() {
      if (!pk.connected || pk.match.active || pk.countdownActive) return;
      if (!pk.opponent) {
        ui.setPkStatus(`Connected to room ${pk.roomCode}. Waiting for opponent...`);
        return;
      }
      const rivalName = typeof ui.safeName === "function" ? ui.safeName(pk.opponent.name, "Opponent") : pk.opponent.name || "Opponent";
      if (pk.ready && !pk.opponent.ready) {
        ui.setPkStatus(`Ready! Waiting for ${rivalName}...`);
      } else if (!pk.ready && pk.opponent.ready) {
        ui.setPkStatus(`${rivalName} is Ready! Press Ready to start.`);
      } else if (!pk.ready && !pk.opponent.ready) {
        ui.setPkStatus(`Both players in room ${pk.roomCode}. Swap gear or press Ready.`);
      }
    }

    function sendLobbyState(force = false) {
      if (!pk.connected || !pk.channel) return;
      const now = Date.now();
      if (!force && now - pk.lastSentAt < 350) return;
      pk.lastSentAt = now;
      pk.channel.send({
        type: "broadcast",
        event: "state",
        payload: buildLobbyState(),
      });
      // Membership is tracked once on subscribe; gear and ready changes travel in this state broadcast.
      ui.renderOpponent();
    }

    function cancelReadyForGearChange() {
      if (!pk.connected || (!pk.ready && !pk.countdownActive)) return false;
      pk.ready = false;
      cancelPkCountdown("Gear changed. Press Ready when set.", true);
      ui.setReadyButtonLabel(false);
      ui.setPkStatus("Gear changed. Press Ready when set.");
      sendLobbyState(true);
      return true;
    }

    function syncLobbyGear() {
      if (!pk.connected || !pk.channel) return;
      sendLobbyState(true);
      if (typeof pk.channel.track === "function") {
        Promise.resolve(pk.channel.track({
          clientId: pk.clientId,
          name: ui.getPlayerName(),
          ready: pk.ready,
          weapon: game.weaponId,
          avatar: game.avatar,
          gender: game.gender,
          skin: game.skin,
          joinedAt: pk.joinedAt,
        })).catch(() => {});
      }
    }

    function cancelPkCountdown(message, broadcast = false) {
      clearInterval(pk.countdownTimerId);
      pk.countdownTimerId = null;
      pk.countdownActive = false;
      pk.countdownRemaining = 0;
      ui.setReadyButtonLabel(pk.ready);
      if (message) ui.setPkStatus(message);
      if (broadcast && isPkHost()) {
        sendPkEvent("pk-countdown-cancel", { message });
      }
    }

    function pickPkBirdType() {
      const goldChance = pk.match.frenzy ? pkConfig.frenzyGoldChance : pkConfig.goldChance;
      const roll = Math.random();
      if (roll < pkConfig.bombChance) return "bomb";
      if (roll < pkConfig.bombChance + goldChance) return "golden";
      return "normal";
    }

    function makePkBird(type = pickPkBirdType()) {
      const radius = type === "golden" ? 20 : type === "bomb" ? 18 : 19;
      const direction = Math.random() > 0.5 ? 1 : -1;
      const speed = (type === "golden" ? 1.55 : type === "bomb" ? 1.18 : 1.32) + Math.random() * 0.7;
      const initialY = 46 + Math.random() * (LOGICAL_HEIGHT * 0.58);

      return {
        id: `pk-${pk.roomCode}-${pk.match.nextBirdId++}`,
        x: direction > 0 ? -radius - Math.random() * LOGICAL_WIDTH : LOGICAL_WIDTH + radius + Math.random() * LOGICAL_WIDTH,
        y: initialY,
        startY: initialY,
        type,
        hp: pkConfig.birdHp[type],
        maxHp: pkConfig.birdHp[type],
        scoreValue: pkBirdScore(type),
        alive: true,
        claimedBy: null,
        removedAge: 0,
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
        roundId: pk.match.roundId,
        sequence: ++pk.match.sequence,
        phase: pk.match.phase,
        elapsedSec: Number(pk.match.elapsedSec.toFixed(2)),
        duration: pk.match.duration,
        timeLeft: pk.match.timeLeft,
        frenzy: pk.match.frenzy,
        birds: pk.match.birds.map((b) => ({
          id: b.id,
          x: Math.round(b.x * 10) / 10,
          y: Math.round(b.y * 10) / 10,
          startY: Math.round(b.startY * 10) / 10,
          type: b.type,
          hp: b.hp,
          maxHp: b.maxHp,
          scoreValue: b.scoreValue,
          alive: b.alive,
          claimedBy: b.claimedBy,
          radius: b.radius,
          direction: b.direction,
          speed: b.speed,
          phase: b.phase,
          flap: b.flap,
          color: b.color,
          hitFlash: b.hitFlash,
        })),
        scores: pk.match.scores,
        players: pk.match.players,
        stats: pk.match.stats,
        nextBirdId: pk.match.nextBirdId,
        winner: pk.match.winner,
      };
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

    function creditLocalHits(stats) {
      const match = pk.match;
      let hits = 0, streakHits = 0, coins = 0;
      for (const type of ["normal", "golden"]) {
        const count = stats[type]?.[pk.role];
        if (!Number.isSafeInteger(count) || count < 0) continue;
        const confirmed = Math.min(count, match.attempts[type]);
        const gained = confirmed - match.credited[type];
        if (gained <= 0) continue;
        const streakBase = Math.max(match.credited[type], match.comboResetAt?.[type] || 0);
        streakHits += Math.max(0, confirmed - streakBase);
        match.credited[type] = confirmed;
        hits += gained;
        coins += gained * config.getMarketItem(type === "normal" ? "normal_bird" : "golden_bird").sellPrice;
      }
      if (!hits) return;
      game.runHits += hits;
      game.runMisses -= hits;
      if (streakHits > 0) {
        game.combo += streakHits;
        game.bestCombo = Math.max(game.bestCombo, game.combo);
      }
      match.earnings += storage.addCoins(coins);
      storage.recordCareer({ hits, kills: hits, bestCombo: game.bestCombo }, ui.unlockAchievement);
      ui.unlockAchievement("first-shot");
      if (game.bestCombo >= 10) ui.unlockAchievement("combo-10");
      if (game.runHits >= 20) ui.unlockAchievement("sharpshooter");
      ui.refreshWallet?.();
    }

    function applyPkSync(matchState) {
      if (!matchState || !pk.match.active) return false;
      if (pk.match.roundId && matchState.roundId !== pk.match.roundId) return false;
      if (Number.isSafeInteger(matchState.sequence)) {
        if (matchState.sequence <= pk.match.sequence) return false;
        pk.match.sequence = matchState.sequence;
      } else if (matchState.elapsedSec < pk.match.lastHostTime) return false;
      pk.match.hostSilence = 0;
      pk.match.lastHostTime = matchState.elapsedSec;
      const oldTime = pk.match.timeLeft;
      const oldPhase = pk.match.phase;
      const oldScores = pk.match.scores;
      const previous = new Map(pk.match.birds.map((bird) => [bird.id, bird]));
      pk.match.phase = matchState.phase;
      const drift = matchState.elapsedSec - pk.match.elapsedSec;
      const catchingUp = drift > 1;
      if (catchingUp) pk.match.elapsedSec = matchState.elapsedSec;
      pk.match.clockDrift = catchingUp ? 0 : drift;
      pk.match.duration = matchState.duration || pkConfig.duration;
      pk.match.timeLeft = Math.min(pk.match.timeLeft, matchState.timeLeft);
      pk.match.frenzy = Boolean(matchState.frenzy);
      pk.match.scores = matchState.scores || pk.match.scores;
      pk.match.players = matchState.players || pk.match.players;
      pk.match.stats = matchState.stats || pk.match.stats;
      creditLocalHits(pk.match.stats);
      pk.match.nextBirdId = matchState.nextBirdId || pk.match.nextBirdId;
      pk.match.winner = matchState.winner || "";

      pk.match.birds = (matchState.birds || []).map((bird) => {
        // The host owns the shared coordinate system. Project each snapshot exactly once.
        const incoming = pk.role === "player2" ? { ...bird, x: LOGICAL_WIDTH - bird.x, direction: -bird.direction } : bird;
        const oldBird = previous.get(incoming.id);
        if (oldBird?.alive && !incoming.alive) {
          createPkKillVisual(incoming);
          stateApi.createFeathers(incoming);
          game.hitBursts.push({
            x: incoming.x,
            y: incoming.y,
            radius: 8,
            life: 18,
            color: incoming.type === "bomb" ? "#e23d52" : pkBirdColor(incoming.type),
          });
          const mult = pk.match.frenzy ? pkConfig.scoreMultiplier : 1;
          const delta = (incoming.scoreValue || 1) * mult;
          stateApi.addFloatingText(
            delta > 0 ? `+${delta}` : String(delta),
            incoming.x,
            incoming.y - incoming.radius - 6,
            incoming.type === "bomb" ? "#ff8090" : incoming.type === "golden" ? "#ffe066" : "#ffffff",
          );
          audio.playSound(incoming.type === "bomb" ? "hazard" : incoming.type === "golden" ? "golden" : "hit", game.combo);
        }
        if (oldBird?.alive && incoming.alive && !catchingUp) {
          // Correct along the shortest path around the wrapping stage over subsequent frames.
          const span = LOGICAL_WIDTH + 2 * incoming.radius;
          let dx = incoming.x - oldBird.x;
          dx -= span * Math.round(dx / span);
          return { ...incoming, x: oldBird.x, y: oldBird.y, flap: oldBird.flap, driftX: dx };
        }
        return { ...oldBird, ...incoming };
      });

      const changed = oldTime !== pk.match.timeLeft || oldPhase !== pk.match.phase ||
        oldScores.player1 !== pk.match.scores.player1 || oldScores.player2 !== pk.match.scores.player2 ||
        previous.size !== pk.match.birds.length || pk.match.birds.some(b => previous.get(b.id)?.alive !== b.alive);
      if (changed) {
        ui.updateHud();
        ui.renderOpponent();
      }
      return true;
    }

    function sendPkSync(force = false) {
      if (!isPkHost() || !pk.connected) return;
      const now = Date.now();
      if (!force && now - pk.syncSentAt < pkConfig.syncMs) return;
      pk.syncSentAt = now;
      sendPkEvent("pk-sync", { match: serializePkMatch() });
    }

    function startPkMatch(options = {}) {
      if (!pk.connected && !pk.botDifficulty && !options.ghost) {
        ui.setPkStatus("Connect to a room before starting PK.");
        return;
      }

      stopAllModes();
      clearTimeout(finishRetryTimer);
      finishRetryTimer = null;
      game.ghost = options.ghost || null;
      resolvePkRole();
      cancelPkCountdown();

      stateApi.resetPkMatch(options.players || pkPlayers());
      pk.ready = false;
      if (pk.opponent) pk.opponent.ready = false;
      pk.match.roundId = options.roundId || (isPkHost() ? pk.clientId + "-" + Date.now() : "");
      if (pk.match.roundId) pk.lastRoundId = pk.match.roundId;
      pk.match.sequence = 0;
      pk.match.lastHostTime = 0;
      pk.match.hostSilence = 0;
      pk.match.clockDrift = 0;
      pk.match.active = true;
      pk.match.phase = "playing";
      pk.match.duration = options.duration || pkConfig.duration;
      pk.match.timeLeft = pk.match.duration;
      pk.match.elapsedSec = 0;
      pk.match.botCooldown = 1;
      pk.match.winner = "";

      game.activeMode = "pk";
      game.viewMode = "pk";
      game.running = true;
      game.score = 0;
      game.combo = 0;
      game.bestCombo = 0;
      game.runHits = 0;
      game.runMisses = 0;
      game.ammo = pkConfig.magazine;
      stateApi.equipRunBuff(storage);

      ui.enterPlayView();
      ui.setReadyButtonLabel(false);
      ui.setPkStatus(`${pk.role === "player1" ? "You are Player 1 (Host)" : "You are Player 2"}. PK started!`);
      audio.playSound("start");
      audio.startMusic();

      if (isPkHost()) {
        for (let i = 0; i < 5; i += 1) pk.match.birds.push(makePkBird());
        sendPkEvent("pk-start", {
          roundId: pk.match.roundId,
          duration: pk.match.duration,
          players: pk.match.players,
        });
        sendPkSync(true);
      }

      ui.renderOpponent();
      ui.updateHud({ refreshLoadout: true });
      startLoop();
    }

    function applyPkHit(birdId, shooterRole) {
      const bird = pk.match.birds.find((item) => item.id === birdId);
      if (!bird || !bird.alive) return false;

      bird.hitFlash = 7;
      bird.hp -= pkConfig.damage;
      stateApi.feedback(bird,0);
      if (bird.type === "bomb") bird.hp = 0;
      if (bird.hp > 0) return true;

      bird.alive = false;
      bird.claimedBy = shooterRole;
      bird.removedAge = 0;
      const multiplier = pk.match.frenzy ? pkConfig.scoreMultiplier : 1;
      const value = bird.scoreValue * multiplier;
      pk.match.scores[shooterRole] = (pk.match.scores[shooterRole] || 0) + value;
      pk.match.stats[bird.type][shooterRole] = (pk.match.stats[bird.type][shooterRole] || 0) + 1;
      if (shooterRole === pk.role) creditLocalHits(pk.match.stats);
      createPkKillVisual(bird);
      stateApi.createFeathers(bird);
      game.hitBursts.push({
        x: bird.x,
        y: bird.y,
        radius: 8,
        life: 18,
        color: bird.type === "bomb" ? "#e23d52" : pkBirdColor(bird.type),
      });
      stateApi.addFloatingText(
        value > 0 ? `+${value}` : String(value),
        bird.x,
        bird.y - bird.radius - 6,
        bird.type === "bomb" ? "#ff8090" : bird.type === "golden" ? "#ffe066" : "#ffffff",
      );
      audio.playSound(bird.type === "bomb" ? "hazard" : bird.type === "golden" ? "golden" : "hit", game.combo);
      return true;
    }

    function handlePkHitRequest(payload) {
      if (!payload || payload.clientId === pk.clientId || !isPkHost()) return;
      if (payload.roomCode !== pk.roomCode || pk.match.phase !== "playing") return;

      // Authoritative shooter role derived strictly from clientId (never trust payload.playerRole)
      const shooterRole = resolveShooterRole({
        hostClientId: pk.clientId,
        opponentClientId: pk.opponent?.clientId,
        senderClientId: payload.clientId,
      });
      if (shooterRole !== "player2") return;

      // Rate-limit opponent hit requests
      const now = Date.now();
      if (now - pk.match.lastOpponentHitAt < pkConfig.hitRateLimitMs) return;
      pk.match.lastOpponentHitAt = now;

      if (applyPkHit(payload.birdId, shooterRole)) {
        sendPkSync(true);
        ui.updateHud();
        ui.renderOpponent();
      }
    }

    function clickPkTarget(x, y) {
      if (!pk.match.active || pk.match.phase !== "playing") return;
      game.crosshair.x = x;
      game.crosshair.y = y;
      game.crosshair.visible = true;

      if (!huntingApi.spendShell()) return;

      sendPkEvent("pk-shot", { x, y, aimSeq: ++pk.match.aimSeq });
      const hit = stateApi.pickBird(pk.match.birds, x, y);

      huntingApi.fireBullet({ x, y });
      game.runMisses += 1; // A confirmed scoring hit moves this shot into runHits.
      storage.recordCareer({ shots: 1 }, ui.unlockAchievement);
      if (!hit) {
        stateApi.emit("ring",x,y);
        stateApi.breakCombo();
        if (game.combo === 0) pk.match.comboResetAt = { ...pk.match.attempts };
        ui.updateHud();
        audio.playSound("miss");
        return;
      }

      if (hit.type === "bomb") {
        game.combo = 0;
        pk.match.comboResetAt = { ...pk.match.attempts };
      } else pk.match.attempts[hit.type]++;
      if (isPkHost()) {
        applyPkHit(hit.id, "player1");
        sendPkSync(true);
        ui.updateHud();
        ui.renderOpponent();
      } else {
        hit.hitFlash = 5;
        sendPkEvent("pk-hit", { birdId: hit.id });
      }
    }

    function updatePkMatch(dt) {
      huntingApi.updateReload(dt);
      stateApi.updateSharedEffects(dt);

      if (pk.connected && pk.match.phase === "playing") {
        const aim = pk.match.sentAim;
        aim.cooldown -= dt;
        const { x, y, visible } = game.crosshair;
        const moved = visible && (Math.abs(x - aim.x) > 2 || Math.abs(y - aim.y) > 2);
        if (aim.cooldown <= 0 && (moved || aim.reloading !== game.reloading)) {
          aim.cooldown = .16;
          if (visible) { aim.x = Math.round(x); aim.y = Math.round(y); }
          aim.reloading = game.reloading;
          sendPkEvent("pk-aim", { x: aim.x, y: aim.y, reloading: aim.reloading, aimSeq: ++pk.match.aimSeq });
        }
      }
      const rivalAim = pk.match.rivalAim;
      rivalAim.flash = Math.max(0, rivalAim.flash - dt);
      const follow = rivalAim.flash ? 1 : 1 - Math.exp(-18 * dt);
      rivalAim.drawX += (rivalAim.x - rivalAim.drawX) * follow;
      rivalAim.drawY += (rivalAim.y - rivalAim.drawY) * follow;
      const prevTimeLeft = pk.match.timeLeft;
      const prevFrenzy = pk.match.frenzy;
      const guest = pk.role === "player2";
      if (guest && pk.connected) {
        // Count active foreground time so reopening a suspended tab can receive fresh state.
        pk.match.hostSilence += dt;
        if (pk.match.hostSilence >= pkConfig.hostSilenceSeconds) {
          leavePkRoom("Host stopped sending updates. Reconnect or play a Bot.", true);
          return;
        }
      }
      const correction = guest ? Math.max(-dt * .2, Math.min(dt * .2, pk.match.clockDrift)) : 0;
      pk.match.clockDrift -= correction;
      pk.match.elapsedSec += dt + correction;
      pk.match.timeLeft = Math.min(pk.match.timeLeft, Math.max(0, Math.ceil(pk.match.duration - pk.match.elapsedSec)));
      pk.match.frenzy = pk.match.timeLeft <= pkConfig.frenzyAt && pk.match.phase === "playing";

      const step60 = dt * 60;

      if (pk.match.phase === "playing") {
        pk.match.birds.forEach((bird) => {
          if (!bird.alive) {
            bird.removedAge = (bird.removedAge || 0) + dt;
            return;
          }
          const skill = bird.type === "golden" ? "dash" : bird.type === "bomb" ? "swoop" : "zigzag";
          if (guest && bird.driftX) {
            // Even when a delayed packet trails the bird, keep it moving forward.
            const limit = step60 * bird.speed * .7;
            const dx = Math.max(-limit, Math.min(limit, bird.driftX * (1 - Math.exp(-9 * dt))));
            bird.x += dx;
            bird.driftX -= dx;
          }
          stateApi.applyBirdMotion(bird, skill, pk.match.elapsedSec, step60);
        });

        if (isPkHost()) {
          pk.match.birds = pk.match.birds.filter((bird) => bird.alive || (bird.removedAge || 0) < 0.65);
          pk.match.spawnCooldown -= dt;
          const aliveCount = pk.match.birds.filter((bird) => bird.alive).length;
          const maxBirds = pk.match.frenzy ? pkConfig.frenzyMaxBirds : pkConfig.normalMaxBirds;
          if (aliveCount < maxBirds && pk.match.spawnCooldown <= 0) {
            pk.match.birds.push(makePkBird());
            pk.match.spawnCooldown = (pk.match.frenzy ? pkConfig.frenzySpawnMs : pkConfig.normalSpawnMs) / 1000;
          }

          if (pk.botDifficulty) {
            pk.match.botCooldown -= dt;
            if (pk.match.botCooldown <= 0) {
              const target = pk.match.birds.find(b => b.alive && b.type !== "bomb" && b.x > 0 && b.x < LOGICAL_WIDTH);
              if (target) {
                Object.assign(pk.match.rivalAim, { x: LOGICAL_WIDTH - target.x, y: target.y, flash: .14 });
                applyPkHit(target.id, "player2");
                pk.match.botCooldown = pk.botDifficulty === "hard" ? 1.25 : 3.5;
                ui.renderOpponent();
              }
            }
          }
          sendPkSync();
          if (pk.match.timeLeft <= 0) {
            pk.match.phase = "ending";
            pk.match.endingElapsed = 0;
            pk.match.birds = pk.match.birds.map((bird) => ({ ...bird, alive: false, removedAge: 0 }));
            sendPkSync(true);
          }
        }
      } else if (pk.match.phase === "ending") {
        pk.match.endingElapsed += dt;
        if (isPkHost()) {
          if (pk.match.endingElapsed >= pkConfig.resultDelayMs / 1000) {
            finishPkMatch();
          }
        } else if (pk.match.endingElapsed >= pkConfig.resultDelayMs / 1000 + 2.5) {
          showRemotePkFinish(null);
        }
      }

      if (pk.match.timeLeft !== prevTimeLeft || pk.match.frenzy !== prevFrenzy) {
        ui.updateHud();
        ui.renderOpponent();
      }
    }

    function finishPkMatch(overrideWinner = null) {
      if (pk.match.phase === "ended") return;
      pk.match.phase = "ended";
      pk.match.active = false;
      pk.match.timeLeft = 0;
      game.running = false;
      game.activeMode = "idle";
      game.viewMode = "pk";
      cancelAnimationFrame(game.animationId);
      game.animationId = null;
      audio.stopMusic();

      const p1Score = pk.match.scores.player1 || 0;
      const p2Score = pk.match.scores.player2 || 0;
      pk.match.winner = overrideWinner || computePkWinner(p1Score, p2Score);
      pk.match.finishNote = overrideWinner ? "Opponent left the match. " : "";
      if (!game.ghost && (overrideWinner || pk.match.winner === (pk.role === "player1" ? "Player 1 Wins" : "Player 2 Wins"))) {
        storage.recordCareer({ pkWins: 1 }, ui.unlockAchievement);
      }
      if (pk.match.roundId) pk.lastRoundId = pk.match.roundId;
      const finishSnapshot = serializePkMatch();
      sendPkEvent("pk-finish", { match: finishSnapshot });
      clearTimeout(finishRetryTimer);
      finishRetryTimer = null;
      if (pk.connected && isPkHost() && !overrideWinner && finishSnapshot.roundId) {
        const roundId = finishSnapshot.roundId;
        finishRetryTimer = setTimeout(() => {
          finishRetryTimer = null;
          if (pk.connected && pk.match.phase === "ended" && pk.match.roundId === roundId) {
            sendPkEvent("pk-finish", { match: finishSnapshot });
          }
        }, 350);
      }
      ui.showPkResults();
      ui.updateHud();
      ui.renderOpponent();
    }

    function showRemotePkFinish(matchState) {
      if (!pk.match.active) return;
      if (matchState && !applyPkSync(matchState)) return;
      if (pk.match.roundId) pk.lastRoundId = pk.match.roundId;
      pk.match.phase = "ended";
      pk.match.active = false;
      game.running = false;
      game.activeMode = "idle";
      game.viewMode = "pk";
      cancelAnimationFrame(game.animationId);
      game.animationId = null;
      audio.stopMusic();
      const p1Score = pk.match.scores.player1 || 0;
      const p2Score = pk.match.scores.player2 || 0;
      pk.match.winner = pk.match.winner || computePkWinner(p1Score, p2Score);
      if (pk.match.winner === (pk.role === "player1" ? "Player 1 Wins" : "Player 2 Wins")) {
        storage.recordCareer({ pkWins: 1 }, ui.unlockAchievement);
      }
      ui.showPkResults();
      ui.updateHud();
      ui.renderOpponent();
    }

    function quitPkMatch() {
      if (!pk.match.active) return;
      if (game.ghost) {
        finishPkMatch();
        return;
      }
      sendPkEvent("pk-forfeit", { name: ui.getPlayerName() });
      pk.match.active = false;
      pk.match.phase = "ended";
      pk.match.winner = pk.role === "player1" ? "Player 2 Wins" : "Player 1 Wins";
      pk.match.finishNote = "You left the match. ";
      game.running = false;
      game.activeMode = "idle";
      game.viewMode = "pk";
      cancelAnimationFrame(game.animationId);
      game.animationId = null;
      audio.stopMusic();
      ui.setPkStatus("You left the PK match.");
      ui.showPkResults();
      ui.updateHud();
      ui.renderOpponent();
    }

    async function challengeBot(difficulty) {
      if (game.running || !["easy", "hard"].includes(difficulty)) return;
      const request = await leavePkRoom();
      if (request !== roomRequest) return;
      ui.setMode("pk");
      pk.botDifficulty = difficulty;
      pk.ready = true;
      ui.setReadyButtonLabel(true);
      maybeStartHostCountdown();
      ui.renderOpponent();
    }

    function maybeStartHostCountdown() {
      if ((!pk.connected && !pk.botDifficulty) || pk.countdownActive || game.running) return;
      if (!isPkHost()) return;
      if (!pk.ready || (!pk.botDifficulty && !pk.opponent?.ready)) return;

      let count = 3;
      pk.countdownActive = true;
      pk.countdownRemaining = count;
      ui.setReadyButtonLabel(pk.ready);
      ui.setPkStatus(pk.botDifficulty ? `Starting vs Bot (${pk.botDifficulty}) in ${count}...` : `Both ready. Starting in ${count}...`);
      sendPkEvent("pk-countdown", { count });

      pk.countdownTimerId = setInterval(() => {
        count -= 1;
        if (!pk.ready || (!pk.botDifficulty && !pk.opponent?.ready)) {
          cancelPkCountdown("Countdown canceled. Waiting for both players.", true);
          return;
        }
        if (count > 0) {
          pk.countdownRemaining = count;
          ui.setReadyButtonLabel(pk.ready);
          ui.setPkStatus(pk.botDifficulty ? `Starting vs Bot (${pk.botDifficulty}) in ${count}...` : `Both ready. Starting in ${count}...`);
          sendPkEvent("pk-countdown", { count });
          return;
        }
        cancelPkCountdown("Go!");
        startPkMatch();
      }, 1000);
    }

    function syncPresenceMembers(confirmDeparture = false) {
      if (!pk.channel || !pk.connected) return;
      const presenceState = pk.channel.presenceState();
      const byClient = new Map();
      Object.values(presenceState).forEach((entries) => {
        entries.forEach((entry) => {
          if (!entry || !entry.clientId) return;
          const prev = byClient.get(entry.clientId);
          const joined = Number.isFinite(entry.joinedAt) ? entry.joinedAt : Number.MAX_SAFE_INTEGER;
          if (!prev || joined < prev.joined) {
            byClient.set(entry.clientId, { entry, joined });
          }
        });
      });

      const members = [...byClient.values()].map((item) => item.entry);
      const uniqueIds = [...byClient.keys()];
      if (uniqueIds.length > 2) {
        let allowed;
        if (pk.match.active && pk.opponent?.clientId && byClient.has(pk.clientId) && byClient.has(pk.opponent.clientId)) {
          allowed = [pk.clientId, pk.opponent.clientId];
        } else {
          // Keep the first two players who joined (tie-broken by clientId for determinism).
          allowed = [...byClient.entries()]
            .sort((a, b) => a[1].joined - b[1].joined || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
            .slice(0, 2)
            .map(([id]) => id);
        }
        if (!allowed.includes(pk.clientId)) {
          ui.showToast("Room is full (2/2 players)", "");
          leavePkRoom("Room is full (2/2 players). Try another code.");
          return;
        }
      }

      const other = members.find((m) => m.clientId !== pk.clientId);
      if (other) {
        clearTimeout(missingPeerTimer);
        missingPeerTimer = null;
      }
      if (!other && pk.opponent) {
        if (!confirmDeparture) {
          if (missingPeerTimer === null) missingPeerTimer = setTimeout(() => {
            missingPeerTimer = null;
            syncPresenceMembers(true);
          }, 2000);
          return;
        }
        // Membership is still absent after the grace period.
        const wasPlaying = pk.match.active;
        pk.opponent = null;
        if (!wasPlaying) resolvePkRole();
        cancelPkCountdown("Opponent disconnected.", false);
        if (wasPlaying) {
          finishPkMatch("Opponent Disconnected");
          ui.showToast("Opponent disconnected from PK", "");
        } else {
          ui.setPkStatus(`Room ${pk.roomCode}: Opponent disconnected. Waiting for opponent...`);
          ui.renderOpponent();
        }
      } else if (other && !pk.opponent) {
        pk.opponent = sanitizeOpponentState(other);
        resolvePkRole();
        updateLobbyPrompt();
        sendLobbyState(true);
        ui.renderOpponent();
      } else if (other && pk.opponent && other.clientId === pk.opponent.clientId) {
        const nextWeapon = typeof other.weapon === "string" && validWeaponIds.has(other.weapon) ? other.weapon : null;
        if (nextWeapon && nextWeapon !== pk.opponent.weapon) {
          pk.opponent = sanitizeOpponentState({ ...pk.opponent, ...other, ready: pk.opponent.ready }, pk.opponent);
          ui.renderOpponent();
        }
      }
    }

    function clearConnectTimer() {
      clearTimeout(pk.connectTimer);
      pk.connectTimer = null;
    }

    function leavePkRoom(customMessage = null, failed = false) {
      const request = ++roomRequest;
      clearTimeout(missingPeerTimer);
      missingPeerTimer = null;
      clearTimeout(finishRetryTimer);
      finishRetryTimer = null;
      clearConnectTimer();
      cancelLibraryLoad?.();
      const previousClient = supabaseClient;
      const wasResult = game.viewMode === "pk" && pk.match.phase === "ended";
      pk.connectionFailed = failed;
      if (pk.match.active && !failed) {
        sendPkEvent("pk-forfeit", { name: ui.getPlayerName() });
      } else if (pk.connected && pk.channel && !failed) {
        sendPkEvent("pk-leave", { name: ui.getPlayerName() });
      }
      pk.channel = null;
      supabaseClient = null;
      pk.botDifficulty = null;
      pk.connected = false;
      pk.opponent = null;
      pk.roomCode = "";
      pk.ready = false;
      pk.role = null;
      pk.joinedAt = 0;
      pk.lastRoundId = "";
      cancelPkCountdown();
      stateApi.resetPkMatch();
      if (game.activeMode === "pk" || wasResult) {
        game.running = false;
        game.activeMode = "idle";
        game.viewMode = "hunting";
        cancelAnimationFrame(game.animationId);
        game.animationId = null;
        audio.stopMusic();
        ui.backToMenu();
      }
      ui.setReadyButtonLabel(false);
      ui.setPkStatus(customMessage || "Disconnected. Enter a room code to play online.");
      ui.renderOpponent();
      if (previousClient) {
        // A retry has its own client. SDK cleanup must never hold the lobby or Bot hostage.
        previousClient.removeAllChannels().catch(() => {});
      }
      return request;
    }

    async function connectPkRoom() {
      const request = leavePkRoom();
      const roomCode = normalizeRoomCode(ui.getRoomInputValue());
      ui.setRoomInputValue(roomCode);
      pk.roomCode = roomCode;
      ui.setPkStatus(`Connecting to room ${roomCode}...`);
      const fail = message => {
        if (request === roomRequest) leavePkRoom(message, true);
      };
      const timedOut = () => fail("Connection timed out. Retry or play a Bot.");
      const renewDeadline = () => {
        if (request !== roomRequest || pk.connected) return;
        clearConnectTimer();
        pk.connectTimer = setTimeout(timedOut, pkConfig.connectTimeoutMs);
      };
      if (typeof document !== "undefined" && !window.supabase) {
        ui.setPkStatus("Loading Online PK library…");
        pk.connectTimer = setTimeout(() => fail("Download timed out. Retry or play a Bot."), 30000);
      }
      try {
        await loadLibrary();
        if (request !== roomRequest) return;
        supabaseClient = createClient(renewDeadline);
        if (!supabaseClient) {
          fail("Online service unavailable. Try Bot practice or server settings.");
          return;
        }
        ui.setPkStatus("Connecting to room " + roomCode + "...");
        renewDeadline();
        subscribeToRoom(roomCode, fail, timedOut, renewDeadline);
      } catch {
        fail("Connection failed. Check your network or server settings.");
      }
    }

    function subscribeToRoom(roomCode, fail, timedOut, renewDeadline) {
      pk.channel = supabaseClient.channel(`click-rush-pk-${roomCode}`, {
        config: {
          broadcast: { self: false },
          presence: { key: pk.clientId },
        },
      });

      const channel = pk.channel;
      function on(type, filter, callback) {
        channel.on(type, filter, message => {
          if (channel !== pk.channel) return;
          if (["pk-hit", "pk-shot", "pk-aim", "pk-forfeit"].includes(filter.event) &&
              pk.match.roundId && message.payload?.roundId !== pk.match.roundId) return;
          callback(message);
        });
      }

      on("presence", { event: "sync" }, () => {
        syncPresenceMembers();
      });

      on("broadcast", { event: "state" }, ({ payload }) => {
        if (!payload || payload.clientId === pk.clientId) return;
        if (pk.opponent && pk.opponent.clientId !== payload.clientId) return;
        const sanitized = sanitizeOpponentState(payload, pk.opponent || {});
        if (!sanitized) return;
        pk.opponent = sanitized;
        resolvePkRole();
        ui.renderOpponent();
        if (pk.countdownActive && (!pk.ready || !pk.opponent.ready)) {
          cancelPkCountdown("Countdown canceled. Waiting for both players.", true);
        }
        maybeStartHostCountdown();
        updateLobbyPrompt();
      });

      on("broadcast", { event: "pk-leave" }, ({ payload }) => {
        if (!payload || payload.clientId === pk.clientId || payload.roomCode !== pk.roomCode) return;
        if (payload.clientId !== pk.opponent?.clientId || pk.match.active) return;
        clearTimeout(missingPeerTimer);
        missingPeerTimer = null;
        pk.opponent = null;
        resolvePkRole();
        cancelPkCountdown(`Room ${pk.roomCode}: Opponent left. Waiting for opponent...`, false);
        ui.renderOpponent();
      });

      on("broadcast", { event: "pk-countdown" }, ({ payload }) => {
        if (!payload || payload.clientId === pk.clientId || payload.roomCode !== pk.roomCode) return;
        if (isPkHost() || payload.clientId !== pk.opponent?.clientId || game.running) return;
        pk.countdownActive = true;
        pk.countdownRemaining = payload.count;
        ui.setReadyButtonLabel(pk.ready);
        ui.setPkStatus(`Both ready. Starting in ${payload.count}...`);
      });

      on("broadcast", { event: "pk-countdown-cancel" }, ({ payload }) => {
        if (!payload || payload.clientId === pk.clientId || payload.roomCode !== pk.roomCode) return;
        if (payload.clientId !== pk.opponent?.clientId) return;
        cancelPkCountdown(payload.message || "Countdown canceled.");
      });

      on("broadcast", { event: "pk-start" }, ({ payload }) => {
        if (!payload || payload.clientId === pk.clientId || payload.roomCode !== pk.roomCode) return;
        if (isPkHost() || payload.clientId !== pk.opponent?.clientId || game.running || pk.match.active) return;
        if (payload.roundId && (pk.match.roundId === payload.roundId || pk.lastRoundId === payload.roundId)) return;
        startPkMatch({
          roundId: payload.roundId,
          duration: payload.duration,
          players: payload.players,
        });
      });

      on("broadcast", { event: "pk-sync" }, ({ payload }) => {
        if (!payload || payload.clientId === pk.clientId || payload.roomCode !== pk.roomCode) return;
        if (pk.role !== "player2" || payload.clientId !== pk.opponent?.clientId) return;
        const match = payload.match;
        // A ready guest can recover a missed start from the next authoritative snapshot.
        if (!pk.match.active && !game.running && pk.ready && match?.phase === "playing" && match.roundId &&
            match.roundId !== pk.match.roundId && match.roundId !== pk.lastRoundId && match.roundId === payload.roundId) {
          startPkMatch({ roundId: match.roundId, duration: match.duration, players: match.players });
        }
        if (pk.match.active) applyPkSync(match);
      });

      function receiveAim(payload, shot) {
        if (!pk.match.active || !payload || payload.roomCode !== pk.roomCode || payload.clientId !== pk.opponent?.clientId) return;
        const { x, y, aimSeq } = payload;
        if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || x > LOGICAL_WIDTH || y < 0 || y > LOGICAL_HEIGHT) return;
        const aim = pk.match.rivalAim;
        if (Number.isSafeInteger(aimSeq)) {
          if (aimSeq <= aim.sequence) return;
          aim.sequence = aimSeq;
        }
        aim.x = x;
        aim.y = y;
        aim.reloading = !shot && payload.reloading === true;
        if (shot) aim.flash = .14;
      }
      on("broadcast", { event: "pk-aim" }, ({ payload }) => receiveAim(payload, false));
      on("broadcast", { event: "pk-shot" }, ({ payload }) => receiveAim(payload, true));

      on("broadcast", { event: "pk-hit" }, ({ payload }) => {
        handlePkHitRequest(payload);
      });

      on("broadcast", { event: "pk-finish" }, ({ payload }) => {
        if (!payload || payload.clientId === pk.clientId || payload.roomCode !== pk.roomCode) return;
        if (pk.role !== "player2" || payload.clientId !== pk.opponent?.clientId) return;
        showRemotePkFinish(payload.match);
      });

      on("broadcast", { event: "pk-forfeit" }, ({ payload }) => {
        if (!payload || payload.clientId === pk.clientId || payload.roomCode !== pk.roomCode) return;
        if (payload.clientId !== pk.opponent?.clientId) return;
        if (pk.match.active) {
          finishPkMatch(`${ui.getPlayerName()} Wins (Opponent Left)`);
          ui.showToast("Opponent left the PK match", "");
        }
      });

      channel.subscribe(async (status) => {
        if (channel !== pk.channel) return;
        if (status === "SUBSCRIBED") {
          const reconnecting = pk.connected;
          if (!pk.joinedAt) pk.joinedAt = Date.now();
          renewDeadline();
          try {
            const result = await channel.track({
              clientId: pk.clientId,
              name: ui.getPlayerName(),
              ready: reconnecting ? pk.ready : false,
              weapon: game.weaponId,
              avatar: game.avatar,
              gender: game.gender,
              skin: game.skin,
              joinedAt: pk.joinedAt,
            });
            if (result && result !== "ok") throw new Error("Presence not acknowledged");
          } catch {
            fail("Could not join. Retry or check server settings.");
            return;
          }
          if (channel !== pk.channel) return;
          clearConnectTimer();
          pk.connected = true;
          if (!reconnecting) {
            pk.ready = false;
            ui.setReadyButtonLabel(false);
            ui.setPkStatus(`Connected to room ${roomCode}. Waiting for opponent...`);
            ui.openLobby?.();
          }
          syncPresenceMembers();
          sendLobbyState(true);
          ui.renderOpponent();
        } else if (status === "TIMED_OUT") {
          timedOut();
        } else if (status === "CHANNEL_ERROR" || status === "CLOSED") {
          fail(pk.connected ? "Disconnected. Retry or play a Bot." : "Connection failed. Check your network or server settings.");
        }
      // The SDK starts this clock before WS open. The application bounds each stage separately.
      }, 2 * pkConfig.connectTimeoutMs);
    }

    function togglePkReady() {
      if (!pk.connected) {
        ui.setPkStatus("Connect to a room before readying up.");
        return;
      }
      if (game.running) return;
      ui.setMode("pk", { keepResultOverlay: false });
      pk.ready = !pk.ready;
      ui.setReadyButtonLabel(pk.ready);
      ui.setPkStatus(
        pk.ready
          ? pk.opponent ? "Ready! Waiting for opponent..." : "Ready! Waiting for opponent to join..."
          : "Not ready. Swap gear or press Ready when set.",
      );
      if (!pk.ready) cancelPkCountdown("Ready canceled.", true);
      sendLobbyState(true);
      maybeStartHostCountdown();
    }

    function readyForRematch() {
      if (pk.botDifficulty) return challengeBot(pk.botDifficulty);
      if (!pk.connected) {
        ui.setPkStatus("Reconnect to a room to start a rematch.");
        return;
      }
      pk.match.phase = "idle";
      pk.ready = false;
      if (pk.opponent && pk.opponent.pkPhase === "ended") pk.opponent.ready = false;
      ui.setReadyButtonLabel(false);
      ui.showPkLobbyWaiting();
      sendLobbyState(true);
      ui.renderOpponent();
    }

    return {
      resolvePkRole,
      isPkHost,
      pkPlayers,
      sendLobbyState,
      syncLobbyGear,
      cancelReadyForGearChange,
      connectPkRoom,
      leavePkRoom,
      togglePkReady,
      readyForRematch,
      startPkMatch,
      updatePkMatch,
      clickPkTarget,
      applyPkHit,
      handlePkHitRequest,
      quitPkMatch,
      cancelPkCountdown,
      reconfigureServer,
      challengeBot,
    };
  }

  return {
    normalizeRoomCode,
    roomFromSearch,
    resolveRoleFromIds,
    resolveShooterRole,
    computePkWinner,
    sanitizeOpponentState,
    createPkMode,
  };
});
