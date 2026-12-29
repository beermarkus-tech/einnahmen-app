import test from 'node:test'; import assert from 'node:assert/strict';
import { check, commit, empty, merge, restore, same, view } from '../store.js'; import { newRows, readStatement } from '../engine.js';
const csv = 'Date,Type,Title,Info,Currency,Amount,"Fees & Taxes",Net,"Tax Details"\n"November 8, 2026",Sale,"Payment for Order #1234567",,EUR,€49.95,--,€49.95,--\n"November 8, 2026",Fee,"Listing fee",,EUR,--,-€0.18,-€0.18,--\n"November 8, 2026",Fee,"Listing fee",,EUR,--,-€0.18,-€0.18,--\n';
const imp = (d, now) => { const S = view(d); S.tx.push(...newRows(S.tx, readStatement(csv).rows)); return commit(d, S, now); };
const cost = (id, amount) => ({ id, name: 'A', cat: 'B', note: '', amount, months: 12, start: '2026-01-01', end: null });
const edit = (d, now, f) => { const S = view(d); f(S); return commit(d, S, now); };
test('dieselbe Datei auf zwei Geräten zählt einmal, gleiche Zeilen darin bleiben', () => { const m = merge(imp(empty(), 1), imp(empty(), 2)); assert.equal(view(m).tx.length, 3); assert.ok(same(imp(m, 3), m)); });
test('verschiedene Änderungen bleiben beide, die neuere gewinnt, Reihenfolge egal', () => {
  const b = edit(empty(), 1, S => S.costs.push(cost('k1', 10), cost('k2', 20)));
  const x = edit(b, 5, S => S.costs[0].amount = 11), y = edit(b, 6, S => { S.costs[0].amount = 12; S.costs[1].amount = 21; });
  assert.ok(same(merge(x, y), merge(y, x))); assert.deepEqual(view(merge(x, y)).costs.map(c => c.amount), [12, 21]);
});
test('Gelöschtes kommt nicht vom anderen Gerät zurück, aber aus der Sicherung', () => {
  const b = edit(empty(), 1, S => S.costs.push(cost('k1', 10))), x = edit(b, 5, S => S.costs = []);
  assert.equal(view(merge(b, x)).costs.length, 0); const r = restore(x, b, 9); assert.equal(r.n, 1); assert.equal(view(merge(r.doc, x)).costs.length, 1);
});
test('gelöschte Etsy-Zeilen lassen sich erneut einlesen', () => { const a = imp(empty(), 1), b = edit(a, 2, S => S.tx = []); assert.equal(view(imp(b, 3)).tx.length, 3); });
test('fremde, beschädigte und neuere Daten werden abgelehnt', () => {
  assert.throws(() => check({})); assert.throws(() => check({ v: 1, items: { a: { k: 'tx', u: 1, v: { date: 'x' } } } }));
  assert.throws(() => check({ v: 2, items: {} }), e => e.newer); assert.throws(() => check({ v: 1, items: { a: { k: 'cost', u: 1, v: { start: '2026-01-01', amount: '<b>', months: 1 } } } }));
});
