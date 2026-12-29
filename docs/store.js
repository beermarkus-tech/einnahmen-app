// Datenhaltung: jeder Eintrag hat eine feste Kennung und einen Zeitstempel. So lassen sich zwei Geräte verlustfrei zusammenführen.
// Dokument: { v:1, items: { kennung: { k:'tx'|'manual'|'cost'|'tax', u:Zeitstempel, d:gelöscht, v:Inhalt } } }
import { key } from './engine.js';
export const VERSION = 1, empty = () => ({ v: VERSION, items: {} });
const isDate = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s), str = s => typeof s === 'string' ? s.slice(0, 500) : '', num = n => typeof n === 'number' && isFinite(n);
const SHAPE = {
  tx: v => isDate(v.date) && num(v.net) && { date: v.date, type: str(v.type), title: str(v.title), info: str(v.info), net: v.net },
  manual: v => isDate(v.date) && num(v.gross) && { date: v.date, src: str(v.src), prod: str(v.prod), gross: v.gross, fee: num(v.fee) ? v.fee : 0 },
  cost: v => isDate(v.start) && (v.end == null || isDate(v.end)) && num(v.amount) && num(v.months) && v.months > 0 && { name: str(v.name), cat: str(v.cat), note: str(v.note), amount: v.amount, months: v.months, start: v.start, end: v.end || null },
  tax: v => /^\d{4}-(03|06|09|12)$/.test(v.q) && num(v.paid) && { q: v.q, paid: v.paid },
};
/** Prüft Daten von außen (Drive, Sicherung). Unlesbares wird nie still übernommen. */
export function check(doc) {
  if (!doc || typeof doc !== 'object' || !doc.items || typeof doc.items !== 'object') throw new Error('Das sind keine Daten dieser App.');
  if (doc.v > VERSION) throw Object.assign(new Error('Die Daten stammen von einer neueren App-Version.'), { newer: true });
  const out = empty();
  for (const [id, r] of Object.entries(doc.items)) {
    const v = r && SHAPE[r.k]?.(r.v || {});
    if (!num(r?.u) || (!r.d && !v)) throw new Error('Ein Eintrag ist beschädigt: ' + id.slice(0, 60));
    out.items[id] = { k: r.k, u: r.u, d: r.d ? 1 : 0, v: v || null };
  }
  return out;
}
const J = JSON.stringify, newer = (a, b) => a.u !== b.u ? a.u > b.u : J(a) > J(b);
export function merge(a, b) {
  const items = { ...a.items };
  for (const [id, r] of Object.entries(b.items)) if (!items[id] || newer(r, items[id])) items[id] = r;
  return { v: VERSION, items };
}
export const same = (a, b) => { const x = Object.keys(a.items); return x.length === Object.keys(b.items).length && x.every(id => b.items[id] && J(a.items[id]) === J(b.items[id])); };
export function view(doc) {
  const S = { tx: [], manual: [], costs: [], taxes: {} };
  for (const [id, r] of Object.entries(doc.items)) if (!r.d) {
    if (r.k === 'tx') S.tx.push({ id, ...r.v }); else if (r.k === 'manual') S.manual.push({ id, ...r.v });
    else if (r.k === 'cost') S.costs.push({ id, ...r.v }); else S.taxes[r.v.q] = r.v.paid;
  }
  return S;
}
/** Setzt den gewünschten Stand: nur Geändertes bekommt einen neuen Zeitstempel, Entferntes bleibt als gelöscht vermerkt. */
export function commit(doc, S, now = Date.now()) {
  const want = {}, put = (id, k, v) => want[id] = { k, v: SHAPE[k](v) }, seen = {};
  for (const t of S.tx) if (t.id) put(t.id, 'tx', t);
  // Neue Etsy-Zeilen: Kennung aus dem Inhalt, damit dieselbe Datei auf zwei Geräten dieselben Einträge ergibt
  for (const t of S.tx) if (!t.id) { const b = 'x|' + key(t); let n = seen[b] || 0; while (want[b + '|' + n]) n++; seen[b] = n + 1; put(b + '|' + n, 'tx', t); }
  for (const m of S.manual) put(m.id, 'manual', m);
  for (const c of S.costs) put(c.id, 'cost', c);
  for (const [q, paid] of Object.entries(S.taxes)) put('t|' + q, 'tax', { q, paid });
  const items = { ...doc.items };
  for (const [id, w] of Object.entries(want)) { const o = items[id]; if (!o || o.d || J(o.v) !== J(w.v)) items[id] = { k: w.k, u: Math.max(now, (o?.u || 0) + 1), d: 0, v: w.v }; }
  for (const [id, o] of Object.entries(items)) if (!o.d && !want[id]) items[id] = { k: o.k, u: Math.max(now, o.u + 1), d: 1, v: null };
  return { v: VERSION, items };
}
/** Sicherung einlesen: Fehlendes und Gelöschtes kommt zurück, Vorhandenes bleibt. */
export function restore(doc, backup, now = Date.now()) {
  const items = { ...doc.items }; let n = 0;
  for (const [id, r] of Object.entries(backup.items)) if (!r.d && (!items[id] || items[id].d)) { items[id] = { ...r, u: Math.max(now, (items[id]?.u || 0) + 1) }; n++; }
  return { doc: { v: VERSION, items }, n };
}
