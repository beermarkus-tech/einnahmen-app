// Läuft vor dem ersten Bild, damit die App nicht kurz in der falschen Ansicht aufblitzt
(() => {
  const KEY = 'einnahmen-ansicht', get = () => { try { return localStorage.getItem(KEY) || 'auto'; } catch { return 'auto'; } };
  const apply = v => { const r = document.documentElement; if (v === 'light' || v === 'dark') r.dataset.theme = v; else delete r.dataset.theme; };
  window.ansicht = { get, set(v) { try { localStorage.setItem(KEY, v); } catch { /* gilt dann nur bis zum Schließen */ } apply(v); } };
  addEventListener('storage', e => { if (e.key === KEY) apply(get()); });
  apply(get());
})();
