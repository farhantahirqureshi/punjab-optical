// Shared by the website and the admin panel
const CONFIG = {
  owner: 'farhantahirqureshi',                 // GitHub account name
  repo: 'punjab-optical',              // public: the website
  ordersRepo: 'punjab-optical-orders', // private: customer orders
  site: 'https://punjabopticalcenter.com/'
};
const TYPES = { glasses: 'Glasses', sunglasses: 'Sunglasses', lenses: 'Lenses', watches: 'Watches' };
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
const packOrder = o => b64(new TextEncoder().encode(JSON.stringify([1, o.id, o.at, o.name, o.phone, o.city, o.address, o.note, o.pickup ? 1 : 0, o.items.map(i => [i.id, i.name, i.color || '', i.qty, i.price, i.rx ? 1 : 0])]))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unpackOrder = s => {
  try {
    const a = JSON.parse(new TextDecoder().decode(unb64(s.replace(/-/g, '+').replace(/_/g, '/'))));
    if (a[0] !== 1 || !/^PO-[\w-]{4,24}$/.test(a[1]) || !Array.isArray(a[9]) || !a[9].length) return null;
    const t = (v, n) => String(v ?? '').slice(0, n);
    return { id: a[1], at: Number(a[2]) || Date.now(), name: t(a[3], 80), phone: t(a[4], 20), city: t(a[5], 60), address: t(a[6], 300), note: t(a[7], 400), pickup: !!a[8],
      items: a[9].slice(0, 40).map(i => ({ id: t(i[0], 30), name: t(i[1], 120), color: t(i[2], 30), qty: Math.min(99, Math.max(1, Number(i[3]) || 1)), price: Math.max(0, Number(i[4]) || 0), rx: !!i[5] })) };
  } catch { return null; }
};
const orderTotal = o => o.items.reduce((n, i) => n + i.price * i.qty, 0);
const I = (p, extra = '') => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${p}</svg>`;
const ICON = {
  home: I('<path d="M4 10.5 12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19z"/><path d="M9.5 16.5h5"/>'),
  search: I('<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>'),
  cart: I('<path d="M3 4.5h2.2l2.3 11h10l2-8H6"/><circle cx="9" cy="19.5" r="1.3"/><circle cx="16.5" cy="19.5" r="1.3"/>'),
  person: I('<circle cx="12" cy="8" r="3.7"/><path d="M5 20c.6-3.8 3.3-5.8 7-5.8s6.400 2 7 5.8z"/>'),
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
