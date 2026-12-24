// Try it on: finds the face on the customer's own device and draws the frame over it.
// The camera picture never leaves the phone. Version 0.10.21 is used on purpose: newer ones report usage to Google.
const LIB = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21';
const MODEL = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
let marker, tris, mode = '', stream, raf = 0, d, gl, G = {}, pts = null, item, list, still = null, iris = 0, lost = 0, adj = { size: 1, up: 0 }, turn = 0;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.hypot(...a), norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

async function load() {
  if (marker) return;
  const v = await import(LIB + '/vision_bundle.mjs'), files = await v.FilesetResolver.forVisionTasks(LIB + '/wasm');
  const make = delegate => v.FaceLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: MODEL, delegate }, runningMode: 'VIDEO', numFaces: 1 });
  try { marker = await make('GPU'); } catch { marker = await make('CPU'); }
  mode = 'VIDEO'; const e = v.FaceLandmarker.FACE_LANDMARKS_TESSELATION; tris = []; for (let i = 0; i + 2 < e.length; i += 3) tris.push(e[i].start, e[i + 1].start, e[i + 2].start);
}
/* ---------- Drawing ---------- */
function setup(c) {
  gl = c.getContext('webgl', { alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: true }); if (!gl) throw Error('webgl');
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; }, p = gl.createProgram();
  gl.attachShader(p, sh(gl.VERTEX_SHADER, 'attribute vec3 p;attribute vec2 t;uniform vec2 r;varying vec2 v;void main(){v=t;gl_Position=vec4(p.x/r.x*2.-1.,1.-p.y/r.y*2.,clamp(p.z/r.x/2.,-1.,1.),1.);}'));
  gl.attachShader(p, sh(gl.FRAGMENT_SHADER, 'precision mediump float;varying vec2 v;uniform sampler2D s;uniform vec4 c;uniform float m;void main(){gl_FragColor=m>.5?texture2D(s,v):c*(1.-smoothstep(.72,1.,v.x))*(.82+.18*smoothstep(0.,.5,v.y));}'));
  gl.linkProgram(p); gl.useProgram(p); G = { buf: gl.createBuffer(), r: gl.getUniformLocation(p, 'r'), c: gl.getUniformLocation(p, 'c'), m: gl.getUniformLocation(p, 'm'), tex: gl.createTexture() };
  gl.bindBuffer(gl.ARRAY_BUFFER, G.buf); for (const [n, s, o] of [['p', 3, 0], ['t', 2, 12]]) { const l = gl.getAttribLocation(p, n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, s, gl.FLOAT, false, 20, o); }
  gl.bindTexture(gl.TEXTURE_2D, G.tex); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthFunc(gl.LEQUAL);
}
const tri = a => { gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(a), gl.DYNAMIC_DRAW); gl.drawArrays(gl.TRIANGLES, 0, a.length / 5); };
const quad = (a, b, c, e, u0, u1, v0 = 0, v1 = 1) => [...a, u0, v0, ...b, u1, v0, ...c, u0, v1, ...c, u0, v1, ...b, u1, v0, ...e, u1, v1];
async function wear(p) {
  item = p; const t = ++turn, im = new Image(); im.crossOrigin = 'anonymous'; im.src = p.tryon.img; await im.decode(); if (t !== turn || !gl) return;
  const c = document.createElement('canvas'), k = Math.min(1, 1024 / im.width); c.width = im.width * k; c.height = im.height * k; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, c.width, c.height);
  // colour of the frame at its outer edge, used for the arms; and how high the arms join
  const w = c.width, h = c.height, D = g.getImageData(0, 0, Math.ceil(w * .035), h).data, col = [0, 0, 0]; let n = 0, top = h, bot = 0;
  for (let i = 3; i < D.length; i += 4) if (D[i] > 200) { col[0] += D[i - 3]; col[1] += D[i - 2]; col[2] += D[i - 1]; n++; const y = Math.floor(i / 4 / Math.ceil(w * .035)); top = Math.min(top, y); bot = Math.max(bot, y); }
  G.col = n ? col.map(x => x / n / 255 * .92) : [.1, .1, .1]; G.arm = n ? Math.min(.35, (top + (bot - top) * .4) / h) : .2; G.thick = n ? Math.min(.055, Math.max(.018, (bot - top) / w * .5)) : .03; G.ar = h / w;
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.bindTexture(gl.TEXTURE_2D, G.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); G.ready = true;
  G.mm = (() => { const m = String(p.specs?.size || '').match(/(\d{2})\D+(\d{2})/); return m && +m[1] > 35 && +m[1] < 70 ? +m[1] * 2 + +m[2] + 9 : 0; })();
  $('.try h2', d).textContent = p.name; $('.tprice', d).textContent = rs(p.price); $$('[data-w]', d).forEach(b => { const on = b.dataset.w === p.id; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  if (still) draw(still.width, still.height);
}
function track(l, W, H) {
  const q = l.map(p => [p.x * W, p.y * H, p.z * W]); if (!pts || still) { pts = q; return; }
  const f = len(sub(q[356], q[127])) * .02; pts = pts.map((o, i) => { const m = sub(q[i], o), a = Math.min(1, .3 + len(m) / f * .7); return add(o, m, a); });
}
function draw(W, H) {
  const c = gl.canvas; if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  gl.viewport(0, 0, W, H); gl.uniform2f(G.r, W, H); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); if (!pts || !G.ready) return;
  const P = pts, r = norm(sub(P[356], P[127])), y = sub(P[152], P[10]), dn = norm(add(y, r, -dot(y, r))), back = (n => n[2] < 0 ? n.map(v => -v) : n)(norm(cross(r, dn))), face = len(sub(P[356], P[127]));
  // The iris is about 11.7 mm wide in everyone, so it tells us the real scale
  if (P.length > 476 && Math.abs(r[2]) < .22) { const i = (len(sub(P[469], P[471])) + len(sub(P[474], P[476]))) / 2 / face; iris = iris ? iris + (i - iris) * .05 : i; }
  let w = face * .98; if (G.mm && iris) w = Math.min(face * 1.14, Math.max(face * .84, G.mm / 11.7 * iris * face)); w *= adj.size; const h = w * G.ar;
  const eyes = [33, 133, 362, 263].reduce((s, i) => add(s, P[i], .25), [0, 0, 0]), C = add(P[168], dn, dot(sub(eyes, P[168]), dn) + h * .07 - adj.up * face);
  const at = (u, v) => add(add(add(C, r, u * w), dn, v * h), back, u * u * w * .3);
  // 1. The face, invisible, so it hides the arms behind it
  gl.enable(gl.DEPTH_TEST); gl.colorMask(false, false, false, false); gl.uniform1f(G.m, 0); const F = []; for (const i of tris) F.push(...add(P[i], back, face * .07), 0, 0); tri(F);
  // 2. The arms
  gl.colorMask(true, true, true, true); gl.depthMask(false); gl.uniform4f(G.c, ...G.col, 1); const th = w * G.thick;
  for (const s of [-1, 1]) { const a = at(s * .488, G.arm - .5), e = add(add(add(a, back, face * .8), dn, face * .03), r, s * face * .075); const o = [], N = 6; for (let i = 0; i < N; i++) { const u = i / N, v = (i + 1) / N, A = add(a, sub(e, a), u), B = add(a, sub(e, a), v), k = th * (1 - .35 * u) / 2, j = th * (1 - .35 * v) / 2; o.push(...quad(add(A, dn, -k), add(B, dn, -j), add(A, dn, k), add(B, dn, j), u, v)); } tri(o); }
  // 3. The front, slightly curved
  gl.disable(gl.DEPTH_TEST); gl.uniform1f(G.m, 1); const O = [], N = 24; for (let i = 0; i < N; i++) { const u = i / N, v = (i + 1) / N; O.push(...quad(at(u - .5, -.5), at(v - .5, -.5), at(u - .5, .5), at(v - .5, .5), u, v)); } tri(O);
}
/* ---------- Camera and photo ---------- */
const say = t => { const h = $('.thint', d); h.textContent = t; h.hidden = !t; };
const view1 = n => { d.dataset.view = n; };
function stop() { cancelAnimationFrame(raf); stream?.getTracks().forEach(t => t.stop()); stream = null; const v = $('video', d); if (v) v.srcObject = null; }
function fail(t) { stop(); view1('start'); $('.terr', d).textContent = t; }
async function camera() {
  $('.terr', d).textContent = ''; view1('load'); still = null; pts = null; iris = 0;
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(Error(), { name: 'None' });
    stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 720 } } });
  } catch (e) { return fail(e.name === 'NotAllowedError' ? 'The camera is blocked. Allow it for this website in your browser settings, or use a photo.' : e.name === 'NotReadableError' ? 'Another app is using the camera. Close it and try again, or use a photo.' : 'The camera did not open here. Open this page in Chrome or Safari, or use a photo.'); }
  if (!d.open) return stop();
  const v = $('video', d); v.srcObject = stream; await v.play().catch(() => {});
  try { await load(); if (mode !== 'VIDEO') { await marker.setOptions({ runningMode: 'VIDEO' }); mode = 'VIDEO'; } } catch (e) { console.error(e); return fail('This could not load. Check your internet and try again.'); }
  if (!d.open || !stream) return stop();
  view1('live'); lost = 0; let last = -1; const loop = () => { if (!stream) return; raf = requestAnimationFrame(loop); if (v.readyState < 2 || v.currentTime === last) return; last = v.currentTime; const l = marker.detectForVideo(v, performance.now()).faceLandmarks[0]; if (l) { track(l, v.videoWidth, v.videoHeight); lost = 0; } else if (++lost > 8) pts = null; say(pts ? '' : 'Look straight at the camera'); draw(v.videoWidth, v.videoHeight); }; loop();
}
async function photo(file) {
  if (!file) return; $('.terr', d).textContent = ''; stop(); view1('load');
  let b; try { b = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { return fail('This photo did not open. Try another one.'); }
  const k = Math.min(1, 1280 / Math.max(b.width, b.height)), c = $('.tstill', d); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); c.getContext('2d').drawImage(b, 0, 0, c.width, c.height);
  try { await load(); if (mode !== 'IMAGE') { await marker.setOptions({ runningMode: 'IMAGE' }); mode = 'IMAGE'; } } catch (e) { console.error(e); return fail('This could not load. Check your internet and try again.'); }
  if (!d.open) return; const l = marker.detect(c).faceLandmarks[0]; if (!l) return fail('No face was found in this photo. Use one where you look at the camera.');
  still = c; pts = null; iris = 0; track(l, c.width, c.height); view1('photo'); say(''); draw(c.width, c.height);
}
async function snap() {
  const base = still || $('video', d), W = still ? still.width : base.videoWidth, H = still ? still.height : base.videoHeight, box = $('.tstage', d).getBoundingClientRect(), k = still ? 1 : Math.min(W / box.width, H / box.height), w = still ? W : Math.round(box.width * k), h = still ? H : Math.round(box.height * k), c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.save(); if (!still) { g.translate(w, 0); g.scale(-1, 1); } for (const x of [base, gl.canvas]) g.drawImage(x, (W - w) / 2, (H - h) / 2, w, h, 0, 0, w, h); g.restore();
  const s = w / 26; g.font = `700 ${s}px Instrument, sans-serif`; g.fillStyle = '#fff'; g.shadowColor = '#000a'; g.shadowBlur = s / 2; g.fillText('punjabopticalcenter.com', s, h - s);
  const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .9)), f = new File([b], 'punjab-optical-try-on.jpg', { type: 'image/jpeg' });
  try { if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [f] })) return await navigator.share({ files: [f] }); } catch (e) { if (e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); toast('Picture saved');
}
export function open(id) {
  list = S.products.filter(p => p.tryon?.img && !p.soldOut); const p = list.find(x => x.id === id) || list[0]; if (!p) return;
  if (!d) { d = document.createElement('dialog'); d.id = 'try'; document.body.append(d); d.addEventListener('close', () => { stop(); still = null; pts = null; gl?.getExtension('WEBGL_lose_context')?.loseContext(); gl = null; G = {}; d.innerHTML = ''; document.body.append($('#toast')); }); }
  adj = { size: 1, up: 0 }; d.dataset.view = 'start';
  d.innerHTML = `<div class="try"><header><button class="round" data-x aria-label="Close">${ICON.close}</button><div><h2></h2><p class="tprice"></p></div></header>
  <div class="tstage"><video playsinline muted></video><canvas class="tstill"></canvas><canvas class="tgl"></canvas><p class="thint" role="status" hidden></p>
    <div class="tadj" role="group" aria-label="Adjust"><button data-a="size,.03" aria-label="Bigger">${ICON.plus}</button><button data-a="size,-.03" aria-label="Smaller">${ICON.minus}</button><button data-a="up,.012" aria-label="Move up"><i class="up"></i></button><button data-a="up,-.012" aria-label="Move down"><i></i></button></div>
    <div class="tstart"><h3>See it on your face</h3><p>Your camera picture stays on your phone. We cannot see it and we do not save it.</p><p class="terr" role="alert"></p><button class="pill white big" data-cam>${ICON.camera} Open camera</button><label class="pill ghost big">Use a photo<input type="file" accept="image/*"></label></div>
    <div class="tload"><i></i><p>Getting ready. The first time takes a little longer.</p></div></div>
  <footer><div class="tlist">${list.map(x => `<button data-w="${esc(x.id)}" aria-label="${esc(x.name)}"><img src="${esc(x.tryon.img)}" alt=""></button>`).join('')}</div>
  <div class="tact"><button class="pill line" data-snap>Take a picture</button><button class="pill teal" data-cart>Add to cart</button></div><p class="hint">This shows the style. The real size can be a little different.</p></footer></div>`;
  d.showModal(); d.append($('#toast'));
  try { setup($('.tgl', d)); } catch { return fail('This phone cannot show the try-on. Please visit the shop to try it.'); }
  wear(p).catch(() => fail('This frame did not load. Try another one.'));
  $('[data-x]', d).onclick = () => d.close(); $('[data-cam]', d).onclick = camera; $('input[type=file]', d).onchange = e => photo(e.target.files[0]); $('[data-snap]', d).onclick = snap;
  $('[data-cart]', d).onclick = () => { addCart(item.id, 1, item.colors?.[0] || ''); toast('Added to cart'); };
  $$('[data-w]', d).forEach(b => b.onclick = () => wear(list.find(x => x.id === b.dataset.w)).catch(() => toast('This frame did not load')));
  $$('[data-a]', d).forEach(b => b.onclick = () => { const [k, v] = b.dataset.a.split(','); adj[k] = Math.min(k === 'size' ? 1.3 : .15, Math.max(k === 'size' ? .75 : -.15, adj[k] + +v)); if (still) draw(still.width, still.height); });
}
export const shut = () => d?.open && d.close();
