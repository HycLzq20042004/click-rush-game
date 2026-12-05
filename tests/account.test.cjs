const test = require("node:test");
const assert = require("node:assert/strict");
const { username, validCloud, canMerge } = require("../js/account");
const { createStorageAdapter } = require("../js/storage");
test("player names normalize identically for sign-in and friend lookup", () => {
  assert.equal(username("  Robin_72 "), "robin_72");
  for (const bad of ["x", "a.b", "x".repeat(21), "a@b", "a b"]) assert.equal(username(bad), "");
});
test("cloud envelopes validate before import and only empty accounts can adopt guest progress", () => {
  const store = createStorageAdapter();
  store.saveCoins(21);
  const code = store.exportSave();
  const payload = { version: 1, starter: true, code };
  assert.ok(validCloud(payload, store) && canMerge(payload, store));
  assert.equal(canMerge({ ...payload, starter: false }, store), false);
  assert.equal(validCloud({ ...payload, code: "invalid" }, store), false);
  store.selectPlayer("player-a"); assert.equal(store.getCoins(), 0);
  assert.ok(store.importSave(code).ok); store.addCoins(8);
  store.selectPlayer("player-b"); assert.equal(store.getCoins(), 0);
  store.selectPlayer(""); assert.equal(store.getCoins(), 21);
  store.selectPlayer("player-a"); assert.equal(store.getCoins(), 29);
});
