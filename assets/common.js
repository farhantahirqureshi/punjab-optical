// Shared by the website and the admin panel
const CONFIG = {
  owner: 'farhantahirqureshi',                 // GitHub account name
  repo: 'punjab-optical',              // public: the website
  ordersRepo: 'punjab-optical-orders', // private: customer orders
  site: 'https://punjabopticalcenter.com/'
};
const TYPES = { glasses: 'Glasses', sunglasses: 'Sunglasses', lenses: 'Lenses', contacts: 'Contact lenses', watches: 'Watches', smart: 'Smart watches' };
const SHAPES = ['Round', 'Square', 'Rectangle', 'Cat-eye', 'Pilot', 'Oval', 'Geometric'];
// Extra details shown on the product page. Every one is optional.
const FRAME = [['brand', 'Brand', ''], ['shape', 'Shape', SHAPES], ['material', 'Material', 'Metal'], ['size', 'Size on the arm', '52-18-140'], ['warranty', 'Warranty', '']];
const SPECS = {
  glasses: FRAME, sunglasses: [...FRAME.slice(0, 4), ['uv', 'Sun protection', 'UV400'], FRAME[4]],
  lenses: [['brand', 'Brand', ''], ['coating', 'Coating', 'Anti-glare'], ['power', 'Numbers available', '-6.00 to +4.00'], ['warranty', 'Warranty', '']],
  contacts: [['brand', 'Brand', ''], ['wear', 'Use for', 'Monthly'], ['pack', 'In the box', '1 pair'], ['power', 'Numbers available', '0.00 to -6.00']],
  watches: [['brand', 'Brand', ''], ['dial', 'Dial size', '40 mm'], ['strap', 'Strap', 'Leather'], ['water', 'Water resistance', '3 ATM'], ['warranty', 'Warranty', '']],
  smart: [['brand', 'Brand', ''], ['screen', 'Screen', '1.8 inch'], ['battery', 'Battery', '5 days'], ['works', 'Works with', 'Android and iPhone'], ['calls', 'Calling', 'Bluetooth calling'], ['water', 'Water resistance', 'IP68'], ['warranty', 'Warranty', '']]
};
// Shop settings that can be left empty in the admin panel
const SHOP = { name: 'Punjab Optical Center', whatsapp: '', address: '', map: '', hours: '', deliveryFee: null, freeOver: null, deliveryTime: '', payment: '', returnDays: null, facebook: '', instagram: '', tiktok: '', eyeTest: false, lensOptions: [] };
const prep = d => { d.shop = { ...SHOP, ...d.shop }; d.products ||= []; d.reviews ||= []; return d; };
const WHO = { women: 'Women', men: 'Men', kids: 'Kids' };
const COLORS = { Black: '#111', Brown: '#7a4a2b', Gold: '#d9ad57', Silver: '#b9c0c3', 'Rose gold': '#dfa48f', Grey: '#7d8588', Blue: '#2f7fd1', Green: '#4f8a45', Red: '#c5342b', Pink: '#ec8fb0', Purple: '#7c55a8', White: '#fff', Clear: '#e6e4da' };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rs = n => 'Rs ' + Number(n || 0).toLocaleString('en-PK');
const waNum = n => { let d = String(n || '').replace(/\D/g, ''); if (d.startsWith('00')) d = d.slice(2); if (d.startsWith('0')) d = '92' + d.slice(1); return d; };
const safeUrl = u => /^https?:\/\//i.test(u || '') ? u : '';
const b64 = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192)); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const ls = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }, del(k) { try { localStorage.removeItem(k); } catch {} } };
// An order travels inside the WhatsApp message as a link. The part after # is never sent to any server.
const packOrder = o => b64(new TextEncoder().encode(JSON.stringify([2, o.id, o.at, o.name, o.phone, o.city, o.address, o.note, o.pickup ? 1 : 0, o.items.map(i => [i.id, i.name, i.color || '', i.qty, i.price, i.rx || 0, i.lens || '', i.lensPrice ?? null]), o.delivery ?? null]))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unpackOrder = s => {
  try {
    const a = JSON.parse(new TextDecoder().decode(unb64(s.replace(/-/g, '+').replace(/_/g, '/'))));
    if (![1, 2].includes(a[0]) || !/^PO-[\w-]{4,24}$/.test(a[1]) || !Array.isArray(a[9]) || !a[9].length) return null;
    const t = (v, n) => String(v ?? '').slice(0, n), n = v => v === null || v === undefined ? null : Math.max(0, Number(v) || 0);
    return { id: a[1], at: Number(a[2]) || Date.now(), name: t(a[3], 80), phone: t(a[4], 20), city: t(a[5], 60), address: t(a[6], 300), note: t(a[7], 400), pickup: !!a[8], delivery: n(a[10]),
      items: a[9].slice(0, 40).map(i => ({ id: t(i[0], 30), name: t(i[1], 120), color: t(i[2], 30), qty: Math.min(99, Math.max(1, Number(i[3]) || 1)), price: Math.max(0, Number(i[4]) || 0), rx: Array.isArray(i[5]) ? i[5].slice(0, 9).map(v => t(v, 8)) : i[5] ? 'photo' : '', lens: t(i[6], 60), lensPrice: n(i[7]) })) };
  } catch { return null; }
};
// Reads an order straight from the text of the WhatsApp message
const readOrder = text => {
  const old = String(text).match(/#o=([\w-]+)/); if (old) return unpackOrder(old[1]);
  const L = String(text).replace(/\r/g, '').split('\n').map(l => l.replace(/[*\u200e\u200f\u202a-\u202e]/g, '').replace(/\u00a0/g, ' ').trim()), s = L.findIndex(l => /New order PO-/i.test(l)); if (s < 0) return null;
  const id = L[s].match(/PO-[\w-]{4,24}/)[0], money = v => +(String(v).match(/Rs\s*([\d,]+)/)?.[1] || '').replace(/,/g, '') || 0, items = [];
  let end = L.findIndex((l, i) => i > s && /New order PO-/i.test(l)); const M = L.slice(s + 1, end < 0 ? undefined : end), f = k => { const l = M.find(l => l.startsWith(k + ':')); return l ? l.slice(k.length + 1).trim() : ''; };
  for (const l of M) {
    let m; const it = items.at(-1);
    if (/^(Delivery|Total|Name):/.test(l)) break;
    if (m = l.match(/^\d+\. (.+) \(([\w-]+)\)(?:, (.+))?$/)) items.push({ id: m[2], name: m[1].slice(0, 120), color: (m[3] || '').slice(0, 30), qty: 1, price: 0, rx: '', lens: '', lensPrice: null });
    else if (!it) continue;
    else if (m = l.match(/^Lens: (.+?)(?: \+ (Rs [\d,]+))?$/)) { it.lens = m[1].slice(0, 60); it.lensPrice = m[2] ? money(m[2]) : null; }
    else if (m = l.match(/^Eye number: (.+)$/)) { if (/photo/i.test(m[1])) it.rx = 'photo'; else { const r = Array(9).fill(''); m[1].split(' / ').forEach(p => { if (/^PD /.test(p)) return r[8] = p.slice(3, 11); const o = /^Left/.test(p) ? 4 : 0; ['SPH', 'CYL', 'Axis', 'Add'].forEach((k, i) => { const v = p.match(new RegExp(k + ' ([+\\-.\\d]+)')); if (v) r[o + i] = v[1]; }); }); it.rx = r; } }
    else if (m = l.match(/^(\d+) x (Rs [\d,]+)/)) { it.qty = Math.min(99, Math.max(1, +m[1])); it.price = Math.max(0, money(m[2]) - (it.lensPrice || 0)); }
  }
  if (!items.length) return null;
  const pickup = M.some(l => l === 'Will visit the shop'), full = f('Address'), c = full.lastIndexOf(', '), d = f('Delivery'), day = id.match(/^PO-(\d\d)(\d\d)(\d\d)-/), then = day ? new Date(2000 + +day[1], day[2] - 1, +day[3], 12) : new Date();
  return { id, at: then.toDateString() === new Date().toDateString() ? Date.now() : +then, name: f('Name').slice(0, 80), phone: f('Mobile').slice(0, 20), city: pickup ? '' : c < 0 ? '' : full.slice(c + 2).slice(0, 60), address: pickup ? '' : (c < 0 ? full : full.slice(0, c)).slice(0, 300), note: f('Note').slice(0, 400), pickup, delivery: pickup || /free/i.test(d) ? 0 : /Rs/.test(d) ? money(d) : null, items };
};
// Short product link. WhatsApp reads this small page to show the picture, name and price.
const shortLink = id => CONFIG.site + 'p/' + id;
const sharePage = (p, v) => { const t = esc(`${p.name}, ${rs(p.price)}`), d = esc((p.desc || TYPES[p.type] || '').replace(/\s+/g, ' ').slice(0, 150) || 'Order on WhatsApp'), u = shortLink(p.id), i = `${u}.jpg?v=${v}`; return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${t} | Punjab Optical Center</title><meta name="description" content="${d}"><link rel="icon" href="/favicon.ico"><meta property="og:type" content="product"><meta property="og:site_name" content="Punjab Optical Center"><meta property="og:title" content="${t}"><meta property="og:description" content="${d}"><meta property="og:url" content="${u}"><meta property="og:image" content="${i}"><meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image"><script>location.replace('/#/p/${p.id}')</script></head><body><a href="/#/p/${p.id}">${t}</a></body></html>\n`; };
const itemTotal = i => (i.price + (i.lensPrice || 0)) * i.qty;
const orderTotal = o => o.items.reduce((n, i) => n + itemTotal(i), 0) + (o.delivery || 0);
// Eye number: [R sph, R cyl, R axis, R add, L sph, L cyl, L axis, L add, PD]
const rxText = rx => { if (!Array.isArray(rx)) return ''; const eye = (n, o) => { const p = ['SPH', 'CYL', 'Axis', 'Add'].map((l, i) => rx[o + i] ? `${l} ${rx[o + i]}` : '').filter(Boolean); return p.length ? `${n}: ${p.join(', ')}` : ''; }; return [eye('Right', 0), eye('Left', 4), rx[8] ? `PD ${rx[8]}` : ''].filter(Boolean).join(' / '); };
const I = (p, extra = '') => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${p}</svg>`;
const ICON = {
  home: I('<path d="M4 10.5 12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19z"/><path d="M9.5 16.5h5"/>'),
  search: I('<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>'),
  cart: I('<path d="M3 4.5h2.2l2.3 11h10l2-8H6"/><circle cx="9" cy="19.5" r="1.3"/><circle cx="16.5" cy="19.5" r="1.3"/>'),
  person: I('<circle cx="12" cy="8" r="3.7"/><path d="M5 20c.6-3.8 3.3-5.8 7-5.8s6.400 2 7 5.8z"/>'),
  heart: I('<path d="M12 20S4 15 4 9.300A4.300 4.300 0 0 1 12 7a4.300 4.300 0 0 1 8 2.300C20 15 12 20 12 20z"/>'),
  filter: I('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'),
  menu: I('<path d="M4 7h16M4 12h16M4 17h16"/>'), next: I('<path d="m9.500 5.500 6.500 6.500-6.500 6.500"/>'),
  eye: I('<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="3"/>'), copy: I('<path d="M9 9h11v11H9zM5 15H4V4h11v1"/>'), print: I('<path d="M7 9V4h10v5M7 17H4V9h16v8h-3M7 14h10v6H7z"/>'), help: I('<circle cx="12" cy="12" r="8.500"/><path d="M9.500 9.500a2.500 2.500 0 1 1 3.700 2.200c-.8.450-1.200.9-1.200 1.800M12 16.500v.1"/>'),
  back: I('<path d="m14.500 5.500-6.500 6.500 6.500 6.500"/>'),
  share: I('<path d="M12 15V4m0 0L8 8m4-4 4 4M5 13v6h14v-6"/>'),
  plus: I('<path d="M12 5v14M5 12h14"/>'), minus: I('<path d="M5 12h14"/>'), close: I('<path d="m6 6 12 12M18 6 6 18"/>'),
  phone: I('<path d="M6 3.500h3l1.500 4.500-2 1.500c1 2.500 3 4.500 5.500 5.500l1.500-2 4.500 1.500v3c0 1.500-1 2.500-2.500 2.500C10 20 4 14 3.500 6 3.500 4.500 4.500 3.500 6 3.500z"/>'),
  edit: I('<path d="M4 20h4L19 9l-4-4L4 16z"/>'), trash: I('<path d="M5 7h14M10 7V4.500h4V7M7 7l1 13h8l1-13"/>'),
  box: I('<path d="M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8"/>'), horn: I('<path d="M4 10v4h3l9 4.500v-13L7 10zM19 10v4M8 14.500l1 4.500h2l-.700-3.500"/>'),
  shop: I('<path d="M4 9.500 5.500 4h13L20 9.500M4 9.500h16M5.500 9.500V20h13V9.500M10 20v-5.500h4V20"/>'), camera: I('<path d="M4 8h3.500L9 5.500h6L16.500 8H20v11H4z"/><circle cx="12" cy="13" r="3.300"/>'),
  turn: I('<path d="M19 12a7 7 0 1 1-2.500-5.400M17 3v4h-4"/>'),
  wa: '<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true"><path d="M12 2.500a9.400 9.400 0 0 0-8.100 14.200L2.600 21.400l4.800-1.250A9.400 9.400 0 1 0 12 2.500zm0 17.100c-1.400 0-2.800-.4-4-1.100l-.300-.2-2.800.75.750-2.750-.2-.3A7.700 7.700 0 1 1 12 19.600zm4.300-5.800c-.25-.1-1.400-.7-1.600-.8-.2-.1-.4-.1-.55.1-.15.25-.6.8-.75.950-.15.150-.3.200-.5.050-.25-.1-1-.35-1.900-1.150-.7-.6-1.150-1.400-1.300-1.600-.15-.25 0-.35.1-.5l.35-.4c.1-.150.150-.250.25-.4.050-.150 0-.3 0-.4l-.75-1.800c-.2-.450-.4-.4-.55-.4h-.45c-.15 0-.4.050-.65.300-.2.250-.85.850-.85 2s.85 2.300 1 2.450c.1.150 1.650 2.550 4 3.550 1.500.6 2.050.65 2.800.55.45-.050 1.400-.55 1.600-1.100.2-.55.2-1 .150-1.100-.050-.1-.2-.150-.45-.3z"/></svg>'
};
