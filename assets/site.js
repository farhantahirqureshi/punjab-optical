const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
let S, cart = ls.get('po-cart', []), sent = null;
const view = $('#view');
$$('[data-i]').forEach(e => e.innerHTML = ICON[e.dataset.i]);
const prod = id => S.products.find(p => p.id === id);
const img = (p, i = 0) => esc(p.images?.[i] || 'images/site/mark.png');
const waLink = t => `https://wa.me/${waNum(S.shop.whatsapp)}${t ? '?text=' + encodeURIComponent(t) : ''}`;
let tt; const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), 2400); };
const saveCart = () => { ls.set('po-cart', cart); const n = cart.reduce((a, c) => a + c.qty, 0); $$('.count').forEach(e => { if (n > +e.textContent && S) { e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); } e.textContent = n; e.hidden = !n; }); };
const addCart = (id, qty = 1, color = '', rx = false) => { const h = cart.find(c => c.id === id && c.color === color && c.rx === rx); h ? h.qty = Math.min(99, h.qty + qty) : cart.push({ id, qty, color, rx }); saveCart(); };
const priceHtml = p => `${rs(p.price)}${p.oldPrice > p.price ? `<s>${rs(p.oldPrice)}</s>` : ''}`;
const tag = p => p.soldOut ? '<span class="tag out">Sold out</span>' : p.sample ? '<span class="tag">Sample</span>' : '';
const card = p => `<article class="card"><a href="#/p/${esc(p.id)}"><span class="tile">${tag(p)}<img src="${img(p)}" alt="${esc(p.name)}" loading="lazy"></span><h3>${esc(p.name)}</h3><p>${priceHtml(p)}</p></a>${p.soldOut ? '' : `<button data-add="${esc(p.id)}" aria-label="Add ${esc(p.name)} to cart">${ICON.plus}</button>`}</article>`;
const CATS = [['women', 'Women'], ['men', 'Men'], ['kids', 'Kids'], ['sunglasses', 'Sunglasses'], ['lenses', 'Lenses'], ['watches', 'Watches']];
const LABEL = { all: 'All', ...TYPES, ...WHO };
const inCat = (p, c) => c === 'all' || p.type === c || (p.who || []).includes(c);

