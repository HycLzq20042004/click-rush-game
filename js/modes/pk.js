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

  function createSeededRandom(seed) {
    let t = (seed >>> 0) || 1;
    return function next() {
      t = (t + 0x6D2B79F5) >>> 0;
      let r = Math.imul(t ^ (t >>> 15), 1 | t);
      r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }

  function mixSeed(seed, salt) {
    let h = ((seed >>> 0) ^ Math.imul((salt >>> 0) + 1, 0x9e3779b1)) >>> 0;
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
    return ((h ^ (h >>> 16)) >>> 0) || 1;
  }

  function createWaveBirds(waveSeed, waveIndex, isFrenzy = false) {
    // Dedicated isolated PRNG per wave — never shared with particles, effects, or UI.
    const rand = createSeededRandom((waveSeed >>> 0) || 1);
    const count = isFrenzy ? (pkConfig.frenzyWaveSize || 8) : (pkConfig.waveSize || 6);
    const goldChance = isFrenzy ? pkConfig.frenzyGoldChance : pkConfig.goldChance;
    const protectedLimit = isFrenzy ? 2 : 1;
    const laneWidth = (LOGICAL_WIDTH - 120) / count;
    const birds = [];
    let protectedCount = 0;

    for (let i = 0; i < count; i += 1) {
      const roll = rand();
      let type = "normal";
      if (waveIndex === 1 && i === 0) {
        type = "normal";
      } else if (i > 0 && protectedCount < protectedLimit && roll < pkConfig.protectedChance) {
        type = "protected";
        protectedCount += 1;
      } else if (roll < pkConfig.protectedChance + goldChance) {
        type = "golden";
      }
      const radius = type === "golden" ? 20 : type === "protected" ? 18 : 19;
      const direction = rand() > 0.5 ? 1 : -1;
      const speed = (type === "golden" ? 1.55 : type === "protected" ? 1.18 : 1.32) + rand() * 0.7;
      const initialY = Math.round((64 + rand() * (LOGICAL_HEIGHT * 0.50)) * 10) / 10;
      const initialX = Math.round((60 + laneWidth * (i + 0.18 + rand() * 0.64)) * 10) / 10;
      const phase = rand() * Math.PI * 2;
      const flap = rand() * Math.PI * 2;
      birds.push({
        id: `w${waveIndex}-b${i}`,
        wave: waveIndex,
        slot: i,
        age: 0,
        x: initialX,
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
        phase,
        flap,
        color: pkBirdColor(type),
        hitFlash: 0,
      });
    }
    return birds;
  }

  function stepPkBird(bird, rawDt) {
    if (!bird || !bird.alive) return;
    const dt = Math.min(0.05, Math.max(0, Number(rawDt) || 0));
    if (dt <= 0) return;
    const step60 = dt * 60;
    bird.age = (bird.age || 0) + dt;
    const waveBoost = bird.type === "golden"
      ? Math.sin(bird.age * 3.2 + bird.phase) * 0.45
      : bird.type === "protected"
        ? Math.sin(bird.age * 1.6 + bird.phase) * 0.25
        : Math.sin(bird.age * 2.1 + bird.phase) * 0.35;
    bird.x += bird.direction * (bird.speed + Math.max(0, waveBoost)) * step60;

    // Smooth horizontal edge turn-around (zero edge-wrap teleports, zero Math.random()).
    const minX = bird.radius + 8;
    const maxX = LOGICAL_WIDTH - bird.radius - 8;
    if (bird.x >= maxX) {
      bird.x = maxX - (bird.x - maxX);
      bird.direction = -1;
    } else if (bird.x <= minX) {
      bird.x = minX + (minX - bird.x);
      bird.direction = 1;
    }

    // Continuous vertical wave anchored at dy(0) === 0 (zero first-frame snap).
    const freq = bird.type === "protected" ? 1.4 : bird.type === "golden" ? 2.2 : 1.7;
    const amp = (bird.type === "protected" ? 1.05 : bird.type === "golden" ? 0.85 : 0.72) * bird.radius;
    const dy = amp * (Math.sin(bird.age * freq + bird.phase) - Math.sin(bird.phase));
    bird.y = Math.max(48, Math.min(LOGICAL_HEIGHT * 0.72, bird.startY + dy));
    bird.flap = (bird.flap || 0) + (0.22 + bird.speed * 0.02) * step60;
    bird.hitFlash = Math.max(0, (bird.hitFlash || 0) - step60);
  }

  function validateScorePacket(payload, prev = {}) {
    if (!payload || typeof payload !== "object") return null;
    const seq = payload.seq;
    const s = payload.score !== undefined ? payload.score : payload.s;
    const c = payload.combo !== undefined ? payload.combo : payload.c;
    const { f, n, g, b, t } = payload;
    const prevSeq = prev.seq || 0;
    const prevS = prev.s || 0;
    const prevN = prev.n || 0;
    const prevG = prev.g || 0;
    const prevB = prev.b || 0;
    if (!Number.isSafeInteger(seq) || seq <= prevSeq) return null;
    if (!Number.isSafeInteger(s) || s < -300 || s > 5000) return null;
    if (!Number.isSafeInteger(c) || c < 0 || c > 1000) return null;
    if (!Number.isSafeInteger(n) || n < prevN || n > 1000) return null;
    if (!Number.isSafeInteger(g) || g < prevG || g > 1000) return null;
    if (!Number.isSafeInteger(b) || b < prevB || b > 1000) return null;
    const dn = n - prevN;
    const dg = g - prevG;
    const db = b - prevB;
    const mult = pkConfig.scoreMultiplier;
    const maxGain = (dn * 1 + dg * 5) * mult;
    const maxLoss = db * 3 * mult;
    const delta = s - prevS;
    if (delta > maxGain || delta < -maxLoss) return null;
    const timeLeft = Number.isSafeInteger(t) && t >= 0 && t <= 90 ? t : null;
    return { seq, s, c, f: Boolean(f), n, g, b, dn, dg, db, timeLeft };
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
      phase: validPhases.has(payload.phase) ? payload.phase : (prev.phase || "ready"),
      pkPhase: validPhases.has(payload.pkPhase) ? payload.pkPhase : (prev.pkPhase || "idle"),
      updatedAt: Number.isFinite(payload.updatedAt) ? payload.updatedAt : Date.now(),
    };
  }

  function createPkMode(deps) {
    const { stateApi, storage, audio, ui, huntingApi, stopAllModes, startLoop } = deps;
    const { game, pk } = stateApi;

    function getActiveServerConfig() {
      return config.defaultSupabaseConfig || supabaseConfig;
    }

    function createClient(onOpen) {
      if (typeof window === "undefined" || !window.supabase) return null;
      const cfg = getActiveServerConfig();
      try {
        return window.supabase.createClient(cfg.url, cfg.publishableKey, {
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
    let lastFlushAt = 0;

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
        ready: pk.ready,
        role: pk.role,
        pkScore: pk.match.scores[pk.role] || 0,
        pkPhase: pk.match.phase,
        phase: pk.match.phase === "playing" ? "playing" : "ready",
        updatedAt: Date.now(),
      };
    }

    function updateLobbyPrompt() {
      if (!pk.connected || pk.match.active || pk.countdownActive) return;
      if (!pk.opponent) {
        ui.setPkStatus("Waiting for opponent...");
        return;
      }
      const rivalName = typeof ui.safeName === "function" ? ui.safeName(pk.opponent.name, "Opponent") : pk.opponent.name || "Opponent";
      if (pk.ready && !pk.opponent.ready) {
        ui.setPkStatus(`Ready! Waiting for ${rivalName}...`);
      } else if (!pk.ready && pk.opponent.ready) {
        ui.setPkStatus(`${rivalName} is Ready! Press Ready to start.`);
      } else if (!pk.ready && !pk.opponent.ready) {
        ui.setPkStatus("Opponent joined. Swap gear or press Ready.");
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

    function spawnPkWave(waveIndex, waveSeed, isFrenzy = false) {
      if (!Number.isSafeInteger(waveIndex) || waveIndex <= pk.match.wave) return false;
      const cleanSeed = (Number(waveSeed) >>> 0) || mixSeed(pk.match.matchSeed || 1, waveIndex);
      pk.match.wave = waveIndex;
      pk.match.waveSeed = cleanSeed;
      pk.match.waveFrenzy = Boolean(isFrenzy);
      pk.match.birds = createWaveBirds(cleanSeed, waveIndex, pk.match.waveFrenzy);
      return true;
    }

    function isWaveCleared() {
      return pk.match.birds.every((bird) => !bird.alive || bird.type === "protected");
    }

    function maybeAdvanceHostWave(clearedByRole = null) {
      if (pk.match.phase !== "playing" || pk.match.wave <= 0 || pk.match.matchSeed <= 0) return null;
      if (pk.connected && !isPkHost()) return null;
      if (!isWaveCleared()) return null;
      if (clearedByRole && pk.match.flocksCleared[clearedByRole] !== undefined) {
        pk.match.flocksCleared[clearedByRole] += 1;
      }
      const waveIndex = pk.match.wave + 1;
      const waveSeed = mixSeed(pk.match.matchSeed, waveIndex);
      const frenzy = Boolean(pk.match.frenzy);
      spawnPkWave(waveIndex, waveSeed, frenzy);
      if (pk.connected && pk.channel && isPkHost()) {
        sendPkEvent("pk-wave", { type: "wave", waveIndex, waveSeed, frenzy });
      }
      return { waveIndex, waveSeed, frenzy };
    }

    function createPkKillVisual(bird) {
      if (!bird || bird.visualized) return;
      bird.visualized = true;
      game.fallingBirds.push({
        ...bird,
        vx: bird.type === "protected" ? bird.direction * 5 : -bird.direction * (1 + Math.random() * 1.8),
        vy: -2.2 - Math.random() * 1.6,
        gravity: bird.type === "protected" ? -.02 : .18,
        rotation: 0,
        spin: bird.type === "protected" ? 0 : -0.12 + Math.random() * 0.24,
        life: 90,
      });
    }

    function flushPkProgress() {
      const match = pk.match;
      if (match.pendingCoins > 0) {
        storage.addCoins(match.pendingCoins);
        match.pendingCoins = 0;
        ui.refreshWallet?.();
      }
      const p = match.pendingCareer;
      if (p.shots > 0 || p.hits > 0 || p.kills > 0 || p.bestCombo > 0) {
        const delta = { shots: p.shots, hits: p.hits, kills: p.kills, bestCombo: p.bestCombo };
        p.shots = 0;
        p.hits = 0;
        p.kills = 0;
        p.bestCombo = 0;
        storage.recordCareer(delta, ui.unlockAchievement);
        if (game.runHits >= 1) ui.unlockAchievement("first-shot");
        if (game.bestCombo >= 10) ui.unlockAchievement("combo-10");
        if (game.runHits >= 20) ui.unlockAchievement("sharpshooter");
      }
    }

    function buildScoreFields() {
      const own = pk.role || "player1";
      const packet = {
        seq: ++pk.match.localSeq,
        score: pk.match.scores[own] || 0,
        combo: game.combo,
        f: pk.match.frenzy ? 1 : 0,
        n: pk.match.stats.normal[own] || 0,
        g: pk.match.stats.golden[own] || 0,
        b: pk.match.stats.protected[own] || 0,
        t: pk.match.timeLeft,
      };
      if (pk.match.yieldedIds && pk.match.yieldedIds.length > 0) {
        packet.ack = pk.match.yieldedIds.slice(-16);
      }
      return packet;
    }

    function sendPkHit(info) {
      if (!pk.connected || !pk.channel || !pk.match.active) return false;
      pk.syncSentAt = Date.now();
      pk.match.scoreDirty = false;
      const own = pk.role || "player1";
      sendPkEvent("pk-hit", {
        type: "hit",
        birdId: info.id,
        damage: info.damage,
        killed: Boolean(info.killed),
        shooterRole: own,
        ...buildScoreFields(),
      });
      return true;
    }

    function sendPkScore(force = false) {
      if (!pk.connected || !pk.channel || !pk.match.active) return false;
      const now = Date.now();
      const elapsed = now - pk.syncSentAt;
      const heartbeat = elapsed >= pkConfig.heartbeatMs;
      if (!force && !(pk.match.scoreDirty && elapsed >= pkConfig.scoreSyncMs) && !heartbeat) return false;
      pk.syncSentAt = now;
      pk.match.scoreDirty = false;
      const packet = {
        type: "score",
        ...buildScoreFields(),
      };
      if (isPkHost()) {
        packet.matchSeed = pk.match.matchSeed;
        packet.waveIndex = pk.match.wave;
        packet.waveSeed = pk.match.waveSeed;
        packet.waveFrenzy = pk.match.waveFrenzy ? 1 : 0;
        packet.dur = pk.match.duration;
      }
      sendPkEvent("pk-score", packet);
      return true;
    }

    function rollbackGuestKill(birdId) {
      if (isPkHost() || !birdId) return false;
      const claim = pk.match.claimedKills[birdId];
      if (!claim || claim.role !== "player2") return false;
      pk.match.scores.player2 = (pk.match.scores.player2 || 0) - claim.points;
      if (pk.match.stats[claim.type]) {
        pk.match.stats[claim.type].player2 = Math.max(0, (pk.match.stats[claim.type].player2 || 0) - 1);
      }
      if (claim.coins > 0) {
        pk.match.earnings = Math.max(0, pk.match.earnings - claim.coins);
        pk.match.pendingCoins = Math.max(0, pk.match.pendingCoins - claim.coins);
      }
      claim.role = "player1";
      if (!pk.match.yieldedIds.includes(birdId)) pk.match.yieldedIds.push(birdId);
      pk.match.scoreDirty = true;
      ui.updateHud();
      if (typeof ui.updatePkPanel === "function") ui.updatePkPanel();
      return true;
    }

    function adjustGuestPacketForConflicts(payload) {
      if (!isPkHost()) return payload;
      const ackList = Array.isArray(payload.ack) ? payload.ack : null;
      if (ackList && ackList.length > 0 && pk.match.pendingConflicts.length > 0) {
        const acked = new Set(ackList);
        pk.match.pendingConflicts = pk.match.pendingConflicts.filter((c) => !acked.has(c.id));
      }
      if (pk.match.pendingConflicts.length === 0) return payload;
      let ps = 0, pn = 0, pg = 0, pb = 0;
      for (const c of pk.match.pendingConflicts) {
        ps += c.points;
        if (c.type === "golden") pg += 1;
        else if (c.type === "protected") pb += 1;
        else pn += 1;
      }
      const rawScore = payload.score !== undefined ? payload.score : payload.s;
      return {
        ...payload,
        score: rawScore - ps,
        s: rawScore - ps,
        n: payload.n - pn,
        g: payload.g - pg,
        b: payload.b - pb,
      };
    }

    function applyRivalScore(payload) {
      if (!pk.match.active || !payload) return false;
      const other = pk.role === "player1" ? "player2" : "player1";
      const adjusted = adjustGuestPacketForConflicts(payload);
      const prev = {
        seq: pk.match.rivalSeq,
        s: pk.match.scores[other] || 0,
        n: pk.match.stats.normal[other] || 0,
        g: pk.match.stats.golden[other] || 0,
        b: pk.match.stats.protected[other] || 0,
      };
      const clean = validateScorePacket(adjusted, prev);
      if (!clean) return false;

      pk.match.rivalSeq = clean.seq;
      pk.match.scores[other] = clean.s;
      pk.match.stats.normal[other] = clean.n;
      pk.match.stats.golden[other] = clean.g;
      pk.match.stats.protected[other] = clean.b;
      pk.match.rivalCombo = clean.c;
      pk.match.rivalFrenzy = clean.f;

      if (pk.role === "player2") {
        pk.match.hostSilence = 0;
        if (clean.timeLeft !== null && clean.timeLeft < pk.match.timeLeft) {
          pk.match.timeLeft = clean.timeLeft;
        }
        // Only if Guest has ALREADY cleared its current wave (0 living non-protected birds) and missed pk-wave:
        if (isWaveCleared() && Number.isSafeInteger(payload.waveIndex) && payload.waveIndex > pk.match.wave &&
            Number.isSafeInteger(payload.waveSeed) && payload.waveSeed > 0) {
          spawnPkWave(payload.waveIndex, payload.waveSeed, Boolean(payload.waveFrenzy));
        }
      }

      if (typeof ui.updatePkPanel === "function") ui.updatePkPanel();
      else ui.renderOpponent();
      return true;
    }

    function applyRemotePkWave(payload) {
      if (!pk.match.active || !payload || isPkHost()) return false;
      const { waveIndex, waveSeed, frenzy } = payload;
      if (!Number.isSafeInteger(waveIndex) || waveIndex <= pk.match.wave || waveIndex > pk.match.wave + 4) return false;
      if (!Number.isSafeInteger(waveSeed) || waveSeed <= 0) return false;
      pk.match.hostSilence = 0;
      // Cleanly retire any straggler bird from the finished wave at its current local coordinates (never teleport).
      for (const b of pk.match.birds) {
        if (b.alive && b.type !== "protected") {
          b.hp = 0;
          b.alive = false;
          createPkKillVisual(b);
          stateApi.createFeathers(b);
        }
      }
      pk.match.flocksCleared.player1 = (pk.match.flocksCleared.player1 || 0) + 1;
      spawnPkWave(waveIndex, waveSeed, Boolean(frenzy));
      if (typeof ui.updatePkPanel === "function") ui.updatePkPanel();
      else ui.renderOpponent();
      return true;
    }

    function applyRemotePkHit(payload) {
      const birdId = payload && (typeof payload.birdId === "string" ? payload.birdId : payload.id);
      if (!pk.match.active || !payload || typeof birdId !== "string" || !birdId) return false;
      const other = pk.role === "player1" ? "player2" : "player1";
      const shooterRole = resolveShooterRole({
        hostClientId: pk.role === "player1" ? pk.clientId : pk.opponent?.clientId,
        opponentClientId: pk.role === "player1" ? pk.opponent?.clientId : pk.clientId,
        senderClientId: payload.clientId,
      });
      if (shooterRole !== other) return false;

      const existingClaim = pk.match.claimedKills[birdId];
      const killed = Boolean(payload.killed !== undefined ? payload.killed : payload.k);

      // Simultaneous-kill conflict arbitration: Host (player1) wins ties deterministically.
      if (isPkHost() && killed && existingClaim && existingClaim.role === "player1") {
        if (!pk.match.pendingConflicts.some((c) => c.id === birdId)) {
          const birdType = existingClaim.type || "normal";
          const pts = pkBirdScore(birdType) * (payload.f ? pkConfig.scoreMultiplier : 1);
          pk.match.pendingConflicts.push({ id: birdId, type: birdType, points: pts });
        }
        if (Number.isSafeInteger(payload.seq) && payload.seq > pk.match.rivalSeq) {
          pk.match.rivalSeq = payload.seq;
        }
        sendPkEvent("pk-resolve", { birdId, winner: "player1" });
        return true;
      }

      if (!isPkHost() && killed && existingClaim && existingClaim.role === "player2") {
        rollbackGuestKill(birdId);
      }

      const scoreOk = applyRivalScore(payload);
      if (!scoreOk) return false;

      // Strictly locate bird by birdId; NEVER touch bird.x / bird.y / velocity or replace birds array.
      const bird = pk.match.birds.find((item) => item.id === birdId);
      if (bird && bird.alive) {
        Object.assign(pk.match.rivalAim, {
          x: LOGICAL_WIDTH - bird.x,
          y: bird.y,
          flash: 0.16,
        });
        if (killed) {
          bird.hp = 0;
          bird.alive = false;
          bird.claimedBy = other;
          bird.removedAge = 0;
          pk.match.claimedKills[bird.id] = { role: other, type: bird.type, points: 0, coins: 0 };
          createPkKillVisual(bird);
          stateApi.createFeathers(bird);
          game.hitBursts.push({
            x: bird.x,
            y: bird.y,
            radius: 8,
            life: 18,
            color: bird.type === "protected" ? "#e23d52" : pkBirdColor(bird.type),
          });
        } else {
          const rawDmg = payload.damage !== undefined ? payload.damage : payload.dmg;
          const dmg = Number.isSafeInteger(rawDmg) && rawDmg > 0 ? Math.min(rawDmg, 10) : pkConfig.damage;
          bird.hp = Math.max(1, bird.hp - dmg);
          bird.hitFlash = 7;
        }
      } else if (killed && !pk.match.claimedKills[birdId]) {
        pk.match.claimedKills[birdId] = { role: other, type: "normal", points: 0, coins: 0 };
      }

      // Only Host advances the flock wave on Flock Clear and broadcasts pk-wave.
      if (isPkHost()) {
        maybeAdvanceHostWave(other);
      }

      if (typeof ui.updatePkPanel === "function") ui.updatePkPanel();
      else ui.renderOpponent();
      return true;
    }

    function applyPkResolve(payload) {
      const birdId = payload && (typeof payload.birdId === "string" ? payload.birdId : payload.id);
      if (!pk.match.active || !payload || typeof birdId !== "string") return false;
      if (isPkHost() || payload.winner !== "player1") return false;
      return rollbackGuestKill(birdId);
    }

    function startPkMatch(options = {}) {
      if (!pk.connected && !pk.botDifficulty && !options.ghost) {
        ui.setPkStatus("Connect to a room before starting Two Player PK.");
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
      pk.match.matchSeed = Number.isSafeInteger(options.matchSeed) && options.matchSeed > 0
        ? (options.matchSeed >>> 0)
        : ((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0) || 1;
      pk.match.hostSilence = 0;
      pk.match.active = true;
      pk.match.phase = "playing";
      pk.match.duration = options.duration || pkConfig.duration;
      pk.match.timeLeft = pk.match.duration;
      pk.match.elapsedSec = 0;
      pk.match.botCooldown = 1;
      pk.match.winner = "";
      pk.syncSentAt = 0;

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

      // Both players spawn Wave 1 from the exact same isolated waveSeed (zero coordinates ever sent).
      const startWave = Number.isSafeInteger(options.waveIndex) && options.waveIndex >= 1 ? options.waveIndex : 1;
      const startWaveSeed = Number.isSafeInteger(options.waveSeed) && options.waveSeed > 0
        ? (options.waveSeed >>> 0)
        : mixSeed(pk.match.matchSeed, startWave);
      spawnPkWave(startWave, startWaveSeed, Boolean(options.waveFrenzy));

      ui.enterPlayView();
      ui.setReadyButtonLabel(false);
      ui.setPkStatus("Match started!");
      audio.playSound("start");
      audio.startMusic();

      if (isPkHost() && pk.connected) {
        sendPkEvent("pk-start", {
          type: "wave",
          roundId: pk.match.roundId,
          duration: pk.match.duration,
          players: pk.match.players,
          matchSeed: pk.match.matchSeed,
          waveIndex: pk.match.wave,
          waveSeed: pk.match.waveSeed,
          waveFrenzy: pk.match.waveFrenzy,
        });
        sendPkScore(true);
      }

      if (typeof ui.updatePkPanel === "function") ui.updatePkPanel();
      ui.renderOpponent();
      ui.updateHud({ refreshLoadout: true });
      startLoop();
    }

    function applyPkHit(birdId, shooterRole) {
      const bird = pk.match.birds.find((item) => item.id === birdId);
      if (!bird || !bird.alive) return null;

      const damage = bird.type === "protected" ? bird.hp : pkConfig.damage;
      bird.hitFlash = 7;
      bird.hp -= damage;
      stateApi.feedback(bird, game.combo);
      if (bird.type === "protected") bird.hp = 0;
      if (bird.hp > 0) {
        return { id: bird.id, damage, killed: false };
      }

      bird.alive = false;
      bird.claimedBy = shooterRole;
      bird.removedAge = 0;
      const multiplier = pk.match.frenzy ? pkConfig.scoreMultiplier : 1;
      const value = bird.scoreValue * multiplier;
      let coinValue = 0;
      pk.match.scores[shooterRole] = (pk.match.scores[shooterRole] || 0) + value;
      pk.match.stats[bird.type][shooterRole] = (pk.match.stats[bird.type][shooterRole] || 0) + 1;

      if (shooterRole === pk.role) {
        if (bird.type === "protected") {
          game.combo = 0;
          game.runMisses += 1;
        } else {
          game.runHits += 1;
          game.combo += 1;
          game.bestCombo = Math.max(game.bestCombo, game.combo);
          const itemId = bird.type === "golden" ? "golden_bird" : "normal_bird";
          coinValue = config.getMarketItem(itemId).sellPrice;
          pk.match.earnings += coinValue;
          pk.match.pendingCoins += coinValue;
          pk.match.pendingCareer.hits += 1;
          pk.match.pendingCareer.kills += 1;
          pk.match.pendingCareer.bestCombo = Math.max(pk.match.pendingCareer.bestCombo, game.bestCombo);
        }
        pk.match.scoreDirty = true;
      }

      pk.match.claimedKills[bird.id] = { role: shooterRole, type: bird.type, points: value, coins: coinValue };

      createPkKillVisual(bird);
      stateApi.createFeathers(bird);
      game.hitBursts.push({
        x: bird.x,
        y: bird.y,
        radius: 8,
        life: 18,
        color: bird.type === "protected" ? "#e23d52" : pkBirdColor(bird.type),
      });
      stateApi.addFloatingText(
        bird.type === "protected" ? "Protected Bird! " + value : value > 0 ? `+${value}` : String(value),
        bird.x,
        bird.y - bird.radius - 6,
        bird.type === "protected" ? "#ff8090" : bird.type === "golden" ? "#ffe066" : "#ffffff",
      );
      audio.playSound(bird.type === "protected" ? "hazard" : bird.type === "golden" ? "golden" : "hit", game.combo);

      return { id: bird.id, damage, killed: true };
    }

    function clickPkTarget(x, y) {
      if (!pk.match.active || pk.match.phase !== "playing") return;
      game.crosshair.x = x;
      game.crosshair.y = y;
      game.crosshair.visible = true;

      if (!huntingApi.spendShell()) return;

      const hit = stateApi.pickBird(pk.match.birds, x, y);
      huntingApi.fireBullet({ x, y });
      pk.match.pendingCareer.shots += 1;

      if (!hit) {
        game.runMisses += 1;
        stateApi.emit("ring", x, y);
        stateApi.breakCombo();
        pk.match.scoreDirty = true;
        audio.playSound("miss");
        ui.updateHud();
        return;
      }

      // 0 ms local prediction on both Host and Guest + minimal birdId hit broadcast.
      const result = applyPkHit(hit.id, pk.role || "player1");
      if (result && pk.connected && pk.channel) {
        sendPkHit(result);
      }
      // Only Host advances to the next wave on Flock Clear and broadcasts pk-wave.
      if (result && result.killed && (!pk.connected || isPkHost())) {
        maybeAdvanceHostWave(pk.role || "player1");
      }
      ui.updateHud();
      if (typeof ui.updatePkPanel === "function") ui.updatePkPanel();
    }

    function updatePkMatch(dt) {
      huntingApi.updateReload(dt);
      stateApi.updateSharedEffects(dt);

      const rivalAim = pk.match.rivalAim;
      rivalAim.flash = Math.max(0, rivalAim.flash - dt);
      const follow = rivalAim.flash ? 1 : 1 - Math.exp(-14 * dt);
      rivalAim.drawX += (rivalAim.x - rivalAim.drawX) * follow;
      rivalAim.drawY += (rivalAim.y - rivalAim.drawY) * follow;

      const prevTimeLeft = pk.match.timeLeft;
      const prevFrenzy = pk.match.frenzy;
      const guest = pk.role === "player2";
      if (guest && pk.connected) {
        pk.match.hostSilence += dt;
        if (pk.match.hostSilence >= pkConfig.hostSilenceSeconds) {
          leavePkRoom("Connection lost. Try again or play vs Bot.", true);
          return;
        }
      }

      pk.match.elapsedSec += dt;
      pk.match.timeLeft = Math.min(pk.match.timeLeft, Math.max(0, Math.ceil(pk.match.duration - pk.match.elapsedSec)));
      pk.match.frenzy = pk.match.timeLeft <= pkConfig.frenzyAt && pk.match.phase === "playing";
      if (pk.match.frenzy !== prevFrenzy) pk.match.scoreDirty = true;

      const clampedDt = Math.min(0.05, Math.max(0, dt));

      if (pk.match.phase === "playing") {
        pk.match.birds.forEach((bird) => {
          if (!bird.alive) {
            bird.removedAge = (bird.removedAge || 0) + clampedDt;
            return;
          }
          stepPkBird(bird, clampedDt);
        });

        // Only Host advances waves on Flock Clear (offline Bot/Ghost acts as local Host).
        if (!pk.connected || isPkHost()) {
          maybeAdvanceHostWave();
        }

        if (pk.botDifficulty) {
          pk.match.botCooldown -= dt;
          if (pk.match.botCooldown <= 0) {
            const target = pk.match.birds.find(b => b.alive && b.type !== "protected" && b.x > 0 && b.x < LOGICAL_WIDTH);
            if (target) {
              Object.assign(pk.match.rivalAim, { x: LOGICAL_WIDTH - target.x, y: target.y, flash: 0.14 });
              const botRes = applyPkHit(target.id, "player2");
              if (botRes && botRes.killed) maybeAdvanceHostWave("player2");
              pk.match.botCooldown = pk.botDifficulty === "hard" ? 1.25 : 3.5;
              if (typeof ui.updatePkPanel === "function") ui.updatePkPanel();
            }
          }
        }

        if (pk.connected) {
          sendPkScore(false);
        }
        if (pk.match.pendingCoins > 0 || pk.match.pendingCareer.shots > 0) {
          const now = Date.now();
          if (now - lastFlushAt >= pkConfig.heartbeatMs) {
            lastFlushAt = now;
            flushPkProgress();
          }
        }

        if (pk.match.timeLeft <= 0) {
          pk.match.phase = "ending";
          pk.match.endingElapsed = 0;
          pk.match.birds = pk.match.birds.map((bird) => ({ ...bird, alive: false, removedAge: 0 }));
          flushPkProgress();
          if (pk.connected) sendPkScore(true);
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
        if (typeof ui.updatePkPanel === "function") ui.updatePkPanel();
      }
    }

    function serializeFinish() {
      return {
        roundId: pk.match.roundId,
        scores: { ...pk.match.scores },
        players: { ...pk.match.players },
        stats: {
          normal: { ...pk.match.stats.normal },
          golden: { ...pk.match.stats.golden },
          protected: { ...pk.match.stats.protected },
        },
        winner: pk.match.winner,
      };
    }

    function finishPkMatch(overrideWinner = null) {
      if (pk.match.phase === "ended") return;
      flushPkProgress();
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
      const summary = serializeFinish();
      sendPkEvent("pk-finish", { match: summary });
      clearTimeout(finishRetryTimer);
      finishRetryTimer = null;
      if (pk.connected && isPkHost() && !overrideWinner && summary.roundId) {
        const roundId = summary.roundId;
        finishRetryTimer = setTimeout(() => {
          finishRetryTimer = null;
          if (pk.connected && pk.match.phase === "ended" && pk.match.roundId === roundId) {
            sendPkEvent("pk-finish", { match: summary });
          }
        }, 350);
      }
      ui.showPkResults();
      ui.updateHud();
      ui.renderOpponent();
    }

    function showRemotePkFinish(matchState) {
      if (!pk.match.active) return;
      if (matchState && pk.match.roundId && matchState.roundId && matchState.roundId !== pk.match.roundId) return;
      flushPkProgress();
      if (matchState?.scores) {
        const p1 = matchState.scores.player1;
        const p2 = matchState.scores.player2;
        if (Number.isSafeInteger(p1) && p1 >= -300 && p1 <= 5000) pk.match.scores.player1 = p1;
        if (Number.isSafeInteger(p2) && p2 >= -300 && p2 <= 5000) pk.match.scores.player2 = p2;
      }
      if (matchState?.stats) {
        for (const kind of ["normal", "golden", "protected"]) {
          for (const role of ["player1", "player2"]) {
            const count = matchState.stats[kind]?.[role];
            if (Number.isSafeInteger(count) && count >= 0 && count <= 1000) pk.match.stats[kind][role] = count;
          }
        }
      }
      if (pk.match.roundId) pk.lastRoundId = pk.match.roundId;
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
      pk.match.winner = (typeof matchState?.winner === "string" && matchState.winner) || computePkWinner(p1Score, p2Score);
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
      flushPkProgress();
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
      ui.setPkStatus("You left the match.");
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
      ui.setPkStatus(pk.botDifficulty ? `Starting vs Bot (${pk.botDifficulty}) in ${count}...` : `Both ready! Starting in ${count}...`);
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
          ui.setPkStatus(pk.botDifficulty ? `Starting vs Bot (${pk.botDifficulty}) in ${count}...` : `Both ready! Starting in ${count}...`);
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
        const wasPlaying = pk.match.active;
        pk.opponent = null;
        if (!wasPlaying) resolvePkRole();
        cancelPkCountdown("Opponent disconnected.", false);
        if (wasPlaying) {
          finishPkMatch("Opponent Disconnected");
          ui.showToast("Opponent disconnected", "");
        } else {
          ui.setPkStatus("Opponent left. Waiting for opponent...");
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
      flushPkProgress();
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
      ui.setPkStatus(customMessage || "Enter a room code to play online.");
      ui.renderOpponent();
      if (previousClient) {
        previousClient.removeAllChannels().catch(() => {});
      }
      return request;
    }

    async function connectPkRoom() {
      const request = leavePkRoom();
      const roomCode = normalizeRoomCode(ui.getRoomInputValue());
      ui.setRoomInputValue(roomCode);
      pk.roomCode = roomCode;
      ui.setPkStatus("Connecting...");
      const fail = message => {
        if (request === roomRequest) leavePkRoom(message, true);
      };
      const timedOut = () => fail("Connection timed out. Try again or play vs Bot.");
      const renewDeadline = () => {
        if (request !== roomRequest || pk.connected) return;
        clearConnectTimer();
        pk.connectTimer = setTimeout(timedOut, pkConfig.connectTimeoutMs);
      };
      if (typeof document !== "undefined" && !window.supabase) {
        pk.connectTimer = setTimeout(() => fail("Connection timed out. Try again or play vs Bot."), 30000);
      }
      try {
        await loadLibrary();
        if (request !== roomRequest) return;
        supabaseClient = createClient(renewDeadline);
        if (!supabaseClient) {
          fail("Connection unavailable. Try again or play vs Bot.");
          return;
        }
        ui.setPkStatus("Connecting...");
        renewDeadline();
        subscribeToRoom(roomCode, fail, timedOut, renewDeadline);
      } catch {
        fail("Connection lost. Try again or play vs Bot.");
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
          if (filter.event === "pk-forfeit" && pk.match.roundId && message.payload?.roundId !== pk.match.roundId) return;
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
        cancelPkCountdown("Opponent left. Waiting for opponent...", false);
        ui.renderOpponent();
      });

      on("broadcast", { event: "pk-countdown" }, ({ payload }) => {
        if (!payload || payload.clientId === pk.clientId || payload.roomCode !== pk.roomCode) return;
        if (isPkHost() || payload.clientId !== pk.opponent?.clientId || game.running) return;
        pk.countdownActive = true;
        pk.countdownRemaining = payload.count;
        ui.setReadyButtonLabel(pk.ready);
        ui.setPkStatus(`Both ready! Starting in ${payload.count}...`);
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
          matchSeed: payload.matchSeed,
          waveIndex: payload.waveIndex,
          waveSeed: payload.waveSeed,
          waveFrenzy: Boolean(payload.waveFrenzy),
        });
      });

      on("broadcast", { event: "pk-wave" }, ({ payload }) => {
        if (!payload || payload.clientId === pk.clientId || payload.roomCode !== pk.roomCode) return;
        if (isPkHost() || payload.clientId !== pk.opponent?.clientId) return;
        if (pk.match.active && (!pk.match.roundId || payload.roundId === pk.match.roundId)) {
          applyRemotePkWave(payload);
        }
      });

      on("broadcast", { event: "pk-hit" }, ({ payload }) => {
        if (!payload || payload.clientId === pk.clientId || payload.roomCode !== pk.roomCode) return;
        if (payload.clientId !== pk.opponent?.clientId) return;
        if (pk.match.active && (!pk.match.roundId || payload.roundId === pk.match.roundId)) {
          applyRemotePkHit(payload);
        }
      });

      on("broadcast", { event: "pk-resolve" }, ({ payload }) => {
        if (!payload || payload.clientId === pk.clientId || payload.roomCode !== pk.roomCode) return;
        if (payload.clientId !== pk.opponent?.clientId) return;
        if (pk.match.active && (!pk.match.roundId || payload.roundId === pk.match.roundId)) {
          applyPkResolve(payload);
        }
      });

      on("broadcast", { event: "pk-score" }, ({ payload }) => {
        if (!payload || payload.clientId === pk.clientId || payload.roomCode !== pk.roomCode) return;
        if (payload.clientId !== pk.opponent?.clientId) return;
        // A ready guest can recover a missed pk-start from the host's first score heartbeat (only before active).
        if (!pk.match.active && !game.running && pk.ready && pk.role === "player2" && payload.roundId &&
            payload.roundId !== pk.match.roundId && payload.roundId !== pk.lastRoundId && Number.isSafeInteger(payload.matchSeed)) {
          startPkMatch({
            roundId: payload.roundId,
            duration: payload.dur || pkConfig.duration,
            players: pkPlayers(),
            matchSeed: payload.matchSeed,
            waveIndex: payload.waveIndex || 1,
            waveSeed: payload.waveSeed,
            waveFrenzy: Boolean(payload.waveFrenzy),
          });
        }
        if (pk.match.active && (!pk.match.roundId || payload.roundId === pk.match.roundId)) {
          applyRivalScore(payload);
        }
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
          ui.showToast("Opponent left the match", "");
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
            fail("Could not join room. Try again or play vs Bot.");
            return;
          }
          if (channel !== pk.channel) return;
          clearConnectTimer();
          pk.connected = true;
          if (!reconnecting) {
            pk.ready = false;
            ui.setReadyButtonLabel(false);
            ui.setPkStatus("Waiting for opponent...");
            ui.openLobby?.();
          }
          syncPresenceMembers();
          sendLobbyState(true);
          ui.renderOpponent();
        } else if (status === "TIMED_OUT") {
          timedOut();
        } else if (status === "CHANNEL_ERROR" || status === "CLOSED") {
          fail("Connection lost. Try again or play vs Bot.");
        }
      }, 2 * pkConfig.connectTimeoutMs);
    }

    function togglePkReady() {
      if (!pk.connected) {
        ui.setPkStatus("Join a room before readying up.");
        return;
      }
      if (game.running) return;
      ui.setMode("pk", { keepResultOverlay: false });
      pk.ready = !pk.ready;
      ui.setReadyButtonLabel(pk.ready);
      if (!pk.ready) {
        cancelPkCountdown("Ready canceled.", true);
      } else {
        updateLobbyPrompt();
      }
      sendLobbyState(true);
      maybeStartHostCountdown();
    }

    function readyForRematch() {
      if (pk.botDifficulty) return challengeBot(pk.botDifficulty);
      if (!pk.connected) {
        ui.setPkStatus("Join a room to play again.");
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
      applyRemotePkHit,
      applyRemotePkWave,
      applyPkResolve,
      applyRivalScore,
      quitPkMatch,
      cancelPkCountdown,
      challengeBot,
    };
  }

  return {
    normalizeRoomCode,
    roomFromSearch,
    resolveRoleFromIds,
    resolveShooterRole,
    computePkWinner,
    createSeededRandom,
    mixSeed,
    createWaveBirds,
    stepPkBird,
    validateScorePacket,
    sanitizeOpponentState,
    createPkMode,
  };
});
