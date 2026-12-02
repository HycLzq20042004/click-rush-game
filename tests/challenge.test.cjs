const test = require("node:test");
const assert = require("node:assert/strict");
const { cleanName, encode, decode, fromSearch, shareUrl, recorder, scoreAt } = require("../js/challenge");
const { createInitialState } = require("../js/state");
const { roomFromSearch } = require("../js/modes/pk");
const { healthRequest, keepalive } = require("../scripts/supabase-keepalive.cjs");
const config = require("../js/config");
const data = { v: 1, mode: "hunting", difficulty: "hard", name: "春燕🐦", seconds: 10, score: 40, curve: [0, 20, 16, 40] };

test("UTF-8 challenge links round-trip with bounded nicknames and a single URL parameter", () => {
  const token = encode(data);
  assert.match(token, /^[A-Za-z0-9_-]+$/);
  assert.deepEqual(fromSearch("?challenge=" + token), data);
  assert.equal(cleanName(" \u0000 <燕> "), "燕");
  assert.equal(cleanName("🐦".repeat(17)), "🐦".repeat(16));
  const link = new URL(shareUrl(data, new URL("file:///game/index.html?room=old#foo")));
  assert.equal(link.protocol, "https:");
  assert.deepEqual([...link.searchParams.keys()], ["challenge"]);
  assert.deepEqual(decode(link.searchParams.get("challenge")), data);
});

test("corruption, noncanonical JSON, invalid scores, bounds and pollution keys are rejected", () => {
  const token = encode(data);
  const valid = JSON.parse(Buffer.from(token, "base64url").toString());
  const pack = value => Buffer.from(value).toString("base64url");
  for (const patch of [{ v: 9 }, { mode: "farm" }, { difficulty: "wild" }, { score: -1 }, { score: Infinity },
    { score: NaN }, { score: 10000001 }, { seconds: 0 }, { seconds: 91 }, { curve: [1, 20, 16, 40] },
    { curve: [0, 40] }, { curve: [0, -1, 2, 40] }, { curve: [0, 1, 2, 41] }, { name: "<img>" },
    { name: "x".repeat(17) }, { check: "bad" }, { extra: 0 }]) {
    assert.throws(() => decode(pack(JSON.stringify({ ...valid, ...patch }))));
  }
  for (const key of ["__proto__", "prototype", "constructor"]) {
    assert.throws(() => decode(pack(JSON.stringify(valid).replace('"curve":[0', '"curve":[{"' + key + '":{}},0'))));
    assert.equal(roomFromSearch("?room=abc&" + key + "=1"), "");
  }
  assert.throws(() => decode(pack(JSON.stringify(valid).replace('"score":40,', ""))));
  assert.throws(() => decode(pack(JSON.stringify(valid).replace('"v":1', '"v":2,"v":1'))));
  for (const query of ["?challenge=bad!", "?challenge=", "?challenge=" + token + "=", "?challenge=" + token + "&challenge=" + token,
    "?challenge=" + token + "&room=PK", "?challenge=" + "A".repeat(1800)]) assert.throws(() => fromSearch(query));
});

test("four-second snapshots preserve falling scores and interpolate the shortened final segment", () => {
  const run = recorder("hunting", "hard");
  run.tick(4, 20); run.tick(4, 16); run.tick(2, 40);
  assert.deepEqual(run.finish(data.name, 40), data);
  assert.deepEqual([-1, 2, 4, 6, 9, 10, 12].map(t => scoreAt(data, t)), [0, 10, 20, 18, 28, 40, 40]);
  const zero = recorder("pk", "standard");
  zero.tick(4, -3);
  assert.deepEqual(zero.finish("Player", -3).curve, [0, 0]);
});

test("Ghost hunting and PK consume no farm buffs, including when a supply is selected", () => {
  for (const mode of ["hunting", "pk"]) {
    const state = createInitialState();
    Object.assign(state.game, { activeMode: mode, ghost: data, selectedBuff: "golden_carrot", shield: true, fastReloadLeft: 15 });
    state.equipRunBuff({ consumeItem() { assert.fail("Ghost consumed a crop"); } });
    assert.equal(state.game.shield, false);
    assert.equal(state.game.fastReloadLeft, 0);
    assert.equal(state.game.selectedBuff, "golden_carrot");
  }
});

test("keepalive reads the public config, performs one bounded GET and reports failures", async () => {
  const { url, options } = healthRequest();
  assert.equal(url.href, config.defaultSupabaseConfig.url + "/auth/v1/health");
  assert.equal(options.headers.apikey, config.defaultSupabaseConfig.publishableKey);
  for (const key of ["service_role", "sb_secret_test", "eyJhbGciOiJIUzI1NiJ9"]) {
    assert.throws(() => healthRequest({ ...config.defaultSupabaseConfig, publishableKey: key }));
  }
  assert.throws(() => healthRequest({ ...config.defaultSupabaseConfig, url: "https://localhost/path" }));
  let calls = 0;
  await keepalive(undefined, async (endpoint, init) => {
    calls++;
    assert.equal(endpoint.href, url.href);
    assert.equal(init.method, "GET");
    assert.equal(init.redirect, "error");
    assert.ok(init.signal instanceof AbortSignal);
    return new Response(null, { status: 200 });
  });
  assert.equal(calls, 1);
  await assert.rejects(keepalive(undefined, async () => new Response(null, { status: 503 })), /HTTP 503/);
  await assert.rejects(keepalive(undefined, async () => { throw new DOMException("Timed out", "TimeoutError"); }), /TimeoutError/);
});
