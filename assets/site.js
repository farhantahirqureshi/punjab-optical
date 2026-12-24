const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
let S, cart = ls.get('po-cart', []), saved = ls.get('po-saved', []), sent = null;
const view = $('#view');
$$('[data-i]').forEach(e => e.innerHTML = ICON[e.dataset.i]);
const prod = id => S.products.find(p => p.id === id);
const img = (p, i = 0) => esc(p.images?.[i] || 'images/site/mark.png');
const waLink = t => `https://wa.me/${waNum(S.shop.whatsapp)}${t ? '?text=' + encodeURIComponent(t) : ''}`;
const openWa = url => { if (matchMedia('(pointer:coarse)').matches) location.href = url; else window.open(url, '_blank', 'noopener'); };
let tt; const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), 2400); };
const saveCart = () => { ls.set('po-cart', cart); const n = cart.reduce((a, c) => a + c.qty, 0); $$('.count').forEach(e => { if (n > +e.textContent && S) { e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); } e.textContent = n; e.hidden = !n; }); };
const addCart = (id, qty = 1, color = '', rx = '', lens = '') => { const k = c => JSON.stringify([c.id, c.color, c.rx || '', c.lens || '']), n = { id, qty, color, rx, lens }, h = cart.find(c => k(c) === k(n)); h ? h.qty = Math.min(99, h.qty + qty) : cart.push(n); saveCart(); };
const off = p => p.oldPrice > p.price ? Math.round((1 - p.price / p.oldPrice) * 100) : 0;
const priceHtml = p => `${rs(p.price)}${off(p) ? `<s>${rs(p.oldPrice)}</s>` : ''}`;
const tag = p => p.soldOut ? '<span class="tag out">Sold out</span>' : p.sample ? '<span class="tag">Sample</span>' : off(p) ? `<span class="tag sale">${off(p)}% off</span>` : '';
const heart = p => `<button class="heart ${saved.includes(p.id) ? 'on' : ''}" data-heart="${esc(p.id)}" aria-pressed="${saved.includes(p.id)}" aria-label="Save ${esc(p.name)}">${ICON.heart}</button>`;
const card = p => `<article class="card"><a href="#/p/${esc(p.id)}"><span class="tile">${tag(p)}<img src="${img(p)}" alt="${esc(p.name)}" loading="lazy"></span><h3>${esc(p.name)}</h3><p>${priceHtml(p)}</p></a>${heart(p)}${p.soldOut ? '' : `<button class="plus" data-add="${esc(p.id)}" aria-label="Add ${esc(p.name)} to cart">${ICON.plus}</button>`}</article>`;
const CATS = ['glasses', 'sunglasses', 'lenses', 'contacts', 'watches', 'smart', 'women', 'men', 'kids'];
const LABEL = { all: 'All', ...TYPES, ...WHO };
const inCat = (p, c) => c === 'all' || p.type === c || (p.who || []).includes(c);
const block = (title, list, to) => list.length ? `<div class="head"><h2>${title}</h2>${to ? `<a href="#/shop/${to}">See all</a>` : ''}</div><div class="grid">${list.map(card).join('')}</div>` : '';

/* ---------- First page ---------- */
function home() {
  const b = S.banner || {}, live = S.products.filter(p => !p.soldOut), feat = live.filter(p => p.featured).slice(0, 9), sale = live.filter(p => off(p)).slice(0, 4), rest = S.products.filter(p => !p.featured && !sale.includes(p)).slice(0, 12);
  view.innerHTML = `
  <a class="promo ${b.image ? 'own' : ''}" href="#/shop/${LABEL[b.goto] ? b.goto : 'all'}"><strong>${esc(b.title || 'New arrivals')}</strong><span>${esc(b.text)}</span><em class="pill">${esc(b.button || 'Shop now')}</em>
  ${b.image ? '' : '<svg viewBox="0 0 64 74" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 30 44 5 34 68 60 60"/></svg>'}<img src="${esc(b.image || 'images/site/promo.webp')}" alt=""></a>
  <div class="head"><h2>Shop by category</h2><a href="#/shop/all">See all</a></div>
  <div class="cats">${CATS.map(k => `<a href="#/shop/${k}"><img src="images/site/cat-${k}.webp" alt="" width="68" height="68">${LABEL[k]}</a>`).join('')}</div>
  ${feat.length ? `<div class="head"><h2>Curated for you</h2></div><div class="looks">${feat.map(p => `<article class="look">${tag(p)}<a href="#/p/${esc(p.id)}" aria-label="${esc(p.name)}"><img src="${img(p)}" alt="" loading="lazy"></a>${heart(p)}<div><h3>${esc(p.name)}</h3><small>${esc(TYPES[p.type] || '')}</small><p><span class="pill price">${rs(p.price)}</span><button class="pill" data-now="${esc(p.id)}">Buy now</button></p></div></article>`).join('')}</div>` : ''}
  ${(t => t.length ? `<section class="numbers trybox"><div><h2>Try glasses on your face</h2><p>Open your camera and see how a frame looks on you, before you order.</p><p class="acts"><button class="pill white" data-try="${esc(t[0].id)}">${ICON.camera} Try it on</button></p></div><div class="trypics">${t.slice(0, 3).map(p => `<button data-try="${esc(p.id)}" aria-label="Try ${esc(p.name)}"><img src="${esc(p.tryon.img)}" alt="" loading="lazy"></button>`).join('')}</div></section>` : '')(live.filter(p => p.tryon?.img))}
  ${block('Lower prices', sale, 'all?sale')}
  ${block('In the shop', rest, 'all')}
  ${S.products.length ? '' : '<p class="empty">New stock is being added. Message us on WhatsApp to ask what is in the shop.</p>'}
  <section class="numbers"><div><h2>Glasses with your number</h2><p>Pick any frame, then type your eye number or send a photo of your prescription on WhatsApp.</p></div><p class="acts"><a class="pill white" href="#/shop/glasses">Choose a frame</a><a class="pill ghost" href="#/number-guide">How to read your number</a>${S.shop.eyeTest ? '<a class="pill ghost" href="#/eye-test">Book an eye test</a>' : ''}</p></section>
  ${S.reviews.length ? `<div class="head"><h2>What customers say</h2></div><div class="reviews">${S.reviews.slice(0, 12).map(r => `<figure><blockquote>${esc(r.text)}</blockquote><figcaption>${esc(r.name)}</figcaption></figure>`).join('')}</div>` : ''}`;
}

