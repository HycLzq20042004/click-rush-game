// Always get a fresh entry document. JS, images and audio retain their normal caches.
self.addEventListener("install", event => event.waitUntil(self.skipWaiting()));
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));

async function openGame(event, url) {
  const entry = new URL("index.html", self.registration.scope).href;
  const cacheName = "bird-rush-entry:" + self.registration.scope;
  // Use a distinct internal URL even when Chromium reuses a navigation from disk.
  const source = new URL(entry);
  source.searchParams.set("_entry", Date.now().toString(36));
  try {
    const init = { cache: "no-store", credentials: "same-origin" };
    if (typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function") {
      init.signal = AbortSignal.timeout(4500);
    }
    const response = await fetch(source, init);
    if (response.ok) {
      const copy = response.clone();
      event.waitUntil(caches.open(cacheName).then(cache => cache.put(entry, copy)).catch(() => {}));
      return response;
    }
    const saved = await caches.match(entry, { cacheName });
    return saved || response;
  } catch (error) {
    const saved = await caches.match(entry, { cacheName });
    return saved || fetch(url, { cache: "only-if-cached", mode: "same-origin" });
  }
}

self.addEventListener("fetch", event => {
  const request = event.request;
  const scope = new URL(self.registration.scope);
  const url = new URL(request.url);
  if (request.mode === "navigate" && request.method === "GET" && url.origin === scope.origin &&
      (url.pathname === scope.pathname || url.pathname === scope.pathname + "index.html")) {
    event.respondWith(openGame(event, url));
  }
});
