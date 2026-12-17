// ---------- Helpers ----------
const $ = s => document.querySelector(s);
const app = $('#app');
// Indian money format, e.g. ₹12,499
const money = n => '₹' + n.toLocaleString('en-IN');
// Make user-typed text safe to place inside HTML
const esc = t => String(t).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
// Build <option> tags and mark the selected one
const options = (list, sel) => list.map(v => `<option ${v === sel ? 'selected' : ''}>${v}</option>`).join('');

// ---------- State (saved in localStorage so it survives refresh) ----------
let state = { bag: [], coupon: null, order: null, method: 'upi',
  address: 'Syed Sha Karimulla, 12 MG Road, Vijayawada 520010' };
try { state = { ...state, ...JSON.parse(localStorage.getItem('loud')) }; } catch (e) {}
function save() {
  try { localStorage.setItem('loud', JSON.stringify(state)); } catch (e) {}
  $('#count').textContent = state.bag.reduce((n, i) => n + i.qty, 0);
}

let products = [], status = 'loading';           // catalogue and its load status
let filter = 'all', sort = '', query = '';       // listing controls
let pay = {}, busy = false, payError = '';       // payment form (never saved)
let notice = '';                                 // coupon message

// ---------- Load products from the mock API ----------
async function load() {
  status = 'loading'; render();
  try {
    const lists = await Promise.all(CATEGORIES.map(async c => {
      const r = await fetch('https://dummyjson.com/products/category/' + c);
      if (!r.ok) throw new Error();
      return (await r.json()).products;
    }));
    products = lists.flat().map(p => {
      const price = Math.round(p.price * 85);                       // mock USD to INR
      const mrp = Math.round(price / (1 - p.discountPercentage / 100));
      return { id: p.id, name: p.title, brand: p.brand || 'Loud Drop', cat: p.category,
        img: p.thumbnail, price, mrp, off: Math.round((1 - price / mrp) * 100) };
    });
    status = 'ready';
  } catch (e) { status = 'error'; }
  render();
}

// ---------- Price rules: every screen uses this one function ----------
const sum = key => state.bag.reduce((n, i) => n + i[key] * i.qty, 0);
// Why a coupon cannot be used ('' means it can)
function reason(c, subtotal) {
  if (new Date(c.expiry + 'T23:59:59') < new Date()) return 'Expired';
  return subtotal < c.min ? `Add ${money(c.min - subtotal)} more to unlock` : '';
}
const saving = (c, sub) => Math.min(sub, c.type === 'flat' ? c.value : Math.min(c.cap, Math.round(sub * c.value / 100)));
function totals() {
  const mrp = sum('mrp'), sub = sum('price');
  const c = COUPONS.find(x => x.code === state.coupon);
  const coupon = c && !reason(c, sub) ? saving(c, sub) : 0;   // ignored if no longer valid
  const delivery = !state.bag.length || sub > 999 ? 0 : 49;   // free above ₹999
  return { mrp, sub, discount: mrp - sub, coupon, delivery, total: sub - coupon + delivery };
}
function summary(extra = '') {
  const t = totals();
  const row = (a, b) => `<div class="row between"><span>${a}</span><span>${b}</span></div>`;
  return `<aside class="card summary" aria-label="Price details">
    ${row('Total MRP', money(t.mrp))}${row('Discount', '−' + money(t.discount))}
    ${row('Coupon discount', '−' + money(t.coupon))}${row('Delivery fee', t.delivery ? money(t.delivery) : 'Free')}
    <h2>${row('To pay', money(t.total))}</h2>
    <p class="good">You’re saving ${money(t.discount + t.coupon)}</p>${extra}</aside>`;
}
const empty = () => `<h1>Your bag is empty</h1><a class="btn primary" href="#/">Start shopping</a>`;

