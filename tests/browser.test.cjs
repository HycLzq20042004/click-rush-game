const test = require("node:test");
const assert = require("node:assert/strict");
const { withBrowser, fileUrl, stageClick } = require("../scripts/browser.cjs");

function browserTest(name, fn, options = {}) {
  test(name, () => withBrowser(async (browser, url) => {
    const page = await browser.newPage(options);
    const errors = [];
    page.on("pageerror", err => errors.push(err.message));
    page.on("console", msg => { if (msg.type() === "error") errors.push(msg.text()); });
    page.on("requestfailed", req => errors.push(req.url() + " " + req.failure().errorText));
    await fn(page, url);
    assert.deepEqual(errors, []);
  }));
}

browserTest("HTTP canvas, shot, reload, pause, farm and server settings", async (page, url) => {
  await page.goto(url);
  await page.click("#tutorialCloseButton");
  assert.ok(await page.locator("#game").evaluate(canvas => {
    const pixels = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height);
    return canvas.width > 300 && canvas.height > 200 && new Set(new Uint32Array(pixels.data.buffer)).size > 32;
  }));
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
  await page.click('[data-mode="farm"]');
  await page.click("#startButton");
  await stageClick(page, 115, 425);
  assert.ok(await page.evaluate(() => BirdRush.debug.stateApi.farm.plots[0].crop));
  await page.click("#quitButton");
  await page.click("#openSettingsButton");
  await page.click(".pk-server-settings summary");
  assert.ok(await page.locator("[data-pk-url]").isEditable());
  assert.ok(await page.locator("[data-pk-key]").isEditable());
});

browserTest("file URL loads classic scripts and starts a hunt", async page => {
  await page.goto(fileUrl);
  await page.click("#tutorialCloseButton");
  await page.click("#startButton");
  assert.equal(await page.evaluate(() => BirdRush.debug.stateApi.game.activeMode), "hunting");
});

browserTest("touch controls, portrait and landscape logical coordinates", async (page, url) => {
  await page.goto(url);
  await page.tap("#tutorialCloseButton");
  assert.equal(await page.locator("#touchReload").isVisible(), false);
  await page.tap("#startButton");
  for (const [width, height] of [[390, 844], [844, 390]]) {
    await page.setViewportSize({ width, height });
    const canvas = page.locator("#game");
    await canvas.scrollIntoViewIfNeeded();
    const box = await canvas.boundingBox();
    await page.touchscreen.tap(box.x + box.width / 4, box.y + box.height / 3);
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
  await page.click('[data-bot="easy"]');
  await page.clock.runFor(3500);
  assert.equal(await page.textContent("#pkPlayerTwoName"), "Bot (easy)");
  await page.clock.runFor(62000);
  assert.ok(await page.locator("#restartPkButton").isVisible());
  assert.ok(Number(await page.textContent("#pkPlayerTwoScore")) > 0);
  await page.click("#restartPkButton");
  await page.clock.runFor(3100);
  assert.equal(await page.evaluate(() => BirdRush.debug.stateApi.pk.match.phase), "playing");
});

browserTest("save transfer UI rejects corruption and restores an exported player", async (page, url) => {
  await page.goto(url);
  await page.click("#tutorialCloseButton");
  await page.fill("#playerNameInput", "燕子");
  await page.click("#openSettingsButton");
  await page.click("[data-export-save]");
  const code = await page.inputValue("[data-save-code]");
  assert.ok(code.length > 50);
  await page.click("#menuCloseButton");
  await page.fill("#playerNameInput", "Changed");
  await page.click("#openSettingsButton");
  page.on("dialog", dialog => dialog.accept());
  await page.fill("[data-save-code]", "bad");
  await page.click("[data-import-save]");
  assert.match(await page.textContent("#achievementToast"), /invalid/i);
  assert.equal(await page.inputValue("#playerNameInput"), "Changed");
  await page.fill("[data-save-code]", code);
  await page.click("[data-import-save]");
  assert.equal(await page.inputValue("#playerNameInput"), "燕子");
});
