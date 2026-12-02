const fs = require("node:fs/promises");
const path = require("node:path");
const { withBrowser } = require("./browser.cjs");
const assets = path.resolve(__dirname, "../assets");

// Optional art export. All finished PNGs ship with the game and open from disk.
function iconFrame(size) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const c = canvas.getContext("2d");
  c.scale(size / 64, size / 64);
  c.lineCap = c.lineJoin = "round";
  const { paint, oval, sparkle } = BirdRush.art;
  c.beginPath();
  c.roundRect(1, 1, 62, 62, 15);
  c.fillStyle = "#f4e6c5";
  c.fill();
  c.strokeStyle = "#575647";
  c.lineWidth = 1.8;
  c.stroke();
  oval(c, 34, 28, 23, 23, "#e9cb8f");
  paint(c, "M6 45 Q18 42 28 47 Q40 50 58 38 L58 48 Q36 63 8 51Z", "#c4c6a1", null);
  // A swallow banking into the sun. The eye and pale throat stay legible at 16 px.
  paint(
    c,
    "M22 37 L5 51 L17 48 L9 55 L29 46 Q39 47 45 36 Q49 34 50 29 L59 24 L50 25 Q48 17 41 20 Q37 21 34 28 Q25 27 14 9 Q12 21 17 30 L13 26 Q14 34 22 37Z",
    "#526e71",
    "#383c35",
    1.6,
  );
  paint(c, "M15 13 Q25 29 36 29 Q32 32 29 32 Q21 27 15 13Z", "#86a09a", null);
  paint(c, "M26 41 Q33 41 37 35 Q40 29 49 26 Q51 34 44 35 Q38 46 28 45Z", "#efd6a6", null);
  paint(c, "M43 33 Q44 28 49 27 L50 30 Q48 33 43 33Z", "#bd7756", null);
  oval(c, 45, 25, 1.9, 2, "#31352e");
  if (size >= 32) {
    oval(c, 45.5, 24.4, 0.65, 0.65, "#fff4db");
    paint(c, "M16 20 Q21 30 27 32 M17 28 Q22 34 26 35 M12 48 L22 42 M32 40 q4 -1 7 -6", null, "#d7c8a5", 0.8);
    sparkle(c, 52, 16, 3);
  }
  return canvas.toDataURL("image/png");
}

function png(url) {
  return Buffer.from(url.slice(url.indexOf(",") + 1), "base64");
}

function ico(frames) {
  const header = Buffer.alloc(6 + 16 * frames.length);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(frames.length, 4);
  let offset = header.length;
  frames.forEach(({ size, data }, i) => {
    const entry = 6 + 16 * i;
    header[entry] = header[entry + 1] = size % 256;
    header.writeUInt16LE(1, entry + 4);
    header.writeUInt16LE(32, entry + 6);
    header.writeUInt32LE(data.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += data.length;
  });
  return Buffer.concat([header, ...frames.map((frame) => frame.data)]);
}

withBrowser(async (browser) => {
  const page = await browser.newPage();
  // Export from the master drawings without loading menus or depending on existing PNGs.
  for (const file of ["js/config.js", "js/art-sprites.js", "js/art-catalog.js", "scripts/illustration-plates.js"]) {
    await page.addScriptTag({ path: path.resolve(__dirname, "..", file) });
  }
  const dir = path.join(assets, "plates");
  await fs.mkdir(dir, { recursive: true });
  const ids = await page.evaluate(() => BirdRush.plates.ids);
  for (const id of ids) {
    const url = await page.evaluate((id) => BirdRush.plates.illustration(id), id);
    await fs.writeFile(path.join(dir, id + ".png"), png(url));
  }
  const frames = [];
  for (const size of [16, 32, 48, 64, 128, 256, 512]) {
    const data = png(await page.evaluate(iconFrame, size));
    if (size <= 256) frames.push({ size, data });
    if (size === 64) await fs.writeFile(path.join(assets, "favicon.png"), data);
    if (size === 512) await fs.writeFile(path.join(assets, "icon-512.png"), data);
  }
  await fs.writeFile(path.join(assets, "bird-rush.ico"), ico(frames));
  console.log(ids.length + " illustrated plates and six ICO sizes exported");
}).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
