const test = require("node:test");
const assert = require("node:assert/strict");
const { withBrowser, fileUrl, stageClick } = require("../scripts/browser.cjs");

async function openOutings(page) {
  if (await page.locator("[data-go-out]").isVisible()) await page.click("[data-go-out]");
}

function browserTest(name, fn, options = {}) {
  test(name, () => withBrowser(async (browser, url) => {
    const context = await browser.newContext(options);
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", err => errors.push(err.message));
    page.on("console", msg => { if (msg.type() === "error") errors.push(msg.text()); });
    const mediaResponses = new WeakSet();
    page.on("response", res => {
      if (res.request().resourceType() === "media" && res.ok()) mediaResponses.add(res.request());
    });
    page.on("requestfailed", req => {
      const failure = req.failure().errorText;
      // Chromium cancels successful byte ranges after reading the requested metadata.
      if (failure === "net::ERR_ABORTED" && mediaResponses.has(req)) return;
      errors.push(req.url() + " " + failure);
    });
    await fn(page, url);
    assert.deepEqual(errors, []);
  }));
}

browserTest("HTTP canvas, shot, reload, pause, farm and pure-player settings", async (page, url) => {
  await page.goto(url);
  await page.click("#tutorialCloseButton");
  assert.ok(await page.locator("#game").evaluate(canvas => {
    const pixels = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height);
    return canvas.width > 300 && canvas.height > 200 && new Set(new Uint32Array(pixels.data.buffer)).size > 32;
  }));
  await openOutings(page);
  await page.click("#startButton");
  await stageClick(page, 360, 190);
  assert.equal(await page.evaluate(() => BirdRush.debug.stateApi.game.ammo), 1);
  await page.keyboard.press("r");
  assert.ok(await page.evaluate(() => BirdRush.debug.stateApi.game.reloading));
  await page.keyboard.press("p");
  assert.equal(await page.textContent("#pauseButton"), "Resume");
  await page.keyboard.press("p");
  assert.equal(await page.textContent("#pauseButton"), "Pause");
  await page.click("#quitButton");
  await page.locator("[data-result-menu]:visible, #backToMenuButton:visible").first().click();
  await openOutings(page);
  await page.click('[data-mode="farm"]');
  await stageClick(page, 202, 293);
  assert.ok(await page.evaluate(() => BirdRush.debug.stateApi.farm.plots[0].crop));
  await page.click("#quitButton");
  await page.click("#openSettingsButton");
  assert.ok(await page.locator("[data-setting='screenShake']").isVisible());
  await page.click("[data-save-fold] summary");
  assert.ok(await page.locator("[data-save-code]").isVisible());
  assert.equal(await page.locator("[data-pk-url], [data-pk-key], .pk-server-settings").count(), 0);
});

browserTest("screen shake respects Settings across reloads and the device's reduced motion preference", async (page, url) => {
  await page.goto(url);
  await page.click("#tutorialCloseButton");
  await page.click("#openSettingsButton");
  const toggle = page.locator('[data-setting="screenShake"]');
  await toggle.uncheck();
  await page.reload();
  await openOutings(page);
  await page.click("#openSettingsButton");
  assert.equal(await toggle.isChecked(), false);

  // Compare the same still scene before and after applying shot recoil.
  const cameraMoves = () => page.evaluate(() => {
    const { modes, stateApi } = BirdRush.debug;
    modes.cottage.playing();
    const canvas = document.getElementById("game");
    stateApi.game.shake = 0;
    modes.renderer.draw();
    const still = canvas.toDataURL();
    stateApi.game.shake = 10;
    for (let i = 0; i < 3; i++) {
      modes.renderer.draw();
      if (canvas.toDataURL() !== still) return true;
    }
    return false;
  });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  assert.equal(await cameraMoves(), false);
  await toggle.check();
  assert.equal(await cameraMoves(), true);
  await page.emulateMedia({ reducedMotion: "reduce" });
  assert.equal(await cameraMoves(), false);
});

browserTest("file URL loads classic scripts and starts a hunt", async page => {
  await page.goto(fileUrl);
  await page.click("#tutorialCloseButton");
  await openOutings(page);
  await page.click("#startButton");
  assert.equal(await page.evaluate(() => BirdRush.debug.stateApi.game.activeMode), "hunting");
});

browserTest("touch controls, portrait and landscape logical coordinates", async (page, url) => {
  await page.goto(url);
  await page.tap("#tutorialCloseButton");
  assert.equal(await page.locator("#touchReload").isVisible(), false);
  await openOutings(page);
  await page.tap("#startButton");
  for (const [width, height] of [[390, 844], [844, 390]]) {
    await page.setViewportSize({ width, height });
    const canvas = page.locator("#game");
    await canvas.scrollIntoViewIfNeeded();
    const box = await canvas.boundingBox();
    const scale = Math.min(box.width/720,box.height/480);
    await page.touchscreen.tap(box.x+box.width/2-180*scale,box.y+box.height/2-80*scale);
    const aim = await page.evaluate(() => BirdRush.debug.stateApi.game.crosshair);
    assert.ok(Math.abs(aim.x - 180) < 3 && Math.abs(aim.y - 160) < 3);
    await page.tap("#touchReload");
    assert.ok(await page.evaluate(() => BirdRush.debug.stateApi.game.reloading));
    await page.tap("#touchPause");
    assert.equal(await page.textContent("#pauseButton"), "Resume");
    await page.tap("#touchPause");
    await page.waitForFunction(() => !BirdRush.debug.stateApi.game.reloading);
  }
}, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3 });

browserTest("invite prefill, offline Bot countdown, full match and rematch", async (page, url) => {
  await page.context().setOffline(true);
  await page.goto(fileUrl + "?room=sky-7");
  await page.click("#tutorialCloseButton");
  assert.equal(await page.inputValue("#pkRoomInput"), "SKY-7");
  assert.equal(await page.evaluate(() => BirdRush.debug.stateApi.game.selectedMode), "pk");
  await page.clock.install();
  await page.click('[data-bot-entry]');
  await page.click('[data-bot="easy"]');
  await page.clock.runFor(3500);
  assert.equal(await page.textContent("#pkPlayerTwoName"), "Bot (easy)");
  await page.clock.runFor(62000);
  assert.ok(await page.locator("#restartPkButton").isVisible());
  assert.ok(Number(await page.textContent("#pkPlayerTwoScore")) > 0);
  await page.click("#challengeResult summary");
  await page.click("#shareChallenge");
  const shared = new URL(await page.inputValue("#challengeFallback"));
  const recorded = require("../js/challenge").fromSearch(shared.search);
  assert.equal(recorded.mode, "pk");
  assert.equal(recorded.seconds, 60);
  assert.equal(recorded.score, Number(await page.textContent("#pkPlayerOneScore")));
  await page.click("#restartPkButton");
  await page.clock.runFor(3100);
  assert.equal(await page.evaluate(() => BirdRush.debug.stateApi.pk.match.phase), "playing");
});

browserTest("save transfer UI rejects corruption and restores an exported player", async (page, url) => {
  await page.goto(url);
  await page.click("#tutorialCloseButton");
  await page.click("#openSettingsButton");
  await page.click("#menuCloseButton"); await page.click("#openBagButton");
  await page.fill("#playerNameInput", "燕子");await page.locator("#playerNameInput").blur();
  await page.click("#menuCloseButton");await page.click("#openSettingsButton");await page.click("[data-save-fold] summary");
  await page.click("[data-export-save]");
  const code = await page.inputValue("[data-save-code]");
  assert.ok(code.length > 50);
  await page.click("#menuCloseButton");
  await page.click("#openSettingsButton");
  await page.click("#menuCloseButton"); await page.click("#openBagButton");
  await page.fill("#playerNameInput", "Changed");await page.locator("#playerNameInput").blur();
  await page.click("#menuCloseButton");await page.click("#openSettingsButton");await page.click("[data-save-fold] summary");
  page.on("dialog", dialog => dialog.accept());
  await page.fill("[data-save-code]", "bad");
  await page.click("[data-import-save]");
  assert.match(await page.textContent("#achievementToast"), /invalid/i);
  assert.equal(await page.inputValue("#playerNameInput"), "Changed");
  await page.fill("[data-save-code]", code);
  await page.click("[data-import-save]");
  assert.equal(await page.inputValue("#playerNameInput"), "燕子");
});

browserTest("select a farm buff, trigger Rush with pointer shots, inspect career badges", async (page, url) => {
  await page.goto(url);
  await page.click("#tutorialCloseButton");
  // Supply a harvested crop and a stationary target; drive the run through real pointer events.
  await page.evaluate(() => BirdRush.debug.storage.addLootToBag({ golden_carrot: 1 }));
  await page.click("#openBagButton");
  await page.selectOption("#buffSelect", "golden_carrot");
  await page.click("#menuCloseButton");
  await openOutings(page);
  await page.click("#startButton");
  assert.equal(await page.evaluate(() => BirdRush.debug.stateApi.game.fastReloadLeft > 0), true);
  await page.evaluate(() => {
    const game = BirdRush.debug.stateApi.game;
    game.birds = [{ ...game.birds[0], x: 300, startY: 170, y: 170, speed: 0, type: "normal", radius: 45, hp: 10, maxHp: 10 }];
  });
  for (let i = 0; i < 9; i++) {
    await page.waitForFunction(() => !BirdRush.debug.stateApi.game.reloading);
    await stageClick(page, 300, 170);
  }
  assert.match(await page.textContent("#powerStatus"), /Rush/);
  await page.click("#quitButton");
  await page.locator("[data-result-menu]:visible, #backToMenuButton:visible").first().click();
  assert.ok(await page.locator("#openAchievementsButton").evaluate(el => el.hasAttribute("data-notice")));
  await page.click("#openAchievementsButton");
  assert.equal(await page.locator("#openAchievementsButton").evaluate(el => el.hasAttribute("data-notice")), false);
  assert.match(await page.textContent(".career-grid"), /Accuracy100%/);
  assert.equal(await page.locator("#menuContent .achievement-item").count(), 16);
  assert.ok(await page.locator("#menuContent .unlocked").filter({ hasText: "Gold Fever" }).isVisible());
});

browserTest("PK timeout offers retry and offline Bot after disconnect without developer settings", async (page, url) => {
  await page.addInitScript(require("./connection-fixture.cjs"));
  await page.goto(url + "/?room=recovery");
  await page.click("#tutorialCloseButton");
  await page.clock.install();
  await page.click("#connectPkButton");
  await page.waitForFunction(() => window.pkTransport.attempts.length === 1);
  await page.clock.fastForward(9100);
  assert.match(await page.textContent("#pkStatus"), /timed out/i);
  assert.ok(await page.isVisible("#pkRecovery"));
  assert.equal(await page.locator("[data-configure-pk]").count(), 0);
  await page.click("[data-retry-pk]");
  await page.waitForFunction(() => window.pkTransport.attempts.length === 2);
  await page.evaluate(() => window.pkTransport.attempts[1].notify("SUBSCRIBED"));
  assert.equal(await page.isVisible("#pkRecovery"), false);
  assert.equal(await page.inputValue("#pkRoomInput"), "RECOVERY");
  await page.evaluate(() => {
    BirdRush.debug.stateApi.pk.opponent = { clientId: "zz-opponent", name: "Guest", ready: true };
  });
  await page.click("#readyPkButton");
  assert.ok(await page.evaluate(() => BirdRush.debug.stateApi.pk.countdownTimerId !== null));
  await page.evaluate(() => window.pkTransport.attempts[1].notify("CLOSED"));
  assert.equal(await page.evaluate(() => BirdRush.debug.stateApi.pk.countdownTimerId), null);
  assert.match(await page.textContent("#pkStatus"), /Connection lost/i);
  assert.equal(await page.evaluate(() => window.pkTransport.removed.length), 2);
  await page.click("[data-practice-pk]");
  await page.clock.runFor(3200);
  assert.equal(await page.textContent("#pkPlayerTwoName"), "Bot (easy)");
  assert.equal(await page.evaluate(() => BirdRush.debug.stateApi.pk.match.phase), "playing");
});

