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
  assert.equal(csv[0], 'receipt,time,items,total,vat,method,void');
  assert.match(csv[1], /^1,.*,2x Tea,2\.300,0\.110,cash,$/);
});
