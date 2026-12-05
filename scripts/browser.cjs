const { chromium } = require("playwright");
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const root = path.resolve(__dirname, "..");
const fileUrl = pathToFileURL(path.join(root, "index.html")).href;
const chrome = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const mime = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".ico": "image/x-icon", ".mp3": "audio/mpeg" };

async function withBrowser(run) {
  const browser = await chromium.launch({
    executablePath: !process.env.CI && fs.existsSync(chrome) ? chrome : undefined,
  });
  const server = http.createServer(async (req, res) => {
    try {
      const pathname = new URL(req.url, "http://localhost").pathname;
      if (!/^\/(?:index\.html|sw\.js|style\.css|js\/[\w/-]+\.js|assets\/[\w/-]+\.(?:ico|png|mp3|svg))?$/.test(pathname)) {
        res.writeHead(404).end();
        return;
      }
      const file = path.join(root, pathname === "/" ? "index.html" : pathname);
      const data = await fs.promises.readFile(file);
      const headers = { "Content-Type": mime[path.extname(file)] };
      if (path.extname(file) === ".mp3") {
        headers["Accept-Ranges"] = "bytes";
        const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || "");
        if (range) {
          const start = Number(range[1]);
          const end = Math.min(range[2] ? Number(range[2]) : data.length - 1, data.length - 1);
          if (start > end) { res.writeHead(416).end(); return; }
          res.writeHead(206, { ...headers, "Content-Range": "bytes " + start + "-" + end + "/" + data.length,
            "Content-Length": end - start + 1 }).end(data.subarray(start, end + 1));
          return;
        }
      }
      res.writeHead(200, { ...headers, "Content-Length": data.length }).end(data);
    } catch {
      res.writeHead(404).end();
    }
  });
  try {
    await new Promise((resolve, reject) => server.once("error", reject).listen(0, "127.0.0.1", resolve));
    await run(browser, "http://127.0.0.1:" + server.address().port);
  } finally {
    try { await browser.close(); }
    finally { if (server.listening) await new Promise(resolve => server.close(resolve)); }
  }
}

async function stageClick(page, x, y) {
  const canvas = page.locator("#game");
  const rect = await canvas.boundingBox();
  const scale = Math.min(rect.width/720, rect.height/480);
  await canvas.click({ position: { x: (rect.width-720*scale)/2+x*scale, y: (rect.height-480*scale)/2+y*scale } });
}

module.exports = { withBrowser, fileUrl, stageClick };
