// Revalidate only the game document. Its versioned scripts and art keep their normal cache policy.
self.addEventListener("install", event => event.waitUntil(self.skipWaiting()));
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));
self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.mode !== "navigate" || request.method !== "GET") return;
  const url = new URL(request.url);
  const scope = new URL(self.registration.scope);
  if (url.origin !== scope.origin ||
      (url.pathname !== scope.pathname && url.pathname !== scope.pathname + "index.html")) return;
  event.respondWith(fetch(request, { cache: "reload" }).catch(() =>
    fetch(request.url, { cache: "only-if-cached", mode: "same-origin" })
  ));
});
