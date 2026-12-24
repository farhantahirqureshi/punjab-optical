const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const view = $('#view'), KEY = 'po-key';
if (location.protocol === 'http:' && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) location.protocol = 'https:';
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
// Website changes go up as ONE commit: product list, photos and preview pages together.
// add = { path: Blob | text }, drop = [paths]. Starts from the newest copy, so two phones can work at once.
async function saveStore(fn, msg, add = {}, drop = []) {
  if (demo) { fn(S); return; }
  const R = CONFIG.repo, send = (p, b, method = 'POST') => api(R, p, { method, body: JSON.stringify(b) }), tree = [];
  for (const [path, v] of Object.entries(add)) { const bytes = typeof v === 'string' ? new TextEncoder().encode(v) : new Uint8Array(await v.arrayBuffer()); tree.push({ path, mode: '100644', type: 'blob', sha: (await send('/git/blobs', { content: b64(bytes), encoding: 'base64' })).sha }); }
  for (let n = 0; ; n++) {
    const head = (await api(R, '/git/ref/heads/main')).object.sha, base = (await api(R, '/git/commits/' + head)).tree.sha, all = await api(R, `/git/trees/${base}?recursive=1`), have = new Map(all.tree.map(t => [t.path, t.sha]));
    const blob = await api(R, '/git/blobs/' + have.get('data/store.json')), d = prep(JSON.parse(new TextDecoder().decode(unb64(blob.content.replace(/\s/g, ''))))), next = fn(d) || d;
    const used = p => next.products.some(x => x.images?.includes(p) || x.tryon?.img === p) || next.banner?.image === p;
    const t = await send('/git/trees', { base_tree: base, tree: [...tree, { path: 'data/store.json', mode: '100644', type: 'blob', content: JSON.stringify(next, null, 1) + '\n' }, ...drop.filter(p => have.has(p) && !used(p) && !(p in add)).map(path => ({ path, mode: '100644', type: 'blob', sha: null }))] });
    const c = await send('/git/commits', { message: msg, tree: t.sha, parents: [head] });
    try { await send('/git/refs/heads/main', { sha: c.sha }, 'PATCH'); S = next; return; }
    catch (e) { if ((e.status === 409 || e.status === 422) && n < 4) { await new Promise(r => setTimeout(r, 700 * (n + 1))); continue; } throw e; }
  }
}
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
  $('#look').onclick = async () => { demo = true; S = prep(await (await fetch('data/store.json')).json()); O = demoOrders(); start(); };
  $('#con').onsubmit = e => { e.preventDefault(); const k = e.target.key.value.trim(); work($('#con button'), 'Checking…', async () => {
    let a, b; try { a = await api(CONFIG.repo, '', { key: k }); b = await api(CONFIG.ordersRepo, '', { key: k }); } catch (x) { if (x.status === 401) x.friendly = 'This key is not correct. Poori key dobara copy kar ke paste karein.'; if (x.status === 404) x.friendly = `The key cannot open both repositories. Key banate waqt ${CONFIG.repo} aur ${CONFIG.ordersRepo} dono select karein.`; throw x; }
    if (b.private === false) { const x = new Error('public'); x.friendly = `${CONFIG.ordersRepo} is public. Customers ke address sab ko nazar aa sakte hain, is liye pehle isay private karein.`; throw x; }
    if (a.permissions && a.permissions.push === false) throw new ApiError(403);
    ls.set(KEY, k); await load(); }).then(ok => ok && start()); };
}
const demoOrders = () => [{ id: 'PO-DEMO-1', at: Date.now() - 36e5, name: 'Demo customer', phone: '0300 0000000', city: 'Multan', address: 'Demo address', note: '', pickup: false, delivery: null, status: 'new', items: [{ id: 'S04', name: 'Green glass frame', color: 'Green', qty: 1, price: 4200, rx: ['-1.50', '-0.50', '90', '', '-1.25', '', '', '', '62'], lens: '', lensPrice: null }] }];
async function load() {
  const [s, o] = await Promise.all([readJson(CONFIG.repo, 'data/store.json'), readJson(CONFIG.ordersRepo, 'orders.json').catch(e => { if (e.status === 404) return { data: [] }; throw e; })]);
  S = prep(s.data); O = o.data;
}
/* ---------- Orders ---------- */
const ST = { new: 'New', confirmed: 'Confirmed', sent: 'Sent', done: 'Delivered', cancelled: 'Cancelled' };
const stName = o => o.status === 'sent' && o.pickup ? 'Ready to collect' : ST[o.status] || '';
let filter = 'all', oq = '';
const count = () => { const n = O.filter(o => o.status === 'new').length; $('#newCount').textContent = n; $('#newCount').hidden = !n; };
async function addOrder(o) {
  if (O.some(x => x.id === o.id)) { pending = null; toast('This order is already saved'); return; }
  const ok = await work(null, '', () => saveOrders(list => { if (!list.some(x => x.id === o.id)) list.unshift({ ...o, status: 'new' }); return list; }, 'Add order ' + o.id));
  if (ok) { pending = null; filter = 'all'; oq = ''; toast(demo ? 'Demo only, nothing was saved' : 'Order saved'); if (page() === 'orders') orders(); else location.hash = 'orders'; }
}
function priceNote(o) {
  const bad = o.items.flatMap(i => { const p = S.products.find(p => p.id === i.id), l = i.lens && S.shop.lensOptions.find(l => l.name === i.lens); return [...(p && p.price !== i.price ? [`${esc(i.name)} is ${rs(p.price)} on the website now`] : []), ...(l && (l.price || null) !== (i.lensPrice || null) ? [`${esc(l.name)} lens is ${l.price ? rs(l.price) : 'without a price'} on the website now`] : [])]; });
  return bad.length ? `<p class="warn">Check the price: ${bad.join(', ')}.</p>` : '';
}
const rxTable = rx => Array.isArray(rx) ? `<table class="rxt"><tr><th></th><th>SPH</th><th>CYL</th><th>Axis</th><th>Add</th></tr>${[['Right', 0], ['Left', 4]].map(([n, k]) => `<tr><th>${n}</th>${[0, 1, 2, 3].map(x => `<td>${esc(rx[k + x] || '-')}</td>`).join('')}</tr>`).join('')}${rx[8] ? `<tr><th>PD</th><td colspan="4">${esc(rx[8])}</td></tr>` : ''}</table>` : '';
const TELL = { new: o => `I have received your order ${o.id}. The total is ${rs(orderTotal(o))}${o.delivery === null || o.delivery === undefined ? (o.pickup ? '' : ' without delivery') : ''}. Shall I confirm it?`, confirmed: o => `your order ${o.id} is confirmed. The total is ${rs(orderTotal(o))}. We will message you when it is ready.`, sent: o => o.pickup ? `your order ${o.id} is ready. You can collect it from the shop.` : `your order ${o.id} has been sent.`, done: o => `thank you for your order ${o.id}. We hope you like it.`, cancelled: o => `your order ${o.id} has been cancelled.` };
const NEXT = { new: ['confirmed', () => 'Confirm order'], confirmed: ['sent', o => o.pickup ? 'Ready to collect' : 'Mark as sent'], sent: ['done', o => o.pickup ? 'Collected' : 'Mark as delivered'] };
const day = t => new Date(t).toDateString();
function stats() {
  const now = new Date(), m = O.filter(o => { const d = new Date(o.at); return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear() && o.status !== 'cancelled'; }), done = m.filter(o => o.status === 'done');
  return `<dl class="stats"><div><dt>Today</dt><dd>${O.filter(o => day(o.at) === day(now) && o.status !== 'cancelled').length}</dd></div><div><dt>This month</dt><dd>${m.length}</dd></div><div><dt>Delivered this month</dt><dd>${rs(done.reduce((n, o) => n + orderTotal(o), 0))}</dd></div></dl>`;
}
function orders() {
  count();
  view.innerHTML = `<div class="headrow"><h1>Orders</h1><button class="pill teal" id="paste">${ICON.plus} Add from WhatsApp</button></div>${stats()}
  <p class="help">WhatsApp mein order wala message copy karein, phir Add from WhatsApp dabayein. Order khud save ho jayega.</p>
  <div class="find">${ICON.search}<input type="search" placeholder="Name, mobile or order number" aria-label="Search orders" value="${esc(oq)}"></div>
  <div class="chips">${[['all', 'All'], ...Object.entries(ST)].map(([k, l]) => `<button data-f="${k}" class="${k === filter ? 'on' : ''}">${l} ${k === 'all' ? O.length : O.filter(o => o.status === k).length}</button>`).join('')}</div><div id="ol"></div>${O.length ? `<p class="acts"><button class="pill grey" id="csv">Download all orders for Excel</button></p>` : ''}`;
  const draw = () => {
    const q = oq.trim().toLowerCase(), dig = q.replace(/\D/g, ''), list = O.filter(o => (filter === 'all' || o.status === filter) && (!q || `${o.name} ${o.id} ${o.city}`.toLowerCase().includes(q) || dig.length > 3 && waNum(o.phone).includes(dig.replace(/^0/, '')))).sort((a, b) => b.at - a.at);
    $('#ol').innerHTML = list.slice(0, 200).map(o => { const w = waNum(o.phone), hi = encodeURIComponent(`Assalam o Alaikum ${o.name}, ${(TELL[o.status] || TELL.new)(o)}\nPunjab Optical`), nx = NEXT[o.status], id = esc(o.id); return `<article class="order ${o.status === 'new' ? 'new' : ''}"><header><div><h2>${esc(o.name)}</h2><p class="meta">${new Date(o.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true })}<br>${id}</p></div><span class="st ${esc(o.status)}">${stName(o)}</span></header>
  <ul>${o.items.map(i => { const p = S.products.find(p => p.id === i.id); return `<li><img src="${esc(src(p?.images?.[0]))}" alt=""><span>${esc(i.name)}<small>${esc([i.color, i.qty + ' pcs'].filter(Boolean).join(', '))}</small>${i.lens ? `<small>${esc(i.lens)}${i.lensPrice ? ', + ' + rs(i.lensPrice) : ''}</small>` : ''}${i.rx && !Array.isArray(i.rx) ? '<small><b>Eye number: photo on WhatsApp</b></small>' : ''}</span><b>${rs(itemTotal(i))}</b></li>${rxTable(i.rx)}`; }).join('')}</ul>
  ${o.pickup ? '' : `<p class="del"><span>Delivery</span><span>${o.delivery === null || o.delivery === undefined ? 'Not set' : o.delivery ? rs(o.delivery) : 'Free'} <button data-fee="${id}">Change</button></span></p>`}<p class="tot"><span>Total</span><span>${rs(orderTotal(o))}</span></p>${priceNote(o)}<p class="addr">${o.pickup ? 'Will visit the shop' : esc([o.address, o.city].filter(Boolean).join(', '))}${o.note ? '\nCustomer note: ' + esc(o.note) : ''}</p>${o.memo ? `<p class="memo">${esc(o.memo)}</p>` : ''}
  <div class="acts"><a class="pill wa" target="_blank" rel="noopener" href="https://wa.me/${w}?text=${hi}">${ICON.wa} WhatsApp</a><a class="pill line" href="tel:+${w}">${ICON.phone} Call</a></div>
  <div class="acts">${nx ? `<button class="pill teal" data-s="${nx[0]}" data-id="${id}">${nx[1](o)}</button>` : ''}<button class="pill grey" data-print="${id}">${ICON.print} Print</button><button class="pill grey" data-memo="${id}">${o.memo ? 'Edit my note' : 'Add my note'}</button></div>
  <div class="acts small">${nx ? `<button data-s="cancelled" data-id="${id}">Cancel order</button>` : `<button data-s="new" data-id="${id}">Open again</button><button data-s="delete" data-id="${id}">Delete</button>`}</div></article>`; }).join('') || `<p class="empty">${O.length ? 'No orders match this.' : 'No orders here yet.'}</p>`;
    const save = (b, id, fn, msg, done) => work(b, 'Saving…', () => saveOrders(l => { l.forEach(o => { if (o.id === id) fn(o); }); return l; }, msg)).then(ok => { if (ok) { live(done); orders(); } });
    $$('[data-s]').forEach(b => b.onclick = async () => { const { s: st, id } = b.dataset;
      if (st === 'cancelled' && !await ask('Cancel this order?', 'Baad mein "Open again" se wapas khol sakte hain.', 'Cancel order', 'Go back')) return;
      if (st === 'delete') { if (await ask('Delete this order?', 'Yeh order list se hat jayega.', 'Delete') && await work(b, 'Deleting…', () => saveOrders(l => l.filter(o => o.id !== id), `Order ${id}: delete`))) { live('Order deleted'); orders(); } return; }
      save(b, id, o => { o.status = st; }, `Order ${id}: ${st}`, 'Order saved. Tap WhatsApp to tell the customer'); });
    const box = v => `<textarea rows="3" maxlength="400" aria-label="Text">${esc(v)}</textarea>`;
    $$('[data-memo]').forEach(b => b.onclick = async () => { const id = b.dataset.memo, t = await ask('My note', 'Sirf aap ko nazar aayega, customer ko nahi.', 'Save note', 'Cancel', box(O.find(o => o.id === id).memo || '')); if (t !== false) save(b, id, o => { o.memo = String(t).trim(); }, `Order ${id}: note`, 'Note saved'); });
    $$('[data-fee]').forEach(b => b.onclick = async () => { const id = b.dataset.fee, t = await ask('Delivery charges', 'Sirf number likhein. Free delivery ke liye 0 likhein.', 'Save', 'Cancel', box(O.find(o => o.id === id).delivery ?? '')); if (t === false) return; const v = String(t).replace(/\D/g, ''); if (!v) return ask('Write a number', 'Jaise 250. Free ke liye 0.', 'OK', ''); save(b, id, o => { o.delivery = +v; }, `Order ${id}: delivery`, 'Delivery saved'); });
    $$('[data-print]').forEach(b => b.onclick = () => slip(O.find(o => o.id === b.dataset.print)));
  };
  draw(); $('.find input').oninput = e => { oq = e.target.value; draw(); };
  $$('[data-f]').forEach(b => b.onclick = () => { filter = b.dataset.f; const x = $('.chips').scrollLeft; orders(); $('.chips').scrollLeft = x; });
  if ($('#csv')) $('#csv').onclick = csv;
  $('#paste').onclick = async () => {
    let o = null; try { o = readOrder(await navigator.clipboard.readText()); } catch {}
    if (o && !O.some(x => x.id === o.id)) return addOrder(o);
    const t = await ask('Add from WhatsApp', o ? `Order ${o.id} pehle se save hai. Naya order daalna ho to us ka message copy kar ke yahan paste karein.` : 'WhatsApp mein order wale message ko daba kar rakhein, Copy karein, phir yahan paste karein.', 'Add order', 'Cancel', '<textarea rows="6" aria-label="WhatsApp message"></textarea>'); if (t === false) return;
    o = readOrder(t); o ? addOrder(o) : ask('No order found', 'Poora message copy karein, "New order PO-" wali line se le kar aakhir tak.', 'OK', '');
  };
}
function slip(o) {
  $('#slip').innerHTML = `<h1>Punjab Optical</h1><p>${esc([S.shop.address, S.shop.whatsapp].filter(Boolean).join(', '))}</p><hr><p><b>${esc(o.id)}</b><br>${new Date(o.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</p><p>${esc(o.name)}<br>${esc(o.phone)}<br>${o.pickup ? 'Collect from shop' : esc([o.address, o.city].filter(Boolean).join(', '))}</p><table><tr><th>Item</th><th>Qty</th><th>Amount</th></tr>${o.items.map(i => `<tr><td>${esc(i.name)}${i.color ? ', ' + esc(i.color) : ''}${i.lens ? '<br>' + esc(i.lens) : ''}</td><td>${i.qty}</td><td>${rs(itemTotal(i))}</td></tr>`).join('')}${o.delivery ? `<tr><td colspan="2">Delivery</td><td>${rs(o.delivery)}</td></tr>` : ''}<tr><th colspan="2">Total</th><th>${rs(orderTotal(o))}</th></tr></table>${o.items.map(i => rxTable(i.rx)).join('')}<p>Thank you</p>`;
  window.print();
}
function save2(name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); }
function csv() {
  const c = v => { v = String(v ?? '').replace(/\s*\n\s*/g, ' '); if (/^[=+\-@\t]/.test(v)) v = "'" + v; return `"${v.replace(/"/g, '""')}"`; };
  save2('punjab-optical-orders.csv', '\ufeff' + [['Order', 'Date', 'Status', 'Name', 'Mobile', 'City', 'Address', 'Items', 'Delivery', 'Total', 'My note'], ...O.map(o => [o.id, new Date(o.at).toLocaleDateString('en-GB'), stName(o), o.name, waNum(o.phone), o.city, o.address, o.items.map(i => `${i.name} x ${i.qty}`).join('; '), o.delivery ?? '', orderTotal(o), o.memo])].map(r => r.map(c).join(',')).join('\r\n'), 'text/csv');
}
/* ---------- Products ---------- */
const fresh = {}; // photos just uploaded: the website needs a minute before it can show them
const src = p => fresh[p] || p || 'images/site/mark.png';
let pq = '', pt = 'all';
function products() {
  const n = S.products.filter(p => p.sample).length;
  view.innerHTML = `<div class="headrow"><h1>Products</h1><a class="pill teal" href="#add">${ICON.plus} Add product</a></div>
  ${n ? `<div class="warn"><p>${n} sample products are on the website. Un ki prices asli nahi hain. Apna stock add karne ke baad inhein hata dein.</p><div class="acts"><button class="pill teal" id="nos">Remove all samples</button></div></div>` : ''}
  ${S.products.some(p => !p.share && !p.sample) ? '<div class="warn"><p>Kuch products ki WhatsApp picture nahi bani. Yeh button dabayein, sab ki ban jayegi.</p><div class="acts"><button class="pill teal" id="mk">Make WhatsApp pictures</button></div></div>' : ''}
  <div class="find">${ICON.search}<input type="search" placeholder="Search products" aria-label="Search products" value="${esc(pq)}"></div><div class="chips">${[['all', 'All'], ...Object.entries(TYPES), ['out', 'Sold out']].map(([k, l]) => `<button data-t="${k}" class="${k === pt ? 'on' : ''}">${l} ${S.products.filter(p => k === 'all' || (k === 'out' ? p.soldOut : p.type === k)).length}</button>`).join('')}</div><div id="list"></div>`;
  $$('[data-t]').forEach(b => b.onclick = () => { pt = b.dataset.t; const x = $('.chips').scrollLeft; products(); $('.chips').scrollLeft = x; });
  const draw = () => { $('#list').innerHTML = S.products.filter(p => (pt === 'all' || (pt === 'out' ? p.soldOut : p.type === pt)) && `${p.name} ${p.id} ${TYPES[p.type]} ${p.specs?.brand || ''}`.toLowerCase().includes(pq.toLowerCase())).map(p => `<article class="item"><img src="${esc(src(p.images?.[0]))}" alt="" loading="lazy"><div><h2>${esc(p.name)}</h2><p class="meta">${rs(p.price)}, ${esc(TYPES[p.type] || '')}, ${esc(p.id)}${p.sample ? ', <b>sample</b>' : ''}${p.soldOut ? ', <b>sold out</b>' : ''}</p><div class="acts"><a class="pill line" href="#edit/${esc(p.id)}">Edit</a><button class="pill grey" data-so="${esc(p.id)}">${p.soldOut ? 'Back in stock' : 'Sold out'}</button><a class="pill grey" href="#copy/${esc(p.id)}">Copy</a><button class="pill grey" data-top="${esc(p.id)}">Show first</button><button class="pill red" data-del="${esc(p.id)}">Delete</button></div></div></article>`).join('') || '<p class="empty">No products found.</p>';
    $$('[data-so]').forEach(b => b.onclick = async () => { const id = b.dataset.so, to = !S.products.find(p => p.id === id).soldOut; if (await work(b, 'Saving…', () => saveStore(s => { s.products.forEach(p => { if (p.id === id) p.soldOut = to; }); }, `${id}: ${to ? 'sold out' : 'back in stock'}`))) { live(to ? 'Marked as sold out' : 'Back in stock'); draw(); } });
    $$('[data-top]').forEach(b => b.onclick = async () => { const id = b.dataset.top; if (await work(b, 'Saving…', () => saveStore(s => { const i = s.products.findIndex(p => p.id === id); if (i > 0) s.products.unshift(...s.products.splice(i, 1)); }, `${id}: show first`))) { live('This item now shows first'); draw(); } });
    $$('[data-del]').forEach(b => b.onclick = async () => { const p = S.products.find(p => p.id === b.dataset.del); if (!await ask('Delete this product?', `"${p.name}" website se hat jayega.`, 'Delete')) return; if (await work(b, 'Deleting…', () => remove([p]))) { live('Product deleted'); products(); } }); };
  draw(); $('.find input').oninput = e => { pq = e.target.value; draw(); };
  if ($('#mk')) $('#mk').onclick = async e => { if (await work(e.target, 'Making pictures…', async () => { const add = {}, ids = []; for (const p of S.products.filter(p => !p.share && !p.sample).slice(0, 40)) try { Object.assign(add, await shareFiles(p, src(p.images?.[0]))); ids.push(p.id); } catch {} await saveStore(s => { s.products.forEach(p => { if (ids.includes(p.id)) p.share = true; }); }, 'Make WhatsApp pictures', add); })) { live('Pictures are ready'); products(); } };
  if (n) $('#nos').onclick = async e => { if (!await ask('Remove all samples?', `${n} sample products website se hat jayenge. Aap ke apne products wahin rahenge.`, 'Remove samples')) return; if (await work(e.target, 'Removing…', () => remove(S.products.filter(p => p.sample)))) { live('Samples removed'); products(); } };
}
const mine = p => /^images\/(products|banner)\/[\w.-]+$/.test(p);
const remove = ps => { const ids = ps.map(p => p.id); return saveStore(s => { s.products = s.products.filter(p => !ids.includes(p.id)); }, 'Delete ' + ids.join(', '), {}, ps.flatMap(p => [...[...(p.images || []), p.tryon?.img || ''].filter(mine), `p/${p.id}.html`, `p/${p.id}.jpg`])); };
/* The card WhatsApp shows when a product link is sent */
async function shareCard(p, photo) {
  const im = new Image(); im.src = photo; await im.decode(); await Promise.all(['700 40px Instrument', '600 40px Instrument'].map(f => document.fonts.load(f)));
  const c = document.createElement('canvas'); c.width = 1200; c.height = 630; const g = c.getContext('2d'), font = (w, n) => { g.font = `${w} ${n}px Instrument, sans-serif`; g.letterSpacing = (-n * .045) + 'px'; };
  g.fillStyle = '#034C4A'; g.fillRect(0, 0, 1200, 630); g.textBaseline = 'alphabetic';
  g.save(); g.beginPath(); g.roundRect(520, 30, 650, 570, 54); g.clip(); g.fillStyle = '#EFEFF0'; g.fillRect(520, 30, 650, 570); const k = Math.max(650 / im.width, 570 / im.height), w = im.width * k, h = im.height * k; g.drawImage(im, 520 + (650 - w) / 2, 30 + (570 - h) / (im.height > im.width ? 4 : 2), w, h); g.restore();
  g.fillStyle = '#F5BE1E'; font(700, 40); g.fillText('Punjab Optical', 50, 92);
  let size = 68, lines; for (; ; size -= 4) { font(700, size); lines = ['']; for (const word of p.name.split(/\s+/)) { const t = (lines.at(-1) + ' ' + word).trim(); if (g.measureText(t).width <= 430 || !lines.at(-1)) lines[lines.length - 1] = t; else lines.push(word); } if ((lines.length <= 4 && lines.every(l => g.measureText(l).width <= 440)) || size <= 32) break; }
  g.fillStyle = '#fff'; lines.slice(0, 6).forEach((l, i) => g.fillText(l, 50, 200 + i * size * 1.04, 440));
  font(700, 60); g.fillText(rs(p.price), 50, 572, 440); if (p.oldPrice > p.price) { font(600, 34); g.fillStyle = '#ffffffb0'; const t = rs(p.oldPrice), tw = g.measureText(t).width; g.fillText(t, 50, 502); g.fillRect(48, 490, tw + 2, 3); }
  return new Promise(r => c.toBlob(r, 'image/jpeg', .86));
}
const shareFiles = async (p, photo) => ({ [`p/${p.id}.jpg`]: await shareCard(p, photo), [`p/${p.id}.html`]: sharePage(p, Date.now().toString(36)) });
async function shrink(f, turn = 0) {
  let bmp; try { bmp = await createImageBitmap(f, { imageOrientation: 'from-image' }); } catch { const e = new Error('photo'); e.friendly = 'This photo type does not open. Us ka screenshot le kar wo add karein.'; throw e; }
  const k = Math.min(1, 1200 / Math.max(bmp.width, bmp.height)), w = Math.round(bmp.width * k), h = Math.round(bmp.height * k), c = document.createElement('canvas'); [c.width, c.height] = turn ? [h, w] : [w, h];
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); if (turn) { g.translate(h, 0); g.rotate(Math.PI / 2); } g.drawImage(bmp, 0, 0, w, h);
  const blob = await new Promise(r => c.toBlob(b => b?.type === 'image/webp' ? r(b) : c.toBlob(r, 'image/jpeg', .84), 'image/webp', .84));
  return { blob, url: URL.createObjectURL(blob) };
}
const named = (ph, dir, name) => { const path = `images/${dir}/${name}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}.${ph.blob.type === 'image/webp' ? 'webp' : 'jpg'}`; fresh[path] = ph.url; ph.path = path; return path; };
/* Cuts the glasses out of a plain background, right here on the phone */
async function cutout(file, dark) {
  let bmp; try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { const e = new Error('photo'); e.friendly = 'This photo type does not open. Us ka screenshot le kar wo add karein.'; throw e; }
  const k = Math.min(1, 1000 / Math.max(bmp.width, bmp.height)), W = Math.round(bmp.width * k), H = Math.round(bmp.height * k), c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(bmp, 0, 0, W, H);
  const I = g.getImageData(0, 0, W, H).data, N = W * H, bg = [0, 1, 2].map(ch => { // background colour as a smooth slope, from the edges of the photo
    let S = []; for (let y = 0; y < H; y += 3) for (let x = 0; x < W; x += 3) if (x < W * .05 || x > W * .95 || y < H * .05 || y > H * .95) S.push([x / W, y / H, I[(y * W + x) * 4 + ch]]);
    let P = [0, 0, 0]; for (let t = 0; t < 3; t++) { const m = Array.from({ length: 3 }, () => [0, 0, 0, 0]); for (const [x, y, v] of S) { const b = [1, x, y]; for (let i = 0; i < 3; i++) { for (let j = 0; j < 3; j++) m[i][j] += b[i] * b[j]; m[i][3] += b[i] * v; } } for (let i = 0; i < 3; i++) { const q = m[i][i] || 1; for (let j = i; j < 4; j++) m[i][j] /= q; for (let r = 0; r < 3; r++) if (r !== i) { const z = m[r][i]; for (let j = i; j < 4; j++) m[r][j] -= z * m[i][j]; } } P = m.map(r => r[3]); const n = S.filter(([x, y, v]) => Math.abs(P[0] + P[1] * x + P[2] * y - v) < 22); if (n.length > 50) S = n; } return P; });
  const at = (ch, x, y) => bg[ch][0] + bg[ch][1] * x / W + bg[ch][2] * y / H, dist = new Float32Array(N), shade = new Float32Array(N); // shade: soft grey shadow on the paper
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) { const a = at(0, x, y) - I[i * 4], b = at(1, x, y) - I[i * 4 + 1], z = at(2, x, y) - I[i * 4 + 2], l = (a + b + z) / 3; const ch = Math.max(Math.abs(a - l), Math.abs(b - l), Math.abs(z - l)); dist[i] = Math.max(Math.abs(l) * .75, 2.2 * ch); if (l > 0 && l < 70 && ch < 9) shade[i] = l / (at(0, x, y) + at(1, x, y) + at(2, x, y)) * 3; }
  const parts = (test, min) => { const lab = new Int32Array(N), out = [], st = new Int32Array(N); let id = 0; for (let s = 0; s < N; s++) if (!lab[s] && test(s)) { let n = 0, top = 0, edge = false; st[top++] = s; lab[s] = ++id; while (top) { const i = st[--top], x = i % W; n++; if (!x || x === W - 1 || i < W || i >= N - W) edge = true; for (const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < N && !lab[j] && test(j)) { lab[j] = id; st[top++] = j; } } if (n >= min) out.push({ id, n, edge }); } return { lab, out: out.sort((a, b) => b.n - a.n) }; };
  // Calls row(from, to, y) for the smooth outline around a group of pixels
  const hull = (is, row) => { const lo = [], hi = []; for (let y = 0; y < H; y++) { let a = -1, b = -1; for (let x = 0; x < W; x++) if (is(y * W + x)) { if (a < 0) a = x; b = x; } if (a >= 0) { lo.push([a, y]); hi.push([b, y]); } } if (!lo.length) return;
    const chain = (P, s) => { const h = []; for (const p of P) { while (h.length > 1) { const [a, b] = h.slice(-2); if (((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) * s > 0) break; h.pop(); } h.push(p); } return h; }, L = chain(lo, -1), R = chain(hi, 1), xAt = (h, y) => { for (let i = 1; i < h.length; i++) if (y <= h[i][1]) { const [a, b] = [h[i - 1], h[i]]; return a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1] || 1); } return h.at(-1)[0]; };
    for (let y = lo[0][1]; y <= lo.at(-1)[1]; y++) row(Math.ceil(xAt(L, y)), Math.floor(xAt(R, y)), y); };
  // Dark lenses: find each one, paint over the arms seen inside it, and let a little of the eye show through
  const tint = new Uint8Array(N); if (dark) { let x0 = W, x1 = 0, y0 = H, y1 = 0; for (let i = 0; i < N; i++) if (dist[i] > 45) { const x = i % W, y = (i / W) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } const area = (x1 - x0) * (y1 - y0);
    for (const u of [.27, .73]) { const sx = Math.round(x0 + (x1 - x0) * u), sy = Math.round(y0 + (y1 - y0) * .5), mx = (x0 + x1) / 2, L = new Uint8Array(N), ref = [], far = (i, r) => Math.max(...[0, 1, 2].map(z => Math.abs(I[i * 4 + z] - r[z])));
      const row = y => [0, 1, 2].map(z => { let t = 0; for (let x = sx - 3; x <= sx + 3; x++) t += I[(y * W + x) * 4 + z]; return t / 7; }); ref[sy] = row(sy); // the lens colour on every line, followed up and down from its middle
      for (const dir of [-1, 1]) for (let y = sy + dir; y > y0 && y < y1; y += dir) { const c = row(y), back = ref[Math.min(Math.max(y - dir * 4, Math.min(sy, y - dir)), Math.max(sy, y - dir))]; if (Math.max(...c.map((v, z) => Math.abs(v - back[z]))) > 16) break; ref[y] = c; }
      const st = [sy * W + sx]; let n = 0; L[st[0]] = 1; while (st.length) { const i = st.pop(), x = i % W; n++; for (const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < N && !L[j]) { const r = ref[(j / W) | 0]; if (r && Math.abs(j % W - mx) > (x1 - x0) * .03 && dist[j] > 8 && far(j, r) < 26) { L[j] = 1; st.push(j); } } }
      if (n < area * .05 || n > area * .4) continue;
      hull(i => L[i], (a, b, y) => { let c = -1; const q = y * W; for (let x = a; x <= b; x++) if (L[q + x]) { c = x; break; } if (c < 0) return; const mid = Math.round(x0 + (x1 - x0) * u); let near = L[q + mid] ? mid : c; for (const dir of [1, -1]) { let k = near; for (let x = near; dir > 0 ? x <= b : x >= a; x += dir) { const i = q + x; if (L[i]) k = i - q; else for (let z = 0; z < 3; z++) I[i * 4 + z] = ref[y] ? ref[y][z] : I[(q + k) * 4 + z]; tint[i] = 1; } } }); } }
  const rubbed = new Uint8Array(N), out = document.createElement('canvas'); let ready = null;
  function build(t, deg) {
    const A = new Float32Array(N); for (let i = 0; i < N; i++) { const v = Math.min(1, Math.max(0, (dist[i] - t) / (t * 1.6))); A[i] = v * v * (3 - 2 * v); if (shade[i]) A[i] = Math.min(A[i], shade[i]); }
    const solid = parts(i => A[i] > .4, N * .0006); if (!solid.out.length) return false; const keep = new Set(solid.out.filter(p => p.n > solid.out[0].n * .04).map(p => p.id)), M = new Uint8Array(N);
    for (let i = 0; i < N; i++) if (keep.has(solid.lab[i])) for (const j of [i, i - 1, i + 1, i - W, i + W, i - 2, i + 2, i - 2 * W, i + 2 * W]) if (j >= 0 && j < N) M[j] = 1;
    // See-through lenses: clear everything inside them, such as the arms behind
    const holes = parts(i => A[i] < .4, N * .01); for (const o of holes.out.filter(p => !p.edge).slice(0, 2)) {
      hull(i => holes.lab[i] === o.id, (a, b, y) => { for (let x = a; x <= b; x++) M[y * W + x] = 0; }); }
    const D = new ImageData(W, H), o = D.data; let x0 = W, x1 = 0, y0 = H, y1 = 0; for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) { let a = M[i] && !rubbed[i] ? A[i] : 0; if (tint[i] && !rubbed[i]) { const L = (I[i * 4] + I[i * 4 + 1] + I[i * 4 + 2]) / 765; for (let q = 0; q < 3; q++) o[i * 4 + q] = I[i * 4 + q] * .8; o[i * 4 + 3] = 255 * (L > .55 ? .5 : L > .3 ? .5 + (.55 - L) * 1.4 : .85); continue; } if (a < .02) continue; for (let q = 0; q < 3; q++) o[i * 4 + q] = Math.min(255, Math.max(0, (I[i * 4 + q] - (1 - a) * at(q, x, y)) / a)); o[i * 4 + 3] = a * 255; }
    const z = document.createElement('canvas'); z.width = W; z.height = H; z.getContext('2d').putImageData(D, 0, 0); const R = document.createElement('canvas'), e = Math.ceil(Math.hypot(W, H)); R.width = R.height = e; const rg = R.getContext('2d', { willReadFrequently: true }); rg.translate(e / 2, e / 2); rg.rotate(deg * Math.PI / 180); rg.drawImage(z, -W / 2, -H / 2);
    const rd = rg.getImageData(0, 0, e, e).data; x0 = y0 = e; for (let y = 0, i = 3; y < e; y++) for (let x = 0; x < e; x++, i += 4) if (rd[i] > 60) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } if (x1 - x0 < 40) return false;
    out.width = x1 - x0 + 1; out.height = y1 - y0 + 1; out.getContext('2d').drawImage(R, -x0, -y0); ready = { x0, y0, e, deg }; return true;
  }
  // Straighten by itself: the long side of the glasses should be level
  let deg = 0; { let n = 0, sx = 0, sy = 0, xx = 0, yy = 0, xy = 0; for (let i = 0; i < N; i++) if (dist[i] > 45) { const x = i % W, y = (i / W) | 0; n++; sx += x; sy += y; xx += x * x; yy += y * y; xy += x * y; } if (n) { const a = xx / n - (sx / n) ** 2, b = yy / n - (sy / n) ** 2, q = xy / n - sx * sy / n / n; deg = -Math.atan2(2 * q, a - b) / 2 * 180 / Math.PI; if (Math.abs(deg) > 25) deg = 0; } }
  if (!build(20, deg)) { const e = new Error('empty'); e.friendly = 'Chashma nazar nahi aaya. Saaf safed background pe dobara photo lein.'; throw e; }
  return new Promise(res => {
    const box = $('#dlg'); box.returnValue = ''; box.innerHTML = `<h2>Check the glasses</h2><p class="help">Sirf frame nazar aana chahiye. Kuch extra ho to us pe ungli pher kar mita dein.</p><div class="tprev cut"></div><form method="dialog"><label class="f">Clean the background<input type="range" name="t" min="5" max="60" value="20"></label><label class="f">Straighten<input type="range" name="r" min="-20" max="20" step=".25" value="${deg}"></label><div class="acts"><button type="button" class="pill grey" id="rub0">Undo rubbing</button></div><div class="acts"><button class="pill grey" value="">Cancel</button><button class="pill teal" value="yes">Use this</button></div></form>`;
    const f = $('form', box); $('.cut', box).append(out); let q = 0; const go = () => { cancelAnimationFrame(q); q = requestAnimationFrame(() => build(+f.t.value, +f.r.value)); }; f.oninput = go; $('#rub0').onclick = () => { rubbed.fill(0); go(); };
    const rub = e => { if (!e.buttons || !ready) return; const b = out.getBoundingClientRect(), s = out.width / b.width, a = -ready.deg * Math.PI / 180, X = (e.clientX - b.left) * s + ready.x0 - ready.e / 2, Y = (e.clientY - b.top) * s + ready.y0 - ready.e / 2, x = X * Math.cos(a) - Y * Math.sin(a) + W / 2, y = X * Math.sin(a) + Y * Math.cos(a) + H / 2, r = 11 * s; for (let j = Math.max(0, y - r | 0); j < Math.min(H, y + r); j++) for (let i = Math.max(0, x - r | 0); i < Math.min(W, x + r); i++) if ((i - x) ** 2 + (j - y) ** 2 < r * r) rubbed[j * W + i] = 1; go(); };
    out.onpointerdown = e => { out.setPointerCapture(e.pointerId); rub(e); }; out.onpointermove = rub;
    box.onclose = async () => { if (box.returnValue !== 'yes') return res(null); cancelAnimationFrame(q); build(+f.t.value, +f.r.value); const w = Math.min(900, out.width), s = document.createElement('canvas'); s.width = w; s.height = Math.round(out.height * w / out.width); const z = s.getContext('2d'); z.imageSmoothingQuality = 'high'; z.drawImage(out, 0, 0, s.width, s.height); const blob = await new Promise(r => s.toBlob(r, 'image/webp', .9)); res({ blob, url: URL.createObjectURL(blob) }); };
    box.showModal();
  });
}
const pick = (name, o, on, type) => `<div class="opts">${Object.entries(o).map(([k, l]) => `<label><input type="${type}" name="${name}" value="${esc(k)}" ${on.includes(k) ? 'checked' : ''}><span>${name === 'colors' ? `<i style="background:${l}"></i>${k}` : l}</span></label>`).join('')}</div>`;
function edit(id, copy) {
  const from = id && S.products.find(p => p.id === id), old = copy ? null : from; if (id && !from) { location.hash = 'products'; return; }
  const p = from || { name: '', type: 'glasses', who: [], price: '', oldPrice: '', desc: '', images: [], colors: [], featured: false }; let photos = p.images.map(path => ({ path, url: src(path) }));
  view.innerHTML = `<div class="headrow"><h1>${old ? 'Edit product' : copy ? 'Copy product' : 'Add product'}</h1><a class="pill grey" href="#products">Cancel</a></div><form id="pf" novalidate>
  <fieldset><legend>Photos</legend><div class="photos"></div></fieldset>
  <fieldset><legend>What is it?</legend>${pick('type', TYPES, [p.type], 'radio')}</fieldset>
  <label class="f">Name<input name="name" maxlength="80" value="${esc(p.name)}" placeholder="Black square frame"></label>
  <div class="two"><label class="f">Price (Rs)<input name="price" inputmode="numeric" value="${esc(p.price)}" placeholder="2500"></label><label class="f">Old price (optional)<input name="oldPrice" inputmode="numeric" value="${esc(p.oldPrice || '')}" placeholder="3000"></label></div>
  <label class="f">Details (optional)<textarea name="desc" rows="3" maxlength="600">${esc(p.desc)}</textarea></label>
  <fieldset class="box"><legend>More details (optional)</legend><div class="two" id="specs"></div></fieldset>
  <fieldset class="box" id="tryf"><legend>Try-on photo (optional)</legend><p class="help">Is se customer camera khol kar chashma apne chehre pe dekh sakta hai. Chashma safed kaghaz pe seedha rakhein, arms khule hon, aur bilkul saamne se photo lein.</p><div id="tryb"></div></fieldset>
  <fieldset><legend>Who is it for?</legend>${pick('who', WHO, p.who || [], 'checkbox')}</fieldset>
  <fieldset><legend>Colours in stock (optional)</legend>${pick('colors', COLORS, p.colors || [], 'checkbox')}</fieldset>
  <label class="sw">Show in "Curated for you" on the first page<input type="checkbox" name="featured" ${p.featured ? 'checked' : ''}></label>
  <div class="savebar"><button class="pill teal big">Save and publish</button></div></form>`;
  const box = $('.photos'), draw = () => { box.innerHTML = photos.map((x, i) => `<div class="ph">${i ? '' : '<b>Main</b>'}<img src="${esc(x.url)}" alt="Photo ${i + 1}"><button type="button" data-r="${i}" aria-label="Turn photo">${ICON.turn}</button><button type="button" data-x="${i}" aria-label="Remove photo">${ICON.trash}</button></div>`).join('') + (photos.length < 6 ? `<label class="addph">${ICON.camera}Add photos<input type="file" accept="image/*" multiple></label>` : '');
    const inp = $('input', box); if (inp) inp.onchange = () => work(null, '', async () => { for (const f of [...inp.files].slice(0, 6 - photos.length)) photos.push(await shrink(f)); }).then(() => { dirty = true; draw(); });
    $$('[data-x]', box).forEach(b => b.onclick = () => { photos.splice(b.dataset.x, 1); dirty = true; draw(); });
    $$('[data-r]', box).forEach(b => b.onclick = () => work(null, '', async () => { const x = photos[b.dataset.r]; photos[b.dataset.r] = await shrink(x.blob || await (await fetch(x.url)).blob(), 1); }).then(() => { dirty = true; draw(); })); };
  draw(); const f = $('#pf'); f.oninput = () => dirty = true;
  const sv = { ...p.specs }, specs = () => { $('#specs').innerHTML = (SPECS[f.type.value] || []).map(([k, l, h]) => `<label class="f">${l}${Array.isArray(h) ? `<select data-sp="${k}"><option value="">Choose</option>${h.map(x => `<option ${sv[k] === x ? 'selected' : ''}>${x}</option>`).join('')}</select>` : `<input data-sp="${k}" maxlength="60" value="${esc(sv[k] || '')}" placeholder="${esc(h)}">`}</label>`).join(''); $$('[data-sp]').forEach(e => e.oninput = () => sv[e.dataset.sp] = e.value.trim()); };
  let ton = p.tryon?.img ? { path: p.tryon.img, url: src(p.tryon.img) } : null;
  const tdraw = () => { $('#tryf').hidden = !['glasses', 'sunglasses'].includes(f.type.value); $('#tryb').innerHTML = ton ? `<div class="tprev"><img src="${esc(ton.url)}" alt="Try-on photo"></div><div class="acts"><button type="button" class="pill red" id="trm">Remove</button></div>` : `<label class="addph wide">${ICON.camera}Add try-on photo<input type="file" accept="image/*"></label>`;
    if (ton) $('#trm').onclick = () => { ton = null; dirty = true; tdraw(); }; else $('#tryb input').onchange = async e => { const t = await cutout(e.target.files[0], f.type.value === 'sunglasses').catch(async x => { await ask('Photo did not work', x.friendly || 'Doosri photo try karein.', 'OK', ''); }); if (t) { ton = t; dirty = true; } tdraw(); }; };
  specs(); tdraw(); $$('[name=type]', f).forEach(r => r.onchange = () => { specs(); tdraw(); });
  f.onsubmit = async e => { e.preventDefault(); const num = v => Number(String(v).replace(/[^\d]/g, '')) || 0, d = new FormData(f), price = num(d.get('price')), name = d.get('name').trim();
    if (!photos.length) return ask('Add a photo', 'Kam az kam ek photo chahiye.', 'OK', ''); if (!name) { await ask('Write the name', 'Product ka naam likhein.', 'OK', ''); return f.name.focus(); } if (!price) { await ask('Write the price', 'Price sirf numbers mein likhein, jaise 2500.', 'OK', ''); return f.price.focus(); }
    const nid = old?.id || 'P' + Date.now().toString(36).slice(-6).toUpperCase();
    if (await work($('.savebar button'), 'Saving, please wait…', async () => {
      const add = {}; for (const x of photos) { if (!x.path) named(x, 'products', nid); if (x.blob) add[x.path] = x.blob; }
      const rec = { id: nid, name, type: d.get('type'), who: d.getAll('who'), price, oldPrice: num(d.get('oldPrice')) > price ? num(d.get('oldPrice')) : null, desc: d.get('desc').trim(), images: photos.map(x => x.path), colors: d.getAll('colors'), featured: d.has('featured'), soldOut: old?.soldOut || false, share: true, tryon: null, specs: Object.fromEntries((SPECS[d.get('type')] || []).map(([k]) => [k, sv[k]]).filter(x => x[1])) };
      if (ton && ['glasses', 'sunglasses'].includes(rec.type)) { if (!ton.path) { ton.path = `images/products/${nid}-try-${Date.now().toString(36)}.${ton.blob.type === 'image/webp' ? 'webp' : 'png'}`; fresh[ton.path] = ton.url; } if (ton.blob) add[ton.path] = ton.blob; rec.tryon = { img: ton.path }; }
      Object.assign(add, await shareFiles(rec, photos[0].url));
      await saveStore(s => { const i = s.products.findIndex(x => x.id === nid); i < 0 ? s.products.unshift(rec) : s.products[i] = rec; }, `${old ? 'Edit' : 'Add'} ${name}`, add, old ? [...p.images, p.tryon?.img].filter(x => x && mine(x) && !rec.images.includes(x) && x !== rec.tryon?.img) : []); })) { dirty = false; live('Saved. It shows on the website in about 1 minute'); location.hash = 'products'; } };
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
    if (await work($('.savebar button'), 'Saving, please wait…', async () => { const add = {}, was = b.image; if (ph && !ph.path) named(ph, 'banner', 'banner'); if (ph?.blob) add[ph.path] = ph.blob; await saveStore(s => { s.announcement = { on: d.has('on'), text: d.get('text').trim() }; s.banner = { title: d.get('title').trim(), text: d.get('btext').trim(), button: d.get('button').trim(), goto: d.get('goto'), image: ph?.path || '' }; }, 'Update message', add, was && was !== ph?.path && mine(was) ? [was] : []); })) { dirty = false; live('Saved. It shows on the website in about 1 minute'); message(); } };
}
/* ---------- Shop ---------- */
function settings() {
  const s = S.shop, T = (n, l, h = '', x = '') => `<label class="f">${l}<input name="${n}" maxlength="200" value="${esc(s[n] ?? '')}" placeholder="${esc(h)}" ${x}></label>`; let lo = s.lensOptions.map(l => ({ ...l })), rv = S.reviews.map(r => ({ ...r }));
  view.innerHTML = `<div class="headrow"><h1>Shop</h1><a class="pill line" href="#help">${ICON.help} Help</a></div><form id="sf" novalidate>
  <div class="box"><h2>Contact</h2>${T('whatsapp', 'WhatsApp number for orders', '', 'inputmode="tel"')}<label class="f">Shop address<textarea name="address" rows="2" maxlength="200">${esc(s.address)}</textarea></label>${T('hours', 'Shop hours', '10 am to 9 pm, Sunday closed')}${T('map', 'Google Maps link', 'https://maps.app.goo.gl/…', 'inputmode="url"')}</div>
  <div class="box"><h2>Delivery and payment</h2><p class="help">Jo khana khali hoga, website pe likha aayega ke "WhatsApp pe bata denge".</p><div class="two">${T('deliveryFee', 'Delivery charges (Rs)', '250', 'inputmode="numeric"')}${T('freeOver', 'Free delivery from (Rs)', '5000', 'inputmode="numeric"')}</div>${T('deliveryTime', 'Delivery time', '3 to 5 days')}${T('payment', 'Ways to pay', 'Cash on delivery, JazzCash, Easypaisa')}${T('returnDays', 'Return days for unused items', '7', 'inputmode="numeric"')}</div>
  <div class="box"><h2>Lens types and prices</h2><p class="help">Customer frame ke saath in mein se lens chunega. Price khali ho to "Price on WhatsApp" likha aayega.</p><div id="lo"></div><div class="opts">${['Clear lenses', 'Anti-glare', 'Blue cut', 'Photochromic', 'Bifocal', 'Progressive'].map(n => `<button type="button" class="pill grey" data-ln="${n}">+ ${n}</button>`).join('')}<button type="button" class="pill grey" data-ln="">+ Other</button></div></div>
  <div class="box"><h2>Eye test</h2><label class="sw">Customers can book an eye test<input type="checkbox" name="eyeTest" ${s.eyeTest ? 'checked' : ''}></label><p class="help">Sirf tab on karein jab shop mein eye test hota ho.</p></div>
  <div class="box"><h2>Social media links</h2>${T('facebook', 'Facebook', 'https://facebook.com/…', 'inputmode="url"')}${T('instagram', 'Instagram', 'https://instagram.com/…', 'inputmode="url"')}${T('tiktok', 'TikTok', 'https://tiktok.com/@…', 'inputmode="url"')}</div>
  <div class="box"><h2>Customer reviews</h2><p class="help">Sirf asli customers ke alfaaz likhein, un ki ijazat se.</p><div id="rv"></div><button type="button" class="pill grey" id="rvadd">+ Add a review</button></div>
  <div class="savebar"><button class="pill teal big">Save and publish</button></div></form>
  <div class="box"><h2>This phone</h2><p class="help">Agar yeh phone kisi aur ko dena ho to pehle disconnect karein.</p><div class="acts"><button class="pill line" id="bak">Download a backup</button><button class="pill red" id="dis">${demo ? 'Leave the demo' : 'Disconnect this phone'}</button></div></div>`;
  const f = $('#sf'); f.oninput = () => dirty = true;
  const X = n => `<button type="button" class="round" data-rm="${n}" aria-label="Remove">${ICON.trash}</button>`;
  const lens = () => { $('#lo').innerHTML = lo.map((l, i) => `<div class="lrow"><input aria-label="Lens name" maxlength="50" value="${esc(l.name)}" placeholder="Lens name"><input aria-label="Lens price" inputmode="numeric" value="${l.price || ''}" placeholder="Price">${X(i)}</div>`).join(''); $$('.lrow').forEach((r, i) => { const [a, b] = $$('input', r); a.oninput = () => lo[i].name = a.value.trim(); b.oninput = () => lo[i].price = +b.value.replace(/\D/g, '') || null; $('button', r).onclick = () => { lo.splice(i, 1); dirty = true; lens(); }; }); };
  const revs = () => { $('#rv').innerHTML = rv.map((r, i) => `<div class="rrow"><input aria-label="Customer name" maxlength="50" value="${esc(r.name)}" placeholder="Customer name">${X(i)}<textarea aria-label="Review" rows="2" maxlength="300" placeholder="What they said">${esc(r.text)}</textarea></div>`).join(''); $$('.rrow').forEach((r, i) => { $('input', r).oninput = e => rv[i].name = e.target.value.trim(); $('textarea', r).oninput = e => rv[i].text = e.target.value.trim(); $('button', r).onclick = () => { rv.splice(i, 1); dirty = true; revs(); }; }); };
  lens(); revs(); $('#rvadd').onclick = () => { rv.push({ name: '', text: '' }); dirty = true; revs(); };
  $$('[data-ln]').forEach(b => b.onclick = () => { if (b.dataset.ln && lo.some(l => l.name === b.dataset.ln)) return toast('Already in the list'); lo.push({ name: b.dataset.ln, price: null }); dirty = true; lens(); $$('.lrow').at(-1).querySelector(b.dataset.ln ? '[inputmode]' : 'input').focus(); });
  f.onsubmit = async e => { e.preventDefault(); const d = Object.fromEntries([...new FormData(f)].map(([k, v]) => [k, v.trim()])), num = v => { v = v.replace(/\D/g, ''); return v === '' ? null : +v; };
    if (!/^\d{10,15}$/.test(waNum(d.whatsapp))) return ask('Check the WhatsApp number', 'Poora number likhein, jaise 03334444789.', 'OK', '');
    for (const k of ['map', 'facebook', 'instagram', 'tiktok']) if (d[k] && !safeUrl(d[k])) return ask(`Check the ${k} link`, 'Link https:// se shuru hona chahiye.', 'OK', '');
    d.deliveryFee = num(d.deliveryFee); d.freeOver = num(d.freeOver) || null; d.returnDays = num(d.returnDays) || null; d.eyeTest = 'eyeTest' in d; d.lensOptions = lo.filter(l => l.name);
    if (new Set(d.lensOptions.map(l => l.name)).size < d.lensOptions.length) return ask('Two lenses have the same name', 'Har lens ka naam alag rakhein.', 'OK', '');
    if (await work($('.savebar button'), 'Saving, please wait…', () => saveStore(x => { Object.assign(x.shop, d); x.reviews = rv.filter(r => r.name && r.text); }, 'Update shop details'))) { dirty = false; live('Saved. It shows on the website in about 1 minute'); settings(); } };
  $('#bak').onclick = () => save2('punjab-optical-backup.json', JSON.stringify({ store: S, orders: O }, null, 1), 'application/json');
  $('#dis').onclick = async () => { if (!demo && !await ask('Disconnect this phone?', 'Dobara chalane ke liye secret key chahiye hogi.', 'Disconnect')) return; ls.del(KEY); dirty = false; location.hash = ''; location.reload(); };
}
function help() {
  view.innerHTML = `<div class="headrow"><h1>Help</h1></div><div class="page">${[
    ['Naya product kaise daalein?', 'Products kholein, Add product dabayein. Photo lein, type chunein, naam aur price likhein, phir Save and publish. Taqreeban 1 minute mein website pe aa jayega.'],
    ['Photo achi kaise aaye?', 'Safed kapre ya kaghaz pe rakh ke din ki roshni mein lein. Pehli photo sab se upar nazar aati hai. Photo terhi ho to us pe ghoomne wala button dabayein.'],
    ['Try it on ki photo kaise lein?', 'Chashma safed kaghaz pe khara karein, arms khule hon. Camera bilkul saamne rakhein, na upar na neeche. Product mein Try-on photo pe daalein, background khud hat jayega. Sirf glasses aur sunglasses ke liye hai.'],
    ['Order kaise aata hai?', 'Customer ka message WhatsApp pe aata hai. Message ko daba kar rakhein aur Copy karein. Phir yahan Orders mein Add from WhatsApp dabayein. Phone paste ki ijazat maange to Paste ya Allow dabayein. Order save ho jayega.'],
    ['Order aane ke baad kya karein?', 'Delivery charges set karein, phir WhatsApp button se customer ko total bata dein. Maan jaye to Confirm order. Bhejne pe Mark as sent, pohanchne pe Mark as delivered.'],
    ['Eid sale kaise lagayein?', 'Message kholein, Eid sale dabayein, phir Save and publish. Price kam karni ho to product mein nayi price aur Old price likhein. Website khud percent off dikhayegi.'],
    ['Item khatam ho jaye?', 'Products mein us ke neeche Sold out dabayein. Dobara aa jaye to Back in stock.'],
    ['Ek jaise products jaldi kaise daalein?', 'Products mein Copy dabayein, phir photo, naam aur price badal dein.'],
    ['Key khatam ho gayi?', 'Shop mein Disconnect dabayein. Phir connect wale page pe likhe steps se nayi key banayein.']
  ].map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('')}</div>`;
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
  ({ orders, products, add: () => edit(), edit: () => edit(id), copy: () => edit(id, true), message, settings, help }[a] || orders)();
  const tab = { add: 'products', edit: 'products', copy: 'products', help: 'settings' }[a] || a; $$('.dock a').forEach(e => e.classList.toggle('on', e.hash === '#' + tab)); scrollTo(0, 0);
}
function start() { $('#dock').hidden = false; $('#demo').hidden = !demo; $('#demo').textContent = 'Demo: nothing you change here is saved'; count(); route(); if (pending) addOrder(pending); }
addEventListener('hashchange', route); addEventListener('beforeunload', e => { if (dirty || busy) e.preventDefault(); });
// Picks up orders saved from another phone
setInterval(async () => { if (!S || demo || busy || document.hidden || page() !== 'orders' || $('#dlg').open || document.activeElement?.type === 'search') return; try { const o = await readJson(CONFIG.ordersRepo, 'orders.json'); if (!busy && page() === 'orders' && JSON.stringify(o.data) !== JSON.stringify(O)) { O = o.data; orders(); } } catch {} }, 60000);
(async () => {
  takeOrder(); if (!token()) return connect();
  try { await load(); start(); } catch (e) { if (e.status === 401) { ls.del(KEY); connect(); ask('Connect again', 'Purani key khatam ho gayi hai. Nayi key bana kar lagayein.', 'OK', ''); } else { view.innerHTML = `<p class="empty">${esc(why(e))}<br><button class="pill teal" onclick="location.reload()">Try again</button></p>`; } }
})();
