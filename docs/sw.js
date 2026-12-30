// Offline-Kopie. Der Name beginnt mit „einnahmen-“, damit andere Apps auf derselben Adresse unberührt bleiben.
const CACHE = 'einnahmen-54582725', FILES = {"index.html":"22bae721e97ca47be2ad62d96924232f965a07f73c5570c76e6335ed12699104","app.css":"682c14cff1023c4bac9379beef40a0c3075d39afc07b8cc3a2b888e7bd76cebb","app.js":"803057ac16dc958829b776aded0c2ab9dfe71df3095c37da8b6589de4a95366a","theme.js":"3844f35172497a61b5c0a9c6a433fd04127fce07aba34b25816c0585f872b593","engine.js":"7f6fc3c02671fb7d2da4c18ac64ca72deb85f6a4a6b03456888ed09eff36ea6d","store.js":"924d8a235e14020c813458e674b69c6db6fdf8e8185b217a17a18fcef0d95976","drive.js":"8aa7208d640fcfef6b6e25b351a53c9b21ae9973efb11761ef0fa8cf1e8e438c","manifest.webmanifest":"40864b716441e161fd7b3fc8c1241ea71de98bcfe7d573b121cdf9b8322fa319","fonts/barlow-latin-400-normal.woff2":"ecda3dececea6918d19387ac89daa048fad345cbbb42abdbc8a151a6bdcf5e3a","fonts/barlow-latin-600-normal.woff2":"87bea23eaaaeb69ed2a687734cdb54e8dd37f9abd02b19501d744a20e154e77a","fonts/barlow-semi-condensed-latin-700-normal.woff2":"86e035b00784f53b78bf6caa24bf8b495dbaee9e1e30ca93ece67544296b297f","icons/haus-180.png":"3ce335596021181eac41fc1e0c2a907b7764a4342de0b72d261f4c103c1f9492","icons/haus-192.png":"3b805a85a697b7057f4f46fdb2a1fb8c84d6958ec2fb053e2c7c6e1d00106495","icons/haus-512.png":"49e266d855cfe146d103ecf36a0c09f4ef207ac8ee11771e0a174e3afc779d8e","icons/haus-maskable-512.png":"52daa0f37c37afce1a2e2b1b7fbfa2b5d4e9c0e36e94f2144c73e09853719785"};
// Jede Datei wird geprüft: Direkt nach dem Veröffentlichen kann der Server noch alte Dateien ausliefern
self.addEventListener('install', e => e.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  try {
    await Promise.all(Object.entries(FILES).map(async ([url, sum]) => {
      const r = await fetch(`${url}?v=${sum.slice(0, 12)}`, { cache: 'no-store' }); if (!r.ok) throw new Error(url + ': ' + r.status);
      const b = await r.arrayBuffer(), got = [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map(x => x.toString(16).padStart(2, '0')).join('');
      if (got !== sum) throw new Error(url + ' ist noch die alte Fassung');
      await cache.put(url, new Response(b, { headers: { 'Content-Type': r.headers.get('Content-Type') || '' } }));
    }));
  } catch (err) { await caches.delete(CACHE); throw err; }
  await self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('einnahmen-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    return (e.request.mode === 'navigate' ? await c.match('index.html') : await c.match(e.request, { ignoreSearch: true })) || fetch(e.request);
  })());
});