browserTest("finished hunt shares a Ghost race, the recipient chases the score and sends a rematch link", async (sender, url) => {
  await sender.goto(url);
  await sender.click("#tutorialCloseButton");
  await sender.clock.install();
  await openOutings(sender);
  await sender.click("#startButton");
  await sender.evaluate(() => {
    const game = BirdRush.debug.stateApi.game;
    Object.assign(game.birds[0], { x: 300, startY: 160, y: 160, type: "normal", speed: 0, radius: 45, hp: 2 });
  });
  await stageClick(sender, 300, 160);
  await sender.clock.runFor(67000);
  assert.ok(await sender.isVisible("#challengeResult"));
  await sender.click("#challengeResult summary");
  await sender.fill("#challengeName", "晚风🐦");
  await sender.click("#shareChallenge");
  const link = await sender.inputValue("#challengeFallback");
  const protocol = require("../js/challenge.js");
  const race = protocol.fromSearch(new URL(link).search);
  assert.ok(race.score > 0 && race.curve[1] > 0);
  assert.equal(race.name, "晚风🐦");
  const receiver = await sender.context().newPage();
  const errors = [];
  receiver.on("pageerror", e => errors.push(e.message));
  receiver.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
  await receiver.goto(link);
  assert.match(await receiver.textContent("#challengeBrief"), /晚风🐦.*hunting.*Farm buffs disabled/);
  await receiver.clock.install();
  await receiver.click("#acceptChallenge");
  await receiver.clock.runFor(2100);
  const halfway = Number(await receiver.textContent("#pkPlayerTwoScore"));
  assert.ok(halfway > 0 && halfway < race.curve[1]);
  assert.match(await receiver.textContent("#ghostStatus"), /Behind/);
  await receiver.clock.runFor(65000);
  assert.match(await receiver.textContent("#overlayTitle"), /Ghost challenge · Loss/);
  await receiver.fill("#challengeName", "返场");
  await receiver.click("#shareChallenge");
  const reply = protocol.fromSearch(new URL(await receiver.inputValue("#challengeFallback")).search);
  assert.equal(reply.name, "返场");
  assert.equal(reply.score, 0);
  await receiver.click("#replayChallenge");
  assert.ok(await receiver.isVisible("#ghostStatus"));
  assert.deepEqual(errors, []);
});

browserTest("offline file PK Ghost finishes, copies a Pages counter-challenge and rejects a damaged invite", async page => {
  const protocol = require("../js/challenge.js");
  const token = protocol.encode({ v: 1, mode: "pk", difficulty: "standard", name: "Lark",
    seconds: 5, score: 7, curve: [0, 4, 7] });
  await page.context().setOffline(true);
  await page.goto(fileUrl + "?challenge=" + token);
  await page.click("#tutorialCloseButton");
  await page.clock.install();
  await page.click("#acceptChallenge");
  await page.clock.runFor(2000);
  assert.equal(await page.textContent("#pkPlayerTwoName"), "Lark");
  assert.ok(Number(await page.textContent("#pkPlayerTwoScore")) > 0);
  await page.clock.runFor(5200);
  assert.match(await page.textContent("#overlayText"), /You 0 · Lark 7/);
  await page.click("#shareChallenge");
  const link = new URL(await page.inputValue("#challengeFallback"));
  assert.equal(link.origin, "https://hyclzq20042004.github.io");
  assert.equal(protocol.fromSearch(link.search).mode, "pk");
  await page.goto(fileUrl + "?challenge=broken!");
  assert.match(await page.textContent("#achievementToast"), /invalid or damaged/);
  assert.equal(await page.isVisible("#challengeInvite"), false);
});

browserTest("two browser players invite, swap gear in Waiting Lobby, ready, settle and rematch back to lobby", async (host, url) => {
  const context = host.context();
  await context.addInitScript(require("./room-fixture.cjs"));
  await context.addInitScript(() => { window.dropPkStart = true; });
  const guest = await context.newPage();
  const guestErrors = [];
  guest.on("pageerror", error => guestErrors.push(error.message));
  guest.on("console", msg => { if (msg.type() === "error") guestErrors.push(msg.text()); });
  await host.goto(url + "/?room=birds-2");
  await host.click("#tutorialCloseButton");
  await host.evaluate(() => {
    BirdRush.debug.storage.saveOwnedWeaponIds(["starter-2", "mag-4", "dmg-2"]);
  });
  await host.click("#connectPkButton");
  await host.waitForFunction(() => BirdRush.debug.stateApi.pk.connected);
  assert.equal(await host.isVisible("#pkWaitingLobby"), true);
  assert.equal(await host.textContent("#pkRivalName"), "Waiting for opponent...");
  await host.click("#inviteButton");
  const invite = await host.inputValue("#inviteFallback");
  assert.equal(new URL(invite).searchParams.get("room"), "BIRDS-2");
  await guest.goto(invite);
  await guest.click("#connectPkButton");
  for (const page of [host, guest]) {
    await page.waitForFunction(() => BirdRush.debug.stateApi.pk.opponent);
    assert.equal(await page.isVisible("#pkWaitingLobby"), true);
  }

  // Host switches weapon inside the Waiting Lobby and Guest sees the new weapon live.
  await host.click("#lobbyGearButton");
  assert.equal(await host.isVisible("#pkLobbyWeaponDrawer"), true);
  await host.click('[data-lobby-equip="dmg-2"]');
  assert.equal(await host.textContent("#pkSelfWeaponName"), "Power 2");
  await guest.waitForFunction(() => document.querySelector("#pkRivalWeaponName")?.textContent === "Power 2");
  assert.match(await guest.getAttribute("#pkRivalWeaponArt img", "src"), /dmg-2\.png$/);

  // Opening Appearance from the lobby and closing returns directly to the Waiting Lobby.
  await host.click("#lobbyAppearanceButton");
  await host.click('[data-avatar="ranger"]');
  await host.click("#menuCloseButton");
  assert.equal(await host.isVisible("#pkWaitingLobby"), true);
  await guest.waitForFunction(() => /ranger\.png$/.test(document.querySelector("#pkRivalAvatar img")?.getAttribute("src") || ""));

  // Pressing Ready locks gear controls and notifies the opponent; canceling unlocks again.
  await host.click("#readyPkButton");
  assert.equal(await host.isDisabled("#lobbyGearButton"), true);
  assert.equal(await host.isVisible("#lobbyGearHint"), true);
  assert.equal(await host.textContent("#pkSelfBadge"), "Ready");
  await guest.waitForFunction(() => document.querySelector("#pkRivalBadge")?.textContent === "Ready");
  await host.click("#readyPkButton");
  assert.equal(await host.isDisabled("#lobbyGearButton"), false);
  await guest.waitForFunction(() => document.querySelector("#pkRivalBadge")?.textContent === "Not Ready");

  // Both click Ready to trigger countdown and launch the live PK match with shared matchSeed.
  for (const page of [host, guest]) await page.click("#readyPkButton");
  for (const page of [host, guest]) await page.waitForFunction(() => BirdRush.debug.stateApi.pk.match.active);
  assert.equal(await host.isVisible("#pkWaitingLobby"), false);
  const hostSeed = await host.evaluate(() => BirdRush.debug.stateApi.pk.match.matchSeed);
  const guestSeed = await guest.evaluate(() => BirdRush.debug.stateApi.pk.match.matchSeed);
  assert.equal(hostSeed, guestSeed, "both devices share the same deterministic matchSeed even when pk-start drops");

  const shooter = await host.evaluate(() => BirdRush.debug.stateApi.pk.role === "player1") ? host : guest;
  const second = shooter === host ? guest : host;

  // Live VS scoreboard is visible on both screens and both share the exact same Wave 1 birdIds.
  for (const page of [shooter, second]) assert.equal(await page.isVisible("#opponentPanel"), true);
  const hostBirdIds = await shooter.evaluate(() => BirdRush.debug.stateApi.pk.match.birds.map((b) => [b.id, b.type]));
  const guestBirdIds = await second.evaluate(() => BirdRush.debug.stateApi.pk.match.birds.map((b) => [b.id, b.type]));
  assert.deepEqual(hostBirdIds, guestBirdIds, "both devices share identical deterministic Wave 1 birdIds and types");

  // Player 1 shoots a shared birdId -> 0 ms local kill; Player 2 removes that exact birdId and sees Player 1's live score!
  const hostTargetId = await shooter.evaluate(() => {
    const bird = BirdRush.debug.stateApi.pk.match.birds.find(b => b.alive && b.type === "normal");
    Object.assign(bird, { x: 310, startY: 210, y: 210, speed: 0 });
    return bird.id;
  });
  await stageClick(shooter, 310, 210);
  assert.equal(await shooter.evaluate(() => BirdRush.debug.stateApi.pk.match.scores.player1), 1);
  await second.waitForFunction((id) => {
    const { pk } = BirdRush.debug.stateApi;
    const b = pk.match.birds.find((item) => item.id === id);
    return b && !b.alive && pk.match.scores.player1 === 1 && document.querySelector("#pkPlayerTwoScore")?.textContent === "1";
  }, hostTargetId);

  // Tampered or stale pk-score packet must never rewind or inflate scores.
  await second.evaluate(() => {
    const { pk } = BirdRush.debug.stateApi;
    const bus = new BroadcastChannel("click-rush-pk-" + pk.roomCode);
    bus.postMessage({ type: "broadcast", event: "pk-score", payload: {
      clientId: pk.opponent.clientId, roomCode: pk.roomCode, roundId: pk.match.roundId,
      seq: 999, s: 999, c: 99, f: 0, n: 1, g: 0, b: 0, t: 55,
    } });
    bus.close();
  });
  await second.waitForTimeout(40);
  assert.equal(await second.evaluate(() => BirdRush.debug.stateApi.pk.match.scores.player1), 1);

  // Player 2 shoots another shared birdId -> 0 ms local kill; Player 1 removes that exact birdId and sees Player 2's live score!
  const guestTargetId = await second.evaluate(() => {
    const bird = BirdRush.debug.stateApi.pk.match.birds.find(b => b.alive && b.type === "normal");
    Object.assign(bird, { x: 310, startY: 210, y: 210, speed: 0 });
    return bird.id;
  });
  assert.notEqual(guestTargetId, hostTargetId);
  await stageClick(second, 310, 210);
  assert.equal(await second.evaluate(() => BirdRush.debug.stateApi.pk.match.scores.player2), 1);
  await shooter.waitForFunction((id) => {
    const { pk } = BirdRush.debug.stateApi;
    const b = pk.match.birds.find((item) => item.id === id);
    return b && !b.alive && pk.match.scores.player2 === 1 && document.querySelector("#pkPlayerTwoScore")?.textContent === "1";
  }, guestTargetId);
  await second.waitForFunction(() => Number(document.querySelector("#pkPlayerOneScore").textContent) === 1);
  for (const p of [shooter, second]) {
    const outcome = await p.evaluate(() => {
      const { game, pk } = BirdRush.debug.stateApi;
      return [pk.match.earnings, game.runHits, game.bestCombo];
    });
    assert.deepEqual(outcome, [1, 1, 1]);
  }
  await host.click("#quitButton");
  await guest.locator("#restartPkButton").waitFor();
  assert.ok(await guest.isVisible('[data-result="pk"] [data-result-summary]'));
  assert.equal(await guest.isVisible("#readyPkButton"), false);
  assert.equal(await guest.locator("[data-result-summary] span").first().textContent(), "You");
  for (const player of [host, guest]) {
    assert.match(await player.textContent("[data-round-income]"), /\+1 coin from confirmed kills/);
    const wallet = await player.evaluate(() => BirdRush.debug.storage.getCoins());
    assert.equal(await player.textContent("[data-upgrade-hint]"), (26 - wallet) + " more coins for Pocket 3.");
  }
  assert.equal(await host.textContent("#overlayTitle"), "Defeat");
  assert.equal(await guest.textContent("#overlayTitle"), "Victory");

  // Rematch returns both players to the same room's Waiting Lobby with Ready cleared so they can change weapons again.
  await guest.click("#restartPkButton");
  await host.click("#restartPkButton");
  for (const page of [host, guest]) {
    assert.equal(await page.isVisible("#pkWaitingLobby"), true);
    assert.equal(await page.evaluate(() => BirdRush.debug.stateApi.pk.roomCode), "BIRDS-2");
    assert.equal(await page.evaluate(() => BirdRush.debug.stateApi.pk.ready), false);
    assert.equal(await page.textContent("#pkSelfBadge"), "Not Ready");
  }
  await host.click("#lobbyGearButton");
  await host.click('[data-lobby-equip="mag-4"]');
  await guest.waitForFunction(() => document.querySelector("#pkRivalWeaponName")?.textContent === "Field 4");
  for (const page of [host, guest]) await page.click("#readyPkButton");
  for (const page of [host, guest]) {
    await page.waitForFunction(() => BirdRush.debug.stateApi.pk.match.active, null, { timeout: 10000 });
    assert.equal(await page.evaluate(() => BirdRush.debug.stateApi.pk.roomCode), "BIRDS-2");
  }
  assert.deepEqual(guestErrors, []);
});