// ---------- Screen 1: product listing ----------
function listing() {
  if (status === 'loading') return '<div class="spin" role="status" aria-label="Loading products"></div>';
  if (status === 'error') return '<p class="error">Products didn’t load. Check your connection.</p><button data-act="reload">Try again</button>';
  // Hero banner with three floating product photos, then a scrolling offer strip
  return `<section class="hero"><div><h1>Wear the loud stuff.</h1>
    <p>Kicks, watches, shades and bags with big price drops.</p>
    <button class="primary" data-act="shop">Shop the drop</button></div>
    <div class="floats" aria-hidden="true">${[0, 5, 10].map(i => products[i] ? `<img src="${products[i].img}" alt="">` : '').join('')}</div></section>
    <div class="ticker" aria-label="Offers"><span>Free delivery above ₹999 ✦ SAVE15 gives 15% off ✦ FLAT750 on orders above ₹4,999 ✦ FIRST100 for everyone</span></div>
    <div class="tools">
      <input id="search" type="search" placeholder="Search" aria-label="Search products" value="${esc(query)}">
      <select id="filter" aria-label="Category">${['all', ...CATEGORIES].map(c => `<option ${c === filter ? 'selected' : ''}>${c}</option>`).join('')}</select>
      <select id="sort" aria-label="Sort">${[['', 'Featured'], ['low', 'Price: low to high'], ['high', 'Price: high to low'], ['off', 'Biggest discount']]
        .map(([v, t]) => `<option value="${v}" ${v === sort ? 'selected' : ''}>${t}</option>`).join('')}</select>
    </div><p id="msg" role="status"></p><div class="grid" id="grid">${cards()}</div>`;
}
// Only the cards are redrawn while typing, so the search box keeps focus
function cards() {
  const list = products.filter(p => (filter === 'all' || p.cat === filter) &&
    (p.name + p.brand).toLowerCase().includes(query.toLowerCase()));
  const order = { low: (a, b) => a.price - b.price, high: (a, b) => b.price - a.price, off: (a, b) => b.off - a.off };
  if (order[sort]) list.sort(order[sort]);
  return list.map(p => `<article class="card">
    <img src="${p.img}" alt="${esc(p.name)}" loading="lazy">
    <small>${esc(p.brand)}</small><strong>${esc(p.name)}</strong>
    <div class="row"><b>${money(p.price)}</b><s>${money(p.mrp)}</s><span class="off">${p.off}% off</span></div>
    <select id="v${p.id}" aria-label="Variant for ${esc(p.name)}">${options(VARIANTS[p.cat])}</select>
    <button class="primary" data-act="add" data-id="${p.id}">Add to bag</button></article>`).join('')
    || '<p>No products match. Clear the search or choose another category.</p>';
}

// ---------- Screen 2: bag ----------
function bag() {
  if (!state.bag.length) return empty();
  const t = totals();
  const items = state.bag.map((i, n) => `<div class="card line">
    <div class="row"><img src="${i.img}" alt=""><div><strong>${esc(i.name)}</strong><br>${money(i.price)}</div></div>
    <div class="row">
      <select data-variant="${n}" aria-label="Variant">${options(VARIANTS[i.cat], i.variant)}</select>
      <button data-act="less" data-id="${n}" aria-label="Decrease quantity" ${i.qty < 2 ? 'disabled' : ''}>−</button><b>${i.qty}</b>
      <button data-act="more" data-id="${n}" aria-label="Increase quantity">+</button>
      <button data-act="remove" data-id="${n}">Remove</button></div></div>`).join('');
  const applied = state.coupon ? `<p>Coupon <b>${state.coupon}</b> ${t.coupon ? 'applied' : '(minimum not met)'}
    <button data-act="uncoupon">Remove coupon</button></p>` : '';
  return `<h1>Your bag</h1>
    <p>${t.delivery ? `Add ${money(1000 - t.sub)} more for free delivery` : 'You have free delivery'}</p>
    <div class="split"><div class="stack">${items}<a class="btn" href="#/coupons">View coupons</a>${applied}</div>
    ${summary('<a class="btn primary" href="#/checkout">Checkout</a>')}</div>`;
}

// ---------- Screen 3: coupons ----------
function coupons() {
  if (!state.bag.length) return empty();
  const sub = totals().sub;
  const card = c => { const why = reason(c, sub); return `<div class="card">
    <h3>${c.code}: ${c.title}</h3><span>Minimum order ${money(c.min)}. Valid till ${new Date(c.expiry).toLocaleDateString('en-IN')}.</span>
    ${why ? `<span class="error">${why}</span>` : `<span class="good">Saves ${money(saving(c, sub))}</span>`}
    <button data-act="apply" data-id="${c.code}" ${why ? 'disabled' : ''}>Apply ${c.code}</button></div>`; };
  const ok = COUPONS.filter(c => !reason(c, sub)).sort((a, b) => saving(b, sub) - saving(a, sub));
  return `<h1>Coupons</h1>
    <div class="tools"><input id="code" aria-label="Coupon code" placeholder="Enter code"><button data-act="manual">Apply code</button></div>
    <p class="error" role="alert">${notice}</p>
    <h2>Available</h2>${ok.length ? `<p>Best offer: <b>${ok[0].code}</b></p>` : '<p>Add more items to unlock a coupon.</p>'}<div class="grid">${ok.map(card).join('')}</div>
    <h2>Unavailable</h2><div class="grid">${COUPONS.filter(c => reason(c, sub)).map(card).join('')}</div>
    <p><a class="btn" href="#/bag">Back to bag</a></p>`;
}
function applyCoupon(code) {
  const c = COUPONS.find(x => x.code === code);
  notice = !code ? 'Type a coupon code first.' : !c ? 'That code doesn’t exist.' : reason(c, totals().sub);
  if (notice) return render();
  state.coupon = code; save(); location.hash = '#/bag';   // only one coupon at a time
}

