const CACHE_PREFIX = "europe-trip-2027-";
const CACHE = CACHE_PREFIX + "v74";
const CORE = [
  "./",
  "./index.html",
  "./styles.css",
  "./europa-winter.css",
  "./skyline-art.js",
  "./enc.js",
  "./gate.js",
  "./app.js",
  "./flex-ui.js",
  "./flex-journal.css",
  "./manifest.json",
  "./assets/img/hero.jpg",
  "./assets/img/d1.jpg", "./assets/img/d2.jpg", "./assets/img/d3.jpg", "./assets/img/d4.jpg",
  "./assets/img/d5.jpg", "./assets/img/d6.jpg", "./assets/img/d7.jpg", "./assets/img/d8.jpg",
  "./assets/img/d9.jpg", "./assets/img/d10.jpg", "./assets/img/d11.jpg", "./assets/img/d12.jpg",
  "./assets/img/d13.jpg", "./assets/img/d14.jpg", "./assets/img/d15.jpg", "./assets/img/d16.jpg",
  "./assets/img/ce-bud-parl.jpg", "./assets/img/ce-bud-bastion.jpg",
  "./assets/img/ce-vie-city.jpg", "./assets/img/ce-vie-palace.jpg",
  "./assets/img/ce-szg-oldtown.jpg", "./assets/img/ce-szg-hallstatt.jpg",
  "./assets/img/ce-prg-bridge.jpg", "./assets/img/ce-prg-square.jpg",
  "./assets/img/hotel-london.jpg", "./assets/img/hotel-bcn.jpg", "./assets/img/hotel-paris.jpg",
  "./assets/audio/p0.mp3", "./assets/audio/p1.mp3", "./assets/audio/p2.mp3", "./assets/audio/p3.mp3",
  "./assets/audio/p4.mp3", "./assets/audio/p5.mp3", "./assets/audio/p6.mp3", "./assets/audio/p7.mp3",
  "./assets/audio/p8.mp3", "./assets/audio/p9.mp3", "./assets/audio/p10.mp3", "./assets/audio/p11.mp3",
  "./assets/audio/p12.mp3",
  "./icons/icon-192.png", "./icons/icon-512.png"
];

self.addEventListener("install", e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(CORE.map(u => new Request(u, { cache: "reload" }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith(CACHE_PREFIX) && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;
  const isImage = /\.(jpg|jpeg|png|webp|mp3)$/i.test(url.pathname);

  if (isImage) {
    e.respondWith(
      caches.match(e.request).then(hit => hit || fetch(e.request).then(res => {
        if (res && res.status === 200) {
          const clone = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, clone));
        }
        return res;
      }))
    );
    return;
  }

  e.respondWith(
    fetch(e.request).then(res => {
      if (res && res.status === 200 && (res.type === "basic" || res.type === "cors")) {
        const clone = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, clone));
      }
      return res;
    }).catch(() => {
      const sameOrigin = new URL(e.request.url).origin === self.location.origin;
      return caches.match(e.request, { ignoreSearch: sameOrigin });
    })
  );
});
