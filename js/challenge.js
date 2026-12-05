(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.BirdRush = root.BirdRush || {};
  root.BirdRush.challenge = api;
})(globalThis, function () {
  const interval = 4;
  const maxSeconds = 180;
  const maxToken = 1024;
  const maxSearch = 1800;
  const pagesUrl = "https://hyclzq20042004.github.io/click-rush-game/";
  const fields = ["v", "mode", "difficulty", "name", "seconds", "score", "curve"];
  const bounded = (n, max) => Number.isSafeInteger(n) && n >= 0 && n <= max;

  function cleanName(value) {
    const clean = String(value || "").normalize("NFC").replace(/[\p{Cc}\p{Cf}\p{Cs}<>]/gu, "").trim();
    return Array.from(clean).slice(0, 16).join("").trim() || "Player";
  }

  function validate(data) {
    if (!data || typeof data !== "object" || Object.keys(data).length !== fields.length ||
        !fields.every(key => Object.hasOwn(data, key)) || data.v !== 1 ||
        !["hunting", "pk"].includes(data.mode) ||
        !(data.mode === "pk" ? data.difficulty === "standard" : (["easy", "normal", "hard"].includes(data.difficulty) || /^stage-[1-5]$/.test(data.difficulty))) ||
        typeof data.name !== "string" || data.name !== cleanName(data.name) ||
        !bounded(data.seconds, maxSeconds) || data.seconds < 1 || !bounded(data.score, 10000000) ||
        !Array.isArray(data.curve) || data.curve.length !== Math.ceil(data.seconds / interval) + 1 ||
        data.curve[0] !== 0 || data.curve.at(-1) !== data.score ||
        !data.curve.every(score => bounded(score, 10000000))) throw new Error("Invalid challenge");
    return data;
  }

  function checksum(bytes) {
    let hash = 2166136261;
    for (const byte of bytes) hash = Math.imul(hash ^ byte, 16777619);
    return (hash >>> 0).toString(16).padStart(8, "0");
  }

  function encode(data) {
    validate(data);
    const bytes = new TextEncoder().encode(JSON.stringify(fields.map(key => data[key])));
    const envelope = JSON.stringify({ ...Object.fromEntries(fields.map(key => [key, data[key]])), check: checksum(bytes) });
    return btoa(String.fromCharCode(...new TextEncoder().encode(envelope)))
      .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function decode(token) {
    if (typeof token !== "string" || token.length > maxToken || !/^[a-zA-Z0-9_-]+$/.test(token)) throw new Error("Invalid challenge");
    const bytes = Uint8Array.from(atob(token.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
    const data = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes), (key, value) => {
      if (["__proto__", "constructor", "prototype"].includes(key)) throw new Error("Invalid challenge");
      return value;
    });
    delete data.check;
    // Canonical re-encoding checks the checksum, duplicate keys and noncanonical encodings.
    if (encode(data) !== token) throw new Error("Invalid challenge");
    return data;
  }

  function fromSearch(search) {
    if (search.length > maxSearch) throw new Error("Link too long");
    const params = new URLSearchParams(search);
    const values = params.getAll("challenge");
    if (!values.length) return null;
    if (values.length !== 1 || ["room", "__proto__", "constructor", "prototype"].some(key => params.has(key))) {
      throw new Error("Ambiguous challenge");
    }
    return decode(values[0]);
  }

  function shareUrl(data, location, version) {
    const url = new URL(location.protocol === "file:" ? pagesUrl : location.href);
    url.search = "";
    url.hash = "";
    const token = encode(data);
    url.searchParams.set("challenge", token);
    if (version) url.searchParams.set("v", version);
    if (url.href.length > 2048) return pagesUrl + "?challenge=" + token;
    return url.href;
  }

  function scoreAt(data, elapsed) {
    if (elapsed >= data.seconds) return data.score;
    const time = Math.max(0, elapsed);
    const i = Math.floor(time / interval);
    const start = i * interval;
    const fraction = (time - start) / Math.min(interval, data.seconds - start);
    return Math.round(data.curve[i] + fraction * (data.curve[i + 1] - data.curve[i]));
  }

  function recorder(mode, difficulty) {
    const points = [0];
    let elapsed = 0;
    return {
      tick(dt, score) {
        elapsed = Math.min(maxSeconds, elapsed + dt);
        while (points.length * interval <= elapsed) points.push(Math.max(0, score));
        return elapsed;
      },
      finish(name, finalScore) {
        const seconds = Math.max(1, Math.ceil(elapsed - 1e-7));
        const score = Math.max(0, finalScore);
        const curve = points.slice(0, Math.ceil(seconds / interval));
        return validate({ v: 1, mode, difficulty, name: cleanName(name), seconds, score, curve: [...curve, score] });
      },
    };
  }

  return { cleanName, encode, decode, fromSearch, shareUrl, scoreAt, recorder };
});
