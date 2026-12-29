
const CACHE = "monaka-zukan-v7";
const FILES = [
  "./",
  "./index.html",
  "./manifest.json"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE).then(cache =>
      cache.addAll(FILES.map(file => new Request(file, { cache: "reload" })))
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(key => key !== CACHE)
          .map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;

  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // ページ本体はオンライン時に必ず最新版を取りに行く。
  // URLの表記（末尾の / や index.html の有無、クエリ）で
  // 古いキャッシュが残り続けるのを防ぐ。オフライン時のみキャッシュを使う。
  if (event.request.mode === "navigate" || event.request.destination === "document") {
    event.respondWith(
      fetch(event.request, { cache: "no-store" })
        .then(response => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then(cache => {
              cache.put("./index.html", copy.clone());
              cache.put("./", copy);
            });
          }
          return response;
        })
        .catch(() =>
          caches.match("./index.html", { ignoreSearch: true })
            .then(cached => cached || caches.match(event.request, { ignoreSearch: true }))
        )
    );
    return;
  }

  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then(cached => {
      if (cached) return cached;

      return fetch(event.request).then(response => {
        if (response.ok && response.type === "basic") {
          const copy = response.clone();
          caches.open(CACHE).then(cache =>
            cache.put(event.request, copy)
          );
        }
        return response;
      });
    })
  );
});