browserTest("offline illustration plates and stage backgrounds survive mode and resolution changes", async page => {
  await page.context().setOffline(true);
  await page.goto(fileUrl);
  await page.click("#tutorialCloseButton");
  for (const [button,selector,count] of [
    ["#openShopButton", ".weapon-card img", 13],
    ["#openAchievementsButton", ".achievement-item img", 16],
  ]) {
    await page.click(button);
    const images = page.locator("#menuContent " + selector);
    assert.equal(await images.count(), count);
    assert.ok(await images.evaluateAll(async list => {
      await Promise.all(list.map(img => img.decode()));
      return list.every(img => img.naturalWidth >= 128) &&
        new Set(list.map(img => img.src)).size === list.length;
    }));
    await page.click("#menuCloseButton");
  }
  await openOutings(page);
  // Warm each plate, then count expensive gradient creation on genuine Canvas contexts.
  const counts = await page.evaluate(() => {
    const { modes, stateApi } = BirdRush.debug;
    const game = stateApi.game;
    modes.cottage.playing();
    const proto = CanvasRenderingContext2D.prototype;
    const original = proto.createLinearGradient;
    let built = 0;
    proto.createLinearGradient = function (...args) {
      built++;
      return original.apply(this, args);
    };
    try {
      for (const mode of ["hunting","farm","pk"]) {
        game.viewMode=mode; modes.renderer.draw();
      }
      const warm = built;
      for (const mode of ["hunting","farm","pk","farm"]) {
        game.viewMode = mode;
        modes.renderer.draw();
      }
      const repeated = built - warm;
      document.querySelector(".stage-wrap").style.width = "600px";
      modes.renderer.resizeCanvas();
      return [warm, repeated, built - warm - repeated];
    } finally { proto.createLinearGradient = original; }
  });
  assert.ok(counts[0] >= 1);
  assert.deepEqual(counts.slice(1), [0,1]);
});

browserTest("a successful WebSocket upgrade and channel join each start a fresh presence deadline", async (page, url) => {
  await page.addInitScript(require("./connection-fixture.cjs"));
  await page.goto(url + "/?room=deadlines");
  await page.click("#tutorialCloseButton");
  await page.evaluate(() => {
    window.WebSocket = class extends EventTarget {};
    const create = window.supabase.createClient;
    window.supabase.createClient = (...args) => {
      window.testSocket = new args[2].realtime.transport();
      return create(...args);
    };
  });
  await page.clock.install();
  await page.click("#connectPkButton");
  await page.waitForFunction(() => window.pkTransport.attempts.length === 1);
  await page.clock.fastForward(8000);
  await page.evaluate(() => window.testSocket.dispatchEvent(new Event("open")));
  await page.clock.fastForward(8000);
  await page.evaluate(() => {
    const room = window.pkTransport.attempts[0];
    room.track = () => new Promise(resolve => { window.ackPresence = resolve; });
    room.notify("SUBSCRIBED");
  });
  await page.clock.fastForward(8000);
  await page.evaluate(() => window.ackPresence("ok"));
  await page.waitForFunction(() => BirdRush.debug.stateApi.pk.connected);
  await page.clock.fastForward(10000);
  assert.equal(await page.isVisible("#pkRecovery"), false);
  assert.equal(await page.evaluate(() => BirdRush.debug.stateApi.pk.connectTimer), null);
});

browserTest("journal and device audio preferences", async (page,url) => {
  await page.goto(url); await page.click("#tutorialCloseButton");
  await page.click("#openAchievementsButton");
  assert.equal(await page.locator("#menuContent .achievement-item").count(), 16);
  await page.keyboard.press("Escape");
  await page.click("[data-mute]"); await page.click("#openSettingsButton");
  for(const key of ["bgm","sfx"]) await page.locator('[data-volume="'+key+'"]').fill("32");
  await page.reload(); await page.click("#openSettingsButton");
  assert.equal(await page.getAttribute("[data-mute]","aria-pressed"),"true");
  for(const key of ["bgm","sfx"]) assert.equal(await page.inputValue('[data-volume="'+key+'"]'),"32");
});

async function observeMusic(page) {
  await page.addInitScript(() => {
    window.musicSlots = [];
    const AudioElement = window.Audio;
    window.Audio = function () {
      const media = new AudioElement();
      window.musicSlots.push(media);
      return media;
    };
  });
}

browserTest("all six supplied music files decode and settlement phrases play over HTTP and file", async (page, url) => {
  await observeMusic(page);
  for (const address of [url, fileUrl]) {
    await page.goto(address);
    await page.click("#tutorialCloseButton");
    await page.waitForFunction(() => musicSlots.length === 6 && musicSlots.every(m => m.duration > .25));
    assert.ok(await page.evaluate(() => musicSlots.slice(4).every(m => !m.loop && m.duration >= 3 && m.duration <= 4)));
    for (const [index, reason] of [[4, "cleared"], [5, "timeout"]]) {
      await openOutings(page);
      await page.click("#startButton");
      await page.evaluate(r => BirdRush.debug.modes.hunting.endHunting(r), reason);
      await page.waitForFunction(i => !musicSlots[i].paused && musicSlots[i].currentTime > 0, index);
    }
  }
});

for (const [width, height] of [[1920,1080], [1280,720], [1440,900], [320,568], [390,844], [844,390], [568,320]]) {
  browserTest(`HUD, stage and Dock fit ${width} × ${height} in all three modes`, async (page, url) => {
    await page.goto(url);
    await page.click("#tutorialCloseButton");
    assert.ok(await page.isVisible("[data-go-out]"));
    assert.ok(await page.evaluate(() => document.scrollingElement.scrollHeight <= innerHeight));
    for (const mode of ["hunting", "farm", "pk"]) {
      await openOutings(page);
      await page.click('[data-mode="' + mode + '"]');
      if (mode === "farm") { assert.equal(await page.isVisible("#farmTools"), true); await page.click("#quitButton"); await openOutings(page); }
      const metrics = await page.evaluate(() => {
        const root = document.scrollingElement;
        const stage = document.querySelector("canvas").getBoundingClientRect();
        const card = document.querySelector(".overlay-inner").getBoundingClientRect();
        const overlay = document.querySelector("#overlay");
        const visible = selector => Array.from(document.querySelectorAll(selector)).every(el => {
          const r = el.getBoundingClientRect();
          return r.width && r.height && r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1;
        });
        return {
          fits: root.scrollHeight <= root.clientHeight && root.scrollWidth <= root.clientWidth,
          menuFits: overlay.scrollHeight <= overlay.clientHeight + 1 && card.top >= stage.top - 1 && card.bottom <= stage.bottom + 1,
          centerError: Math.max(Math.abs(stage.x + stage.width / 2 - innerWidth / 2), Math.abs(stage.y + stage.height / 2 - innerHeight / 2)),
          aspectError: Math.max(Math.abs(stage.width-innerWidth),Math.abs(stage.height-innerHeight)),
          controlsVisible: visible(".hud, .dock button, #startButton"),
          hudFits: (() => {
            const boxes=[...document.querySelector(".hud").children].map(e=>e.getBoundingClientRect()).filter(r=>r.width && r.height);
            return boxes.every((a,i)=>a.left>=0 && a.right<=innerWidth+1 && a.top>=0 && a.bottom<=innerHeight && boxes.slice(i+1).every(b=>Math.min(a.right,b.right)-Math.max(a.left,b.left)<1 || Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)<1));
          })(),
        };
      });
      assert.ok(metrics.fits && metrics.menuFits && metrics.controlsVisible && metrics.hudFits, JSON.stringify({mode, ...metrics}));
      assert.ok(metrics.centerError <= 1 && metrics.aspectError < .001);
      assert.equal(await page.isVisible("#pkRoomInput"), mode === "pk");
      assert.equal(await page.isVisible("#farmTools"), false);
      if (mode === "farm") assert.equal(await page.textContent("#startButton"), "Enter Farm");
      assert.equal(await page.isVisible(".stage-route"), mode === "hunting");
      assert.equal(await page.isVisible("#buffSelect"), false);
      assert.equal(await page.isVisible("#opponentPanel"), false);
    }
  }, { viewport: { width, height } });
}

