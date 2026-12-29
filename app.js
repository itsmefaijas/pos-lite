(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  function el(tag, text, cls) { var e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; }
  function get(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (_) { return d; } }
  function put(k, v) { localStorage.setItem(k, JSON.stringify(v)); }
  var settings = get('pos-settings', { name: 'My Shop', footer: 'Thank you!', currency: 'RO', decimals: 3, vatPercent: 5, pricesIncludeVat: true,
    products: [['Karak tea', 0.2], ['Coffee', 0.5], ['Water', 0.1], ['Sandwich', 0.8], ['Samosa', 0.1], ['Juice', 0.6], ['Cake slice', 1], ['Biscuits', 0.3]] });
  var sales = get('pos-sales', []);
  var cart = [], held = get('pos-held', []), cat = '', view = null;
  var d = function () { return settings.decimals; };
  var money = function (m) { return (/^omr$/i.test(settings.currency) ? 'RO' : settings.currency) + ' ' + POS.fmt(m, d()); };
  function dayKey(t) { t = t || new Date(); return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); }

  function renderTiles() {
    var q = $('find').value.trim().toLowerCase(), box = $('tiles'); box.innerHTML = '';
    var cats = POS.categories(settings.products), cb = $('cats'); cb.innerHTML = ''; cb.hidden = !cats.length;
    if (cat && cats.indexOf(cat) < 0) cat = '';
    [''].concat(cats).forEach(function (c) { var b = el('button', c || 'All', 'chip' + (c === cat ? ' on' : '')); b.type = 'button'; b.onclick = function () { cat = c; renderTiles(); }; cb.appendChild(b); });
    settings.products.forEach(function (p, i) {
      if (q && p[0].toLowerCase().indexOf(q) === -1) return;
      if (cat && !q && p[2] !== cat) return;
      var b = el('button', null, 'tile'); b.type = 'button'; b.dataset.i = i;
      b.appendChild(el('b', p[0])); b.appendChild(el('small', POS.fmt(POS.toMinor(p[1], d()), d())));
      if (p[3] != null) { var inCart = cart.filter(function (l) { return l.id === i; }).reduce(function (a, l) { return a + l.qty; }, 0), left = p[3] - inCart; var st = el('em', left <= 0 ? 'Out of stock' : left + ' left'); b.appendChild(st); if (left <= 0) b.classList.add('out'); else if (left <= low()) b.classList.add('lowst'); }
      b.onclick = function () { add(i); };
      box.appendChild(b);
    });
  }
  function add(i) {
    var p = settings.products[i], line = cart.filter(function (l) { return l.id === i; })[0];
    if (line) line.qty++; else cart.push({ id: i, name: p[0], price: p[1], qty: 1 });
    renderCart(); renderTiles();
  }
  function renderCart() {
    var ul = $('cart'); ul.innerHTML = '';
    cart.forEach(function (l, idx) {
      var li = el('li'); li.appendChild(el('span', l.name));
      var q = el('span', null, 'q');
      var m = el('button', '−'); m.type = 'button'; m.onclick = function () { l.qty--; if (l.qty <= 0) cart.splice(idx, 1); renderCart(); renderTiles(); };
      var p = el('button', '+'); p.type = 'button'; p.onclick = function () { l.qty++; renderCart(); renderTiles(); };
      q.appendChild(m); q.appendChild(el('b', String(l.qty))); q.appendChild(p);
      li.appendChild(q); li.appendChild(el('span', POS.fmt(POS.toMinor(l.price, d()) * l.qty, d()))); ul.appendChild(li);
    });
    var t = POS.totals(settings, cart, disc());
    $('total').textContent = money(t.total);
    $('vatLine').textContent = t.items ? t.items + ' items' + (t.discount ? ' · discount ' + money(t.discount) : '') + ' · VAT ' + settings.vatPercent + '%: ' + money(t.vat) + (settings.pricesIncludeVat ? ' (included)' : '') : 'Tap a product to add it.';
    renderHeld();
    var qb = $('quick'); qb.innerHTML = '';
    if (t.total > 0) POS.quickCash(t.total, d()).forEach(function (v) { var b = el('button', POS.fmt(v, d())); b.type = 'button'; b.onclick = function () { $('cash').value = POS.fmt(v, d()); showChange(); }; qb.appendChild(b); });
    showChange();
  }
  function showChange() {
    var t = POS.totals(settings, cart, disc()), c = $('cash').value === '' ? null : POS.change(t.total, POS.toMinor($('cash').value, d()));
    $('change').hidden = $('cash').value === '' || !t.total;
    $('change').textContent = c == null ? 'Not enough cash for the whole bill. Cash + card takes ' + money(POS.toMinor($('cash').value, d())) + ' in cash and ' + money(t.total - POS.toMinor($('cash').value, d())) + ' by card.' : 'Change: ' + money(c);
  }
  function disc() { return { type: $('discType').value, value: $('discVal').value }; }
  function low() { return settings.lowStock == null ? 5 : settings.lowStock; }
  function renderHeld() {
    var hb = $('held'); hb.innerHTML = '';
    held.forEach(function (h, i) {
      var b = el('button', (h.note || 'Held sale ' + (i + 1)) + ' · ' + money(POS.totals(settings, h.cart, h.disc).total), 'chip'); b.type = 'button'; b.title = 'Bring this sale back';
      b.onclick = function () { if (cart.length) { held.push({ cart: cart, note: $('note').value, disc: disc() }); } cart = h.cart; $('note').value = h.note || ''; $('discVal').value = (h.disc || {}).value || ''; $('discType').value = (h.disc || {}).type || 'pct'; held.splice(held.indexOf(h), 1); put('pos-held', held); renderCart(); renderTiles(); };
      hb.appendChild(b);
    });
  }
  function pay(method) {
    var t = POS.totals(settings, cart, disc());
    if (!t.items) { $('msg').textContent = 'The cart is empty.'; return; }
    var tendered = method === 'cash' && $('cash').value !== '' ? POS.toMinor($('cash').value, d()) : t.total;
    if (method === 'cash' && tendered < t.total) { $('msg').textContent = 'Cash received is less than the total. Use Cash + card to take the rest by card.'; return; }
    var payments = null;
    if (method === 'split') { if ($('cash').value === '') { $('msg').textContent = 'Enter the cash part first, then press Cash + card.'; return; } payments = POS.split(t.total, POS.toMinor($('cash').value, d())); tendered = payments.cash; if (!payments.card) method = 'cash'; }
    var sale = { no: POS.nextNo(sales), at: new Date().toISOString(), total: t.total, vat: t.vat, discount: t.discount, method: method, tendered: tendered, payments: payments, note: $('note').value.trim(),
      lines: cart.map(function (l) { return { name: l.name, qty: l.qty, price: l.price }; }) };
    sales.push(sale); put('pos-sales', sales);
    settings.products = POS.takeStock(settings.products, sale.lines); put('pos-settings', settings);
    printReceipt(sale);
    cart = []; $('cash').value = ''; $('discVal').value = ''; $('note').value = ''; renderCart(); renderTiles(); renderSales(); lowNote();
    $('msg').textContent = 'Sale #' + sale.no + ' saved.';
  }
  function lowNote() { var l = POS.lowStock(settings.products, low()); $('lowNote').hidden = !l.length; $('lowNote').textContent = l.length ? 'Running low: ' + l.map(function (p) { return p[0] + ' (' + p[3] + ')'; }).join(', ') : ''; }
  function printReceipt(s) {
    var r = $('receipt'); r.innerHTML = '';
    r.appendChild(el('div', settings.name)).style.fontWeight = '700';
    if (settings.vatNo) r.appendChild(el('div', 'VAT no. ' + settings.vatNo));
    r.appendChild(el('div', 'Receipt #' + s.no + ' · ' + new Date(s.at).toLocaleString('en-GB')));
    if (s.note) r.appendChild(el('div', s.note));
    r.appendChild(el('div', '--------------------------------'));
    s.lines.forEach(function (l) { r.appendChild(el('div', l.qty + ' x ' + l.name + '  ' + POS.fmt(POS.toMinor(l.price, d()) * l.qty, d()))); });
    r.appendChild(el('div', '--------------------------------'));
    if (s.discount) r.appendChild(el('div', 'Discount: −' + money(s.discount)));
    r.appendChild(el('div', 'VAT ' + settings.vatPercent + '%: ' + money(s.vat)));
    r.appendChild(el('div', 'TOTAL: ' + money(s.total))).style.fontWeight = '700';
    r.appendChild(el('div', s.method === 'split' ? 'Paid: cash ' + money(s.payments.cash) + ' + card ' + money(s.payments.card) : 'Paid by ' + s.method + (s.method === 'cash' ? ': ' + money(s.tendered) + ' · Change ' + money(s.tendered - s.total) : '')));
    r.appendChild(el('div', settings.footer));
    try { window.print(); } catch (_) {}
  }
  function renderSales() {
    var today = $('day').value || dayKey(), sum = POS.daySummary(sales, today);
    $('dayTitle').textContent = (today === dayKey() ? 'Today · ' : '') + today;
    var k = $('kpis'); k.innerHTML = '';
    [['Sales', String(sum.count)], ['Total', money(sum.total)], ['VAT', money(sum.vat)], ['Cash', money(sum.cash)], ['Card', money(sum.card)], ['Discounts', money(sum.discount)], ['Voided', String(sum.voided)], ['Average sale', money(sum.count ? Math.round(sum.total / sum.count) : 0)]].forEach(function (x) { var dv = el('div', x[0], 'kpi'); dv.appendChild(el('b', x[1])); k.appendChild(dv); });
    var tb = $('saleRows'); tb.innerHTML = '';
    sales.filter(function (s) { return dayKey(new Date(s.at)) === today; }).reverse().forEach(function (s) {
      var tr = el('tr'); if (s.void) tr.style.textDecoration = 'line-through';
      [String(s.no), new Date(s.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }), s.lines.map(function (l) { return l.qty + '× ' + l.name; }).join(', '), money(s.total), s.method].forEach(function (v) { tr.appendChild(el('td', v)); });
      var td = el('td'), rp = el('button', 'Reprint'); rp.type = 'button'; rp.onclick = function () { printReceipt(s); };
      var b = el('button', s.void ? 'Voided' : 'Void'); b.type = 'button'; b.disabled = !!s.void;
      b.onclick = function () { if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Tap again to void'; return; } s.void = true; put('pos-sales', sales); settings.products = POS.takeStock(settings.products, s.lines, -1); put('pos-settings', settings); renderSales(); renderTiles(); lowNote(); };
      td.appendChild(rp); td.appendChild(b); tr.appendChild(td); tb.appendChild(tr);
    });
    var bo = $('best'); bo.innerHTML = '';
    var top = POS.topItems(sum, 5); if (!top.length) bo.appendChild(el('li', 'No sales yet.', 'muted'));
    top.forEach(function (x) { bo.appendChild(el('li', x[0] + ' · ' + x[1])); });
    var hrs = POS.hourly(sales, today), hb = $('hours'), mx = Math.max.apply(null, hrs.concat(1)); hb.innerHTML = '';
    hrs.forEach(function (v, i) { if (!v) return; var row = el('div', null, 'hr'); row.appendChild(el('span', String(i).padStart(2, '0') + ':00')); var bar = el('i'); bar.style.width = (v / mx * 100) + '%'; var w = el('span'); w.appendChild(bar); row.appendChild(w); row.appendChild(el('span', POS.fmt(v, d()))); hb.appendChild(row); });
    if (!hb.children.length) hb.appendChild(el('p', 'No sales yet.', 'muted'));
    closeOut();
  }
  function closeOut() {
    var day = $('day').value || dayKey(), c = POS.closeDay(sales, day, POS.toMinor($('float').value, d()), $('counted').value === '' ? null : POS.toMinor($('counted').value, d()), POS.toMinor($('paidOut').value, d()));
    var txt = 'Cash expected in the drawer: ' + money(c.expected);
    if (c.difference != null) txt += c.difference === 0 ? ' · Counted cash matches.' : c.difference > 0 ? ' · Over by ' + money(c.difference) : ' · Short by ' + money(-c.difference);
    $('closeOut').textContent = txt; $('closeOut').className = 'note' + (c.difference ? ' bad' : '');
    put('pos-float', $('float').value);
    return c;
  }
  function printDay() {
    var day = $('day').value || dayKey(), c = closeOut(), s = c.summary, r = $('receipt'); r.innerHTML = '';
    r.appendChild(el('div', settings.name)).style.fontWeight = '700';
    r.appendChild(el('div', 'Day report · ' + day));
    r.appendChild(el('div', 'Printed ' + new Date().toLocaleString('en-GB')));
    r.appendChild(el('div', '--------------------------------'));
    [['Sales', String(s.count)], ['Total', money(s.total)], ['VAT', money(s.vat)], ['Discounts', money(s.discount)], ['Cash', money(s.cash)], ['Card', money(s.card)], ['Voided', String(s.voided)]].forEach(function (x) { r.appendChild(el('div', x[0] + ': ' + x[1])); });
    r.appendChild(el('div', '--------------------------------'));
    r.appendChild(el('div', 'Opening cash: ' + money(POS.toMinor($('float').value, d()))));
    r.appendChild(el('div', 'Paid out: ' + money(POS.toMinor($('paidOut').value, d()))));
    r.appendChild(el('div', 'Expected cash: ' + money(c.expected)));
    if (c.counted != null) { r.appendChild(el('div', 'Counted cash: ' + money(c.counted))); r.appendChild(el('div', 'Difference: ' + money(c.difference))); }
    r.appendChild(el('div', '--------------------------------'));
    POS.topItems(s, 10).forEach(function (x) { r.appendChild(el('div', x[1] + ' x ' + x[0])); });
    try { window.print(); } catch (_) {}
  }
  function loadSetup() {
    $('sName').value = settings.name; $('sFoot').value = settings.footer; $('sCur').value = settings.currency; $('sDec').value = String(settings.decimals);
    $('sVat').value = settings.vatPercent; $('sInc').value = settings.pricesIncludeVat ? '1' : '0';
    $('sProd').value = POS.productsText(settings.products);
    $('sLow').value = low(); $('sVatNo').value = settings.vatNo || '';
    $('shop').textContent = settings.name;
  }
  $('saveSetup').onclick = function () {
    settings = { name: $('sName').value || 'My Shop', footer: $('sFoot').value, currency: $('sCur').value || 'RO', decimals: +$('sDec').value, vatPercent: +$('sVat').value || 0, pricesIncludeVat: $('sInc').value === '1',
      products: POS.parseProducts($('sProd').value), lowStock: $('sLow').value === '' ? 5 : +$('sLow').value, vatNo: $('sVatNo').value.trim() };
    put('pos-settings', settings); cart = []; loadSetup(); renderTiles(); renderCart(); renderSales(); $('msg').textContent = 'Setup saved.';
  };
  document.querySelectorAll('[data-tab]').forEach(function (b) {
    b.onclick = function () { ['sell', 'sales', 'setup'].forEach(function (t) { $(t).hidden = t !== b.dataset.tab; }); document.querySelectorAll('[data-tab]').forEach(function (x) { x.setAttribute('aria-selected', x === b); }); };
  });
  $('find').oninput = renderTiles; $('cash').oninput = showChange;
  $('find').addEventListener('keydown', function (e) { if (e.key !== 'Enter') return; var first = $('tiles').querySelector('.tile'); if (first) { add(+first.dataset.i); $('find').value = ''; renderTiles(); } });
  $('payCash').onclick = function () { pay('cash'); }; $('payCard').onclick = function () { pay('card'); }; $('paySplit').onclick = function () { pay('split'); };
  $('clear').onclick = function () { cart = []; $('discVal').value = ''; $('note').value = ''; renderCart(); renderTiles(); };
  $('discVal').oninput = renderCart; $('discType').onchange = renderCart;
  $('hold').onclick = function () { if (!cart.length) { $('msg').textContent = 'The cart is empty.'; return; } held.push({ cart: cart, note: $('note').value.trim(), disc: disc() }); put('pos-held', held); cart = []; $('note').value = ''; $('discVal').value = ''; $('cash').value = ''; renderCart(); renderTiles(); $('msg').textContent = 'Sale held. Tap it below to bring it back.'; };
  $('day').value = dayKey(); $('day').onchange = renderSales;
  $('float').value = get('pos-float', ''); ['float', 'counted', 'paidOut'].forEach(function (id) { $(id).oninput = closeOut; });
  $('zPrint').onclick = printDay;
  $('backup').onclick = function () { var a = el('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'pos-lite', version: 1, settings: settings, sales: sales }, null, 1)], { type: 'application/json' })); a.download = 'pos-backup-' + dayKey() + '.json'; a.click(); };
  $('restore').onchange = function () {
    var f = $('restore').files[0]; if (!f) return; var rd = new FileReader();
    rd.onload = function () { try { var b = JSON.parse(String(rd.result)); if (b.app !== 'pos-lite' || !b.settings || !Array.isArray(b.sales)) throw 0; settings = b.settings; sales = b.sales; put('pos-settings', settings); put('pos-sales', sales); loadSetup(); renderTiles(); renderCart(); renderSales(); lowNote(); $('msg').textContent = 'Backup restored: ' + sales.length + ' sales.'; } catch (_) { $('msg').textContent = 'That file is not a POS Lite backup.'; } };
    rd.readAsText(f);
  };
  $('csv').onclick = function () { var a = el('a'); a.href = URL.createObjectURL(new Blob([POS.toCsv(sales, d())], { type: 'text/csv' })); a.download = 'sales-' + dayKey() + '.csv'; a.click(); };
  setInterval(function () { $('clock').textContent = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }); }, 1000);
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
  loadSetup(); renderTiles(); renderCart(); renderSales(); lowNote();
})();
