/* POS logic in integer minor units. Browser: window.POS. Node: require('./pos.js'). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.POS = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  function toMinor(x, d) { return Math.round(Number(x || 0) * Math.pow(10, d)); }
  function fmt(m, d) { return (m / Math.pow(10, d)).toFixed(d); }

  /** settings: { decimals, vatPercent, pricesIncludeVat }, cart: [{ id, name, price, qty }] (price in major units) */
  function totals(settings, cart) {
    var d = settings.decimals, v = Number(settings.vatPercent) || 0;
    var sub = 0, items = 0;
    cart.forEach(function (l) { var q = Math.max(0, Math.floor(l.qty)); sub += toMinor(l.price, d) * q; items += q; });
    var vat, total;
    if (settings.pricesIncludeVat) { total = sub; vat = Math.round(total - total / (1 + v / 100)); }
    else { vat = Math.round(sub * v / 100); total = sub + vat; }
    return { subtotal: sub, vat: vat, total: total, items: items, net: total - vat };
  }

  /** Change to give back, or null if not enough cash. Values in minor units. */
  function change(total, tendered) { return tendered >= total ? tendered - total : null; }

  /** Suggested quick-cash amounts: exact, then next round notes. */
  function quickCash(total, d) {
    var unit = Math.pow(10, d), notes = [1, 5, 10, 20, 50, 100].map(function (n) { return n * unit; });
    var out = [total];
    notes.forEach(function (n) { var v = Math.ceil(total / n) * n; if (v > total && out.indexOf(v) === -1) out.push(v); });
    return out.sort(function (a, b) { return a - b; }).slice(0, 4);
  }

  /** Summarise sales for one local day (YYYY-MM-DD). sale: { at: ISO string, total, vat, method, lines } */
  function daySummary(sales, day) {
    var s = { count: 0, total: 0, vat: 0, cash: 0, card: 0, other: 0, items: {} };
    sales.forEach(function (x) {
      var dt = new Date(x.at);
      var key = dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0');
      if (key !== day || x.void) return;
      s.count++; s.total += x.total; s.vat += x.vat;
      if (x.method === 'cash') s.cash += x.total; else if (x.method === 'card') s.card += x.total; else s.other += x.total;
      (x.lines || []).forEach(function (l) { s.items[l.name] = (s.items[l.name] || 0) + l.qty; });
    });
    return s;
  }

  function toCsv(sales, d) {
    var q = function (v) { v = String(v == null ? '' : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var rows = [['receipt', 'time', 'items', 'total', 'vat', 'method', 'void']];
    sales.forEach(function (x) { rows.push([x.no, x.at, (x.lines || []).map(function (l) { return l.qty + 'x ' + l.name; }).join('; '), fmt(x.total, d), fmt(x.vat, d), x.method, x.void ? 'yes' : '']); });
    return rows.map(function (r) { return r.map(q).join(','); }).join('\n');
  }

  return { toMinor: toMinor, fmt: fmt, totals: totals, change: change, quickCash: quickCash, daySummary: daySummary, toCsv: toCsv };
});