browserTest("Dock dialogs, reward notices, scroll ownership and focus return", async (page, url) => {
  await page.goto(url);
  await page.click("#tutorialCloseButton");
  const dock = page.locator(".dock button");
  assert.equal(await dock.count(), 9);
  for (const opener of await dock.all()) {
    const name = await opener.getAttribute("data-open");
    await opener.click();
    assert.equal(await page.locator("#menuOverlay").getAttribute("data-menu"), name);
    assert.ok(await page.locator("#menuCloseButton").evaluate(el => el === document.activeElement));
    if (name === "shop" || name === "achievements") {
      await page.locator(".menu-panel").evaluate(el => Promise.all(el.getAnimations().map(animation => animation.finished)));
      const before = await page.locator(".menu-heading").boundingBox();
      const scrolled = await page.locator(".menu-scroll").evaluate(el => {
        el.scrollTop = el.scrollHeight; return el.scrollTop > 0;
      });
      assert.ok(scrolled || await page.locator(".menu-scroll").evaluate(el=>el.scrollHeight<=el.clientHeight+1));
      assert.deepEqual(await page.locator(".menu-heading").boundingBox(), before);
      assert.equal(await page.evaluate(() => document.scrollingElement.scrollTop), 0);
    }
    if (name === "tasks") {
      assert.ok(await opener.evaluate(el => el.hasAttribute("data-notice")));
      await page.click("#claimDailyButton");
      assert.equal(await opener.evaluate(el => el.hasAttribute("data-notice")), false);
    }
    if (name === "bag") {
      await page.click("#openAppearanceButton");
      await page.click('[data-gender="female"]');
      assert.equal(await page.evaluate(() => BirdRush.debug.stateApi.game.gender), "female");
    }
    if (name === "market") await page.mouse.click(4, 4);
    else if (name === "tasks") await page.click("#menuCloseButton");
    else await page.keyboard.press("Escape");
    assert.equal(await page.isVisible("#menuOverlay"), false);
    assert.ok(await opener.evaluate(el => el === document.activeElement));
  }
  await openOutings(page);
  await page.click('[data-mode="hunting"]');
  await openOutings(page);
  await page.click("#startButton");
  await page.locator(".dock").waitFor({state:"hidden"});
  assert.equal(await page.isVisible(".dock"), false);
  assert.ok(await page.isVisible(".controls"));
  assert.equal(await page.isVisible("#opponentPanel"), false);
}, { viewport: { width: 1280, height: 720 } });

browserTest("narrow phone dialogs keep controls within the paper sheet", async (page, url) => {
  await page.goto(url);
  await page.click("#tutorialCloseButton");
  for (const opener of await page.locator(".dock button").all()) {
    await opener.click();
    assert.ok(await page.locator(".menu-scroll").evaluate(el => el.scrollWidth <= el.clientWidth));
    await page.keyboard.press("Escape");
  }
}, { viewport: {width: 320, height: 568} });

