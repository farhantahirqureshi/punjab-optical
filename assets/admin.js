const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const view = $('#view'), KEY = 'po-key';
let S = null, O = [], demo = false, dirty = false, busy = false, pending = null;
$$('[data-i]').forEach(e => e.innerHTML = ICON[e.dataset.i]);
let tt; const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), 3500); };
function ask(title, text, yes, no = 'Cancel', extra = '') {
  return new Promise(res => { const d = $('#dlg'); d.returnValue = ''; d.innerHTML = `<h2>${esc(title)}</h2><p>${esc(text)}</p><form method="dialog">${extra}<div class="acts">${no ? `<button class="pill grey" value="">${esc(no)}</button>` : ''}<button class="pill teal" value="yes">${esc(yes)}</button></div></form>`; d.onclose = () => res(d.returnValue === 'yes' ? (extra ? $('textarea', d).value : true) : false); d.showModal(); });
}
/* ---------- GitHub storage ---------- */
const token = () => ls.get(KEY, '');
class ApiError extends Error { constructor(s) { super('api ' + s); this.status = s; } }
async function api(repo, path, opt = {}) {
  let r;
  try { r = await fetch(`https://api.github.com/repos/${CONFIG.owner}/${repo}${path}`, { cache: 'no-store', ...opt, headers: { Authorization: 'Bearer ' + (opt.key || token()), Accept: opt.raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json' } }); }
  catch { throw new ApiError(0); }
  if (!r.ok) throw new ApiError(r.status);
  return opt.raw ? r.text() : r.status === 204 ? null : r.json();
}
const file = (repo, p, o) => api(repo, `/contents/${p}`, o);
async function readJson(repo, p) {
  const f = await file(repo, p), text = f.content ? new TextDecoder().decode(unb64(f.content.replace(/\s/g, ''))) : await file(repo, p, { raw: true });
  return { data: JSON.parse(text), sha: f.sha };
}
const put = (repo, p, content, message, sha) => file(repo, p, { method: 'PUT', body: JSON.stringify({ message, content, ...(sha ? { sha } : {}) }) });
// Always re-reads the newest copy first, so two phones can work at the same time.
async function change(repo, p, empty, fn, message) {
  for (let n = 0; ; n++) {
    let cur; try { cur = await readJson(repo, p); } catch (e) { if (e.status === 404 && empty) cur = { data: structuredClone(empty) }; else throw e; }
    const next = fn(cur.data) || cur.data;
    try { await put(repo, p, b64(new TextEncoder().encode(JSON.stringify(next, null, 1) + '\n')), message, cur.sha); return next; }
    catch (e) { if ((e.status === 409 || e.status === 422) && n < 4) { await new Promise(r => setTimeout(r, 700 * (n + 1))); continue; } throw e; }
  }
}
const saveStore = async (fn, msg) => { if (demo) { fn(S); return; } S = await change(CONFIG.repo, 'data/store.json', null, fn, msg); };
const saveOrders = async (fn, msg) => { if (demo) { O = fn(O) || O; return; } O = await change(CONFIG.ordersRepo, 'orders.json', [], fn, msg); };
const why = e => e.status === 0 ? 'No internet. Internet check kar ke dobara try karein.' : e.status === 401 ? 'The secret key has expired or is wrong. Shop page se disconnect kar ke nayi key lagayein.' : e.status === 403 || e.status === 404 ? 'The key does not have permission. Dono repositories aur Contents: Read and write check karein.' : 'Save nahi hua. Ek minute baad dobara try karein.';
async function work(btn, label, fn) {
  if (busy) return; busy = true; const old = btn?.innerHTML; if (btn) { btn.disabled = true; btn.textContent = label; }
  try { await fn(); return true; } catch (e) { console.error(e); await ask('Not saved', e.friendly || why(e), 'OK', ''); return false; }
  finally { busy = false; if (btn?.isConnected) { btn.disabled = false; btn.innerHTML = old; } }
}
const live = m => toast(demo ? 'Demo only, nothing was saved' : m);
/* ---------- Connect ---------- */
function connect() {
  $('#dock').hidden = true;
  view.innerHTML = `<div class="headrow"><h1>Connect this phone</h1></div>${pending ? `<p class="warn">Order ${esc(pending.id)} is waiting. Connect karte hi save ho jayega.</p>` : ''}
  <p class="help">Sirf pehli dafa karna hai. Is ke baad yeh phone yaad rakhega.</p>
  <form id="con"><input type="text" name="username" value="${esc(CONFIG.owner)}" autocomplete="username" hidden><label class="f">Secret key<input name="key" type="password" autocomplete="current-password" required placeholder="github_pat_…"></label><button class="pill teal big">Connect</button></form>
  <p style="margin:14px 0 26px"><button class="pill line big" id="look">Look around without a key</button></p>
  <div class="box"><h2>How to make the key</h2><ol class="steps"><li>Sign in to GitHub as <code>${esc(CONFIG.owner)}</code>, then open <a href="https://github.com/settings/personal-access-tokens/new?name=Shop+admin&amp;description=Punjab+Optical+admin+panel&amp;expires_in=365&amp;contents=write" target="_blank" rel="noopener">this ready-made form</a>. Name, expiry aur permission pehle se bhare hue hain</li><li>Under Repository access choose <b>Only select repositories</b>, then pick <code>${CONFIG.repo}</code> and <code>${CONFIG.ordersRepo}</code></li><li>Check that Permissions shows <b>Contents: Read and write</b></li><li>Press <b>Generate token</b>, copy it and paste it above</li></ol><p class="help">Key kisi ko na bhejein. Jis ke paas key hai wo website badal sakta hai.</p></div>`;
  $('#look').onclick = async () => { demo = true; S = await (await fetch('data/store.json')).json(); O = demoOrders(); start(); };
  $('#con').onsubmit = e => { e.preventDefault(); const k = e.target.key.value.trim(); work($('#con button'), 'Checking…', async () => {
    let a, b; try { a = await api(CONFIG.repo, '', { key: k }); b = await api(CONFIG.ordersRepo, '', { key: k }); } catch (x) { if (x.status === 401) x.friendly = 'This key is not correct. Poori key dobara copy kar ke paste karein.'; if (x.status === 404) x.friendly = `The key cannot open both repositories. Key banate waqt ${CONFIG.repo} aur ${CONFIG.ordersRepo} dono select karein.`; throw x; }
    if (b.private === false) { const x = new Error('public'); x.friendly = `${CONFIG.ordersRepo} is public. Customers ke address sab ko nazar aa sakte hain, is liye pehle isay private karein.`; throw x; }
    if (a.permissions && a.permissions.push === false) throw new ApiError(403);
    ls.set(KEY, k); await load(); }).then(ok => ok && start()); };
}
const demoOrders = () => [{ id: 'PO-DEMO-1', at: Date.now() - 36e5, name: 'Demo customer', phone: '0300 0000000', city: 'Multan', address: 'Demo address', note: '', pickup: false, status: 'new', items: [{ id: 'S04', name: 'Green glass frame', color: 'Green', qty: 1, price: 4200, rx: true }] }];
async function load() {
  const [s, o] = await Promise.all([readJson(CONFIG.repo, 'data/store.json'), readJson(CONFIG.ordersRepo, 'orders.json').catch(e => { if (e.status === 404) return { data: [] }; throw e; })]);
  S = s.data; O = o.data;
}
/* ---------- Orders ---------- */
const ST = { new: 'New', confirmed: 'Confirmed', done: 'Delivered', cancelled: 'Cancelled' };
let filter = 'all';
const count = () => { const n = O.filter(o => o.status === 'new').length; $('#newCount').textContent = n; $('#newCount').hidden = !n; };
async function addOrder(o) {
  if (O.some(x => x.id === o.id)) { toast('This order is already saved'); return; }
  const ok = await work(null, '', () => saveOrders(list => { if (!list.some(x => x.id === o.id)) list.unshift({ ...o, status: 'new' }); return list; }, 'Add order ' + o.id));
  if (ok) { pending = null; filter = 'all'; toast(demo ? 'Demo only, nothing was saved' : 'Order saved'); if (page() === 'orders') orders(); else location.hash = 'orders'; }
}
function priceNote(o) {
  const bad = o.items.filter(i => { const p = S.products.find(p => p.id === i.id); return p && p.price !== i.price; });
  return bad.length ? `<p class="warn">Check the price: ${bad.map(i => `${esc(i.name)} is ${rs(S.products.find(p => p.id === i.id).price)} on the website now`).join(', ')}.</p>` : '';
}
function orders() {
  count(); const list = O.filter(o => filter === 'all' || o.status === filter).sort((a, b) => b.at - a.at);
  view.innerHTML = `<div class="headrow"><h1>Orders</h1><button class="pill teal" id="paste">${ICON.plus} Add from WhatsApp</button></div>
  <p class="help">WhatsApp pe order aaye to message ke aakhir wale link pe tap karein. Order yahan khud save ho jayega.</p>
  <div class="chips">${[['all', 'All'], ...Object.entries(ST)].map(([k, l]) => `<button data-f="${k}" class="${k === filter ? 'on' : ''}">${l} ${k === 'all' ? O.length : O.filter(o => o.status === k).length}</button>`).join('')}</div><div style="margin-top:14px">
  ${list.slice(0, 200).map(o => { const w = waNum(o.phone), hi = encodeURIComponent(`Assalam o Alaikum ${o.name}, this is Punjab Optical about your order ${o.id}.`); return `<article class="order ${o.status === 'new' ? 'new' : ''}"><header><div><h2>${esc(o.name)}</h2><p class="meta">${new Date(o.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true })}<br>${esc(o.id)}</p></div><span class="st ${esc(o.status)}">${ST[o.status] || ''}</span></header>
  <ul>${o.items.map(i => { const p = S.products.find(p => p.id === i.id); return `<li><img src="${esc(src(p?.images?.[0]))}" alt=""><span>${esc(i.name)}<small>${esc([i.color, i.qty + ' pcs', i.rx ? 'with eye number' : ''].filter(Boolean).join(', '))}</small></span><b>${rs(i.price * i.qty)}</b></li>`; }).join('')}</ul>
  <p class="tot"><span>Total</span><span>${rs(orderTotal(o))}</span></p>${priceNote(o)}<p class="addr">${o.pickup ? 'Will visit the shop' : esc([o.address, o.city].filter(Boolean).join(', '))}${o.note ? '\nNote: ' + esc(o.note) : ''}</p>
  <div class="acts"><a class="pill wa" target="_blank" rel="noopener" href="https://wa.me/${w}?text=${hi}">${ICON.wa} WhatsApp</a><a class="pill line" href="tel:+${w}">${ICON.phone} Call</a></div>
  <div class="acts">${o.status === 'new' ? `<button class="pill teal" data-s="confirmed" data-id="${esc(o.id)}">Confirm order</button>` : ''}${o.status === 'confirmed' ? `<button class="pill teal" data-s="done" data-id="${esc(o.id)}">Mark as delivered</button>` : ''}${o.status === 'new' || o.status === 'confirmed' ? `<button class="pill red" data-s="cancelled" data-id="${esc(o.id)}">Cancel order</button>` : `<button class="pill grey" data-s="new" data-id="${esc(o.id)}">Open again</button><button class="pill red" data-s="delete" data-id="${esc(o.id)}">Delete</button>`}</div></article>`; }).join('') || '<p class="empty">No orders here yet.</p>'}</div>`;
  $$('[data-f]').forEach(b => b.onclick = () => { filter = b.dataset.f; orders(); });
  $$('[data-s]').forEach(b => b.onclick = async () => { const { s, id } = b.dataset;
    if (s === 'cancelled' && !await ask('Cancel this order?', 'Baad mein "Open again" se wapas khol sakte hain.', 'Cancel order', 'Go back')) return;
    if (s === 'delete' && !await ask('Delete this order?', 'Yeh order list se hat jayega.', 'Delete')) return;
    if (await work(b, 'Saving…', () => saveOrders(l => s === 'delete' ? l.filter(o => o.id !== id) : (l.forEach(o => { if (o.id === id) o.status = s; }), l), `Order ${id}: ${s}`))) { live(s === 'delete' ? 'Order deleted' : 'Order saved as ' + ST[s].toLowerCase()); orders(); } });
  $('#paste').onclick = async () => { const t = await ask('Add from WhatsApp', 'Customer ka poora message copy kar ke yahan paste karein.', 'Add order', 'Cancel', '<textarea rows="6" aria-label="WhatsApp message"></textarea>'); if (t === false) return; const m = String(t).match(/#o=([\w-]+)/), o = m && unpackOrder(m[1]); o ? addOrder(o) : ask('No order found', 'Message ka aakhri link bhi copy hona chahiye. Poora message dobara copy karein.', 'OK', ''); };
}
/* ---------- Products ---------- */
const fresh = {}; // photos just uploaded: the website needs a minute before it can show them
const src = p => fresh[p] || p || 'images/site/mark.png';
let pq = '';
function products() {
  const n = S.products.filter(p => p.sample).length;
  view.innerHTML = `<div class="headrow"><h1>Products</h1><a class="pill teal" href="#add">${ICON.plus} Add product</a></div>
  ${n ? `<div class="warn"><p>${n} sample products are on the website. Un ki prices asli nahi hain. Apna stock add karne ke baad inhein hata dein.</p><div class="acts"><button class="pill teal" id="nos">Remove all samples</button></div></div>` : ''}
  <div class="find">${ICON.search}<input type="search" placeholder="Search products" aria-label="Search products" value="${esc(pq)}"></div><div id="list"></div>`;
  const draw = () => { $('#list').innerHTML = S.products.filter(p => `${p.name} ${p.id} ${p.type}`.toLowerCase().includes(pq.toLowerCase())).map(p => `<article class="item"><img src="${esc(src(p.images?.[0]))}" alt="" loading="lazy"><div><h2>${esc(p.name)}</h2><p class="meta">${rs(p.price)}, ${esc(TYPES[p.type] || '')}, ${esc(p.id)}${p.sample ? ', <b>sample</b>' : ''}${p.soldOut ? ', <b>sold out</b>' : ''}</p><div class="acts"><a class="pill line" href="#edit/${esc(p.id)}">Edit</a><button class="pill grey" data-so="${esc(p.id)}">${p.soldOut ? 'Back in stock' : 'Sold out'}</button><button class="pill red" data-del="${esc(p.id)}">Delete</button></div></div></article>`).join('') || '<p class="empty">No products found.</p>';
    $$('[data-so]').forEach(b => b.onclick = async () => { const id = b.dataset.so, to = !S.products.find(p => p.id === id).soldOut; if (await work(b, 'Saving…', () => saveStore(s => { s.products.forEach(p => { if (p.id === id) p.soldOut = to; }); }, `${id}: ${to ? 'sold out' : 'back in stock'}`))) { live(to ? 'Marked as sold out' : 'Back in stock'); draw(); } });
    $$('[data-del]').forEach(b => b.onclick = async () => { const p = S.products.find(p => p.id === b.dataset.del); if (!await ask('Delete this product?', `"${p.name}" website se hat jayega.`, 'Delete')) return; if (await work(b, 'Deleting…', () => remove([p]))) { live('Product deleted'); products(); } }); };
  draw(); $('.find input').oninput = e => { pq = e.target.value; draw(); };
  if (n) $('#nos').onclick = async e => { if (!await ask('Remove all samples?', `${n} sample products website se hat jayenge. Aap ke apne products wahin rahenge.`, 'Remove samples')) return; if (await work(e.target, 'Removing…', () => remove(S.products.filter(p => p.sample)))) { live('Samples removed'); products(); } };
}
async function remove(ps) { const ids = ps.map(p => p.id); await saveStore(s => { s.products = s.products.filter(p => !ids.includes(p.id)); }, 'Delete ' + ids.join(', ')); await dropPhotos(ps.flatMap(p => p.images || [])); }
async function dropPhotos(list) { if (demo) return; for (const p of list) if (/^images\/(products|banner)\/[\w.-]+$/.test(p) && !S.products.some(x => x.images?.includes(p)) && S.banner?.image !== p) try { const f = await file(CONFIG.repo, p); await file(CONFIG.repo, p, { method: 'DELETE', body: JSON.stringify({ message: 'Remove unused photo', sha: f.sha }) }); } catch {} }
async function shrink(f, turn = 0) {
  let bmp; try { bmp = await createImageBitmap(f, { imageOrientation: 'from-image' }); } catch { const e = new Error('photo'); e.friendly = 'This photo type does not open. Us ka screenshot le kar wo add karein.'; throw e; }
  const k = Math.min(1, 1200 / Math.max(bmp.width, bmp.height)), w = Math.round(bmp.width * k), h = Math.round(bmp.height * k), c = document.createElement('canvas'); [c.width, c.height] = turn ? [h, w] : [w, h];
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); if (turn) { g.translate(h, 0); g.rotate(Math.PI / 2); } g.drawImage(bmp, 0, 0, w, h);
  const blob = await new Promise(r => c.toBlob(b => b?.type === 'image/webp' ? r(b) : c.toBlob(r, 'image/jpeg', .84), 'image/webp', .84));
  return { blob, url: URL.createObjectURL(blob) };
}
async function upload(ph, dir, name) { const path = `images/${dir}/${name}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}.${ph.blob.type === 'image/webp' ? 'webp' : 'jpg'}`; if (!demo) await put(CONFIG.repo, path, b64(new Uint8Array(await ph.blob.arrayBuffer())), 'Add photo'); fresh[path] = ph.url; ph.path = path; delete ph.blob; return path; }
const pick = (name, o, on, type) => `<div class="opts">${Object.entries(o).map(([k, l]) => `<label><input type="${type}" name="${name}" value="${esc(k)}" ${on.includes(k) ? 'checked' : ''}><span>${name === 'colors' ? `<i style="background:${l}"></i>${k}` : l}</span></label>`).join('')}</div>`;
function edit(id) {
  const old = id && S.products.find(p => p.id === id); if (id && !old) { location.hash = 'products'; return; }
  const p = old || { name: '', type: 'glasses', who: [], price: '', oldPrice: '', desc: '', images: [], colors: [], featured: false }; let photos = p.images.map(path => ({ path, url: src(path) }));
  view.innerHTML = `<div class="headrow"><h1>${old ? 'Edit product' : 'Add product'}</h1><a class="pill grey" href="#products">Cancel</a></div><form id="pf" novalidate>
  <fieldset><legend>Photos</legend><div class="photos"></div></fieldset>
  <fieldset><legend>What is it?</legend>${pick('type', TYPES, [p.type], 'radio')}</fieldset>
  <label class="f">Name<input name="name" maxlength="80" value="${esc(p.name)}" placeholder="Black square frame"></label>
  <div class="two"><label class="f">Price (Rs)<input name="price" inputmode="numeric" value="${esc(p.price)}" placeholder="2500"></label><label class="f">Old price (optional)<input name="oldPrice" inputmode="numeric" value="${esc(p.oldPrice || '')}" placeholder="3000"></label></div>
  <label class="f">Details (optional)<textarea name="desc" rows="3" maxlength="600">${esc(p.desc)}</textarea></label>
  <fieldset><legend>Who is it for?</legend>${pick('who', WHO, p.who || [], 'checkbox')}</fieldset>
  <fieldset><legend>Colours in stock (optional)</legend>${pick('colors', COLORS, p.colors || [], 'checkbox')}</fieldset>
  <label class="sw">Show in "Curated for you" on the first page<input type="checkbox" name="featured" ${p.featured ? 'checked' : ''}></label>
  <div class="savebar"><button class="pill teal big">Save and publish</button></div></form>`;
  const box = $('.photos'), draw = () => { box.innerHTML = photos.map((x, i) => `<div class="ph">${i ? '' : '<b>Main</b>'}<img src="${esc(x.url)}" alt="Photo ${i + 1}"><button type="button" data-r="${i}" aria-label="Turn photo">${ICON.turn}</button><button type="button" data-x="${i}" aria-label="Remove photo">${ICON.trash}</button></div>`).join('') + (photos.length < 6 ? `<label class="addph">${ICON.camera}Add photos<input type="file" accept="image/*" multiple></label>` : '');
    const inp = $('input', box); if (inp) inp.onchange = () => work(null, '', async () => { for (const f of [...inp.files].slice(0, 6 - photos.length)) photos.push(await shrink(f)); }).then(() => { dirty = true; draw(); });
    $$('[data-x]', box).forEach(b => b.onclick = () => { photos.splice(b.dataset.x, 1); dirty = true; draw(); });
    $$('[data-r]', box).forEach(b => b.onclick = () => work(null, '', async () => { const x = photos[b.dataset.r]; photos[b.dataset.r] = await shrink(x.blob || await (await fetch(x.url)).blob(), 1); }).then(() => { dirty = true; draw(); })); };
  draw(); const f = $('#pf'); f.oninput = () => dirty = true;
  f.onsubmit = async e => { e.preventDefault(); const num = v => Number(String(v).replace(/[^\d]/g, '')) || 0, d = new FormData(f), price = num(d.get('price')), name = d.get('name').trim();
    if (!photos.length) return ask('Add a photo', 'Kam az kam ek photo chahiye.', 'OK', ''); if (!name) { await ask('Write the name', 'Product ka naam likhein.', 'OK', ''); return f.name.focus(); } if (!price) { await ask('Write the price', 'Price sirf numbers mein likhein, jaise 2500.', 'OK', ''); return f.price.focus(); }
    const nid = old?.id || 'P' + Date.now().toString(36).slice(-6).toUpperCase();
    if (await work($('.savebar button'), 'Saving, please wait…', async () => {
      for (const x of photos) if (!x.path) await upload(x, 'products', nid);
      const rec = { id: nid, name, type: d.get('type'), who: d.getAll('who'), price, oldPrice: num(d.get('oldPrice')) > price ? num(d.get('oldPrice')) : null, desc: d.get('desc').trim(), images: photos.map(x => x.path), colors: d.getAll('colors'), featured: d.has('featured'), soldOut: old?.soldOut || false };
      await saveStore(s => { const i = s.products.findIndex(x => x.id === nid); i < 0 ? s.products.unshift(rec) : s.products[i] = rec; }, `${old ? 'Edit' : 'Add'} ${name}`);
      if (old) await dropPhotos(p.images.filter(x => !rec.images.includes(x))); })) { dirty = false; live('Saved. It shows on the website in about 1 minute'); location.hash = 'products'; } };
}
/* ---------- Message ---------- */
const READY = { 'Eid sale': 'Eid Mubarak! Special Eid sale is on now', 'New stock': 'New stock has arrived', 'Shop closed': 'The shop is closed today. You can still order on WhatsApp', 'Ramzan timing': 'Ramzan Mubarak! Shop timings have changed. Ask us on WhatsApp' };
function message() {
  const a = S.announcement || {}, b = S.banner || {}, G = { all: 'All products', ...TYPES, ...WHO }; let ph = b.image ? { path: b.image, url: src(b.image) } : null;
  view.innerHTML = `<div class="headrow"><h1>Message</h1></div>
  <form id="mf"><div class="box"><h2>Yellow line at the top</h2><p class="help">Eid sale ya koi bhi elaan yahan likhein. Website ke sab se upar nazar aayega.</p><label class="sw">Show it on the website<input type="checkbox" name="on" ${a.on ? 'checked' : ''}></label><label class="f">Message<textarea name="text" rows="2" maxlength="160">${esc(a.text)}</textarea></label><div class="opts">${Object.keys(READY).map(k => `<button type="button" class="pill grey" data-m="${k}">${k}</button>`).join('')}</div></div>
  <div class="box"><h2>Big green banner</h2><p class="help">Pehle page ka bara banner. Title chota rakhein, jaise "Eid sale" ya "20% off".</p><label class="f">Title<input name="title" maxlength="24" value="${esc(b.title)}"></label><label class="f">Small text<input name="btext" maxlength="60" value="${esc(b.text)}"></label><label class="f">Button<input name="button" maxlength="18" value="${esc(b.button)}"></label><fieldset><legend>Button opens</legend>${pick('goto', G, [b.goto || 'all'], 'radio')}</fieldset><fieldset><legend>Photo (optional)</legend><div class="photos"></div></fieldset></div>
  <div class="savebar"><button class="pill teal big">Save and publish</button></div></form>`;
  const f = $('#mf'), draw = () => { $('.photos').innerHTML = ph ? `<div class="ph"><img src="${esc(ph.url)}" alt=""><button type="button" data-r aria-label="Turn photo">${ICON.turn}</button><button type="button" data-x aria-label="Remove photo">${ICON.trash}</button></div>` : `<label class="addph">${ICON.camera}Change photo<input type="file" accept="image/*"></label>`; if (ph) { $('[data-x]').onclick = () => { ph = null; dirty = true; draw(); }; $('[data-r]').onclick = () => work(null, '', async () => { ph = await shrink(ph.blob || await (await fetch(ph.url)).blob(), 1); }).then(() => { dirty = true; draw(); }); } else $('.photos input').onchange = e => work(null, '', async () => { ph = await shrink(e.target.files[0]); }).then(() => { dirty = true; draw(); }); };
  draw(); f.oninput = () => dirty = true;
  $$('[data-m]').forEach(x => x.onclick = () => { f.text.value = READY[x.dataset.m]; f.on.checked = true; dirty = true; f.text.focus(); });
  f.onsubmit = async e => { e.preventDefault(); const d = new FormData(f); if (d.has('on') && !d.get('text').trim()) return ask('Write the message', 'Message khali hai. Kuch likhein ya isay band kar dein.', 'OK', '');
    if (await work($('.savebar button'), 'Saving, please wait…', async () => { if (ph && !ph.path) await upload(ph, 'banner', 'banner'); const was = b.image; await saveStore(s => { s.announcement = { on: d.has('on'), text: d.get('text').trim() }; s.banner = { title: d.get('title').trim(), text: d.get('btext').trim(), button: d.get('button').trim(), goto: d.get('goto'), image: ph?.path || '' }; }, 'Update message'); if (was && was !== ph?.path) await dropPhotos([was]); })) { dirty = false; live('Saved. It shows on the website in about 1 minute'); message(); } };
}
/* ---------- Shop ---------- */
function settings() {
  const s = S.shop;
  view.innerHTML = `<div class="headrow"><h1>Shop</h1></div><form id="sf"><div class="box"><label class="f">WhatsApp number for orders<input name="whatsapp" inputmode="tel" value="${esc(s.whatsapp)}"></label><label class="f">Shop address<textarea name="address" rows="2" maxlength="200">${esc(s.address)}</textarea></label><label class="f">Shop hours<input name="hours" maxlength="100" value="${esc(s.hours)}" placeholder="10 am to 9 pm, Sunday closed"></label><label class="f">Google Maps link<input name="map" inputmode="url" value="${esc(s.map)}" placeholder="https://maps.app.goo.gl/…"></label></div><div class="savebar"><button class="pill teal big">Save and publish</button></div></form>
  <div class="box"><h2>This phone</h2><p class="help">Agar yeh phone kisi aur ko dena ho to pehle disconnect karein.</p><div class="acts"><button class="pill line" id="bak">Download a backup</button><button class="pill red" id="dis">${demo ? 'Leave the demo' : 'Disconnect this phone'}</button></div></div>`;
  const f = $('#sf'); f.oninput = () => dirty = true;
  f.onsubmit = async e => { e.preventDefault(); const d = Object.fromEntries([...new FormData(f)].map(([k, v]) => [k, v.trim()])); if (!/^\d{10,15}$/.test(waNum(d.whatsapp))) return ask('Check the WhatsApp number', 'Poora number likhein, jaise 03334444789.', 'OK', ''); if (d.map && !safeUrl(d.map)) return ask('Check the map link', 'Link https:// se shuru hona chahiye.', 'OK', ''); if (await work($('.savebar button'), 'Saving, please wait…', () => saveStore(x => { Object.assign(x.shop, d); }, 'Update shop details'))) { dirty = false; live('Saved. It shows on the website in about 1 minute'); } };
  $('#bak').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ store: S, orders: O }, null, 1)], { type: 'application/json' })); a.download = 'punjab-optical-backup.json'; a.click(); };
  $('#dis').onclick = async () => { if (!demo && !await ask('Disconnect this phone?', 'Dobara chalane ke liye secret key chahiye hogi.', 'Disconnect')) return; ls.del(KEY); location.hash = ''; location.reload(); };
}
/* ---------- Start ---------- */
const page = () => location.hash.slice(1).split('/')[0] || 'orders';
let lastHash = '';
function takeOrder() { const m = location.hash.match(/^#o=([\w-]+)/); if (!m) return false; pending = unpackOrder(m[1]); history.replaceState(null, '', '#orders'); if (!pending) ask('This order link is broken', '"Add from WhatsApp" se poora message paste karein.', 'OK', ''); return true; }
async function route() {
  if (takeOrder()) { if (!S) return connect(); if (pending) { orders(); await addOrder(pending); return; } }
  if (!S) return;
  if (dirty && location.hash !== lastHash) { const to = location.hash; history.replaceState(null, '', lastHash || '#orders'); if (!await ask('Leave without saving?', 'Jo likha hai wo save nahi hua.', 'Leave', 'Stay here')) return; dirty = false; history.replaceState(null, '', to); }
  lastHash = location.hash; const [a, id] = [page(), location.hash.split('/')[1]];
  ({ orders, products, add: () => edit(), edit: () => edit(id), message, settings }[a] || orders)();
  const tab = { add: 'products', edit: 'products' }[a] || a; $$('.dock a').forEach(e => e.classList.toggle('on', e.hash === '#' + tab)); scrollTo(0, 0);
}
function start() { $('#dock').hidden = false; $('#demo').hidden = !demo; $('#demo').textContent = 'Demo: nothing you change here is saved'; count(); route(); if (pending) addOrder(pending); }
addEventListener('hashchange', route); addEventListener('beforeunload', e => { if (dirty || busy) e.preventDefault(); });
// Picks up orders saved from another phone
setInterval(async () => { if (!S || demo || busy || document.hidden || page() !== 'orders' || $('#dlg').open) return; try { const o = await readJson(CONFIG.ordersRepo, 'orders.json'); if (!busy && page() === 'orders' && JSON.stringify(o.data) !== JSON.stringify(O)) { O = o.data; orders(); } } catch {} }, 60000);
(async () => {
  takeOrder(); if (!token()) return connect();
  try { await load(); start(); } catch (e) { if (e.status === 401) { ls.del(KEY); connect(); ask('Connect again', 'Purani key khatam ho gayi hai. Nayi key bana kar lagayein.', 'OK', ''); } else { view.innerHTML = `<p class="empty">${esc(why(e))}<br><button class="pill teal" onclick="location.reload()">Try again</button></p>`; } }
})();
