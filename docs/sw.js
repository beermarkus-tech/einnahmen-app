// Offline-Kopie. Der Name beginnt mit „einnahmen-“, damit andere Apps auf derselben Adresse unberührt bleiben.
const CACHE = 'einnahmen-c13a84e9', FILES = {"index.html":"cf85ade1464870a08b32f68b3169faaaffb651023e6bf431d03ef1226d1e0e2e","app.css":"43f7ac97945fa6c5498a2e809c4b63f570426d57d557f6f254559db50cf8bdd2","app.js":"d3c7c14b69dcbe3a3f357fdb89ff6b60f7aab97bc4d9533671c1ad16bbca8bd3","engine.js":"7f6fc3c02671fb7d2da4c18ac64ca72deb85f6a4a6b03456888ed09eff36ea6d","store.js":"924d8a235e14020c813458e674b69c6db6fdf8e8185b217a17a18fcef0d95976","drive.js":"8aa7208d640fcfef6b6e25b351a53c9b21ae9973efb11761ef0fa8cf1e8e438c","manifest.webmanifest":"694abb41251ee6ebda9e61893f65508ff7da3f4af95f4e6f2a242a85f05ff087","fonts/barlow-latin-400-normal.woff2":"ecda3dececea6918d19387ac89daa048fad345cbbb42abdbc8a151a6bdcf5e3a","fonts/barlow-latin-600-normal.woff2":"87bea23eaaaeb69ed2a687734cdb54e8dd37f9abd02b19501d744a20e154e77a","fonts/barlow-semi-condensed-latin-700-normal.woff2":"86e035b00784f53b78bf6caa24bf8b495dbaee9e1e30ca93ece67544296b297f","icons/icon-180.png":"92f22448bc7128523f8b008df2cbd9c22534fb326819476edbeb1dcb1630f947","icons/icon-192.png":"3e2b2163232fc61190e687697391a0cd600a64a37246ad9f0075d30aec88b01d","icons/icon-512.png":"de60fbd865b0b955c06480f2fc72b687030151c1b291c4e8b8cc5f902e9320f5","icons/maskable-512.png":"3d6d17bd310a298b9ce06823274d2e39934dcc0e64b8b0ec1eeda08958a71572"};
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