browserTest("music crossfades and a vacant Rush slot keeps the hunting loop", async (page, url) => {
  const rate = 8000, samples = rate * 3, wav = Buffer.alloc(44 + samples * 2);
  wav.write("RIFF"); wav.writeUInt32LE(wav.length - 8, 4); wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(rate, 24); wav.writeUInt32LE(rate * 2, 28); wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34); wav.write("data", 36); wav.writeUInt32LE(samples * 2, 40);
  // Empty or undecodable media is a decoder failure, independent of HTTP status.
  await page.route(/(?:bgm-(?:rush|pk)|jingle-(?:win|lose))\.mp3$/, route =>
    route.fulfill({contentType: "audio/mpeg", body: Buffer.alloc(0)}));
  await page.route(/bgm-(menu|hunting)\.mp3$/, route => route.fulfill({contentType: "audio/wav", body: wav}));
  await page.addInitScript(() => {
    const AudioElement = window.Audio;
    window.musicSlots = [];
    window.Audio = function () { const m = new AudioElement(); musicSlots.push(m); return m; };
  });
  await page.goto(url);
  await page.click("#tutorialCloseButton");
  await page.waitForFunction(() => !musicSlots[0].paused && musicSlots[0].volume > .7);
  await openOutings(page);
  await page.click("#startButton");
  await page.waitForFunction(() => musicSlots[0].volume > 0 && musicSlots[1].volume > 0);
  await page.waitForFunction(() => musicSlots[0].paused && musicSlots[1].volume > .7);
  await page.evaluate(() => { BirdRush.debug.stateApi.game.rushLeft = 2; });
  await page.waitForFunction(() => musicSlots[1].playbackRate > 1 && musicSlots[2].paused);
  assert.ok(await page.evaluate(() => !musicSlots[1].paused && musicSlots[3].paused));
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { value: true, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  assert.ok(await page.evaluate(() => musicSlots.every(m => m.paused)));
  await page.evaluate(() => {
    delete document.hidden;
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.waitForFunction(() => !musicSlots[1].paused && musicSlots[1].volume > .7);
  await page.click("[data-mute]");
  assert.ok(await page.evaluate(() => musicSlots.every(m => m.paused)));
});

browserTest("competitive scenes select their score and unavailable result clips synthesize both cadences", async (page, url) => {
  await page.route(/jingle-(win|lose)\.mp3$/, route =>
    route.fulfill({contentType: "audio/mpeg", body: Buffer.from("damaged audio")}));
  await observeMusic(page);
  await page.goto(url);
  await page.evaluate(() => {
    const state = {running: true, activeMode: "pk", bgmVolume: .6, sfxVolume: .7, musicEnabled: true, hitSoundEnabled: true};
    const controller = BirdRush.createAudioController(state, () => 1);
    window.fixture = {state, controller, tones: 0};
    const create = AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator = function () {
      fixture.tones++;
      return create.call(this);
    };
    document.addEventListener("click", () => controller.unlock(), {once: true});
  });
  await page.click("#tutorialCloseButton");
  // The first six elements belong to the page; the isolated scene uses the second pool.
  await page.waitForFunction(() => musicSlots.length === 12 && musicSlots[9].currentTime > 0 && musicSlots[10].error && musicSlots[11].error);
  await page.evaluate(() => { fixture.state.activeMode = "hunting"; fixture.state.ghost = {}; fixture.controller.sync(); });
  assert.ok(await page.evaluate(() => !musicSlots[9].paused));
  await page.evaluate(() => { fixture.state.rushLeft = 2; fixture.controller.sync(); });
  await page.waitForFunction(() => musicSlots[8].currentTime > 0);
  assert.equal(await page.evaluate(() => {
    const before = fixture.tones;
    fixture.controller.playResult(true);
    fixture.controller.playResult(false);
    fixture.controller.dispose();
    return fixture.tones - before;
  }), 8);
});

browserTest("settings mixer changes real music volume independently of hit preview gain", async (page, url) => {
  await observeMusic(page);
  await page.addInitScript(() => {
    const ramp = AudioParam.prototype.exponentialRampToValueAtTime;
    window.ramps = [];
    window.levels = [];
    const smooth = AudioParam.prototype.setTargetAtTime;
    AudioParam.prototype.setTargetAtTime = function (value, at, time) {
      window.levels.push(value);
      return smooth.call(this, value, at, time);
    };
    AudioParam.prototype.exponentialRampToValueAtTime = function (value, time) {
      window.ramps.push(value);
      return ramp.call(this, value, time);
    };
  });
  await page.goto(url);
  await page.click("#tutorialCloseButton");
  await page.click("#openSettingsButton");
  const music = page.getByRole("slider", {name: "Background music volume"});
  const effects = page.getByRole("slider", {name: "Shot & hit effects volume"});
  await music.fill("23");
  await page.waitForFunction(() => musicSlots[0].volume === .23 && !musicSlots[0].paused);
  assert.equal(await page.textContent('[data-level="bgm"]'), "23%");
  for (const percent of [20, 80]) {
    await effects.fill(String(percent));
    await page.evaluate(() => { window.ramps.length = 0; });
    await page.click("[data-preview-hit]");
    assert.ok(await page.evaluate(expected => levels.at(-1) === expected && ramps.some(n => Math.abs(n - .045) < .00001), percent / 100));
    assert.equal(await page.evaluate(() => musicSlots[0].volume), .23);
  }
  await page.click("[data-mixer-mute]");
  assert.ok(await page.isDisabled("[data-preview-hit]"));
  await page.waitForFunction(() => musicSlots[0].paused);
  await page.click("[data-mixer-mute]");
  await effects.fill("0");
  await page.reload();
  await page.click("#openSettingsButton");
  assert.equal(await music.inputValue(), "23");
  assert.equal(await effects.inputValue(), "0");
  assert.ok(await page.isDisabled("[data-preview-hit]"));
});

browserTest("living birds show proportional health in hunting, farm and guest PK", async (page, url) => {
  await page.goto(url);
  await page.click("#tutorialCloseButton");
  await openOutings(page);
  await page.click("#startButton");
  const readings = await page.evaluate(() => {
    const {stateApi, modes} = BirdRush.debug;
    const {game, farm, pk} = stateApi;
    const canvas = document.querySelector("#game");
    const ctx = canvas.getContext("2d");
    const drawRect = ctx.fillRect;
    const widths = [];
    ctx.fillRect = function(x, y, w, h) {
      if (h === 3 && (this.fillStyle === "#699766" || this.fillStyle === "#ab5940")) widths.push(w);
      return drawRect.call(this, x, y, w, h);
    };
    const result = [];
    try {
      const bird = { ...game.birds[0], x: 320, y: 180, radius: 20, hp: 1, maxHp: 1, alive: true };
      for (const mode of ["hunting", "farm", "pk"]) {
        game.activeMode = game.viewMode = mode;
        pk.role = "player2";
        const source = mode === "hunting" ? game : mode === "farm" ? farm : pk.match;
        source.birds = [bird];
        for (const [hp, maxHp] of [[1,1], [1,4], [0,4]]) {
          bird.hp = hp; bird.maxHp = maxHp; widths.length = 0;
          modes.renderer.draw();
          result.push([...widths]);
        }
      }
    } finally {
      ctx.fillRect = drawRect;
      game.activeMode = game.viewMode = "hunting";
    }
    return result;
  });
  assert.deepEqual(readings, Array.from({length: 3}, () => [[31], [7.75], []]).flat());
});

browserTest("round loot funds seeds, a crop harvest and a persistent weapon upgrade", async (page, url) => {
  await page.goto(url);
  await page.click("#tutorialCloseButton");
  await page.click('[data-open="tasks"]');
  await page.click("#claimDailyButton");
  await page.click("#menuCloseButton");
  await openOutings(page);
  await page.click("#startButton");
  await page.evaluate(() => {
    const {game} = BirdRush.debug.stateApi;
    game.birds = [270, 430].map((x, i) => ({ ...game.birds[0], id: "crop-fund-" + i,
      x, y: 170, startY: 170, radius: 42, speed: 0, hp: 1, maxHp: 1, type: "golden" }));
  });
  await stageClick(page, 270, 170);
  await stageClick(page, 430, 170);
  await page.click("#quitButton");
  const coins = () => page.evaluate(() => BirdRush.debug.storage.getCoins());
  const earned = await coins();
  assert.equal(earned, 11);
  assert.match(await page.textContent("[data-round-income]"), /Loot worth 16/);
  assert.match(await page.textContent("[data-upgrade-hint]"), /15 more coins for Pocket 3/);
  await page.click('[data-result-store="market"]');
  await page.click('[data-market-tab="loot"]');
  assert.equal(await page.textContent("[data-sell-bag]"), "Sell All");
  assert.match(await page.textContent(".bag-summary"), /Total value: 16 coins/);
  await page.click("[data-sell-bag]");
  assert.equal(await page.locator("[data-sell-bag]").isDisabled(), true);
  assert.equal(await page.locator("#openShopButton[data-notice]").count(), 1);
  assert.equal(await coins(), earned + 16);
  await page.click('[data-market-tab="seeds"]');
  await page.click('[data-buy-seed="gold_seed"]');
  assert.equal(await coins(), earned + 11);
  await page.click("#menuCloseButton");
  await page.click("[data-result-menu]");
  await openOutings(page);
  await page.click('[data-mode="farm"]');
  await page.click('[data-seed="golden_carrot"]');
  await stageClick(page, 202, 293);
  await page.evaluate(() => {
    const {modes, stateApi} = BirdRush.debug;
    stateApi.farm.plots[0].crop.ripeAt=Date.now(); modes.farm.updateFarm(.05);
  });
  await stageClick(page, 202, 293);
  await page.click("#quitButton");
  assert.equal(await coins(), earned + 12);
  await page.click("#openMarketButton");
  await page.click('[data-market-tab="loot"]');
  await page.locator('.item-actions:has([data-sell-one="golden_carrot"]) summary').click();
  await page.click('[data-sell-one="golden_carrot"]');
  await page.click("[data-open-shop]");
  await page.click('[data-item="mag-3"]');
  assert.ok(await page.isEnabled('[data-buy="mag-3"]'));
  assert.equal(await page.locator(".weapon-heading progress").count(), 3);
  await page.click('[data-buy="mag-3"]');
  assert.equal(await page.locator("#openShopButton[data-notice]").count(), 0);
  assert.equal(await coins(), earned + 2);
  await page.reload();
  await openOutings(page);
  await page.click('[data-mode="hunting"]');
  await openOutings(page);
  await page.click("#startButton");
  assert.equal(await page.evaluate(() => BirdRush.debug.stateApi.game.maxAmmo), 3);
});

browserTest("PK redraw replaces every pixel after a context reset on both sides", async page => {
  await page.goto(fileUrl);
  await page.click("#tutorialCloseButton");
  await openOutings(page);
  const results = await page.evaluate(() => {
    const { modes, stateApi: { game, pk } } = BirdRush.debug;
    modes.cottage.playing();
    game.viewMode = "pk";
    const canvas = document.querySelector("#game"), ctx = canvas.getContext("2d");
    const pixels = () => ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    return ["player1", "player2"].map(role => {
      pk.role = role;
      modes.renderer.draw();
      const reference = pixels();
      ctx.resetTransform();
      ctx.fillStyle = "magenta";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      modes.renderer.draw();
      return pixels().every((byte, i) => byte === reference[i]);
    });
  });
  assert.deepEqual(results, [true, true]);
}, { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });

browserTest("cached original URL picks up new HTML and preserves room links on reopen", async page => {
  const http = require("node:http");
  const worker = require("node:fs").readFileSync(require.resolve("../sw.js"));
  let build = "before", visits = 0;
  // An intermediary may keep the canonical document fresh even after deployment.
  const server = http.createServer((req, res) => {
    if (req.url === "/game/sw.js") {
      res.writeHead(200, { "Content-Type": "application/javascript" }).end(worker);
    } else {
      visits++;
      res.writeHead(200, { "Content-Type": "text/html", "Cache-Control": "public, max-age=3600" });
      const served = req.url.startsWith("/game/index.html?_entry=") ? build : "before";
      res.end("<title>" + served + "</title><script>navigator.serviceWorker.register('./sw.js')</script>");
    }
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  try {
    const url = "http://127.0.0.1:" + server.address().port + "/game/";
    await page.goto(url);
    assert.equal(await page.title(), "before");
    await page.waitForFunction(() => navigator.serviceWorker.controller);
    const prior = visits;
    build = "after";
    await page.goto("about:blank");
    const reopened = await page.goto(url);
    assert.equal(reopened.fromServiceWorker(), true);
    assert.ok(visits > prior);
    assert.equal(await page.title(), "after");
    assert.equal(page.url(), url);
    await page.goto(url + "?room=ABCD#invite");
    assert.equal(page.url(), url + "?room=ABCD#invite");
    assert.equal(await page.title(), "after");
  } finally {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
});

browserTest("mid-run Settings auto-pauses and blocks save import, while Bot rematch shows visible countdown", async (page, url) => {
  await page.goto(url);
  await page.click("#tutorialCloseButton");
  await openOutings(page);
  await page.click("#startButton");
  await page.click('.hud [data-open="settings"]');
  assert.equal(await page.evaluate(() => BirdRush.debug.stateApi.game.paused), true);
  assert.equal(await page.isDisabled("[data-import-save]"), true);
  await page.click("#menuCloseButton");
  assert.equal(await page.evaluate(() => BirdRush.debug.stateApi.game.paused), false);
  await page.click("#quitButton");
  await page.click("[data-result-menu]");

  // An empty farm has no deadline. PK keeps its match clock.
  await openOutings(page);
  await page.click('[data-mode="farm"]');
  assert.equal(await page.textContent("#time"), "—");
  assert.equal(await page.textContent("#best"), "—");
  await page.click("#quitButton");
  assert.equal(await page.isVisible("[data-round-income]"), false);
  assert.equal(await page.isVisible("[data-go-out]"), true);
  await page.click("#openMarketButton");
  assert.doesNotMatch(await page.textContent("#menuContent"), /Total 0\s*Buy seed/);
  await page.click("#menuCloseButton");

  // Bot rematch displays visible countdown notice and cancelable button on main menu.
  await page.clock.install();
  await openOutings(page);
  await page.click('[data-mode="pk"]');
  assert.equal(await page.textContent("#time"), "60");
  await page.click("[data-bot-entry]");
  await page.click('[data-bot="easy"]');
  await page.click("#menuCloseButton");
  assert.equal(await page.isVisible("#pkLobbyNotice"), true);
  assert.match(await page.textContent("#pkLobbyNotice"), /Starting vs Bot/);
  assert.match(await page.textContent("#startButton"), /Cancel Bot/);
  await openOutings(page);
  await page.click("#startButton");
  assert.equal(await page.evaluate(() => BirdRush.debug.stateApi.pk.countdownActive), false);
});

browserTest("Hunting settlement folds breakdown, Farm switches seeds mid-round and shows Birds HUD label", async (page, url) => {
  await page.goto(url);
  await page.click("#tutorialCloseButton");
  await openOutings(page);
  await page.click("#startButton");
  await page.click("#quitButton");
  assert.equal(await page.locator("[data-result-summary] > div").count(), 3);
  assert.equal(await page.locator("#resultDetails").evaluate((el) => !el.hidden && !el.open), true);
  await page.click("#resultDetails summary");
  assert.equal(await page.isVisible("#resultPanel"), true);
  await page.click("[data-result-menu]");

  // Supply one Golden Seed and one Shield Berry Seed; switch mid-round and verify depletion fallback notice.
  await page.evaluate(() => BirdRush.debug.storage.addLootToBag({ gold_seed: 1, berry_seed: 1 }));
  await openOutings(page);
  await page.click('[data-mode="farm"]');
  assert.equal(await page.textContent("#scoreLabel"), "Birds");
  assert.equal(await page.isVisible("#farmSeeds"), true);
  await page.click('[data-seed="golden_carrot"]');
  await stageClick(page, 202, 293);
  assert.equal(await page.evaluate(() => BirdRush.debug.stateApi.farm.plots[0].crop.cropType), "golden_carrot");
  assert.match(await page.textContent("#achievementToast"), /last seed/i);
  assert.equal(await page.evaluate(() => BirdRush.debug.stateApi.game.selectedCrop), "carrot");
  await page.click('[data-seed="shield_berry"]');
  await stageClick(page, 359, 293);
  assert.equal(await page.evaluate(() => BirdRush.debug.stateApi.farm.plots[1].crop.cropType), "shield_berry");
  await page.click("#quitButton");
  await openOutings(page);
  await page.click('[data-mode="hunting"]');
  assert.equal(await page.textContent("#scoreLabel"), "Score");
});

browserTest("PK host sustains 150 frames under rapid fire (<20ms hits, 0 frames >50ms, 0 teleports >60px, event-only packets) and clean player UI", async (host, url) => {
  const context = host.context();
  await context.addInitScript(require("./room-fixture.cjs"));
  await context.addInitScript(() => {
    window.__pkPackets = [];
    const origPost = BroadcastChannel.prototype.postMessage;
    BroadcastChannel.prototype.postMessage = function (msg) {
      if (msg && msg.type === "broadcast") {
        window.__pkPackets.push({
          event: msg.event,
          bytes: JSON.stringify(msg).length,
          keys: msg.payload && typeof msg.payload === "object" ? Object.keys(msg.payload) : [],
        });
      }
      return origPost.call(this, msg);
    };
  });

  // Check pure-player UI: zero technical/developer terms in main view and Settings modal.
  await host.goto(url + "/?room=perf-99");
  await host.click("#tutorialCloseButton");
  const banned = /\b(Supabase|Publishable|WebSocket|HTTP|clientId|NXDOMAIN|ERR_|Server settings|Online PK Server)\b|[\u4e00-\u9fff]/i;
  assert.doesNotMatch(await host.textContent("body"), banned);
  await host.click("#openSettingsButton");
  assert.doesNotMatch(await host.textContent("#menuOverlay"), banned);
  await host.click("#menuCloseButton");

  const guest = await context.newPage();
  await host.click("#connectPkButton");
  await host.waitForFunction(() => BirdRush.debug.stateApi.pk.connected);
  await guest.goto(url + "/?room=PERF-99");
  await guest.click("#connectPkButton");
  for (const p of [host, guest]) {
    await p.waitForFunction(() => BirdRush.debug.stateApi.pk.opponent);
    await p.click("#readyPkButton");
  }
  for (const p of [host, guest]) await p.waitForFunction(() => BirdRush.debug.stateApi.pk.match.active);

  const hostPage = (await host.evaluate(() => BirdRush.debug.stateApi.pk.role === "player1")) ? host : guest;
  const guestPage = hostPage === host ? guest : host;

  // Verify both players start with the exact same shared flock birdIds and consistent positions.
  const [hostWave, guestWave] = await Promise.all([hostPage, guestPage].map((p) =>
    p.evaluate(() => BirdRush.debug.stateApi.pk.match.birds.map((b) => ({ id: b.id, type: b.type, x: b.x, startY: b.startY })))));
  assert.deepEqual(hostWave.map((b) => [b.id, b.type, b.startY]), guestWave.map((b) => [b.id, b.type, b.startY]));
  for (let i = 0; i < hostWave.length; i += 1) {
    assert.ok(Math.abs(hostWave[i].x - guestWave[i].x) < 40, `expected consistent horizontal position for ${hostWave[i].id}`);
  }

  // Install Anti-Teleport (>60px single-frame jump) sampler on BOTH Host and Guest + frame/click telemetry on Host.
  for (const p of [hostPage, guestPage]) {
    await p.evaluate(() => {
      window.__pkPackets.length = 0;
      window.__frameTimes = [];
      window.__clickLatencies = [];
      window.__antiTeleport = { frames: 0, maxDx: 0, maxDy: 0, teleports: 0, prev: new Map() };
      const origDraw = BirdRush.debug.modes.renderer.draw;
      BirdRush.debug.modes.renderer.draw = function () {
        const t0 = performance.now();
        const out = origDraw.apply(this, arguments);
        window.__frameTimes.push(performance.now() - t0);
        const at = window.__antiTeleport;
        const next = new Map();
        for (const b of BirdRush.debug.stateApi.pk.match.birds) {
          if (!b.alive) continue;
          next.set(b.id, { x: b.x, y: b.y });
          const old = at.prev.get(b.id);
          if (old) {
            const dx = Math.abs(b.x - old.x);
            const dy = Math.abs(b.y - old.y);
            if (dx > at.maxDx) at.maxDx = dx;
            if (dy > at.maxDy) at.maxDy = dy;
            if (dx > 60 || dy > 60) at.teleports += 1;
          }
        }
        at.prev = next;
        at.frames += 1;
        return out;
      };
    });
  }

  // Both Host and Guest actively contest real shared birds (including full wave clear -> Host pk-wave -> Wave 2)
  // while sampling >= 60 frames on BOTH sides (never manually teleporting bird coordinates!).
  const shootRealBird = async (page, role) => page.evaluate((r) => {
    const { game, pk } = BirdRush.debug.stateApi;
    game.ammo = 4;
    game.reloading = false;
    const target = pk.match.birds.find((b) => b.alive && b.type !== "protected");
    if (!target) return null;
    const before = pk.match.scores[r] || 0;
    const t0 = performance.now();
    BirdRush.debug.modes.pk.clickPkTarget(target.x, target.y);
    const dt = performance.now() - t0;
    if ((pk.match.scores[r] || 0) > before) window.__clickLatencies.push(dt);
    return target.id;
  }, role);

  for (let i = 0; i < 16; i += 1) {
    await shootRealBird(hostPage, "player1");
    await hostPage.waitForTimeout(45);
    if (i % 3 === 1) await shootRealBird(guestPage, "player2");
  }
  await guestPage.waitForFunction(() => window.__antiTeleport.frames >= 65, null, { timeout: 15000 });
  await hostPage.waitForFunction(() => window.__frameTimes.length >= 150 && window.__antiTeleport.frames >= 65, null, { timeout: 15000 });

  const hostMetrics = await hostPage.evaluate(() => {
    const ft = window.__frameTimes.slice(0, 150);
    const sorted = [...ft].sort((a, b) => a - b);
    const pkts = window.__pkPackets;
    const totalBytes = pkts.reduce((s, p) => s + p.bytes, 0);
    const forbiddenKeys = pkts.flatMap((p) => p.keys.filter((k) => ["x", "y", "vx", "vy", "birds"].includes(k)));
    return {
      frames: ft.length,
      frameP95Ms: sorted[Math.floor(sorted.length * 0.95)],
      framesOver50Ms: ft.filter((v) => v > 50).length,
      clicks: window.__clickLatencies.length,
      clickMaxMs: window.__clickLatencies.length ? Math.max(...window.__clickLatencies) : 0,
      packetCount: pkts.length,
      avgBytes: pkts.length ? totalBytes / pkts.length : 0,
      events: [...new Set(pkts.map((p) => p.event))].sort(),
      forbiddenKeys,
      wave: BirdRush.debug.stateApi.pk.match.wave,
      antiTeleport: {
        frames: window.__antiTeleport.frames,
        maxDx: window.__antiTeleport.maxDx,
        maxDy: window.__antiTeleport.maxDy,
        teleports: window.__antiTeleport.teleports,
      },
    };
  });
  const guestMetrics = await guestPage.evaluate(() => ({
    wave: BirdRush.debug.stateApi.pk.match.wave,
    forbiddenKeys: window.__pkPackets.flatMap((p) => p.keys.filter((k) => ["x", "y", "vx", "vy", "birds"].includes(k))),
    antiTeleport: {
      frames: window.__antiTeleport.frames,
      maxDx: window.__antiTeleport.maxDx,
      maxDy: window.__antiTeleport.maxDy,
      teleports: window.__antiTeleport.teleports,
    },
  }));

  // 1. Anti-Teleport hard assertions on BOTH Host and Guest
  assert.ok(hostMetrics.antiTeleport.frames >= 60, `host sampled ${hostMetrics.antiTeleport.frames} frames`);
  assert.ok(guestMetrics.antiTeleport.frames >= 60, `guest sampled ${guestMetrics.antiTeleport.frames} frames`);
  assert.equal(hostMetrics.antiTeleport.teleports, 0, `host teleports: ${JSON.stringify(hostMetrics.antiTeleport)}`);
  assert.equal(guestMetrics.antiTeleport.teleports, 0, `guest teleports: ${JSON.stringify(guestMetrics.antiTeleport)}`);
  assert.ok(hostMetrics.antiTeleport.maxDx <= 60 && hostMetrics.antiTeleport.maxDy <= 60);
  assert.ok(guestMetrics.antiTeleport.maxDx <= 60 && guestMetrics.antiTeleport.maxDy <= 60);
  assert.deepEqual(hostMetrics.forbiddenKeys, []);
  assert.deepEqual(guestMetrics.forbiddenKeys, []);
  assert.ok(hostMetrics.wave >= 2 && guestMetrics.wave >= 2, `both sides advanced past Wave 1 via pk-wave (${hostMetrics.wave}/${guestMetrics.wave})`);

  // 2. Host 0-lag & packet-purity assertions
  assert.equal(hostMetrics.frames, 150);
  assert.ok(hostMetrics.clicks >= 12, `expected >=12 scored clicks, got ${hostMetrics.clicks}`);
  assert.ok(hostMetrics.clickMaxMs < 20, `expected <20ms local click feedback, got ${hostMetrics.clickMaxMs}`);
  assert.equal(hostMetrics.framesOver50Ms, 0, `expected 0 frames >50ms, got ${hostMetrics.framesOver50Ms}`);
  assert.ok(hostMetrics.frameP95Ms < 25, `expected low frame P95, got ${hostMetrics.frameP95Ms}`);
  assert.ok(hostMetrics.packetCount <= 35, `expected event-only broadcasts without per-frame snapshots, got ${hostMetrics.packetCount}`);
  assert.ok(hostMetrics.avgBytes < 360, `expected lightweight event packets (<360B), got ${hostMetrics.avgBytes}`);
  assert.ok(
    hostMetrics.events.every((e) => ["pk-hit", "pk-wave", "pk-score", "pk-resolve"].includes(e)),
    `unexpected broadcast events: ${hostMetrics.events.join(",")}`,
  );
});

browserTest("file farm: buy seeds, defend the flock, survive a lost crop and reopen nine saved beds", async page => {
  await page.addInitScript(() => {
    let seed = 81235;
    Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  });
  await page.goto(fileUrl);
  await page.click("#tutorialCloseButton");
  await page.click('[data-open="tasks"]');
  await page.click("#claimDailyButton");
  await page.click("#menuCloseButton");
  await openOutings(page);
  await page.click('[data-mode="farm"]');
  await page.click('#farmTools [data-open="market"]');
  await page.click('[data-buy-seed="gold_seed"]');
  await page.click("#menuCloseButton");
  assert.equal(await page.evaluate(() => BirdRush.debug.storage.getCoins()), 3);
  await page.click('[data-seed="golden_carrot"]');
  await stageClick(page, 202, 292);
  for (const [x,y] of [[359,292], [359,362], [516,432]]) await stageClick(page, x, y);
  assert.match(await page.textContent("#farmSeeds"), /No seeds — buy in Market/);

  // Advance the normal simulation in small steps; use real pointer events for every shot.
  await page.evaluate(() => cancelAnimationFrame(BirdRush.debug.stateApi.game.animationId));
  const advance = seconds => page.evaluate(seconds => {
    for (let i = 0; i < Math.round(seconds * 100); i++) BirdRush.debug.modes.farm.updateFarm(.01);
    BirdRush.debug.modes.renderer.draw();
  }, seconds);
  const summary = () => page.evaluate(() => {
    const { farm, game } = BirdRush.debug.stateApi;
    return { raid: farm.raid, kills: farm.birdsDefeated, lost: farm.lostCrops, dog: farm.dog,
      birds: farm.birds.map(b => ({ x: b.x, y: b.y, stray: b.stray, stage: b.stage })),
      ammo: game.ammo, ready: !game.reloading, coins: BirdRush.debug.storage.getCoins() };
  });
  let chased = false;
  for (let i = 0; i < 64; i++) {
    await advance(.25);
    const s = await summary();
    if (s.dog.bubble === "Woof!" && s.birds.some(b => b.stray && b.stage === "flee")) chased = true;
  }
  assert.ok(chased);
  assert.match((await summary()).dog.bubble, /Big Flock in/);
  assert.equal((await summary()).lost, 0);
  await advance(9);
  let sawRaid = false;
  for (let i = 0; i < 280; i++) {
    await advance(.08);
    const s = await summary();
    if (sawRaid && !s.raid) break;
    sawRaid ||= s.raid;
    const target = s.birds.find(b => !b.stray && b.x > 20 && b.x < 700);
    if (target && s.ready) await stageClick(page, target.x, target.y);
  }
  const defended = await summary();
  assert.ok(sawRaid && !defended.raid);
  assert.equal(defended.kills, 15);
  assert.equal(defended.lost, 0);
  assert.equal(defended.coins, 11);
  await advance(25);
  let before;
  for (let i = 0; i < 240; i++) {
    await advance(.05);
    if ((await summary()).lost) break;
    before = await page.evaluate(() => BirdRush.debug.stateApi.farm.plots.map(p => p.crop?.status));
  }
  const after = await page.evaluate(() => BirdRush.debug.stateApi.farm.plots.map(p => p.crop?.status));
  assert.equal(after.filter(status => status === "destroyed").length, 1);
  assert.equal(before[after.indexOf("destroyed")], "growing");
  await page.click("#quitButton");
  const saved = await page.evaluate(() => BirdRush.debug.storage.loadField());
  await page.reload();
  await openOutings(page);
  await page.click('[data-mode="farm"]');
  assert.deepEqual(await page.evaluate(() => BirdRush.debug.stateApi.farm.plots.map(p => p.crop?.status || "empty")),
    saved.plots.map(p => p.status));
  assert.equal(saved.plots.length, 9);
}, { viewport: { width: 1440, height: 900 } });

browserTest("a dense farm raid draws 150 frames on a DPR 3 phone within the frame budget", async (page, url) => {
  await page.goto(url);
  await page.click("#tutorialCloseButton");
  await openOutings(page);
  await page.click('[data-mode="farm"]');
  await stageClick(page, 202, 292);
  const sample = await page.evaluate(async () => {
    const { modes, stateApi: { farm, game } } = BirdRush.debug;
    cancelAnimationFrame(game.animationId);
    for (let i = 0; i < 3000 && farm.birds.filter(b => !b.stray).length < 15; i++) modes.farm.updateFarm(.01);
    const count = farm.birds.filter(b => !b.stray).length;
    const costs = [];
    for (let i = 0; i < 150; i++) {
      await new Promise(requestAnimationFrame);
      const start = performance.now();
      modes.farm.updateFarm(1 / 144);
      modes.renderer.draw();
      costs.push(performance.now() - start);
    }
    costs.sort((a,b) => a-b);
    return { count, p95: costs[142], max: costs[149], fits: document.scrollingElement.scrollHeight === innerHeight };
  });
  console.log("Farm raid draw",JSON.stringify(sample));
  assert.ok(sample.count === 15 && sample.fits && sample.p95 < 16.7 && sample.max <= 50, JSON.stringify(sample));
}, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true });

browserTest("cottage guest buys a floor piece, places it on the grid and returns to the saved room", async (page,url) => {
  await page.goto(url); await page.click("#tutorialCloseButton");
  await page.click('[data-open="tasks"]'); await page.click("#claimDailyButton"); await page.click("#menuCloseButton");
  await page.click('[data-open="furniture"]'); await page.click('[data-furnish="hearth-rug"]'); await page.click("#menuCloseButton");
  await page.click("[data-decorate]");
  await stageClick(page,328,105);
  assert.match(await page.textContent("[data-decor-hint]"), /clear floor/);
  await stageClick(page,328,360); await page.click("[data-save-layout]"); await page.reload();
  assert.equal(await page.textContent("[data-room-title]"), "My Cottage");
  assert.deepEqual(await page.evaluate(()=>BirdRush.debug.storage.cottage().layout), [{id:"hearth-rug",x:4,y:6}]);
  await page.click("[data-door]"); assert.ok(await page.isVisible('[data-mode="pk"]'));
  await page.click("[data-map-home]"); assert.ok(await page.isVisible("[data-decorate]"));
});

browserTest("two isolated cottages merge guest progress, restore cloud saves, accept requests and visit read-only", async (a,url) => {
  const village = require("./village-fixture.cjs")();
  const second = await a.context().browser().newContext({viewport:{width:1440,height:900}});
  const b = await second.newPage(), errors = [];
  b.on("pageerror",e=>errors.push(e.message));
  b.on("console",m=>{if(m.type()==="error")errors.push(m.text());});
  await village.install(a.context()); await village.install(second);
  const capture = async (p,name) => {
    if (process.env.BIRD_REVIEW_DIR) await p.screenshot({path:require("node:path").join(process.env.BIRD_REVIEW_DIR,name+".png")});
  };
  async function login(p,name,register) {
    await p.click("[data-account-open]"); await p.fill('[name="username"]',name); await p.fill('[name="password"]',"VillageTest9");
    if(register) await p.click('[data-auth-mode="register"]');
    await p.click(register?'[value="register"]':'[value="login"]');
    await p.waitForFunction(n=>document.querySelector("[data-player-caption]").textContent===n,name);
  }
  const openFriends=p=>p.click('[data-open="friends"]');
  try {
    for (const p of [a,b]) { await p.goto(url); await p.click("#tutorialCloseButton"); }
    await a.click('[data-open="tasks"]'); await a.click("#claimDailyButton"); await a.click("#menuCloseButton");
    await login(a,"wren_test",true); await a.click("[data-use-guest]"); await a.click("[data-account-close]");
    await a.evaluate(()=>BirdRush.debug.storage.addCoins(80));
    await a.click('[data-open="furniture"]');
    const arrangement=[["hearth-rug",4,6],["tea-table",6,5],["fern",8,6],["landscape",5,1],["bookcase",1,4],["lantern",7,0]];
    for (const [id] of arrangement) {await a.click('[data-item="'+id+'"]');await a.click('[data-furnish="'+id+'"]');}
    await a.click("#menuCloseButton"); await a.click("[data-decorate]");
    for (const [id,x,y] of arrangement) {
      await a.selectOption("[data-room-inventory]",id); await stageClick(a,40+(x+.5)*64,48+(y+.5)*48);
    }
    await capture(a,"02-decorate"); await a.click("[data-save-layout]");
    await a.waitForFunction(()=>document.querySelector("[data-sync]").textContent.endsWith("Saved"));
    const wren = village.db.profiles.find(p=>p.username==="wren_test");
    assert.deepEqual(wren.cottage_layout,arrangement.map(([id,x,y])=>({id,x,y})));
    await capture(a,"01-cottage"); await a.click("[data-go-out]"); await capture(a,"03-outings"); await a.click("[data-map-home]");
    await login(b,"finch_test",true); await b.click("[data-account-close]");
    await openFriends(b); await b.getByPlaceholder("Username or Code").fill(wren.friend_code);
    await b.getByRole("button",{name:"Add",exact:true}).click();
    await b.getByText("Request sent.",{exact:true}).waitFor();
    await openFriends(a); await a.getByRole("button",{name:"Requests",exact:true}).click();
    await a.getByRole("button",{name:"Accept",exact:true}).click(); await a.getByText("Friend added.",{exact:true}).waitFor();
    await b.getByRole("button",{name:"Refresh",exact:true}).click(); await b.getByText("● Online",{exact:true}).waitFor();
    await capture(b,"04-friends"); await b.getByRole("button",{name:"Cottage",exact:true}).click();
    await b.waitForSelector("body[data-scene=visit]"); assert.match(await b.textContent("[data-room-title]"),/wren_test/);
    assert.equal(await b.isVisible("[data-decorate]"),false); await capture(b,"05-visit");
    await b.click("[data-return-home]"); assert.deepEqual(await b.evaluate(()=>BirdRush.debug.storage.cottage().layout),[]);
    await b.click("[data-account-open]"); await b.click("[data-signout]");
    await login(b,"wren_test",false); await b.click("[data-account-close]"); await b.reload();
    await b.waitForFunction(()=>BirdRush.debug.modes.account.profile()?.username==="wren_test");
    assert.deepEqual(await b.evaluate(()=>BirdRush.debug.storage.cottage().layout),wren.cottage_layout);
    await b.context().setOffline(true);
    await b.evaluate(()=>BirdRush.debug.storage.addCoins(4));
    assert.match(await b.textContent("[data-sync]"),/Offline/);
    await b.context().setOffline(false);
    await b.waitForFunction(()=>document.querySelector("[data-sync]").textContent.endsWith("Saved"));
    const balance = await b.evaluate(()=>BirdRush.debug.storage.getCoins());
    const saved = village.db.player_saves.find(row=>row.user_id===wren.id);
    assert.equal(JSON.parse(Buffer.from(saved.save_data.code,"base64")).data.coins,balance);
    assert.deepEqual(errors,[]);
  } finally { await second.close(); }
}, {viewport:{width:1440,height:900}});

browserTest("cottage cache serves 150 animated frames per desktop and DPR 3 phone", async(page,url)=>{
  for(const [width,height,dpr] of [[1440,900,1],[390,844,3]]){
    const ctx=await page.context().browser().newContext({viewport:{width,height},deviceScaleFactor:dpr});
    try {
      const view=await ctx.newPage(); await view.goto(url); await view.click("#tutorialCloseButton");
      const sample=await view.evaluate(async()=>{
        const {modes}=BirdRush.debug, art=BirdRush.art;
        let paints=0; const original=art.cottageRoom;
        art.cottageRoom=(...args)=>{paints++;original(...args);};
        try {
          modes.cottage.invalidate(); modes.renderer.draw();
          const times=[];
          for(let i=0;i<150;i++) {
            await new Promise(requestAnimationFrame);
            const start=performance.now(); modes.renderer.draw(); times.push(performance.now()-start);
          }
          times.sort((a,b)=>a-b); return {p95:times[142],max:times[149],paints};
        } finally {art.cottageRoom=original;}
      });
      console.log("Cottage draw",width+"×"+height,"DPR",dpr,JSON.stringify(sample));
      assert.equal(sample.paints,1); assert.ok(sample.p95<12 && sample.max<=50,JSON.stringify(sample));
    } finally {await ctx.close();}
  }
});

browserTest("Back Home leaves the Waiting Lobby and immediately unlocks the cottage account menu", async(page,url)=>{
  await page.context().addInitScript(require("./room-fixture.cjs"));
  await page.goto(url+"/?room=HOME-8"); await page.click("#tutorialCloseButton"); await page.click("#connectPkButton");
  await page.waitForFunction(()=>BirdRush.debug.stateApi.pk.connected);
  await page.click("#menuCloseButton"); await page.click("[data-map-home]");
  assert.equal(await page.evaluate(()=>BirdRush.debug.stateApi.pk.connected),false);
  assert.equal(await page.locator("body").getAttribute("data-scene"),"home");
  await page.click("[data-account-open]"); assert.ok(await page.isVisible("[data-account-dialog]"));
});

browserTest("guest carrots ripen while the file is closed without a raid and yield four portions",async(page)=>{
  await page.clock.install({time:new Date("2026-10-01T12:00:00Z")});
  await page.goto(fileUrl);await page.click("#tutorialCloseButton");await openOutings(page);await page.click('[data-mode="farm"]');
  await stageClick(page,202,293);
  const planted=await page.evaluate(()=>BirdRush.debug.storage.loadField().plots[0]);
  assert.equal(planted.ripeAt-planted.plantedAt,600000);
  await page.click("#quitButton");await page.goto("about:blank");await page.clock.setSystemTime(new Date(planted.ripeAt+1000));
  await page.goto(fileUrl);await openOutings(page);await page.click('[data-mode="farm"]');
  assert.equal(await page.evaluate(()=>BirdRush.debug.stateApi.farm.plots[0].crop.status),"ripe");
  await stageClick(page,202,293);assert.equal(await page.evaluate(()=>BirdRush.debug.storage.getHuntingBag().carrot),4);
});

browserTest("Woodland route fines an ibis, unlocks the next stop and restores stars", async(page,url)=>{
  await page.goto(url); await page.click("#tutorialCloseButton"); await openOutings(page);
  assert.equal(await page.locator("[data-difficulty]").count(),0);
  const route=page.locator(".stage-node");
  assert.equal(await route.count(),5); assert.equal(await page.locator(".stage-node:enabled").count(),1);
  await page.evaluate(()=>BirdRush.debug.storage.saveCoins(37));
  await page.click("#startButton");
  await page.evaluate(()=>{
    const {game}=BirdRush.debug.stateApi;
    game.birds.push({...game.birds[0],x:360,y:140,startY:140,type:"protected",speed:0,direction:1});
  });
  await stageClick(page,360,140);
  assert.deepEqual(await page.evaluate(()=>{
    const {storage,stateApi:{game}}=BirdRush.debug;
    return [storage.getCoins(),game.fines,game.floatingTexts.some(t=>t.text==="Protected Bird! -$20")];
  }),[17,20,true]);
  // Give the last ordinary bird of each wave a stationary flight path for repeatable pointer input.
  for(let i=0;i<3;i++) {
    await page.waitForFunction(()=>!BirdRush.debug.stateApi.game.transition && !BirdRush.debug.stateApi.game.reloading);
    await page.evaluate(()=>{
      const {game}=BirdRush.debug.stateApi;
      game.birds=[{...game.birds[0],type:"normal",x:360,startY:170,y:170,speed:0,hp:1,radius:40}];
    });
    await stageClick(page,360,170);
  }
  assert.match(await page.textContent("#overlayText"),/★/);
  assert.match(await page.textContent("[data-round-income]"),/0 conservation/);
  await page.click("[data-next-stage]");
  assert.equal(await page.evaluate(()=>BirdRush.debug.stateApi.game.stage),2);
  await page.reload(); await openOutings(page);
  assert.equal(await page.locator(".stage-node:enabled").count(),2);
  assert.match(await route.first().textContent(),/★/);
  await route.nth(1).click();await page.click("#startButton");
  assert.equal(await page.evaluate(()=>BirdRush.debug.stateApi.game.stage),2);
},{viewport:{width:1920,height:1080}});

browserTest("file hunt paints a continuous landscape and both edge targets remain visible and hittable", async page => {
  await page.goto(fileUrl);
  await page.click("#tutorialCloseButton");
  await page.getByRole("button", {name:"Enter fullscreen"}).click();
  await page.waitForFunction(() => document.fullscreenElement === document.documentElement);
  await page.getByRole("button", {name:"Exit fullscreen"}).click();
  await page.waitForFunction(() => !document.fullscreenElement);
  await openOutings(page);
  await page.click("#startButton");
  const pixels = await page.evaluate(() => {
    const { stateApi:{game}, modes } = BirdRush.debug;
    const canvas = document.querySelector("#game"), ctx = canvas.getContext("2d");
    const view = BirdRush.config.viewport(canvas.width,canvas.height);
    cancelAnimationFrame(game.animationId);
    game.transition = null;
    const bird = { ...game.birds[0], type:"normal", radius:18, hp:1, maxHp:1, flap:0, direction:-1, y:170, startY:170 };
    game.birds = [];
    modes.renderer.draw();
    // A single full-bleed landscape must also cover the old border with the same sky wash.
    const sky = x => {
      const p = view.project(x,37);
      return ctx.getImageData(Math.round(p.x),Math.round(p.y),1,1).data;
    };
    const jumps = [0,720].map(x => {
      const a = sky(x-2), b = sky(x+2);
      return Math.max(...[0,1,2].map(i => Math.abs(a[i]-b[i])));
    });
    const sites = [-12,732];
    const sample = (x,y) => {
      const p = view.project(x,y);
      return ctx.getImageData(Math.round(p.x)-2,Math.round(p.y)-2,4,4).data;
    };
    const before = sites.map(x => [sample(x,170),sample(x,170-18*1.4-2)]);
    game.birds = sites.map((x,i) => ({...bird,x,id:"edge-"+i}));
    modes.renderer.draw();
    const painted = sites.map((x,i) => [170,170-18*1.4-2].map((y,j) =>
      sample(x,y).some((channel,k) => Math.abs(channel-before[i][j][k])>12)));
    return { jumps, painted };
  });
  assert.ok(pixels.jumps.every(j => j < 8), JSON.stringify(pixels.jumps));
  assert.deepEqual(pixels.painted, [[true,true],[true,true]], "bird and health bar beyond each former seam");
  for (const x of [-12,732]) {
    const previous = await page.evaluate(() => BirdRush.debug.stateApi.game.score);
    await stageClick(page,x,170);
    assert.ok(await page.evaluate(() => BirdRush.debug.stateApi.game.score)>previous);
  }
}, {viewport:{width:2040,height:1124}, reducedMotion:"reduce"});

browserTest("fullscreen hunting draws 150 frames at desktop and phone pixel densities",async(page,url)=>{
  for(const [width,height,dpr] of [[1920,1080,1],[390,844,3]]) {
    const ctx=await page.context().browser().newContext({viewport:{width,height},deviceScaleFactor:dpr});
    try {
      const view=await ctx.newPage(), errors=[];
      view.on("pageerror",err=>errors.push(err.message));
      view.on("console",msg=>{if(msg.type()==="error")errors.push(msg.text());});
      await view.goto(url); await view.click("#tutorialCloseButton");await openOutings(view);
      await view.click("#startButton");
      const metrics=await view.evaluate(async()=>{
        const {modes}=BirdRush.debug, times=[];
        for(let i=0;i<150;i++) {
          await new Promise(requestAnimationFrame);
          const start=performance.now();modes.renderer.draw();times.push(performance.now()-start);
        }
        times.sort((a,b)=>a-b);
        return {p95:times[142],max:times[149],over50:times.filter(ms=>ms>50).length};
      });
      console.log("Hunt draw",width+"×"+height,"DPR",dpr,JSON.stringify(metrics));
      assert.ok(metrics.p95<12 && metrics.over50===0);assert.deepEqual(errors,[]);
    } finally {await ctx.close();}
  }
});

for(const [width,height] of [[1440,900],[1280,720]]) browserTest("Every journal sheet fits "+width+" × "+height,async(page,url)=>{
  const village=require("./village-fixture.cjs")();await village.install(page.context());
  await page.goto(url);
  async function inspect(name,selector=".menu-panel"){
    const sheet=page.locator(selector);
    await sheet.evaluate(async el=>{await Promise.all(el.getAnimations().map(a=>a.finished));});
    const defects=await sheet.evaluate(el=>{
      const r=el.getBoundingClientRect(), root=document.scrollingElement, errors=[];
      if(root.scrollHeight>root.clientHeight || root.scrollWidth>root.clientWidth)errors.push("page scroll");
      if(r.top<15.9 || r.left<15.9 || r.bottom>innerHeight-15.9 || r.right>innerWidth-15.9 ||
        Math.abs(r.left+r.width/2-innerWidth/2)>2 || Math.abs(r.top+r.height/2-innerHeight/2)>2)errors.push("sheet bounds "+JSON.stringify(r));
      if(el.scrollWidth>el.clientWidth+1)errors.push("horizontal overflow");
      if(/[\u3400-\u9fff]|\b(?:supabase|jsonb|jwt|rls|http)\b/i.test(el.innerText))errors.push("player copy");
      function visibleBounds(rect, parent) {
        let {left,top,right,bottom} = rect;
        for(let node=parent; node && el.contains(node); node=node.parentElement) {
          const style=getComputedStyle(node), box=node.getBoundingClientRect();
          if(/auto|scroll|hidden|clip/.test(style.overflowX)){left=Math.max(left,box.left);right=Math.min(right,box.right);}
          if(/auto|scroll|hidden|clip/.test(style.overflowY)){top=Math.max(top,box.top);bottom=Math.min(bottom,box.bottom);}
        }
        return right>left && bottom>top ? {left,right,top,bottom} : null;
      }
      function overlaps(a,b){return Math.min(a.right,b.right)-Math.max(a.left,b.left)>2 && Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>2;}
      const controls=[...el.querySelectorAll("button,input,select,textarea,summary")].map(e=>[e,visibleBounds(e.getBoundingClientRect(),e.parentElement)]).filter(([,b])=>b);
      for(const [i,[e,b]] of controls.entries()){
        if(e.scrollWidth>e.clientWidth+2 && e.tagName==="BUTTON") errors.push("clipped "+e.textContent);
        for(const [other,c] of controls.slice(i+1))if(!e.contains(other) && !other.contains(e) && overlaps(b,c))errors.push("overlapping controls "+e.textContent+" / "+other.textContent);
      }
      const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT), painted=[];
      while(walker.nextNode()){
        const node=walker.currentNode, parent=node.parentElement;
        if(!node.textContent.trim() || !parent.checkVisibility({checkVisibilityCSS:true}) || parent.closest("select,textarea"))continue;
        const range=document.createRange();range.selectNodeContents(node);
        for(const line of range.getClientRects()){
          const box=visibleBounds(line,parent);if(!box)continue;
          if(box.right-box.left>4 && line.width-(box.right-box.left)>3)errors.push("cropped text "+node.textContent.trim());
          for(const previous of painted)if(overlaps(previous.box,box))errors.push("overlapping text "+previous.text+" / "+node.textContent.trim());
          painted.push({box,text:node.textContent.trim()});
        }
      }
      return errors;
    });
    assert.deepEqual(defects,[],name+" "+JSON.stringify(defects));
    if(width===1440 && process.env.BIRD_MODAL_DIR) await page.screenshot({path:require("node:path").join(process.env.BIRD_MODAL_DIR,name+".jpg"),quality:82});
  }
  async function menu(name){await page.click('.dock [data-open="'+name+'"]');}
  async function close(){await page.click("#menuCloseButton");}
  await inspect("field-guide",".tutorial-panel");await page.click("#tutorialCloseButton");
  await page.click("[data-account-open]");await inspect("account","[data-account-dialog]");
  await page.click('[data-auth-mode="register"]');await page.fill('[name="username"]',"journal_wren");await page.fill('[name="password"]',"paper-forest");await page.click('[value="register"]');await page.waitForFunction(()=>!!BirdRush.debug.modes.account.profile());await page.click("[data-account-close]");
  const owner = village.db.profiles[0].id, neighbor = "lark";
  village.db.profiles.push({id:neighbor,username:"Lark",friend_code:"BR-4829",avatar:"classic",best_score:320});
  village.db.friendships.push({requester_id:neighbor,addressee_id:owner,status:"accepted"});
  village.db.farm_steal_logs.push({id:"visit",owner_id:owner,thief_id:neighbor,thief_username:"Lark",crop_id:"carrot",created_at:new Date(Date.now()-300000).toISOString()});
  await page.evaluate(()=>{const {storage}=BirdRush.debug;storage.saveCoins(125);storage.addLeaderboardEntry("woodland",{name:"Wren",score:320,at:Date.now()});storage.addLootToBag({golden_carrot:2,carrot:3});});
  for(const name of ["shop","furniture","market","bag","friends","achievements","tasks","settings"]){
    if(name==="tasks") await page.evaluate(()=>{BirdRush.debug.stateApi.game.huntHits=20;});
    await menu(name);
    if(name==="friends") await page.locator(".friend-list article").first().waitFor();
    if(name==="shop") await page.locator(".weapon-card").nth(1).click();
    await inspect(name);
    if(name==="tasks"){
      const balance=await page.evaluate(()=>BirdRush.debug.storage.getCoins());
      await page.locator(".task-progress button:enabled").click();
      assert.equal(await page.evaluate(()=>BirdRush.debug.storage.getCoins()-BirdRush.config.taskRewards["hits-20"]),balance);
      assert.equal(await page.locator(".task-progress button:enabled").count(),0);
    }
    if(name==="market"){await page.click('[data-market-tab="loot"]');await inspect("sell-loot");}
    if(name==="friends"){await page.getByRole("button",{name:"Farm Log",exact:true}).click();await inspect("farm-log");}
    if(name==="bag"){await page.click("#openAppearanceButton");await inspect("appearance");await close();await menu("bag");await page.click("#openHuntingBagButton");await inspect("hunting-bag");await close();await menu("bag");await page.click('[data-pane="bag"] [data-open="leaderboard"]');await inspect("leaderboard");}
    await close();
  }
  await openOutings(page);await inspect("outings",".overlay-inner");
  await page.click("#startButton");await page.evaluate(()=>{const {modes,stateApi:{game}}=BirdRush.debug;game.score=420;game.runHits=12;modes.hunting.endHunting("cleared");});await inspect("settlement",".overlay-inner");
  await page.click("[data-result-menu]");await page.evaluate(require("./room-fixture.cjs"));await menu("online");await inspect("arena");await close();await openOutings(page);await page.click('[data-mode="pk"]');await page.fill("#pkRoomInput","PAPER");await page.click("#connectPkButton");await page.waitForSelector("#pkWaitingLobby");await inspect("lobby");
},{viewport:{width,height}});