/* ---------- Shop, search and filters ---------- */
const F0 = { sort: 'new', who: '', shape: '', color: '', max: '', sale: false, stock: false };
let F = { ...F0 };
const active = () => Object.keys(F0).filter(k => F[k] !== F0[k]).length;
const passes = p => (!F.who || (p.who || []).includes(F.who)) && (!F.shape || p.specs?.shape === F.shape) && (!F.color || (p.colors || []).includes(F.color)) && (!F.max || p.price <= F.max) && (!F.sale || off(p)) && (!F.stock || !p.soldOut);
function shop(arg) {
  let [cat, q] = arg.split('?'); if (!LABEL[cat]) cat = 'all'; if (q === 'sale') F.sale = true;
  view.innerHTML = `<h1 class="sr">${LABEL[cat] === 'All' ? 'All products' : LABEL[cat]}</h1><div class="findrow"><div class="find">${ICON.search}<input type="search" placeholder="Search glasses, lenses, watches" aria-label="Search products"></div><button class="round" id="filter" aria-label="Filter and sort">${ICON.filter}<b class="dot" hidden></b></button></div>
  <div class="chips">${Object.entries(LABEL).map(([k, l]) => `<a href="#/shop/${k}" class="${k === cat ? 'on' : ''}" ${k === cat ? 'aria-current="page"' : ''}>${l}</a>`).join('')}</div><p class="found" role="status"></p><div class="grid"></div>`;
  const inp = $('.find input'), draw = () => {
    const w = inp.value.trim().toLowerCase().split(/\s+/); let r = S.products.filter(p => inCat(p, cat) && passes(p) && w.every(x => `${p.name} ${p.desc} ${TYPES[p.type]} ${p.id} ${Object.values(p.specs || {}).join(' ')} ${(p.colors || []).join(' ')} ${(p.who || []).join(' ')}`.toLowerCase().includes(x)));
    if (F.sort === 'low') r.sort((a, b) => a.price - b.price); if (F.sort === 'high') r.sort((a, b) => b.price - a.price); r.sort((a, b) => !!a.soldOut - !!b.soldOut);
    $('.dot').hidden = !active(); $('.found').innerHTML = `${r.length} ${r.length === 1 ? 'item' : 'items'}${active() ? ' <button id="clear">Clear filters</button>' : ''}`;
    if ($('#clear')) $('#clear').onclick = () => { F = { ...F0 }; draw(); };
    $('.grid').innerHTML = r.map(card).join('') || `<p class="empty">Nothing found here. Try another word, or ask us.<br><a class="pill wa" target="_blank" rel="noopener" href="${esc(waLink('Assalam o Alaikum, do you have this? ' + inp.value))}">${ICON.wa} Ask on WhatsApp</a></p>`;
  };
  inp.oninput = draw; draw(); $('#filter').onclick = () => filters(cat, draw);
  const on = $('.chips .on'); if (on) on.parentNode.scrollLeft = on.offsetLeft - 60;
}
function filters(cat, done) {
  const pool = S.products.filter(p => inCat(p, cat)), uniq = f => [...new Set(pool.flatMap(f).filter(Boolean))], d = $('#dlg');
  const row = (name, title, opts) => opts.length > 1 ? `<fieldset><legend>${title}</legend><div class="opts">${opts.map(([v, l]) => `<label><input type="radio" name="${name}" value="${esc(v)}" ${String(F[name]) === String(v) ? 'checked' : ''}><span>${name === 'color' && v ? `<i style="background:${COLORS[v] || '#ccc'}"></i>` : ''}${esc(l)}</span></label>`).join('')}</div></fieldset>` : '';
  const top = Math.max(0, ...pool.map(p => p.price)), steps = [2000, 3000, 5000, 10000, 20000].filter(n => n < top);
  d.className = 'sheet'; d.innerHTML = `<form method="dialog"><div class="bar"><h2>Filter and sort</h2><button class="round" value="x" aria-label="Close">${ICON.close}</button></div>
  ${row('sort', 'Sort', [['new', 'Newest'], ['low', 'Lowest price'], ['high', 'Highest price']])}${row('max', 'Price', [['', 'Any'], ...steps.map(n => [n, 'Up to ' + rs(n)])])}
  ${row('who', 'For', [['', 'Everyone'], ...uniq(p => p.who || []).map(k => [k, WHO[k] || k])])}${row('shape', 'Shape', [['', 'Any'], ...uniq(p => [p.specs?.shape]).map(k => [k, k])])}${row('color', 'Colour', [['', 'Any'], ...uniq(p => p.colors || []).map(k => [k, k])])}
  <label class="check"><input type="checkbox" name="sale" ${F.sale ? 'checked' : ''}><span>Lower prices only</span></label><label class="check"><input type="checkbox" name="stock" ${F.stock ? 'checked' : ''}><span>In stock only</span></label>
  <button class="pill teal big">Show items</button></form>`;
  const f = $('form', d); f.onchange = () => { const v = new FormData(f); F = { ...F0, sort: v.get('sort') || 'new', max: +v.get('max') || '', who: v.get('who') || '', shape: v.get('shape') || '', color: v.get('color') || '', sale: v.has('sale'), stock: v.has('stock') }; done(); };
  d.onclick = e => { if (e.target === d) d.close(); }; d.showModal();
}

