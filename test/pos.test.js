const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../pos.js');
const S = { decimals: 3, vatPercent: 5, pricesIncludeVat: true };

test('VAT included in prices', () => {
  const t = P.totals(S, [{ price: 1.05, qty: 2 }, { price: 0.2, qty: 1 }]);
  assert.equal(t.total, 2300);
  assert.equal(t.vat, 110); // 2.300 / 1.05 = 2.190.. -> vat 0.110
  assert.equal(t.items, 3);
});

test('VAT added on top', () => {
  const t = P.totals({ decimals: 2, vatPercent: 5, pricesIncludeVat: false }, [{ price: 10, qty: 3 }]);
  assert.equal(t.subtotal, 3000);
  assert.equal(t.vat, 150);
  assert.equal(t.total, 3150);
});

test('change and quick cash', () => {
  assert.equal(P.change(2300, 5000), 2700);
  assert.equal(P.change(2300, 2000), null);
  assert.deepEqual(P.quickCash(2300, 3), [2300, 3000, 5000, 10000]);
  assert.deepEqual(P.quickCash(5000, 3), [5000, 10000, 20000, 50000]);
});

test('day summary and CSV', () => {
  const sales = [
    { no: 1, at: new Date(2027, 0, 5, 10).toISOString(), total: 2300, vat: 110, method: 'cash', lines: [{ name: 'Tea', qty: 2 }] },
    { no: 2, at: new Date(2027, 0, 5, 11).toISOString(), total: 1000, vat: 48, method: 'card', lines: [{ name: 'Tea', qty: 1 }] },
    { no: 3, at: new Date(2027, 0, 5, 12).toISOString(), total: 999, vat: 1, method: 'cash', void: true, lines: [] },
    { no: 4, at: new Date(2027, 0, 6, 9).toISOString(), total: 500, vat: 24, method: 'cash', lines: [] }
  ];
  const s = P.daySummary(sales, '2027-01-05');
  assert.equal(s.count, 2);
  assert.equal(s.total, 3300);
  assert.equal(s.cash, 2300);
  assert.equal(s.card, 1000);
  assert.equal(s.items.Tea, 3);
  const csv = P.toCsv(sales.slice(0, 1), 3).split('\n');
  assert.equal(csv[0], 'receipt,time,items,total,vat,method,void,discount,cash,card,note');
  assert.match(csv[1], /^1,.*,2x Tea,2\.300,0\.110,cash,,0\.000,2\.300,0\.000,$/);
});

test('discounts before VAT', () => {
  const t = P.totals(S, [{ price: 1, qty: 2 }], { type: 'pct', value: 10 }); assert.equal(t.subtotal, 2000); assert.equal(t.discount, 200); assert.equal(t.total, 1800); assert.equal(t.vat, 86);
  const a = P.totals({ decimals: 2, vatPercent: 5, pricesIncludeVat: false }, [{ price: 10, qty: 1 }], { type: 'amt', value: 2 }); assert.equal(a.total, 840);
  assert.equal(P.totals(S, [{ price: 1, qty: 1 }], { type: 'amt', value: 5 }).total, 0);
});

test('products with categories and stock', () => {
  const p = P.parseProducts('Karak tea, 0.2, Drinks, 40\nSamosa, 0.1, Snacks\nWater, 0.1\nbad line\nCake, x');
  assert.equal(p.length, 3); assert.deepEqual(p[0], ['Karak tea', 0.2, 'Drinks', 40]); assert.deepEqual(p[2], ['Water', 0.1, '', null]);
  assert.deepEqual(P.categories(p), ['Drinks', 'Snacks']);
  assert.equal(P.productsText(p), 'Karak tea, 0.2, Drinks, 40\nSamosa, 0.1, Snacks\nWater, 0.1');
  const after = P.takeStock(p, [{ name: 'Karak tea', qty: 36 }, { name: 'Water', qty: 3 }]);
  assert.equal(after[0][3], 4); assert.equal(after[2][3], null); assert.equal(p[0][3], 40, 'original untouched');
  assert.deepEqual(P.lowStock(after).map(x => x[0]), ['Karak tea']);
  assert.equal(P.takeStock(after, [{ name: 'Karak tea', qty: 36 }], -1)[0][3], 40);
});

test('split payment, hours, best sellers, day close', () => {
  assert.deepEqual(P.split(5000, 2000), { cash: 2000, card: 3000 }); assert.deepEqual(P.split(5000, 9000), { cash: 5000, card: 0 });
  const sales = [
    { no: 1, at: new Date(2027, 0, 5, 10, 5).toISOString(), total: 2300, vat: 110, method: 'cash', lines: [{ name: 'Tea', qty: 2 }] },
    { no: 2, at: new Date(2027, 0, 5, 10, 40).toISOString(), total: 5000, vat: 238, method: 'split', payments: { cash: 2000, card: 3000 }, discount: 500, lines: [{ name: 'Cake', qty: 5 }] },
    { no: 3, at: new Date(2027, 0, 5, 12).toISOString(), total: 999, vat: 1, method: 'cash', void: true, lines: [] }
  ];
  const s = P.daySummary(sales, '2027-01-05'); assert.equal(s.cash, 4300); assert.equal(s.card, 3000); assert.equal(s.discount, 500); assert.equal(s.voided, 1);
  assert.equal(P.hourly(sales, '2027-01-05')[10], 7300); assert.deepEqual(P.topItems(s)[0], ['Cake', 5]);
  const c = P.closeDay(sales, '2027-01-05', 10000, 14000, 500); assert.equal(c.expected, 13800); assert.equal(c.difference, 200);
  assert.equal(P.nextNo(sales), 4); assert.equal(P.nextNo([]), 1);
  assert.match(P.toCsv(sales.slice(1, 2), 3).split('\n')[1], /,split,,0\.500,2\.000,3\.000,$/);
});
