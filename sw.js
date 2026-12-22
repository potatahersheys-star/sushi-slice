/* Sushi Slice — the offline helper (a "service worker").
   Once the game has been opened from a website, the browser runs this file in the background. It keeps a copy of
   the game's files, so the game, and the app you get by installing it, still opens without the internet.
   It always asks the website first, so players get your newest version whenever they're online. */
'use strict';
const CACHE = 'sushi-slice-v1';

/* Saved as soon as the game is first opened. When you add a file to index.html, add it here too. */
const FILES = [
  './', 'manifest.webmanifest', 'css/style.css',
  'js/core.js', 'js/poly.js', 'js/solver.js', 'js/levels.js', 'js/leveldata.js', 'js/generator.js',
  'js/art.js', 'js/shop.js', 'js/audio.js', 'js/game.js', 'js/ui.js', 'js/install.js'
];
const FONTS = /^https:\/\/fonts\.(googleapis|gstatic)\.com\//;

self.addEventListener('install', e => {
  self.skipWaiting();
  // one missing file shouldn't stop the rest from being saved
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(FILES.map(f => c.add(new Request(f, { cache: 'no-cache' })).catch(() => {})))));
});

self.addEventListener('activate', e => {
  // throw away copies kept under an older name (only if CACHE is ever renamed)
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('sushi-slice-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || (req.cache === 'only-if-cached' && req.mode !== 'same-origin')) return;
  if (new URL(req.url).origin === self.location.origin) e.respondWith(newest(e));
  else if (FONTS.test(req.url)) e.respondWith(saved(e));
});

/** The game's own files: the newest from the website, or the saved copy when there's no internet. */
async function newest(e) {
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(e.request);
    if (res.status === 200) e.waitUntil(cache.put(e.request, res.clone()));
    return res;
  } catch (err) {
    const copy = await cache.match(e.request, { ignoreSearch: true, ignoreVary: true }) ||
      (e.request.mode === 'navigate' && await cache.match('./', { ignoreVary: true }));
    if (copy) return copy;
    throw err;
  }
}

/** The fonts from Google: the saved copy straight away (it is refreshed in the background for next time). */
async function saved(e) {
  const cache = await caches.open(CACHE);
  const copy = await cache.match(e.request);
  const net = fetch(e.request).then(res => {
    if (res.status === 200 || res.type === 'opaque') return cache.put(e.request, res.clone()).then(() => res);
    return res;
  });
  if (!copy) return net;
  e.waitUntil(net.catch(() => {}));
  return copy;
}
