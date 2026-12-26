const ASSETS = [];
const prefix = self.registration.scope + "svotify-shell-";
const cacheName = prefix + "svotify-shell-v1";
self.addEventListener("install", (e) =>
  e.waitUntil(
    (async () => {
      const cache = await caches.open(cacheName);
      await cache.addAll([
        "./",
        "./192.png",
        "./512.png",
        "./manifest.webmanifest",
        ...ASSETS,
      ]);
      await self.skipWaiting();
    })(),
  ),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith(prefix) && key !== cacheName)
          await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (
    !u.href.startsWith(self.registration.scope) ||
    e.request.method !== "GET" ||
    !/^\/(assets\/|192.png|512.png|manifest.webmanifest|$)/.test(
      u.href.slice(self.registration.scope.length - 1),
    )
  )
    return;
  e.respondWith(
    (async () => {
      const cache = await caches.open(cacheName);
      try {
        const response = await fetch(e.request);
        if (response.ok) await cache.put(e.request, response.clone());
        return response;
      } catch {
        return (
          (await cache.match(e.request, { ignoreVary: true })) ||
          Response.error()
        );
      }
    })(),
  );
});
