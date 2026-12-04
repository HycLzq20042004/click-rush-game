const fs = require("node:fs/promises");
const path = require("node:path");
const { withBrowser, fileUrl, stageClick } = require("./browser.cjs");
const { encode } = require("../js/challenge.js");

withBrowser(async (browser) => {
  const dir = path.resolve(process.argv[2] || "assets/screenshots");
  await fs.mkdir(dir, { recursive: true });
  const page = await browser.newPage({ viewport: { width: 1200, height: 960 }, deviceScaleFactor: 1.5 });
  page.on("pageerror", (error) => {
    throw error;
  });
  await page.addInitScript(() => {
    let seed = 78321;
    Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  });
  const start = new Date("2026-12-02T12:00:00Z");
  await page.clock.install({ time: start });
  await page.clock.pauseAt(new Date(start.getTime() + 10000));
  const capture = (name, selector = ".stage-wrap") =>
    page.locator(selector).screenshot({
      type: "jpeg",
      quality: 85,
      path: path.join(dir, name + ".jpg"),
    });
  async function aim(x, y) {
    const b = await page.locator("#game").boundingBox();
    await page.mouse.move(b.x + (x * b.width) / 720, b.y + (y * b.height) / 480);
  }
  async function composedFrame(mode) {
    for (let i = 0; i < 150; i++) {
      const target = await page.evaluate((mode) => {
        const { game, pk } = BirdRush.debug.stateApi;
        const birds = (mode === "pk" ? pk.match.birds : game.birds).filter(
          (b) => b.alive !== false && b.x > -b.radius * 1.6 && b.x < 720 + b.radius * 1.6,
        );
        if (
          birds.length < (mode === "pk" ? 2 : 3) ||
          birds.some((b) => {
            const margin = b.radius * 1.7;
            const belowPanel = b.y - b.radius * 1.5 > 52;
            const clearGap =
              mode === "pk"
                ? (b.x > 217 + margin && b.x < 310 - margin) || (b.x > 410 + margin && b.x < 508 - margin)
                : b.x > 170 + margin;
            return b.x < margin || b.x > 720 - margin || (!belowPanel && !clearGap);
          })
        )
          return null;
        const b = birds.find((b) => b.x > 140 && b.x < 565 && b.y > 100 && b.type === "normal");
        return b && { x: b.x, y: b.y };
      }, mode);
      if (target) return target;
      await page.clock.runFor(112);
    }
    throw new Error("Could not compose a complete " + mode + " frame");
  }

  await page.goto(fileUrl);
  await page.click("#tutorialCloseButton");
  await page.click("#startButton");
  await page.clock.runFor(2400);
  const target = await composedFrame("hunting");
  await stageClick(page, target.x, target.y);
  await page.clock.runFor(48);
  await capture("hunting");

  await page.click("#quitButton");
  await page.click("[data-result-menu]");
  await page.click('[data-mode="farm"]');
  // Seed inventory belongs only to this throwaway browser profile.
  await page.evaluate(() => BirdRush.debug.storage.addLootToBag({ gold_seed: 2 }));
  await page.click("#openHuntingBagButton");
  await page.click("#menuCloseButton");
  await page.selectOption("#cropSelect", "golden_carrot");
  await page.click("#startButton");
  for (const x of [116, 238, 482]) await stageClick(page, x, 425);
  await page.clock.runFor(15600);
  await stageClick(page, 604, 425);
  await aim(320, 194);
  await page.clock.runFor(220);
  await capture("farm");

  const token = encode({
    v: 1,
    mode: "pk",
    difficulty: "standard",
    name: "Robin",
    seconds: 40,
    score: 26,
    curve: [0, 3, 5, 9, 11, 13, 16, 19, 21, 24, 26],
  });
  await page.goto(fileUrl + "?challenge=" + token);
  await page.click("#acceptChallenge");
  await page.clock.runFor(3100);
  const ghostTarget = await composedFrame("pk");
  await aim(ghostTarget.x + 27, ghostTarget.y + 16);
  await page.clock.runFor(16);
  await capture("pk");
  if (process.argv[2]) {
    await page.goto(fileUrl);
    for (const [name, selector] of [
      ["shop", "#openShopButton"],
      ["achievements", "#openAchievementsButton"],
    ]) {
      await page.click(selector);
      await capture(name, ".menu-panel");
      await page.click("#menuCloseButton");
    }
  }
}).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
