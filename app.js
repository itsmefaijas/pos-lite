(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  function el(tag, text, cls) { var e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; }
  function get(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (_) { return d; } }
  function put(k, v) { localStorage.setItem(k, JSON.stringify(v)); }
  var settings = get('pos-settings', { name: 'My Shop', footer: 'Thank you!', currency: 'OMR', decimals: 3, vatPercent: 5, pricesIncludeVat: true,
    products: [['Karak tea', 0.2], ['Coffee', 0.5], ['Water', 0.1], ['Sandwich', 0.8], ['Samosa', 0.1], ['Juice', 0.6], ['Cake slice', 1], ['Biscuits', 0.3]] });
  var sales = get('pos-sales', []);
  var cart = [];
  var d = function () { return settings.decimals; };
  var money = function (m) { return settings.currency + ' ' + POS.fmt(m, d()); };
  function dayKey(t) { t = t || new Date(); return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); }

  function renderTiles() {
    var q = $('find').value.trim().toLowerCase(), box = $('tiles'); box.innerHTML = '';
    settings.products.forEach(function (p, i) {
      if (q && p[0].toLowerCase().indexOf(q) === -1) return;
      var b = el('button', null, 'tile'); b.type = 'button'; b.dataset.i = i;
      b.appendChild(el('b', p[0])); b.appendChild(el('small', POS.fmt(POS.toMinor(p[1], d()), d())));
      b.onclick = function () { add(i); };
      box.appendChild(b);
    });
  }
  function add(i) {
    var p = settings.products[i], line = cart.filter(function (l) { return l.id === i; })[0];
    if (line) line.qty++; else cart.push({ id: i, name: p[0], price: p[1], qty: 1 });
    renderCart();
  }
  function renderCart() {
    var ul = $('cart'); ul.innerHTML = '';
    cart.forEach(function (l, idx) {
      var li = el('li'); li.appendChild(el('span', l.name));
      var q = el('span', null, 'q');
      var m = el('button', '−'); m.type = 'button'; m.onclick = function () { l.qty--; if (l.qty <= 0) cart.splice(idx, 1); renderCart(); };
      var p = el('button', '+'); p.type = 'button'; p.onclick = function () { l.qty++; renderCart(); };
      q.appendChild(m); q.appendChild(el('b', String(l.qty))); q.appendChild(p);
      li.appendChild(q); li.appendChild(el('span', POS.fmt(POS.toMinor(l.price, d()) * l.qty, d()))); ul.appendChild(li);
    });
    var t = POS.totals(settings, cart);
    $('total').textContent = money(t.total);
    $('vatLine').textContent = t.items ? t.items + ' items · VAT ' + settings.vatPercent + '%: ' + money(t.vat) + (settings.pricesIncludeVat ? ' (included)' : '') : 'Tap a product to add it.';
    var qb = $('quick'); qb.innerHTML = '';
    if (t.total > 0) POS.quickCash(t.total, d()).forEach(function (v) { var b = el('button', POS.fmt(v, d())); b.type = 'button'; b.onclick = function () { $('cash').value = POS.fmt(v, d()); showChange(); }; qb.appendChild(b); });
    showChange();
  }
  function showChange() {
    var t = POS.totals(settings, cart), c = $('cash').value === '' ? null : POS.change(t.total, POS.toMinor($('cash').value, d()));
    $('change').hidden = $('cash').value === '' || !t.total;
    $('change').textContent = c == null ? 'Not enough cash' : 'Change: ' + money(c);
  }
  function pay(method) {
    var t = POS.totals(settings, cart);
    if (!t.items) { $('msg').textContent = 'The cart is empty.'; return; }
    var tendered = method === 'cash' && $('cash').value !== '' ? POS.toMinor($('cash').value, d()) : t.total;
    if (method === 'cash' && tendered < t.total) { $('msg').textContent = 'Cash received is less than the total.'; return; }
    var sale = { no: (sales.length ? sales[sales.length - 1].no : 0) + 1, at: new Date().toISOString(), total: t.total, vat: t.vat, method: method, tendered: tendered,
      lines: cart.map(function (l) { return { name: l.name, qty: l.qty, price: l.price }; }) };
    sales.push(sale); put('pos-sales', sales);
    printReceipt(sale);
    cart = []; $('cash').value = ''; renderCart(); renderSales();
    $('msg').textContent = 'Sale #' + sale.no + ' saved.';
  }
  function printReceipt(s) {
    var r = $('receipt'); r.innerHTML = '';
    r.appendChild(el('div', settings.name)).style.fontWeight = '700';
    r.appendChild(el('div', 'Receipt #' + s.no + ' · ' + new Date(s.at).toLocaleString('en-GB')));
    r.appendChild(el('div', '--------------------------------'));
    s.lines.forEach(function (l) { r.appendChild(el('div', l.qty + ' x ' + l.name + '  ' + POS.fmt(POS.toMinor(l.price, d()) * l.qty, d()))); });
    r.appendChild(el('div', '--------------------------------'));
    r.appendChild(el('div', 'VAT ' + settings.vatPercent + '%: ' + money(s.vat)));
    r.appendChild(el('div', 'TOTAL: ' + money(s.total))).style.fontWeight = '700';
    r.appendChild(el('div', 'Paid by ' + s.method + (s.method === 'cash' ? ': ' + money(s.tendered) + ' · Change ' + money(s.tendered - s.total) : '')));
    r.appendChild(el('div', settings.footer));
    try { window.print(); } catch (_) {}
  }
  function renderSales() {
    var today = dayKey(), sum = POS.daySummary(sales, today);
    $('dayTitle').textContent = 'Today · ' + today;
    var k = $('kpis'); k.innerHTML = '';
    [['Sales', String(sum.count)], ['Total', money(sum.total)], ['VAT', money(sum.vat)], ['Cash', money(sum.cash)], ['Card', money(sum.card)]].forEach(function (x) { var dv = el('div', x[0], 'kpi'); dv.appendChild(el('b', x[1])); k.appendChild(dv); });
    var tb = $('saleRows'); tb.innerHTML = '';
    sales.filter(function (s) { return dayKey(new Date(s.at)) === today; }).reverse().forEach(function (s) {
      var tr = el('tr'); if (s.void) tr.style.textDecoration = 'line-through';
      [String(s.no), new Date(s.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }), s.lines.map(function (l) { return l.qty + '× ' + l.name; }).join(', '), money(s.total), s.method].forEach(function (v) { tr.appendChild(el('td', v)); });
      var td = el('td'), b = el('button', s.void ? 'Voided' : 'Void'); b.type = 'button'; b.disabled = !!s.void;
      b.onclick = function () { if (window.confirm && !window.confirm('Void sale #' + s.no + '?')) return; s.void = true; put('pos-sales', sales); renderSales(); };
      td.appendChild(b); tr.appendChild(td); tb.appendChild(tr);
    });
  }
  function loadSetup() {
    $('sName').value = settings.name; $('sFoot').value = settings.footer; $('sCur').value = settings.currency; $('sDec').value = String(settings.decimals);
    $('sVat').value = settings.vatPercent; $('sInc').value = settings.pricesIncludeVat ? '1' : '0';
    $('sProd').value = settings.products.map(function (p) { return p[0] + ', ' + p[1]; }).join('\n');
    $('shop').textContent = settings.name;
  }
  $('saveSetup').onclick = function () {
    settings = { name: $('sName').value || 'My Shop', footer: $('sFoot').value, currency: $('sCur').value || 'OMR', decimals: +$('sDec').value, vatPercent: +$('sVat').value || 0, pricesIncludeVat: $('sInc').value === '1',
      products: $('sProd').value.split('\n').map(function (l) { var m = /^(.+?),\s*([\d.]+)\s*$/.exec(l.trim()); return m ? [m[1], +m[2]] : null; }).filter(Boolean) };
    put('pos-settings', settings); cart = []; loadSetup(); renderTiles(); renderCart(); renderSales(); $('msg').textContent = 'Setup saved.';
  };
  document.querySelectorAll('[data-tab]').forEach(function (b) {
    b.onclick = function () { ['sell', 'sales', 'setup'].forEach(function (t) { $(t).hidden = t !== b.dataset.tab; }); document.querySelectorAll('[data-tab]').forEach(function (x) { x.setAttribute('aria-selected', x === b); }); };
  });
  $('find').oninput = renderTiles; $('cash').oninput = showChange;
  $('payCash').onclick = function () { pay('cash'); }; $('payCard').onclick = function () { pay('card'); };
  $('clear').onclick = function () { cart = []; renderCart(); };
  $('csv').onclick = function () { var a = el('a'); a.href = URL.createObjectURL(new Blob([POS.toCsv(sales, d())], { type: 'text/csv' })); a.download = 'sales-' + dayKey() + '.csv'; a.click(); };
  setInterval(function () { $('clock').textContent = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }); }, 1000);
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
  loadSetup(); renderTiles(); renderCart(); renderSales();
})();
