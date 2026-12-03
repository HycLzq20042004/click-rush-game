(function (root) {
  root.BirdRush = root.BirdRush || {};

  function createAudioController(state) {
    let audioContext = null;
    let musicTimer = null;
    let musicStep = 0;

    function ensureAudioContext() {
      const AudioCtor = root.AudioContext || root.webkitAudioContext;
      if (!AudioCtor) return null;
      if (!audioContext) {
        try {
          audioContext = new AudioCtor();
        } catch {
          return null;
        }
      }
      if (audioContext.state === "suspended") {
        audioContext.resume().catch(() => {});
      }
      return audioContext;
    }

    function playSound(type, combo = 1) {
      if (state.muted || !state.sfxVolume || !state.hitSoundEnabled) return;
      const ctx = ensureAudioContext();
      if (!ctx) return;

      const settings = {
        hit: { frequency: 520 * 2 ** (Math.min(12, Math.max(0, combo - 1)) / 12), duration: 0.05, gain: 0.045 },
        miss: { frequency: 160, duration: 0.08, gain: 0.035 },
        boss: { frequency: 760, duration: 0.16, gain: 0.055 },
        start: { frequency: 420, duration: 0.1, gain: 0.04 },
        shot: { frequency: 96, duration: 0.055, gain: 0.05 },
        plant: { frequency: 340, duration: 0.06, gain: 0.03 },
        harvest: { frequency: 660, duration: 0.12, gain: 0.045 },
      }[type];
      if (!settings) return;

      try {
        const oscillator = ctx.createOscillator();
        const gainNode = ctx.createGain();
        oscillator.type = "triangle";
        oscillator.frequency.value = settings.frequency;
        gainNode.gain.setValueAtTime(settings.gain * state.sfxVolume, ctx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + settings.duration);
        oscillator.connect(gainNode);
        gainNode.connect(ctx.destination);
        oscillator.start();
        oscillator.stop(ctx.currentTime + settings.duration);
      } catch {
        // ignore audio errors
      }
    }

    function playMusicNote() {
      if (state.muted || !state.bgmVolume || !state.musicEnabled || !state.running || state.paused || (typeof document !== "undefined" && document.hidden)) {
        return;
      }
      const ctx = ensureAudioContext();
      if (!ctx) return;

      const notes = [220, 277, 330, 370, 330, 277];
      const frequency = notes[musicStep % notes.length];
      musicStep += 1;

      try {
        const oscillator = ctx.createOscillator();
        const gainNode = ctx.createGain();
        oscillator.type = "sine";
        oscillator.frequency.value = frequency;
        gainNode.gain.setValueAtTime(0.018 * state.bgmVolume, ctx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.55);
        oscillator.connect(gainNode);
        gainNode.connect(ctx.destination);
        oscillator.start();
        oscillator.stop(ctx.currentTime + 0.58);
      } catch {
        // ignore audio errors
      }
    }

    function startMusic() {
      if (musicTimer || !state.musicEnabled) return;
      playMusicNote();
      musicTimer = setInterval(playMusicNote, 900);
    }

    function stopMusic() {
      clearInterval(musicTimer);
      musicTimer = null;
    }

    function handleVisibilityChange() {
      if (typeof document === "undefined") return;
      if (document.hidden) {
        stopMusic();
      } else if (state.running && !state.paused && state.musicEnabled) {
        startMusic();
      }
    }

    return {
      playSound,
      startMusic,
      stopMusic,
      handleVisibilityChange,
    };
  }

  root.BirdRush.createAudioController = createAudioController;
})(typeof globalThis !== "undefined" ? globalThis : window);
