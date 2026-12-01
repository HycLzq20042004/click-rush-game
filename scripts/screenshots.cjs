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
    const visible = BirdRush.debug.stateApi.game.birds.filter(b => b.x > 85 && b.x < 635);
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
  await page.waitForFunction(() => BirdRush.debug.stateApi.farm.birds.some(b => b.x > 80 && b.x < 640));
  await capture(".stage-wrap", "farm");
  await page.click("#quitButton");
  await page.click('[data-mode="pk"]');
  await page.click('[data-bot="hard"]');
  await page.waitForFunction(() => BirdRush.debug.stateApi.pk.match.scores.player2 > 1 &&
    BirdRush.debug.stateApi.pk.match.birds.some(b => b.alive && b.x > 50 && b.x < 650));
  await capture(".stage-wrap", "pk");
}).catch(error => { console.error(error); process.exitCode = 1; });
