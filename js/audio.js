(function (root) {
  const BR = root.BirdRush;
  const shots = [
    // Start and end pitch, noise filter, duration, oscillator.
    [340, 115, 900, .055, "sine"],
    [220, 70, 2300, .065, "triangle"],
    [135, 42, 1350, .13, "triangle"],
    [310, 58, 3600, .075, "sawtooth"],
    [270, 65, 2800, .048, "triangle"],
  ];
  const cues = {
    miss: [180, 105, .06], boss: [440, 660, .16], start: [330, 495, .1],
    plant: [190, 115, .07], water: [520, 730, .07], harvest: [390, 650, .13],
    empty: [150, 100, .025], reload: [300, 175, .04], hazard: [155, 75, .16],
    coin: [920, 1250, .09], paper: [340, 220, .027],
  };

  function createAudioController(state, weaponTier) {
    let ctx, noiseBuffer, unlocked = false, disposed = false;
    const tracks = new Map();
    const jingles = new Map();
    let activeJingle = null;
    let current = null, fade = 0, lastFrame = 0;
    let mixStarted = 0, musicLevel = 0, effectsBus, effectsLevel = -1;
    function voice(source, duration, level, delay, filter) {
      const at = ctx.currentTime + delay;
      const envelope = ctx.createGain();
      envelope.gain.setValueAtTime(.0001, at);
      envelope.gain.exponentialRampToValueAtTime(Math.max(.0002, level), at + .003);
      envelope.gain.exponentialRampToValueAtTime(.0001, at + duration);
      if (filter) { source.connect(filter); filter.connect(envelope); }
      else source.connect(envelope);
      envelope.connect(effectsBus);
      source.onended = () => { source.disconnect(); filter?.disconnect(); envelope.disconnect(); };
      source.start(at);
      source.stop(at + duration);
    }
    function tone(from, to, duration, shape = "sine", delay = 0, level = .045) {
      const oscillator = ctx.createOscillator();
      oscillator.type = shape;
      oscillator.frequency.setValueAtTime(from, ctx.currentTime + delay);
      oscillator.frequency.exponentialRampToValueAtTime(to, ctx.currentTime + delay + duration);
      voice(oscillator, duration, level, delay);
    }
    function noise(hz, duration, delay = 0) {
      if (!noiseBuffer) {
        noiseBuffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * .2), ctx.sampleRate);
        const data = noiseBuffer.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      }
      const source = ctx.createBufferSource();
      source.buffer = noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(hz, ctx.currentTime + delay);
      filter.frequency.exponentialRampToValueAtTime(300, ctx.currentTime + delay + duration);
      voice(source, duration, .095, delay, filter);
    }
    function playSound(type, combo = 1) {
      if (!ctx || ctx.state !== "running" || state.muted || !state.sfxVolume || !state.hitSoundEnabled) return;
      if (type === "shot") {
        const tier = weaponTier();
        const [from, to, hz, duration, shape] = shots[tier];
        tone(from, to, duration, shape);
        noise(hz, duration);
        if (tier === 4) noise(hz * .8, duration, .043);
      } else if (type === "bark") {
        tone(345, 145, .11, "triangle");
        noise(1100, .065);
        tone(300, 130, .085, "triangle", .14);
      } else if (type === "hit") {
        const pitch = 260 * 2 ** (Math.min(12, Math.max(0, combo - 1)) / 12);
        noise(840, .04);
        tone(pitch, pitch * .8, .075);
        if (combo > 1) tone(pitch * 1.5, pitch * 1.4, .09, "sine", .017, .025);
      } else if (["golden", "achievement", "rush"].includes(type)) {
        const notes = type === "rush" ? [220, 277, 330, 440] : type === "golden" ? [880, 1320, 1760] : [440, 554, 660, 880];
        notes.forEach((n, i) => tone(n, n * .998, .23, type === "rush" ? "triangle" : "sine", i * .045));
      } else if (cues[type]) {
        tone(...cues[type]);
        if (["reload", "empty", "plant", "paper", "water"].includes(type)) noise(type === "water" ? 2000 : 1100, .035);
        if (type === "reload") noise(1900, .035, .085);
        if (type === "harvest") tone(790, 860, .12, "sine", .078);
      }
    }

    function silence() {
      cancelAnimationFrame(fade);
      fade = 0; current = null; musicLevel = 0;
      tracks.forEach(track => { track.weight = 0; });
      tracks.forEach(track => { track.media.pause(); track.media.volume = 0; });
    }
    function stopJingle() {
      if (!activeJingle) return;
      activeJingle.pause();
      activeJingle = null;
    }
    function syncJingle() {
      if (!activeJingle) return;
      if (state.running || state.muted || !state.sfxVolume || !state.hitSoundEnabled) {
        stopJingle();
      } else if (document.hidden) {
        activeJingle.pause();
      } else {
        activeJingle.volume = state.sfxVolume;
        if (activeJingle.paused) activeJingle.play().catch(() => {});
      }
    }
    function resultPhrase(win) {
      if (document.hidden || state.muted || !state.hitSoundEnabled || !state.sfxVolume || ctx?.state !== "running") return;
      const notes = win ? [392, 494, 587, 784] : [392, 349, 294, 262];
      notes.forEach((hz, index) => tone(hz, hz, index === 3 ? .48 : .18, "sine", index * .13));
    }
    function playResult(win) {
      stopJingle();
      if (!unlocked || disposed || state.muted || !state.sfxVolume || !state.hitSoundEnabled || document.hidden) return;
      const slot = jingles.get(win ? "win" : "lose");
      if (!slot?.ready) return resultPhrase(win);
      const media = slot.media;
      activeJingle = media;
      media.currentTime = 0;
      media.volume = state.sfxVolume;
      media.play().catch(() => {
        if (activeJingle !== media) return;
        stopJingle();
        resultPhrase(win);
      });
    }
    function sync() {
      if (!unlocked || disposed) return;
      const level = state.muted || !state.hitSoundEnabled || document.hidden ? 0 : state.sfxVolume;
      if (effectsBus && effectsLevel !== level) {
        effectsLevel = level;
        effectsBus.gain.setTargetAtTime(level, ctx.currentTime, .012);
      }
      syncJingle();
      if (document.hidden || state.paused || state.muted || !state.musicEnabled) {
        if (current || fade) silence();
        return;
      }
      const hunting = state.running && state.activeMode !== "farm";
      let key = hunting ? "hunting" : "menu";
      if (hunting && (state.activeMode === "pk" || state.ghost) && tracks.get("pk")?.ready) key = "pk";
      const rush = hunting && state.rushLeft > 0;
      if (rush && tracks.get("rush")?.ready) key = "rush";
      const track = tracks.get(key);
      const next = track?.ready ? track.media : null;
      const rate = rush && key !== "rush" ? 1.06 : 1;
      if (next && next.playbackRate !== rate) next.playbackRate = rate;
      if (current !== next) {
        current = next;
        mixStarted = performance.now();
        tracks.forEach(t => { t.startWeight = t.weight; });
        if (next?.paused) next.play().catch(error => {
          if (current !== next || error.name === "AbortError") return;
          track.ready = false;
          sync();
        });
      } else if (musicLevel === state.bgmVolume || fade) return;
      if (!fade) {
        lastFrame = performance.now();
        fade = requestAnimationFrame(mixFrame);
      }
    }

    function mixFrame(now) {
      const target = state.bgmVolume;
      const factor = 1 - Math.exp(-Math.max(0, now - lastFrame) / 24);
      lastFrame = now;
      musicLevel += (target - musicLevel) * factor;
      if (Math.abs(target - musicLevel) < .001) musicLevel = target;
      const progress = Math.min(1, Math.max(0, (now - mixStarted) / 400));
      for (const track of tracks.values()) {
        const end = track.media === current ? 1 : 0;
        track.weight = progress === 1 ? end : track.startWeight + (end - track.startWeight) * progress;
        track.media.volume = Math.max(0, Math.min(1, musicLevel * track.weight));
        if (progress === 1 && !end && !track.media.paused) track.media.pause();
      }
      fade = progress < 1 || musicLevel !== target ? requestAnimationFrame(mixFrame) : 0;
    }
    function unlock() {
      if (disposed) return;
      if (!ctx) {
        const Constructor = root.AudioContext || root.webkitAudioContext;
        if (Constructor) try { ctx = new Constructor(); } catch { /* Device unavailable. */ }
      }
      if (ctx && !effectsBus) {
        effectsBus = ctx.createGain();
        effectsLevel = state.muted || !state.hitSoundEnabled ? 0 : state.sfxVolume;
        effectsBus.gain.value = effectsLevel;
        effectsBus.connect(ctx.destination);
      }
      if (ctx?.state === "suspended") ctx.resume().catch(() => {});
      if (unlocked) return;
      unlocked = true;
      for (const key of ["menu", "hunting", "rush", "pk", "win", "lose"]) {
        const media = new Audio();
        const track = { media, ready: false, weight: 0, startWeight: 0 };
        const jingle = key === "win" || key === "lose";
        (jingle ? jingles : tracks).set(key, track);
        media.preload = "metadata";
        media.loop = !jingle;
        media.volume = 0;
        media.onended = () => { if (activeJingle === media) activeJingle = null; };
        media.onloadedmetadata = () => { track.ready = media.duration > .25; sync(); };
        media.onerror = () => {
          track.ready = false;
          if (activeJingle === media) {
            stopJingle();
            resultPhrase(key === "win");
          }
          sync();
        };
        media.src = "assets/audio/" + (jingle ? "jingle-" : "bgm-") + key + ".mp3";
      }
      sync();
    }
    function dispose() {
      disposed = true;
      silence();
      stopJingle();
      for (const pool of [tracks, jingles]) {
        pool.forEach(({media}) => {
          media.onloadedmetadata = media.onerror = media.onended = null;
          media.removeAttribute("src");
          media.load();
        });
        pool.clear();
      }
      ctx?.close().catch(() => {});
    }
    return { playSound, playResult, unlock, sync, startMusic: sync, stopMusic: () => queueMicrotask(sync), handleVisibilityChange: sync, dispose };
  }

  BR.createAudioController = createAudioController;
})(globalThis);