// ---------- Screen 4: checkout and payment ----------
// Card brand from the first digits (simplified rules for this mock)
const brand = n => /^4/.test(n) ? 'Visa' : /^(5[1-5]|2[2-7])/.test(n) ? 'Mastercard' : /^(6|8)/.test(n) ? 'RuPay' : '';
// Is the chosen payment method filled in correctly?
function valid() {
  if (!state.bag.length) return false;
  if (state.method === 'upi') return /^[\w.-]{2,}@[a-z]{2,}$/i.test(pay.upi || '');
  if (state.method === 'saved') return !!pay.saved && /^\d{3}$/.test(pay.scvv || '');
  if (state.method === 'card') {
    const n = (pay.num || '').replace(/\s/g, ''), m = (pay.exp || '').match(/^(0[1-9]|1[0-2])\/(\d\d)$/);
    // Expiry must be this month or later
    return !!brand(n) && n.length === 16 && !!m && new Date(2000 + +m[2], +m[1], 1) > new Date()
      && /^\d{3}$/.test(pay.cvv || '') && (pay.holder || '').trim().length > 1;
  }
  if (state.method === 'bank') return !!pay.bank;
  return totals().total < 5000;                           // cash on delivery limit
}
// One labelled input tied to the "pay" object
const field = (key, label, extra = '') => `<label>${label}<input data-pay="${key}" value="${esc(pay[key] || '')}" ${extra}></label>`;
const radio = (key, value) => `<label class="pick"><input type="radio" name="${key}" data-pay="${key}" value="${value}" ${pay[key] === value ? 'checked' : ''}> ${value}</label>`;
function methodForm() {
  const m = state.method;
  if (m === 'upi') return `<p>Choose an app, then enter your UPI ID.</p>${['Google Pay', 'PhonePe', 'Paytm'].map(a => radio('app', a)).join('')}
    ${field('upi', 'UPI ID', 'placeholder="name@bank"')}<small>Test a failure with fail@upi</small>`;
  if (m === 'saved') return SAVED_CARDS.map(c => radio('saved', c)).join('') + field('scvv', 'CVV', 'type="password" inputmode="numeric" maxlength="3"');
  if (m === 'card') return `<p>Demo only. Don’t enter a real card.</p>${field('num', 'Card number', 'inputmode="numeric" maxlength="19" placeholder="4111 1111 1111 1111"')}
    <b id="brand">${brand((pay.num || ''))}</b>${field('exp', 'Expiry (MM/YY)', 'maxlength="5"')}${field('cvv', 'CVV', 'type="password" inputmode="numeric" maxlength="3"')}${field('holder', 'Name on card')}`;
  if (m === 'bank') return BANKS.map(b => radio('bank', b)).join('') +
    `<label>All banks<select data-pay="bank"><option value="">Select a bank</option>${options([...BANKS, ...MORE_BANKS], pay.bank)}</select></label>`;
  return totals().total < 5000 ? '<p>Pay in cash when your order arrives.</p>' : '<p class="error">Cash on delivery is only for orders under ₹5,000. Choose another method.</p>';
}
function checkout() {
  if (!state.bag.length) return empty();
  const names = { upi: 'UPI', saved: 'Saved cards', card: 'New card', bank: 'Net banking', cod: 'Cash on delivery' };
  return `<h1>Secure checkout</h1><div class="split"><div class="stack">
    <div class="card"><h2>Deliver to</h2><p>${esc(state.address)}</p>
      <details><summary>Change or add address</summary><div class="stack">
      <label>Name, street, city and PIN code<input id="address"></label>
      <button data-act="address">Save address</button><span id="addressError" class="error" role="alert"></span></div></details></div>
    <fieldset><legend>Payment method</legend>${Object.entries(names).map(([k, v]) =>
      `<label class="pick"><input type="radio" name="method" data-method="${k}" ${state.method === k ? 'checked' : ''}> ${v}</label>`).join('')}</fieldset>
    <form id="payForm" class="card">${methodForm()}<p class="error" role="alert">${payError}</p>
      <button id="payBtn" class="primary" ${valid() && !busy ? '' : 'disabled'}>Pay ${money(totals().total)}</button></form>
    </div>${summary()}</div>`;
}
// Mock payment: processing state, double taps blocked, failure path
function submitPayment() {
  if (busy || !valid()) return;
  busy = true; payError = '';
  app.innerHTML = '<div class="spin"></div><p role="status">Processing payment. Please don’t close this page.</p>';
  setTimeout(() => {
    busy = false;
    if (state.method === 'upi' && pay.upi.toLowerCase() === 'fail@upi') {
      payError = 'Payment failed. No money was taken. Check your UPI ID and try again.';
      return render();
    }
    const names = { upi: 'UPI', saved: pay.saved, card: brand((pay.num || '')) + ' card', bank: pay.bank, cod: 'Cash on delivery' };
    const now = new Date(), eta = new Date(now.getTime() + 4 * 864e5);   // 4 days later
    state.order = { id: 'LD' + now.getTime().toString().slice(-8), amount: totals().total,
      method: names[state.method], date: now.toLocaleString('en-IN'), eta: eta.toLocaleDateString('en-IN'),
      items: state.bag.map(i => `${i.name} (${i.variant}) × ${i.qty}`) };
    pay = {}; save(); location.hash = '#/success';
  }, 1800);
}

