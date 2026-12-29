// Offline-Kopie. Der Name beginnt mit „einnahmen-“, damit andere Apps auf derselben Adresse unberührt bleiben.
const CACHE = 'einnahmen-__VERSION__', FILES = __FILES__;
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
