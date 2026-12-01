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
const pkLibrary = html.match(/<template id="pkLibrary">\s*(<script\b[^>]+>)/)?.[1] || "";
assert.ok(pkLibrary.includes('src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.2/dist/umd/supabase.js"'));
assert.ok(pkLibrary.includes('integrity="sha384-A97u3Qnt9GZHURO9YJZRe7VQgGUeFzcv6I1oIGnUTxQrCxnpQMwR0/G8F2zt9abZ"'));
assert.ok(pkLibrary.includes('crossorigin="anonymous"'));
const loaded = [...html.matchAll(/<script src="(js\/[^"]+)"/g)].map(match => match[1]);
assert.deepEqual([...loaded].sort(), [...scripts].sort());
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
const readme = fs.readFileSync("README.md", "utf8");
const links = [...readme.matchAll(/(?:\]\(|(?:src|href)=")([^\s")]+)/g)].map(match => match[1]);
for (const link of links.filter(link => !/^(?:https?:|#)/.test(link))) {
  assert.ok(fs.existsSync(path.resolve(link)), "Missing README target " + link);
}
console.log(ids.length + " DOM IDs, " + classes.size + " CSS classes: all referenced");
console.log("Supabase SDK version, SHA-384 SRI pin and CORS attribute OK");
console.log(scripts.length + " classic scripts: syntax, HTML references, safety and local README links OK");
