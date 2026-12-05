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

test("furniture respects the wall, fixed architecture, other pieces, ownership and save transfers", () => {
  const config = require("../js/config");
  const rug = config.furniture.find(f=>f.id==="hearth-rug"), fern=config.furniture.find(f=>f.id==="fern");
  const placed=[{id:rug.id,x:4,y:6}];
  assert.ok(config.fitsFurniture(rug,4,6,[]));
  for(const [x,y] of [[1,0],[9,6],[0,8],[-1,5],[8,4]])assert.equal(config.fitsFurniture(rug,x,y,[]),false);
  assert.equal(config.fitsFurniture(fern,5,6,placed),false);
  const store=createStorageAdapter();store.saveCoins(8);
  assert.ok(store.buyFurniture(rug.id));assert.equal(store.getCoins(),3);assert.equal(store.buyFurniture(rug.id),false);
  assert.equal(store.saveLayout([{id:fern.id,x:5,y:6}]),false);assert.ok(store.saveLayout(placed));
  const other=createStorageAdapter();assert.ok(other.importSave(store.exportSave()).ok);assert.deepEqual(other.cottage(),store.cottage());
});
test("only the recipient can answer a pending request and both sides see accepted friendships", () => {
  const {relationship} = require("../js/friends");
  const row = {requester_id:"a",addressee_id:"b",status:"pending"};
  assert.equal(relationship(row,"a"),"outgoing"); assert.equal(relationship(row,"b"),"incoming");
  assert.equal(relationship(row,"c"),"");
  for (const id of ["a","b"]) assert.equal(relationship({...row,status:"accepted"},id),"friend");
  assert.equal(relationship({...row,status:"declined"},"b"),"");
});

test("farm clocks ripen across a closed session and theft counters stay with the same harvest",()=>{
  const cfg=require("../js/config"),store=createStorageAdapter(),field=store.loadField();
  const crop=cfg.fieldPlot(3,"carrot",Date.now()-600001);
  field.plots[3]=crop;store.saveField(field);
  assert.equal(store.loadField().plots[3].status,"ripe");
  const remote={...crop,stolenCount:2,stolenBy:["a","b"]};
  const merged=cfg.mergeThefts({...crop,stolenBy:["a"],stolenCount:1},remote);
  assert.deepEqual(merged.stolenBy,["a","b"]);assert.equal(merged.baseYield-merged.stolenCount,2);
  assert.equal(cfg.mergeThefts(crop,{...remote,harvestId:"other"}),crop);
  const messages=require("../js/friends").pickMessage;
  for(const code of ["not_ripe","already_stolen","nothing_left","not_friends"])assert.doesNotMatch(messages(code),/_|empty/);
});