/* ---------- One product ---------- */
const range = (a, b, z) => { let o = ''; for (let v = a; v <= b + .001; v += .25) o += `<option value="${v === 0 ? (z ? '0.00' : '') : (v > 0 ? '+' : '') + v.toFixed(2)}">${v === 0 ? '0.00' : (v > 0 ? '+' : '') + v.toFixed(2)}</option>`; return o; };
const eyeRow = (side, n, add) => `<tr><th scope="row">${side}</th><td><select data-rx="${n}" aria-label="${side} SPH"><option value="">SPH</option>${range(-14, 10, true)}</select></td><td><select data-rx="${n + 1}" aria-label="${side} CYL"><option value="">CYL</option>${range(-6, 6)}</select></td><td><input data-rx="${n + 2}" inputmode="numeric" maxlength="3" placeholder="Axis" aria-label="${side} Axis"></td>${add ? `<td><select data-rx="${n + 3}" aria-label="${side} Add"><option value="">Add</option>${range(.75, 3.5)}</select></td>` : ''}</tr>`;
function detail(id) {
  const p = prod(id);
  if (!p) return view.innerHTML = '<p class="empty">This item is no longer in the shop.<br><a class="pill teal" href="#/shop/all">See all items</a></p>';
  document.title = `${p.name} | Punjab Optical Center`;
  const seen = ls.get('po-seen', []).filter(x => x !== id); ls.set('po-seen', [id, ...seen].slice(0, 9));
  let qty = 1, color = p.colors?.[0] || ''; const frame = p.type === 'glasses', needRx = frame || p.type === 'lenses' || p.type === 'contacts', lenses = p.type === 'glasses' ? S.shop.lensOptions : [];
  const specs = [...(SPECS[p.type] || []).map(([k, l]) => [l, p.specs?.[k]]), ['For', (p.who || []).map(w => WHO[w]).join(', ')], ['Item code', p.id]].filter(r => r[1]);
  const same = S.products.filter(x => x.id !== id && !x.soldOut && x.type === p.type).slice(0, 4), before = seen.map(prod).filter(x => x && !same.includes(x)).slice(0, 4);
  view.innerHTML = `<div class="bar"><button class="round" id="back" aria-label="Back">${ICON.back}</button><h2>Product details</h2><button class="round" id="share" aria-label="Share">${ICON.share}</button></div>
  <div class="pd"><div>${p.images?.length > 1 ? `<div class="thumbs">${p.images.map((s, i) => `<button class="${i ? '' : 'on'}" data-t="${i}" aria-label="Photo ${i + 1}"><img src="${esc(s)}" alt=""></button>`).join('')}</div>` : ''}<div class="stage">${tag(p)}<button id="zoom" aria-label="See the photo bigger"><img src="${img(p)}" alt="${esc(p.name)}"></button>${heart(p)}${p.tryon?.img && !p.soldOut ? `<button class="pill white tryb" data-try="${esc(p.id)}">${ICON.camera} Try it on</button>` : ''}</div></div>
  <div class="buy"><div class="title"><h1>${esc(p.name)}</h1><span class="${p.soldOut ? 'no' : ''}">${p.soldOut ? 'Sold out' : 'In stock'}</span></div>${p.desc ? `<p class="desc">${esc(p.desc)}</p>` : ''}<p class="price">${priceHtml(p)}</p>
  <div class="row">${p.colors?.length ? `<div><p class="cname">Colour: <b>${esc(color)}</b></p><div class="dots">${p.colors.map((c, i) => `<button data-c="${esc(c)}" class="${i ? '' : 'on'}" aria-label="${esc(c)}" aria-pressed="${!i}"><i style="background:${COLORS[c] || '#ccc'}"></i></button>`).join('')}</div></div>` : ''}
  <div class="step"><button data-q="-1" aria-label="Less">${ICON.minus}</button><b>1</b><button data-q="1" aria-label="More">${ICON.plus}</button></div></div>
  ${needRx && !p.soldOut ? `<div class="rx"><h3>${frame ? 'Lenses' : 'Your eye number'}</h3>
    <div class="seg three"><label><input type="radio" name="rx" value="" checked><span>${frame ? 'Frame only' : 'Tell you later'}</span></label><label><input type="radio" name="rx" value="photo"><span>Send photo</span></label><label><input type="radio" name="rx" value="type"><span>Type it</span></label></div>
    <div id="rxmore" hidden>${lenses.length ? `<fieldset><legend>Lens type</legend><div class="opts">${lenses.map((l, i) => `<label><input type="radio" name="lens" value="${esc(l.name)}" ${i ? '' : 'checked'}><span>${esc(l.name)}<small>${l.price ? '+ ' + rs(l.price) : 'Price on WhatsApp'}</small></span></label>`).join('')}</div></fieldset>` : ''}
    <p class="hint" id="rxphoto">Order first, then send the photo of your prescription in the same WhatsApp chat.</p>
    <div id="rxtype"><table class="eyes"><tbody>${eyeRow('Right', 0, p.type !== 'contacts')}${eyeRow('Left', 4, p.type !== 'contacts')}</tbody></table>${p.type === 'contacts' ? '' : '<label class="pdin">PD, if you know it<input data-rx="8" inputmode="decimal" maxlength="5" placeholder="62"></label>'}</div>
    <p class="hint">${frame && !lenses.length ? 'The price above is for the frame. We tell you the lens price on WhatsApp. ' : ''}<a href="#/number-guide">How to read your number</a></p></div></div>` : ''}
  <div class="stack">${p.soldOut ? `<a class="pill wa big" target="_blank" rel="noopener" href="${esc(waLink(`Assalam o Alaikum, is this available again? ${p.name} (${p.id})`))}">${ICON.wa} Ask on WhatsApp</a>` : '<button class="pill teal big" id="now">Buy now</button><button class="pill line big" id="add">Add to cart</button>'}</div>
  <dl class="specs">${specs.map(([l, v]) => `<div><dt>${esc(l)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
  <div class="more"><details><summary>Delivery</summary><p>${feeText(S.shop)} <a href="#/delivery">More about delivery</a></p></details><details><summary>Returns and exchanges</summary><p>Wrong or damaged item? Send us a photo on WhatsApp and we put it right. <a href="#/returns">Read the full rules</a></p></details>${frame || p.type === 'sunglasses' ? '<details><summary>Will it fit me?</summary><p>Compare the numbers inside the arm of your own glasses with this frame. <a href="#/size-guide">See the size guide</a></p></details>' : ''}</div>
  ${p.soldOut ? '' : `<p class="askp"><a target="_blank" rel="noopener" href="${esc(waLink(`Assalam o Alaikum, I have a question about ${p.name} (${p.id})`))}">${ICON.wa} Ask a question about this item</a></p>`}</div></div>
  ${block('You may also like', same, p.type)}${block('You looked at', before)}`;
  const R = () => $('[name=rx]:checked')?.value || '';
  $$('[name=rx]').forEach(r => r.onchange = () => { $('#rxmore').hidden = !R(); $('#rxtype').hidden = R() !== 'type'; $('#rxphoto').hidden = R() !== 'photo'; });
  const put = () => {
    let rx = R();
    if (rx === 'type') {
      rx = Array(9).fill(''); $$('[data-rx]').forEach(e => rx[e.dataset.rx] = e.value.trim());
      const bad = m => { toast(m); $('.rx').scrollIntoView({ block: 'center' }); return false; };
      if (!rx[0] && !rx[4]) return bad('Choose the SPH number for at least one eye');
      for (const [n, o] of [['right', 0], ['left', 4]]) { if (rx[o + 1] && !(+rx[o + 2] >= 1 && +rx[o + 2] <= 180)) return bad(`Write the Axis for the ${n} eye, from 1 to 180`); if (rx[o + 2] && !rx[o + 1]) return bad(`Choose the CYL for the ${n} eye, or clear the Axis`); }
      if (rx[8] && !(+rx[8] >= 40 && +rx[8] <= 80)) return bad('PD is usually between 50 and 75. Check it, or leave it empty');
    }
    addCart(p.id, qty, color, rx, rx ? $('[name=lens]:checked')?.value || '' : ''); return true;
  };
  $('#back').onclick = () => history.length > 1 ? history.back() : location.hash = '#/';
  $('#share').onclick = async () => { const url = p.share ? shortLink(p.id) : location.href; try { if (navigator.share) await navigator.share({ title: p.name, url }); else { await navigator.clipboard.writeText(url); toast('Link copied'); } } catch {} };
  $('#zoom').onclick = () => { const d = $('#dlg'); d.className = 'photo'; d.innerHTML = `<form method="dialog"><button class="round" aria-label="Close">${ICON.close}</button></form><div><img src="${esc($('.stage img').getAttribute('src'))}" alt="${esc(p.name)}"></div>`; $('div', d).onclick = e => { const i = $('img', d), b = i.getBoundingClientRect(), x = (e.clientX - b.left) / b.width, y = (e.clientY - b.top) / b.height, big = d.classList.toggle('big'); if (big) { const v = $('div', d); v.scrollLeft = i.offsetWidth * x - v.clientWidth / 2; v.scrollTop = i.offsetHeight * y - v.clientHeight / 2; } }; d.showModal(); };
  $$('[data-t]').forEach(b => b.onclick = () => { const g = $('.stage img'); g.src = p.images[b.dataset.t]; g.classList.remove('swap'); void g.offsetWidth; g.classList.add('swap'); $$('[data-t]').forEach(x => x.classList.toggle('on', x === b)); });
  $$('[data-c]').forEach(b => b.onclick = () => { color = b.dataset.c; $('.cname b').textContent = color; $$('[data-c]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); });
  $$('[data-q]').forEach(b => b.onclick = () => { qty = Math.min(99, Math.max(1, qty + +b.dataset.q)); $('.buy .step b').textContent = qty; });
  if (!p.soldOut) { $('#add').onclick = () => { if (put()) toast('Added to cart'); }; $('#now').onclick = () => { if (put()) location.hash = '#/cart'; }; }
}

/* ---------- Cart and order ---------- */
const lensOf = c => c.lens && S.shop.lensOptions.find(l => l.name === c.lens);
const asItem = c => { const p = prod(c.id), l = lensOf(c); return { id: p.id, name: p.name, color: c.color, qty: c.qty, price: p.price, rx: c.rx === true ? 'photo' : c.rx || '', lens: l ? l.name : '', lensPrice: l ? l.price || null : null }; };
const rxLine = i => i.rx === 'photo' ? 'Eye number: photo on WhatsApp' : i.rx ? 'Eye number: ' + rxText(i.rx) : '';
function cartPage() {
  if (sent) return view.innerHTML = `<div class="contact"><h2>Now press send in WhatsApp</h2><p>Order ${esc(sent.id)} is written in the message. We only receive it after you press send.</p>${sent.photo ? '<p><b>Then send the photo of your prescription in the same chat.</b></p>' : ''}<div class="stack"><a class="pill wa big" target="_blank" rel="noopener" href="${esc(sent.url)}">${ICON.wa} Open WhatsApp again</a><a class="pill line big" href="#/orders">See my orders</a></div></div>`;
  cart = cart.filter(c => { const p = prod(c.id); return p && !p.soldOut; }); saveCart();
  if (!cart.length) return view.innerHTML = `<p class="empty">Your cart is empty.<br><a class="pill teal" href="#/shop/all">See all items</a></p>${block('Saved items', saved.map(prod).filter(Boolean).slice(0, 4))}`;
  const items = cart.map(asItem), sub = items.reduce((n, i) => n + itemTotal(i), 0), me = ls.get('po-me', {}), shopS = S.shop, unknown = items.some(i => (i.rx && !i.lensPrice && prod(i.id).type === 'glasses'));
  const fee = pickup => pickup ? 0 : shopS.deliveryFee === null || shopS.deliveryFee === '' ? null : shopS.freeOver && sub >= shopS.freeOver ? 0 : +shopS.deliveryFee;
  view.innerHTML = `<div class="checkout"><div><h2>Your cart</h2>${items.map((i, n) => { const p = prod(i.id); return `<div class="cline"><a href="#/p/${esc(p.id)}"><img src="${img(p)}" alt=""></a><div><h3>${esc(p.name)}</h3><small>${esc(i.color)}</small>${i.lens ? `<small>${esc(i.lens)}${i.lensPrice ? ', + ' + rs(i.lensPrice) : ''}</small>` : ''}${i.rx ? `<small>${esc(rxLine(i))}</small>` : ''}${rs(i.price + (i.lensPrice || 0))}</div><div class="step"><button type="button" data-l="${n}" data-d="-1" aria-label="${i.qty === 1 ? 'Remove' : 'Less'}">${i.qty === 1 ? ICON.trash : ICON.minus}</button><b>${i.qty}</b><button type="button" data-l="${n}" data-d="1" aria-label="More">${ICON.plus}</button></div></div>`; }).join('')}
  <div class="bill" role="status"></div>${unknown ? '<p class="hint">The lens price is not in this total. We tell you on WhatsApp before you confirm.</p>' : ''}</div>
  <form id="order"><h2>Your details</h2>
  <div class="seg"><label><input type="radio" name="way" value="d" ${me.pickup ? '' : 'checked'}><span>Deliver to me</span></label><label><input type="radio" name="way" value="p" ${me.pickup ? 'checked' : ''}><span>I will visit the shop</span></label></div>
  <label class="f">Name<input name="name" required maxlength="80" autocomplete="name" value="${esc(me.name)}"></label>
  <label class="f">Mobile number<input name="phone" required inputmode="tel" autocomplete="tel" maxlength="20" placeholder="03xx xxxxxxx" value="${esc(me.phone)}"></label>
  <div id="addr" class="stack"><label class="f">City<input name="city" maxlength="60" autocomplete="address-level2" value="${esc(me.city)}"></label><label class="f">Address<textarea name="address" rows="2" maxlength="300" autocomplete="street-address">${esc(me.address)}</textarea></label></div>
  <label class="f">Note (optional)<input name="note" maxlength="300"></label>
  ${shopS.payment ? `<p class="hint">Payment: ${esc(shopS.payment)}</p>` : ''}
  <button class="pill wa big">${ICON.wa} Order on WhatsApp</button><p class="hint">WhatsApp opens with your order written. Press send to finish. By ordering you agree to our <a href="#/terms">terms</a> and <a href="#/privacy">privacy policy</a>.</p></form></div>`;
  const f = $('#order'), keep = () => ls.set('po-me', { name: f.name.value, phone: f.phone.value, city: f.city.value, address: f.address.value, pickup: f.way.value === 'p' });
  $$('[data-l]').forEach(b => b.onclick = () => { const c = cart[b.dataset.l]; c.qty = Math.min(99, c.qty + +b.dataset.d); if (c.qty < 1) cart.splice(b.dataset.l, 1); keep(); saveCart(); cartPage(); });
  const way = () => { const d = f.way.value === 'd', c = fee(!d); $('#addr').hidden = !d; f.city.required = f.address.required = d; $('.bill').innerHTML = `<p><span>Items</span><span>${rs(sub)}</span></p>${d ? `<p><span>Delivery</span><span>${c === null ? 'Told on WhatsApp' : c ? rs(c) : 'Free'}</span></p>` : ''}<p class="sum"><span>Total</span><span>${rs(sub + (c || 0))}</span></p>${d && c && shopS.freeOver ? `<p class="hint">Add ${rs(shopS.freeOver - sub)} more for free delivery.</p>` : ''}`; };
  way(); $$('[name=way]').forEach(r => r.onchange = way); f.phone.oninput = () => f.phone.setCustomValidity('');
  f.onsubmit = e => {
    e.preventDefault();
    if (!/^92\d{9,10}$/.test(waNum(f.phone.value)) && !/^\d{10,15}$/.test(waNum(f.phone.value))) { f.phone.setCustomValidity('Write the full mobile number, like 0333 1234567'); return f.phone.reportValidity(); }
    keep(); const pickup = f.way.value === 'p', d = new Date(), v = n => f[n].value.trim().replace(/\s*\n\s*/g, ', ');
    const o = { id: `PO-${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${Array.from(crypto.getRandomValues(new Uint8Array(4)), b => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]).join('')}`, at: +d, name: v('name'), phone: v('phone'), city: pickup ? '' : v('city'), address: pickup ? '' : v('address'), note: v('note'), pickup, delivery: fee(pickup), items };
    const photo = items.some(i => i.rx === 'photo');
    const msg = [`*New order ${o.id}*`, '', ...items.flatMap((i, n) => [`${n + 1}. ${i.name} (${i.id})${i.color ? ', ' + i.color : ''}`, ...(prod(i.id).share ? ['    ' + shortLink(i.id)] : []), ...(i.lens ? [`    Lens: ${i.lens}${i.lensPrice ? ' + ' + rs(i.lensPrice) : ''}`] : []), ...(i.rx ? ['    ' + rxLine(i)] : []), `    ${i.qty} x ${rs(i.price + (i.lensPrice || 0))} = ${rs(itemTotal(i))}`]), '', ...(pickup ? [] : [`Delivery: ${o.delivery === null ? 'please tell me' : o.delivery ? rs(o.delivery) : 'free'}`]), `*Total: ${rs(orderTotal(o))}*${unknown ? ' (without lenses)' : ''}`, '', `Name: ${o.name}`, `Mobile: ${o.phone}`, pickup ? 'Will visit the shop' : `Address: ${o.address}, ${o.city}`, ...(o.note ? [`Note: ${o.note}`] : []), ...(photo ? ['', 'I will send my prescription photo here.'] : [])].join('\n');
    sent = { id: o.id, url: waLink(msg), photo }; ls.set('po-orders', [o, ...ls.get('po-orders', [])].slice(0, 20)); cart = []; saveCart(); openWa(sent.url); cartPage(); scrollTo(0, 0);
  };
}

/* ---------- Other pages ---------- */
function savedPage() { const l = saved.map(prod).filter(Boolean); view.innerHTML = l.length ? `<h1 class="ph1">Saved items</h1><div class="grid">${l.map(card).join('')}</div>` : '<p class="empty">Nothing saved yet. Tap the heart on an item to keep it here.<br><a class="pill teal" href="#/shop/all">See all items</a></p>'; }
function ordersPage() {
  const l = ls.get('po-orders', []);
  view.innerHTML = l.length ? `<h1 class="ph1">My orders</h1><p class="hint">Orders written on this phone. Ask on WhatsApp to know where an order is.</p>${l.map((o, n) => `<article class="mine"><h2>${esc(o.id)}</h2><p class="hint">${new Date(o.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</p><p>${o.items.map(i => `${esc(i.name)} x ${i.qty}`).join('<br>')}</p><p class="sum"><span>Total</span><span>${rs(orderTotal(o))}</span></p><p class="acts"><a class="pill wa" target="_blank" rel="noopener" href="${esc(waLink(`Assalam o Alaikum, what is the status of my order ${o.id}?`))}">${ICON.wa} Ask about this order</a><button class="pill line" data-again="${n}">Order again</button></p></article>`).join('')}` : '<p class="empty">No orders on this phone yet.<br><a class="pill teal" href="#/shop/all">See all items</a></p>';
  $$('[data-again]').forEach(b => b.onclick = () => { let n = 0; l[b.dataset.again].items.forEach(i => { const p = prod(i.id); if (p && !p.soldOut) { addCart(i.id, i.qty, i.color, i.rx, i.lens); n++; } }); n ? location.hash = '#/cart' : toast('These items are sold out now'); });
}
const social = s => [['facebook', 'Facebook'], ['instagram', 'Instagram'], ['tiktok', 'TikTok']].filter(([k]) => safeUrl(s[k])).map(([k, l]) => `<a target="_blank" rel="noopener" href="${esc(s[k])}">${l}</a>`).join('');
function contact() {
  const s = S.shop, map = safeUrl(s.map), row = (to, i, t) => `<a href="#/${to}">${ICON[i]}<span>${t}</span>${ICON.next}</a>`;
  view.innerHTML = `<div class="contact"><img src="images/site/logo.png" width="720" height="714" alt="Punjab Optical, vision you can trust, since 1995">${s.address ? `<p>${esc(s.address)}</p>` : ''}${s.hours ? `<p>${esc(s.hours)}</p>` : ''}
  <div class="stack"><a class="pill wa big" target="_blank" rel="noopener" href="${esc(waLink())}">${ICON.wa} WhatsApp ${esc(s.whatsapp)}</a><a class="pill line big" href="tel:+${waNum(s.whatsapp)}">${ICON.phone} Call the shop</a>${map ? `<a class="pill line big" target="_blank" rel="noopener" href="${esc(map)}">Open in Google Maps</a>` : ''}</div>
  <nav class="list" aria-label="More pages">${s.eyeTest ? row('eye-test', 'eye', 'Book an eye test') : ''}${row('saved', 'heart', 'Saved items')}${row('orders', 'box', 'My orders')}${row('faq', 'help', 'Questions and answers')}</nav></div>`;
}
function eyeTest() {
  if (!S.shop.eyeTest) return location.hash = '#/contact';
  const me = ls.get('po-me', {}), t = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  view.innerHTML = `<div class="page"><h1>Book an eye test</h1><p>Choose a day and we confirm the time on WhatsApp.</p>${S.shop.hours ? `<p class="hint">Shop hours: ${esc(S.shop.hours)}</p>` : ''}<form id="et"><label class="f">Name<input name="name" required maxlength="80" autocomplete="name" value="${esc(me.name)}"></label><label class="f">Day<input name="day" type="date" required min="${t}"></label><fieldset><legend>Best time</legend><div class="opts">${['Morning', 'Afternoon', 'Evening'].map((x, i) => `<label><input type="radio" name="time" value="${x}" ${i ? '' : 'checked'}><span>${x}</span></label>`).join('')}</div></fieldset><button class="pill wa big">${ICON.wa} Ask on WhatsApp</button></form></div>`;
  $('#et').onsubmit = e => { e.preventDefault(); const d = new FormData(e.target); openWa(waLink(`Assalam o Alaikum, I want to book an eye test.\nName: ${d.get('name')}\nDay: ${new Date(d.get('day') + 'T12:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}\nTime: ${d.get('time')}`)); };
}
function info(k) {
  const [t, f] = PAGES[k]; view.innerHTML = `<article class="page"><h1>${t}</h1>${f(S.shop)}<p class="askp"><a target="_blank" rel="noopener" href="${esc(waLink())}">${ICON.wa} Still have a question? Ask on WhatsApp</a></p></article>`;
  if ($('#wipe')) $('#wipe').onclick = () => { ['po-cart', 'po-saved', 'po-me', 'po-orders', 'po-seen', 'po-note'].forEach(ls.del); cart = []; saved = []; saveCart(); toast('Your details are cleared from this phone'); };
}
function footer() {
  const s = S.shop, A = (to, t) => `<li><a href="#/${to}">${t}</a></li>`;
  $('#foot').innerHTML = `<div><div class="fb"><p class="word">Punjab Optical</p><p>Vision you can trust, since 1995</p>${s.address ? `<p>${esc(s.address)}</p>` : ''}${s.hours ? `<p>${esc(s.hours)}</p>` : ''}<p><a target="_blank" rel="noopener" href="${esc(waLink())}">WhatsApp ${esc(s.whatsapp)}</a></p><p class="soc">${social(s)}</p></div>
  <nav aria-label="Shop"><h2>Shop</h2><ul>${Object.entries(TYPES).map(([k, l]) => A('shop/' + k, l)).join('')}</ul></nav>
  <nav aria-label="Help"><h2>Help</h2><ul>${A('faq', 'Questions and answers')}${A('size-guide', 'Frame size guide')}${A('number-guide', 'Read your prescription')}${A('lens-care', 'Lens care')}${s.eyeTest ? A('eye-test', 'Book an eye test') : ''}${A('orders', 'My orders')}</ul></nav>
  <nav aria-label="Rules"><h2>About and rules</h2><ul>${A('about', 'About us')}${A('delivery', 'Delivery')}${A('returns', 'Returns and exchanges')}${A('terms', 'Terms and conditions')}${A('privacy', 'Privacy policy')}${A('cookies', 'Cookies')}</ul></nav></div><p class="copy">© ${new Date().getFullYear()} ${esc(s.name)}</p>`;
  const ld = document.createElement('script'); ld.type = 'application/ld+json'; ld.textContent = JSON.stringify({ '@context': 'https://schema.org', '@type': 'Optician', name: s.name, url: CONFIG.site, logo: CONFIG.site + 'icons/icon-512.png', image: CONFIG.site + 'images/site/share.jpg', telephone: '+' + waNum(s.whatsapp), foundingDate: '1995', ...(s.address ? { address: s.address } : {}), sameAs: ['facebook', 'instagram', 'tiktok'].map(k => safeUrl(s[k])).filter(Boolean) }).replace(/</g, '\\u003c'); document.head.append(ld);
}
function note() { if (ls.get('po-note', 0) || document.body.classList.contains('in-hero') && phone()) return; const n = $('#note'); n.hidden = false; $('button', n).onclick = () => { ls.set('po-note', 1); n.hidden = true; }; }

/* ---------- Moving between pages ---------- */
let first = true; const spots = {}; let here = '', popped = false; addEventListener('popstate', () => popped = true);
const TITLES = { cart: 'Cart', saved: 'Saved items', orders: 'My orders', contact: 'Contact', 'eye-test': 'Book an eye test' };
function route() {
  if (here !== location.hash && !first) spots[here] = lastY; if ($('#dlg').open) $('#dlg').close(); tryMod?.shut();
  const [, a = '', b = ''] = location.hash.split('/'), page = a === 'shop' || a === 'p' || TITLES[a] || PAGES[a] ? a : 'home', arg = (() => { try { return decodeURIComponent(b); } catch { return b; } })();
  if (page !== 'cart') sent = null;
  let seen; try { seen = sessionStorage.getItem('po-in'); } catch {}
  const wide = !phone(), hero = page === 'home' && (wide || !seen);
  $('#hero').hidden = !hero; $('#hero').style.transform = ''; document.body.classList.toggle('in-hero', hero); document.body.classList.toggle('on-p', page === 'p');
  document.title = page === 'home' ? 'Punjab Optical Center | Glasses, lenses and watches' : `${PAGES[page]?.[0] || TITLES[page] || (page === 'shop' && LABEL[arg.split('?')[0]]) || 'Shop'} | Punjab Optical Center`;
  ({ home, shop: () => shop(arg), p: () => detail(arg), cart: cartPage, contact, saved: savedPage, orders: ordersPage, 'eye-test': eyeTest }[page] || (() => info(page)))();
  const tab = page === 'p' ? 'shop' : page === 'home' || page === 'shop' || page === 'cart' ? page : 'contact';
  $$('.dock a').forEach(e => { const on = e.dataset.tab === tab; e.classList.toggle('on', on); on ? e.setAttribute('aria-current', 'page') : e.removeAttribute('aria-current'); });
  view.classList.remove('enter'); void view.offsetWidth; view.classList.add('enter'); if (page === 'home') reveal();
  scrollTo(0, popped ? spots[location.hash] || 0 : 0); popped = false; here = location.hash; if (!first) view.focus({ preventScroll: true }); first = false; note();
}
let lastY = 0; addEventListener('scroll', () => { lastY = scrollY; }, { passive: true });
// Sections further down the first page come in softly, once
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const seer = 'IntersectionObserver' in window && !calm && new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('seen'); e.target.classList.remove('wait'); seer.unobserve(e.target); } }), { rootMargin: '0px 0px -30px' });
let shown = false;
function reveal() { if (!seer || shown) return; shown = true; $$('.head,.cats,.look,.card,.numbers', view).forEach(e => { e.classList.add('wait'); seer.observe(e); }); }
// Opening screen: swipe either way, scroll, or tap
const hero = $('#hero'); function phone() { return !matchMedia('(min-width:900px)').matches; }
function enter(dir = -1) {
  try { sessionStorage.setItem('po-in', 1); } catch {}
  if (!phone()) return view.scrollIntoView({ behavior: calm ? 'auto' : 'smooth' });
  if (hero.dataset.go) return; hero.dataset.go = 1; hero.classList.remove('drag'); hero.style.transform = `translateY(${dir * 105}%)`;
  setTimeout(() => { hero.hidden = true; hero.style.transform = ''; delete hero.dataset.go; document.body.classList.remove('in-hero'); note(); }, calm ? 0 : 420);
}
$('#heroGo').onclick = () => enter();
let y0 = null, dy = 0;
hero.addEventListener('touchstart', e => { if (phone() && !hero.dataset.go) { y0 = e.touches[0].clientY; dy = 0; hero.classList.add('drag'); } }, { passive: true });
hero.addEventListener('touchmove', e => { if (y0 === null) return; e.preventDefault(); dy = e.touches[0].clientY - y0; hero.style.transform = `translateY(${dy}px)`; }, { passive: false });
const drop = () => { if (y0 === null) return; y0 = null; hero.classList.remove('drag'); if (Math.abs(dy) > 60) enter(Math.sign(dy)); else hero.style.transform = ''; };
hero.addEventListener('touchend', drop); hero.addEventListener('touchcancel', drop);
hero.addEventListener('wheel', e => { if (phone() && Math.abs(e.deltaY) > 8) enter(-1); }, { passive: true });
let tryMod; const tryOn = async (id, b) => { b.disabled = true; try { tryMod = await import('./tryon.js?v=8'); tryMod.open(id); } catch (e) { console.error(e); toast('This could not load. Check your internet and try again'); } b.disabled = false; };
document.addEventListener('click', e => {
  const ty = e.target.closest('[data-try]'); if (ty) return tryOn(ty.dataset.try, ty);
  const h = e.target.closest('[data-heart]');
  if (h) { const id = h.dataset.heart, on = !saved.includes(id); saved = on ? [id, ...saved] : saved.filter(x => x !== id); ls.set('po-saved', saved); $$(`[data-heart="${CSS.escape(id)}"]`).forEach(x => { x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); }); toast(on ? 'Saved' : 'Removed from saved'); if (location.hash === '#/saved') savedPage(); return; }
  const a = e.target.closest('[data-add]'), n = e.target.closest('[data-now]'), id = (a || n)?.dataset[a ? 'add' : 'now']; if (!id) return; addCart(id, 1, prod(id).colors?.[0] || ''); a ? toast('Added to cart') : location.hash = '#/cart';
});
fetch('data/store.json?t=' + Math.floor(Date.now() / 30000)).then(r => { if (!r.ok) throw 0; return r.json(); }).then(d => {
  S = prep(d); const w = $('#waTop'); w.href = waLink(); w.target = '_blank'; w.rel = 'noopener';
  if (S.announcement?.on && S.announcement.text) { $('#strip').textContent = S.announcement.text; $('#strip').hidden = false; document.body.style.setProperty('--strip', $('#strip').offsetHeight + 'px'); }
  saveCart(); footer(); addEventListener('hashchange', route); route();
}).catch(e => { console.error(e); $('#hero').hidden = true; document.body.classList.remove('in-hero'); view.innerHTML = '<p class="empty">The shop could not load. Check your internet and open the page again.</p>'; });
