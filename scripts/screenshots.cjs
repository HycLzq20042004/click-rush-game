const path = require("node:path");
const fs = require("node:fs/promises");
const { withBrowser, stageClick } = require("./browser.cjs");

withBrowser(async (browser, url) => {
  const dir = path.resolve(__dirname, "../assets/screenshots");
  await fs.mkdir(dir, { recursive: true });
  const page = await browser.newPage({ viewport: { width: 1200, height: 920 }, deviceScaleFactor: 1.5 });
  const capture = (selector, name) => page.locator(selector).screenshot({
    type: "jpeg", quality: 82, path: path.join(dir, name + ".jpg"),
  });
  await page.goto(url);
  await page.click("#tutorialCloseButton");
  await page.click("#startButton");
  const target = await page.waitForFunction(() => {
    const birds = BirdRush.debug.stateApi.game.birds;
    // Leave room for the next few animation frames and the Rush meter.
    if (birds.some(b => (Math.abs(b.x) < 70 || Math.abs(b.x - 720) < 70) ||
        (b.x > 0 && b.x < 200 && b.y < 80))) return false;
    const visible = birds.filter(b => b.x > 85 && b.x < 635);
    return visible.length >= 3 && visible.find(b => b.type !== "bomb" && b.x > 180 && b.x < 560 && b.y > 85);
  });
  const { x, y } = await target.jsonValue();
  await stageClick(page, x, y);
  await page.waitForFunction(() => BirdRush.debug.stateApi.game.runHits > 0 &&
    BirdRush.debug.stateApi.game.floatingTexts.some(item => item.text.includes("+")));
  await capture(".stage-wrap", "hunting");
  await page.click("#quitButton");
  await page.click('[data-mode="farm"]');
  await page.click("#startButton");
  for (const x of [115, 238, 360]) await stageClick(page, x, 425);
  const farmBird = await page.waitForFunction(() => BirdRush.debug.stateApi.farm.birds.find(b => b.x > 140 && b.x < 540));
  const aim = await farmBird.jsonValue();
  const bounds = await page.locator("#game").boundingBox();
  await page.mouse.move(bounds.x + aim.x * bounds.width / 720, bounds.y + aim.y * bounds.height / 480);
  await capture(".stage-wrap", "farm");
  await page.click("#quitButton");
  await page.click('[data-mode="pk"]');
  await page.click('[data-bot="hard"]');
  await page.waitForFunction(() => {
    const { game, pk } = BirdRush.debug.stateApi;
    const birds = pk.match.birds.filter(b => b.x > -45 && b.x < 765);
    if (pk.match.scores.player2 < 2 || birds.filter(b => b.alive).length < 2 ||
        birds.some(b => b.x < 50 || b.x > 670 || (b.y < 100 && (b.x < 260 || b.x > 530)))) return false;
    // Hold this rendered frame while Playwright captures the complete stage.
    cancelAnimationFrame(game.animationId);
    return true;
  });
  await capture(".stage-wrap", "pk");
}).catch(error => { console.error(error); process.exitCode = 1; });
