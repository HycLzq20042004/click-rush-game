const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const file = dir + "/" + entry.name;
    return entry.isDirectory() ? walk(file) : [file];
  });
}

const scripts = walk("js").filter(file => file.endsWith(".js"));
const html = fs.readFileSync("index.html", "utf8");
const config = require("../js/config.js");
const drawings = fs.readdirSync("assets/plates").filter(name => name.endsWith(".png"));
const illustrated = new Set(drawings.map(name => name.slice(0, -4)));
const aliases = { normal_bird: "sparrow", tough_bird: "falcon", golden_bird: "golden" };
for (const id of [
  ...config.achievements.map(item => item.id), ...config.weaponCatalog.map(item => item.id),
  ...config.marketItems.map(item => aliases[item.itemId] || item.itemId),
  "gold-swatch", ...Object.keys(config.avatarOptions), ...Object.keys(config.skinOptions), ...Object.keys(config.genderOptions),
]) assert.ok(illustrated.has(id), "Missing illustration " + id);
const ico = fs.readFileSync("assets/bird-rush.ico");
assert.equal(ico.readUInt16LE(2), 1);
const sizes = Array.from({ length: ico.readUInt16LE(4) }, (_, i) => ico[6 + 16*i] || 256);
assert.deepEqual(sizes, [16, 32, 48, 64, 128, 256]);
console.log(drawings.length + " artwork PNGs; ICO contains " + sizes.join("/") + " px");

const pkLibrary = html.match(/<template id="pkLibrary">\s*(<script\b[^>]+>)/)?.[1] || "";
assert.ok(pkLibrary.includes('src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.2/dist/umd/supabase.js"'));
assert.ok(pkLibrary.includes('integrity="sha384-A97u3Qnt9GZHURO9YJZRe7VQgGUeFzcv6I1oIGnUTxQrCxnpQMwR0/G8F2zt9abZ"'));
assert.ok(pkLibrary.includes('crossorigin="anonymous"'));
const styleVersion = html.match(/<link rel="stylesheet" href="style\.css\?v=([^"]+)"/)?.[1];
assert.equal(styleVersion, config.clientVersion, "style.css version must match clientVersion");
const loaded = [...html.matchAll(/<script src="(js\/[^"?]+)\?v=([^"]+)"/g)].map(match => {
  assert.equal(match[2], config.clientVersion);
  return match[1];
});
assert.deepEqual([...loaded].sort(), [...scripts].sort());
for (const dependency of ["art-sprites", "art-scene", "art-catalog", "art-cottage"]) {
  assert.ok(loaded.indexOf("js/art-sprites.js") <= loaded.indexOf("js/" + dependency + ".js"));
  assert.ok(loaded.indexOf("js/" + dependency + ".js") < loaded.indexOf("js/renderer.js"));
}
for (const asset of ["assets/favicon.png", "assets/icon-512.png", "assets/bird-rush.ico"]) {
  assert.ok(html.includes(asset) && fs.existsSync(asset), "Missing icon " + asset);
}
assert.ok(loaded.indexOf("js/storage.js") < loaded.indexOf("js/account.js"));
for (const module of ["cottage","friends","account"]) assert.ok(loaded.indexOf("js/" + module + ".js") < loaded.indexOf("js/main.js"));
assert.equal(loaded.at(-1), "js/main.js");
for (const file of scripts) {
  execFileSync(process.execPath, ["--check", file]);
  const source = fs.readFileSync(file, "utf8");
  assert.doesNotMatch(source, /^\s*(?:import|export)\s/m);
  assert.doesNotMatch(source, /\beval\s*\(|new\s+Function\s*\(|document\.write\s*\(/);
  assert.doesNotMatch(source, /\.innerHTML\b|\.outerHTML\b|insertAdjacentHTML\s*\(/);
  if (file !== "js/storage.js") assert.doesNotMatch(source, /\blocalStorage\b/);
}
const runtime = scripts.map(file => fs.readFileSync(file, "utf8")).join("\n");
const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
const references = new Set([
  ...[...runtime.matchAll(/\bels\.(\w+)/g)].map(match => match[1]),
  ...[...runtime.matchAll(/getElementById\("([^"]+)"\)/g)].map(match => match[1]),
]);
assert.equal(new Set(ids).size, ids.length, "Duplicate DOM ID");
assert.deepEqual([...references].sort(), [...ids].sort(), "DOM ID references and markup differ");
const css = fs.readFileSync("style.css", "utf8");
const classes = new Set([...css.matchAll(/\.([a-zA-Z_-][\w-]*)/g)].map(match => match[1]));
for (const cls of classes) {
  assert.match(html + runtime, new RegExp("(?<![\\w-])" + cls + "(?![\\w-])"), "Unused CSS class " + cls);
}
const dock = html.match(/<nav class="dock"[^>]*>([\s\S]*?)<\/nav>/)[1];
const dockItems = [...dock.matchAll(/data-open="([^"]+)"[^>]*><img src="(assets\/icons\/[^"]+\.svg)"/g)];
assert.equal(dockItems.length, 9);
assert.equal(new Set(dockItems.map(item => item[1])).size, 9);
for (const [, , file] of dockItems) {
  const svg = fs.readFileSync(file, "utf8");
  assert.match(svg, /viewBox="0 0 32 32"/);
  assert.match(svg, /stroke="#262320"/);
}
const uiSource = fs.readFileSync("js/ui.js", "utf8");
const registered = [...uiSource.match(/const ids = \[([\s\S]*?)\];/)[1].matchAll(/"(\w+)"/g)].map(m => m[1]);
for (const id of registered) assert.ok(ids.includes(id), "Missing registered ID " + id);
for (const match of css.matchAll(/(?:^|[,\s:(])#([a-zA-Z][\w-]*)(?=[\s.{:[,)])/gm)) {
  if (!/^(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.test(match[1]))
    assert.ok(ids.includes(match[1]), "Missing CSS target " + match[1]);
}
console.log("Nine SVG Dock actions and targets verified");
const readme = fs.readFileSync("README.md", "utf8");
const links = [...readme.matchAll(/(?:\]\(|(?:src|href)=")([^\s")]+)/g)].map(match => match[1]);
for (const link of links.filter(link => !/^(?:https?:|#)/.test(link))) {
  assert.ok(fs.existsSync(path.resolve(link)), "Missing README target " + link);
}
console.log(ids.length + " DOM IDs, " + classes.size + " CSS classes: all referenced");
console.log("Supabase SDK version, SHA-384 SRI pin and CORS attribute OK");
console.log(scripts.length + " classic scripts: syntax, HTML references, safety and local README links OK");