// ---------- Screen 5: success ----------
function success() {
  const o = state.order;
  if (!o) return empty();
  return `<div class="card"><div class="tick" aria-hidden="true">✓</div><h1>Order confirmed</h1>
    <p>Order ID: <b>${o.id}</b><br>${state.method === 'cod' ? 'Amount due' : 'Amount paid'}: <b>${money(o.amount)}</b><br>Method: ${o.method}<br>Placed: ${o.date}<br>Estimated delivery: ${o.eta}</p>
    <ul>${o.items.map(i => `<li>${esc(i)}</li>`).join('')}</ul>
    <button class="primary" data-act="continue">Continue shopping</button></div>`;
}

// ---------- Router: the URL hash decides which screen shows ----------
const screens = { '#/bag': bag, '#/coupons': coupons, '#/checkout': checkout, '#/success': success };
function render() { app.innerHTML = (screens[location.hash] || listing)(); save(); }
addEventListener('hashchange', () => {
  if (busy) return;                                  // stay on the processing screen
  notice = payError = ''; render(); app.focus(); scrollTo(0, 0);
});

// ---------- Events (one listener handles every button) ----------
app.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const { act, id } = el.dataset;
  if (act === 'reload') return load();
  if (act === 'shop') return $('.tools').scrollIntoView({ behavior: 'smooth', block: 'center' });
  if (act === 'add') {
    const p = products.find(x => x.id == id), variant = $('#v' + id).value;
    const same = state.bag.find(i => i.id === p.id && i.variant === variant);
    same ? same.qty++ : state.bag.push({ ...p, variant, qty: 1 });
    $('#msg').textContent = p.name + ' added to bag';
    return save();
  }
  if (act === 'apply') return applyCoupon(id);
  if (act === 'manual') return applyCoupon($('#code').value.trim().toUpperCase());
  if (act === 'address') {
    const v = $('#address').value.trim();
    if (!/\b\d{6}\b/.test(v) || v.length < 15) return $('#addressError').textContent = 'Enter a full address with a 6-digit PIN code.';
    state.address = v;
  }
  if (act === 'more') state.bag[id].qty++;
  if (act === 'less') state.bag[id].qty--;
  if (act === 'remove') state.bag.splice(id, 1);
  if (act === 'uncoupon') state.coupon = null;
  if (act === 'continue') { state.bag = []; state.coupon = state.order = null; save(); location.hash = '#/'; return; }
  render();
});
// Dropdowns and payment method radios
app.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'filter' || t.id === 'sort') {
    t.id === 'filter' ? filter = t.value : sort = t.value;
    $('#grid').innerHTML = cards();
  }
  if (t.dataset.variant) { state.bag[t.dataset.variant].variant = t.value; render(); }
  if (t.dataset.method) { state.method = t.dataset.method; payError = ''; render(); $(`[data-method="${state.method}"]`).focus(); }
});
// Typing: search, and live payment validation
app.addEventListener('input', e => {
  const t = e.target, key = t.dataset.pay;
  if (t.id === 'search') { query = t.value; $('#grid').innerHTML = cards(); }
  if (!key) return;
  if (key === 'num') t.value = t.value.replace(/\D/g, '').replace(/(.{4})(?=.)/g, '$1 ');   // groups of four
  if (key === 'exp') t.value = t.value.replace(/\D/g, '').replace(/^(\d\d)(\d)/, '$1/$2');
  pay[key] = t.value;
  if (key === 'num') $('#brand').textContent = brand(t.value);
  $('#payBtn').disabled = !valid();
});
app.addEventListener('submit', e => { e.preventDefault(); submitPayment(); });

load();   // start the app
