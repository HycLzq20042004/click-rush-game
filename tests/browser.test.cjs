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
