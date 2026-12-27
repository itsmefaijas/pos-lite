/* POS logic in integer minor units. Browser: window.POS. Node: require('./pos.js'). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.POS = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  function toMinor(x, d) { return Math.round(Number(x || 0) * Math.pow(10, d)); }
  function fmt(m, d) { return (m / Math.pow(10, d)).toFixed(d); }

  /**
   * settings: { decimals, vatPercent, pricesIncludeVat }, cart: [{ id, name, price, qty }] (price in major units)
   * discount (optional): { type: 'pct' | 'amt', value } taken off the price list before VAT is worked out.
   */
  function totals(settings, cart, discount) {
    var d = settings.decimals, v = Number(settings.vatPercent) || 0;
    var sub = 0, items = 0;
    cart.forEach(function (l) { var q = Math.max(0, Math.floor(l.qty)); sub += toMinor(l.price, d) * q; items += q; });
    var disc = 0;
    if (discount && Number(discount.value) > 0) disc = discount.type === 'amt' ? Math.min(sub, toMinor(discount.value, d)) : Math.round(sub * Math.min(100, Number(discount.value)) / 100);
    var after = sub - disc, vat, total;
    if (settings.pricesIncludeVat) { total = after; vat = Math.round(total - total / (1 + v / 100)); }
    else { vat = Math.round(after * v / 100); total = after + vat; }
    return { subtotal: sub, discount: disc, vat: vat, total: total, items: items, net: total - vat };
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
    var s = { count: 0, total: 0, vat: 0, cash: 0, card: 0, other: 0, discount: 0, items: {}, voided: 0 };
    sales.forEach(function (x) {
      var dt = new Date(x.at);
      var key = dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0');
      if (key !== day) return;
      if (x.void) { s.voided++; return; }
      s.count++; s.total += x.total; s.vat += x.vat;
      if (x.method === 'split' && x.payments) { s.cash += x.payments.cash || 0; s.card += x.payments.card || 0; }
      else if (x.method === 'cash') s.cash += x.total; else if (x.method === 'card') s.card += x.total; else s.other += x.total;
      s.discount += x.discount || 0;
      (x.lines || []).forEach(function (l) { s.items[l.name] = (s.items[l.name] || 0) + l.qty; });
    });
    return s;
  }

  function toCsv(sales, d) {
    var q = function (v) { v = String(v == null ? '' : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var rows = [['receipt', 'time', 'items', 'total', 'vat', 'method', 'void', 'discount', 'cash', 'card', 'note']];
    sales.forEach(function (x) {
      var cash = x.method === 'split' ? (x.payments || {}).cash || 0 : x.method === 'cash' ? x.total : 0, card = x.method === 'split' ? (x.payments || {}).card || 0 : x.method === 'card' ? x.total : 0;
      rows.push([x.no, x.at, (x.lines || []).map(function (l) { return l.qty + 'x ' + l.name; }).join('; '), fmt(x.total, d), fmt(x.vat, d), x.method, x.void ? 'yes' : '', fmt(x.discount || 0, d), fmt(cash, d), fmt(card, d), x.note || '']);
    });
    return rows.map(function (r) { return r.map(q).join(','); }).join('\n');
  }


  /** Product list from text, one per line: "Name, price" with optional ", category" and ", stock". */
  function parseProducts(text) {
    return String(text || '').split('\n').map(function (l) {
      var parts = l.split(',').map(function (x) { return x.trim(); });
      if (parts.length < 2 || !parts[0] || !/^\d+(\.\d+)?$/.test(parts[1])) return null;
      return [parts[0], +parts[1], parts[2] || '', parts[3] !== undefined && /^-?\d+$/.test(parts[3]) ? +parts[3] : null];
    }).filter(Boolean);
  }
  function productsText(products) {
    return products.map(function (p) { var out = [p[0], p[1]]; if (p[2] || p[3] != null) out.push(p[2] || ''); if (p[3] != null) out.push(p[3]); return out.join(', '); }).join('\n');
  }
  /** Categories in the order they first appear. */
  function categories(products) { var seen = []; products.forEach(function (p) { if (p[2] && seen.indexOf(p[2]) < 0) seen.push(p[2]); }); return seen; }
  /** Take sold quantities off tracked stock (products with a number in [3]). sign -1 puts them back. Returns a new list. */
  function takeStock(products, lines, sign) {
    var out = products.map(function (p) { return p.slice(); }), k = sign || 1;
    (lines || []).forEach(function (l) { out.forEach(function (p) { if (p[0] === l.name && p[3] != null) p[3] -= k * l.qty; }); });
    return out;
  }
  function lowStock(products, limit) { return products.filter(function (p) { return p[3] != null && p[3] <= (limit == null ? 5 : limit); }); }
  /** Split a payment into cash and card. Card is what is left after the cash part. */
  function split(total, cashPart) { var c = Math.max(0, Math.min(total, cashPart || 0)); return { cash: c, card: total - c }; }
  function dkey(dt) { return dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0'); }
  /** Sales value per hour (0..23) for a day, without voided sales. */
  function hourly(sales, day) {
    var h = new Array(24).fill(0);
    sales.forEach(function (x) { var dt = new Date(x.at); if (dkey(dt) === day && !x.void) h[dt.getHours()] += x.total; });
    return h;
  }
  /** Best sellers from a day summary: [[name, qty], ...]. */
  function topItems(summary, n) { return Object.keys(summary.items).map(function (k) { return [k, summary.items[k]]; }).sort(function (a, b) { return b[1] - a[1] || (a[0] < b[0] ? -1 : 1); }).slice(0, n || 5); }
  /** End-of-day cash check: expected cash in the drawer against what was counted (minor units). */
  function closeDay(sales, day, openingFloat, counted, paidOut) {
    var s = daySummary(sales, day), expected = (openingFloat || 0) + s.cash - (paidOut || 0);
    return { summary: s, expected: expected, counted: counted, difference: counted == null ? null : counted - expected };
  }
  /** Next receipt number. */
  function nextNo(sales) { return sales.reduce(function (m, x) { return Math.max(m, x.no || 0); }, 0) + 1; }

  return { parseProducts: parseProducts, productsText: productsText, categories: categories, takeStock: takeStock, lowStock: lowStock, split: split, hourly: hourly, topItems: topItems, closeDay: closeDay, nextNo: nextNo, toMinor: toMinor, fmt: fmt, totals: totals, change: change, quickCash: quickCash, daySummary: daySummary, toCsv: toCsv };
});
