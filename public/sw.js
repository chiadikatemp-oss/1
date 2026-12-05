const CACHE_PREFIX = "policyguard-offline-";
const CACHE_NAME = `${CACHE_PREFIX}v1`;
const scopeUrl = self.registration.scope;
const shellUrls = [
  new URL("./", scopeUrl).href,
  new URL("index.html", scopeUrl).href,
  new URL("manifest.webmanifest", scopeUrl).href,
  new URL("icons/icon.svg", scopeUrl).href,
  new URL("icons/icon-192.png", scopeUrl).href,
  new URL("icons/icon-512.png", scopeUrl).href,
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(shellUrls))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys
        .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
        .map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const requestUrl = new URL(request.url);
  if (requestUrl.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const appShell = await cache.match(new URL("index.html", scopeUrl).href);
      if (appShell) {
        event.waitUntil(fetch(new URL("index.html", scopeUrl).href)
          .then((response) => response.ok ? cache.put(new URL("index.html", scopeUrl).href, response) : undefined)
          .catch(() => undefined));
        return appShell;
      }
      try {
        return await fetch(request);
      } catch {
        return new Response("PolicyGuard is not cached yet. Connect once to install the offline app, then try again.", {
          status: 503,
          headers: { "Content-Type": "text/plain; charset=utf-8" },
        });
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cached = await caches.match(request, { ignoreSearch: true });
    if (cached) return cached;
    return fetch(request);
  })());
});