function home() {
  const b = S.banner || {}, feat = S.products.filter(p => p.featured && !p.soldOut).slice(0, 9), rest = S.products.filter(p => !p.featured).slice(0, 12);
  view.innerHTML = `
  <a class="promo ${b.image ? 'own' : ''}" href="#/shop/${LABEL[b.goto] ? b.goto : 'all'}"><strong>${esc(b.title || 'New arrivals')}</strong><span>${esc(b.text)}</span><em class="pill" style="font-style:normal">${esc(b.button || 'Shop now')}</em>
  ${b.image ? '' : '<svg viewBox="0 0 64 74" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 30 44 5 34 68 60 60"/></svg>'}<img src="${esc(b.image || 'images/site/promo.webp')}" alt=""></a>
  <div class="head"><h2>Shop by category</h2><a href="#/shop/all">See all</a></div>
  <div class="cats">${CATS.map(([k, l]) => `<a href="#/shop/${k}"><img src="images/site/cat-${k}.webp" alt="" width="68" height="68">${l}</a>`).join('')}</div>
  ${feat.length ? `<div class="head"><h2>Curated for you</h2></div><div class="looks">${feat.map(p => `<article class="look">${tag(p)}<a href="#/p/${esc(p.id)}" aria-label="${esc(p.name)}"><img src="${img(p)}" alt="" loading="lazy"></a><div><h3>${esc(p.name)}</h3><small>${esc(TYPES[p.type] || '')}</small><p><span class="pill price">${rs(p.price)}</span><button class="pill" data-now="${esc(p.id)}">Buy now</button></p></div></article>`).join('')}</div>` : ''}
  ${rest.length ? `<div class="head"><h2>In the shop</h2><a href="#/shop/all">See all</a></div><div class="grid">${rest.map(card).join('')}</div>` : ''}
  ${S.products.length ? '' : '<p class="empty">New stock is being added. Message us on WhatsApp to ask what is in the shop.</p>'}`;
}
function shop(cat) {
  if (!LABEL[cat]) cat = 'all';
  view.innerHTML = `<div class="find">${ICON.search}<input type="search" placeholder="Search glasses, lenses, watches" aria-label="Search products"></div>
  <div class="chips">${Object.entries(LABEL).map(([k, l]) => `<a href="#/shop/${k}" class="${k === cat ? 'on' : ''}">${l}</a>`).join('')}</div><div class="grid"></div>`;
  const inp = $('.find input'), draw = () => { const q = inp.value.trim().toLowerCase().split(/\s+/); const r = S.products.filter(p => inCat(p, cat) && q.every(w => `${p.name} ${p.desc} ${p.type} ${p.id} ${(p.colors || []).join(' ')} ${(p.who || []).join(' ')}`.toLowerCase().includes(w))); $('.grid').innerHTML = r.map(card).join('') || '<p class="empty" style="grid-column:1/-1">Nothing found here. Try another word, or ask us on WhatsApp.</p>'; };
  inp.oninput = draw; draw();
  const on = $('.chips .on'); if (on) on.parentNode.scrollLeft = on.offsetLeft - 60;
}
function detail(id) {
  const p = prod(id);
  if (!p) return view.innerHTML = '<p class="empty">This item is no longer in the shop.<br><a class="pill teal" href="#/shop/all">See all items</a></p>';
  let qty = 1, color = p.colors?.[0] || '';
  const needRx = p.type === 'glasses' || p.type === 'lenses';
  view.innerHTML = `<div class="bar"><button class="round" id="back" aria-label="Back">${ICON.back}</button><h2>Product details</h2><button class="round" id="share" aria-label="Share">${ICON.share}</button></div>
  <div class="pd"><div>${p.images?.length > 1 ? `<div class="thumbs">${p.images.map((s, i) => `<button class="${i ? '' : 'on'}" data-t="${i}" aria-label="Photo ${i + 1}"><img src="${esc(s)}" alt=""></button>`).join('')}</div>` : ''}<div class="stage">${tag(p)}<img src="${img(p)}" alt="${esc(p.name)}"></div></div>
  <div class="buy"><div class="title"><h1>${esc(p.name)}</h1><span class="${p.soldOut ? 'no' : ''}">${p.soldOut ? 'Sold out' : 'In stock'}</span></div><p class="desc">${esc(p.desc)}</p><p class="price">${priceHtml(p)}</p>
  <div class="row"><div class="dots">${(p.colors || []).map((c, i) => `<button data-c="${esc(c)}" class="${i ? '' : 'on'}" aria-label="${esc(c)}" title="${esc(c)}"><i style="background:${COLORS[c] || '#ccc'}"></i></button>`).join('')}</div>
  <div class="step"><button data-q="-1" aria-label="Less">${ICON.minus}</button><b>1</b><button data-q="1" aria-label="More">${ICON.plus}</button></div></div>
  ${needRx ? '<label class="check"><input type="checkbox" id="rx"><span>I need my eye number in these<small>Send a photo of your prescription on WhatsApp after ordering. We will tell you the lens price.</small></span></label>' : ''}
  <div class="stack">${p.soldOut ? `<a class="pill wa big" target="_blank" rel="noopener" href="${esc(waLink(`Assalam o Alaikum, is this available again? ${p.name} (${p.id})`))}">${ICON.wa} Ask on WhatsApp</a>` : '<button class="pill teal big" id="now">Buy now</button><button class="pill line big" id="add">Add to cart</button>'}</div></div></div>`;
  const put = () => addCart(p.id, qty, color, !!$('#rx')?.checked);
  $('#back').onclick = () => history.length > 1 ? history.back() : location.hash = '#/';
  $('#share').onclick = async () => { const url = location.href; try { if (navigator.share) await navigator.share({ title: p.name, url }); else { await navigator.clipboard.writeText(url); toast('Link copied'); } } catch {} };
  $$('[data-t]').forEach(b => b.onclick = () => { const g = $('.stage img'); g.src = p.images[b.dataset.t]; g.classList.remove('swap'); void g.offsetWidth; g.classList.add('swap'); $$('[data-t]').forEach(x => x.classList.toggle('on', x === b)); });
  $$('[data-c]').forEach(b => b.onclick = () => { color = b.dataset.c; $$('[data-c]').forEach(x => x.classList.toggle('on', x === b)); });
  $$('[data-q]').forEach(b => b.onclick = () => { qty = Math.min(99, Math.max(1, qty + +b.dataset.q)); $('.step b').textContent = qty; });
  if (!p.soldOut) { $('#add').onclick = () => { put(); toast('Added to cart'); }; $('#now').onclick = () => { put(); location.hash = '#/cart'; }; }
}
function cartPage() {
  if (sent) {
    view.innerHTML = `<div class="contact"><h2 style="margin-top:20px">Now press send in WhatsApp</h2><p>Order ${esc(sent.id)} is written in the message. We only receive it after you press send.</p><div class="stack"><a class="pill wa big" target="_blank" rel="noopener" href="${esc(sent.url)}">${ICON.wa} Open WhatsApp again</a><a class="pill line big" href="#/">Back to shop</a></div></div>`;
    return;
  }
  cart = cart.filter(c => { const p = prod(c.id); return p && !p.soldOut; }); saveCart();
  if (!cart.length) return view.innerHTML = '<p class="empty">Your cart is empty.<br><a class="pill teal" href="#/shop/all">See all items</a></p>';
  const total = cart.reduce((n, c) => n + prod(c.id).price * c.qty, 0), me = ls.get('po-me', {});
  view.innerHTML = `<div class="checkout"><div><h2>Your cart</h2>${cart.map((c, i) => { const p = prod(c.id); return `<div class="cline"><a href="#/p/${esc(p.id)}"><img src="${img(p)}" alt=""></a><div><h3>${esc(p.name)}</h3><small>${esc([c.color, c.rx ? 'with eye number' : ''].filter(Boolean).join(', '))}</small>${rs(p.price)}</div><div class="step"><button type="button" data-l="${i}" data-d="-1" aria-label="${c.qty === 1 ? 'Remove' : 'Less'}">${c.qty === 1 ? ICON.trash.replace(/24"/g, m => m).replace('width="24" height="24"', 'width="19" height="19"') : ICON.minus}</button><b>${c.qty}</b><button type="button" data-l="${i}" data-d="1" aria-label="More">${ICON.plus}</button></div></div>`; }).join('')}
  <p class="sum"><span>Total</span><span>${rs(total)}</span></p><p class="hint">Delivery charges, if any, are confirmed on WhatsApp.</p></div>
  <form id="order"><h2>Your details</h2>
  <div class="seg"><label><input type="radio" name="way" value="d" ${me.pickup ? '' : 'checked'}><span>Deliver to me</span></label><label><input type="radio" name="way" value="p" ${me.pickup ? 'checked' : ''}><span>I will visit the shop</span></label></div>
  <label class="f">Name<input name="name" required maxlength="80" autocomplete="name" value="${esc(me.name)}"></label>
  <label class="f">Mobile number<input name="phone" required inputmode="tel" autocomplete="tel" maxlength="20" placeholder="03xx xxxxxxx" value="${esc(me.phone)}"></label>
  <div id="addr" class="stack"><label class="f">City<input name="city" maxlength="60" autocomplete="address-level2" value="${esc(me.city)}"></label><label class="f">Address<textarea name="address" rows="2" maxlength="300" autocomplete="street-address">${esc(me.address)}</textarea></label></div>
  <label class="f">Note (optional)<input name="note" maxlength="300"></label>
  <button class="pill wa big">${ICON.wa} Order on WhatsApp</button><p class="hint">WhatsApp opens with your order written. Press send to finish.</p></form></div>`;
  $$('[data-l]').forEach(b => b.onclick = () => { const c = cart[b.dataset.l]; c.qty = Math.min(99, c.qty + +b.dataset.d); if (c.qty < 1) cart.splice(b.dataset.l, 1); keep(); saveCart(); cartPage(); });
  const f = $('#order'), way = () => { const d = f.way.value === 'd'; $('#addr').hidden = !d; f.city.required = f.address.required = d; }; way(); $$('[name=way]').forEach(r => r.onchange = way);
  function keep() { ls.set('po-me', { name: f.name.value, phone: f.phone.value, city: f.city.value, address: f.address.value, pickup: f.way.value === 'p' }); }
  f.phone.oninput = () => f.phone.setCustomValidity('');
  f.onsubmit = e => {
    e.preventDefault();
    if (!/^92\d{9,10}$/.test(waNum(f.phone.value)) && !/^\d{10,15}$/.test(waNum(f.phone.value))) { f.phone.setCustomValidity('Write the full mobile number, like 0333 1234567'); return f.phone.reportValidity(); }
    keep(); const pickup = f.way.value === 'p', d = new Date();
    const o = { id: `PO-${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${Array.from(crypto.getRandomValues(new Uint8Array(4)), b => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]).join('')}`, at: +d, name: f.name.value.trim(), phone: f.phone.value.trim(), city: pickup ? '' : f.city.value.trim(), address: pickup ? '' : f.address.value.trim(), note: f.note.value.trim(), pickup,
      items: cart.map(c => { const p = prod(c.id); return { id: p.id, name: p.name, color: c.color, qty: c.qty, price: p.price, rx: c.rx }; }) };
    const base = location.origin + location.pathname.replace(/index\.html$/, '');
    const msg = [`*New order ${o.id}*`, '', ...o.items.map((i, n) => `${n + 1}. ${i.name} (${i.id})${i.color ? ', ' + i.color : ''}${i.rx ? ', with eye number' : ''}\n    ${i.qty} x ${rs(i.price)} = ${rs(i.qty * i.price)}`), '', `*Total: ${rs(orderTotal(o))}*`, '', `Name: ${o.name}`, `Mobile: ${o.phone}`, pickup ? 'Will visit the shop' : `Address: ${o.address}, ${o.city}`, ...(o.note ? [`Note: ${o.note}`] : []), ...(o.items.some(i => i.rx) ? ['', 'I will send my prescription photo here.'] : []), '', 'For shop use, tap to save this order:', `${base}admin.html#o=${packOrder(o)}`].join('\n');
    sent = { id: o.id, url: waLink(msg) }; cart = []; saveCart();
    if (matchMedia('(pointer:coarse)').matches) location.href = sent.url; else window.open(sent.url, '_blank', 'noopener');
    cartPage(); scrollTo(0, 0);
  };
}
function contact() {
  const s = S.shop, map = safeUrl(s.map);
  view.innerHTML = `<div class="contact"><img src="images/site/logo.png" width="720" height="714" alt="Punjab Optical, vision you can trust, since 1995">${s.address ? `<p>${esc(s.address)}</p>` : ''}${s.hours ? `<p>${esc(s.hours)}</p>` : ''}
  <div class="stack"><a class="pill wa big" target="_blank" rel="noopener" href="${esc(waLink())}">${ICON.wa} WhatsApp ${esc(s.whatsapp)}</a><a class="pill line big" href="tel:+${waNum(s.whatsapp)}">${ICON.phone} Call the shop</a>${map ? `<a class="pill line big" target="_blank" rel="noopener" href="${esc(map)}">Open in Google Maps</a>` : ''}</div></div>`;
}
let first = true;
function route() {
  const [, a = '', b = ''] = location.hash.split('/'), page = ['shop', 'p', 'cart', 'contact'].includes(a) ? a : 'home';
  if (page !== 'cart') sent = null;
  let seen; try { seen = sessionStorage.getItem('po-in'); } catch {}
  const wide = matchMedia('(min-width:900px)').matches, hero = page === 'home' && (wide || !seen);
  $('#hero').hidden = !hero; $('#hero').style.transform = ''; document.body.classList.toggle('in-hero', hero); document.body.classList.toggle('on-p', page === 'p');
  ({ home, shop: () => shop(decodeURIComponent(b)), p: () => detail(decodeURIComponent(b)), cart: cartPage, contact })[page]();
  $$('.dock a').forEach(e => { const on = e.dataset.tab === (page === 'p' ? 'shop' : page); e.classList.toggle('on', on); on ? e.setAttribute('aria-current', 'page') : e.removeAttribute('aria-current'); });
  view.classList.remove('enter'); void view.offsetWidth; view.classList.add('enter'); if (page === 'home') reveal();
  scrollTo(0, 0); if (!first) view.focus({ preventScroll: true }); first = false;
}
// Sections further down the first page come in softly, once
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const seer = 'IntersectionObserver' in window && !calm && new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('seen'); e.target.classList.remove('wait'); seer.unobserve(e.target); } }), { rootMargin: '0px 0px -30px' });
let shown = false;
function reveal() { if (!seer || shown) return; shown = true; $$('.head,.cats,.look,.card', view).forEach(e => { e.classList.add('wait'); seer.observe(e); }); }
// Opening screen: swipe either way, scroll, or tap
const hero = $('#hero'), phone = () => !matchMedia('(min-width:900px)').matches;
function enter(dir = -1) {
  try { sessionStorage.setItem('po-in', 1); } catch {}
  if (!phone()) return view.scrollIntoView({ behavior: calm ? 'auto' : 'smooth' });
  if (hero.dataset.go) return; hero.dataset.go = 1; hero.classList.remove('drag'); hero.style.transform = `translateY(${dir * 105}%)`;
  setTimeout(() => { hero.hidden = true; hero.style.transform = ''; delete hero.dataset.go; document.body.classList.remove('in-hero'); }, calm ? 0 : 420);
}
$('#heroGo').onclick = () => enter();
let y0 = null, dy = 0;
hero.addEventListener('touchstart', e => { if (phone() && !hero.dataset.go) { y0 = e.touches[0].clientY; dy = 0; hero.classList.add('drag'); } }, { passive: true });
hero.addEventListener('touchmove', e => { if (y0 === null) return; e.preventDefault(); dy = e.touches[0].clientY - y0; hero.style.transform = `translateY(${dy}px)`; }, { passive: false });
const drop = () => { if (y0 === null) return; y0 = null; hero.classList.remove('drag'); if (Math.abs(dy) > 60) enter(Math.sign(dy)); else hero.style.transform = ''; };
hero.addEventListener('touchend', drop); hero.addEventListener('touchcancel', drop);
hero.addEventListener('wheel', e => { if (phone() && Math.abs(e.deltaY) > 8) enter(-1); }, { passive: true });
document.addEventListener('click', e => { const a = e.target.closest('[data-add]'), n = e.target.closest('[data-now]'), id = (a || n)?.dataset[a ? 'add' : 'now']; if (!id) return; addCart(id, 1, prod(id).colors?.[0] || ''); a ? toast('Added to cart') : location.hash = '#/cart'; });
fetch('data/store.json?t=' + Math.floor(Date.now() / 30000)).then(r => { if (!r.ok) throw 0; return r.json(); }).then(d => {
  S = d; const w = $('#waTop'); w.href = waLink(); w.target = '_blank'; w.rel = 'noopener';
  if (S.announcement?.on && S.announcement.text) { $('#strip').textContent = S.announcement.text; $('#strip').hidden = false; document.body.style.setProperty('--strip', $('#strip').offsetHeight + 'px'); }
  saveCart(); addEventListener('hashchange', route); route();
}).catch(() => { $('#hero').hidden = true; view.innerHTML = '<p class="empty">The shop could not load. Check your internet and open the page again.</p>'; });
