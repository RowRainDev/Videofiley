// Önizleme: her şeyi tek tuvale çizer. Saat bizde, video ve sesler ona uydurulur.
'use strict';

const MEDYA = {};           // yol -> {id, url, sure, en, boy, ses}
const ogeler = new Map();   // uid -> {el, kazanc, url}
let sesBaglami = null, onizSessiz = false;

const tuvalEl = document.getElementById('tuval');
const cz = tuvalEl.getContext('2d');

function oge(uid, yol, tur) {
  const m = MEDYA[yol];
  if (!m) return null;
  let o = ogeler.get(uid);
  if (o && o.url === m.url) return o;
  if (o) birakOge(uid);
  const el = tur === 'foto' ? new Image() : document.createElement(tur === 'ses' ? 'audio' : 'video');
  el.src = m.url;
  o = { el, url: m.url, kazanc: null };
  if (tur !== 'foto') {
    el.preload = 'auto';
    el.playsInline = true;
    sesBaglami ??= new AudioContext();
    o.kazanc = sesBaglami.createGain();
    o.kazanc.gain.value = 0;
    const [bas, tiz] = ['lowshelf', 'highshelf'].map((type, i) => { const b = sesBaglami.createBiquadFilter(); b.type = type; b.frequency.value = i ? 4000 : 150; return b; });
    const pan = new StereoPannerNode(sesBaglami, { channelCount: 2, channelCountMode: 'explicit' });
    o.ton = { bas, tiz, pan };
    sesBaglami.createMediaElementSource(el).connect(bas).connect(tiz).connect(pan).connect(o.kazanc).connect(sesBaglami.destination);
  }
  ogeler.set(uid, o);
  return o;
}

function birakOge(uid) {
  const o = ogeler.get(uid);
  if (!o) return;
  if (o.el.pause) { o.el.pause(); o.el.removeAttribute('src'); o.el.load(); o.kazanc.disconnect(); }
  ogeler.delete(uid);
}

function esle(o, hedef, hiz, ses, oynuyor, x) {
  const v = o.el;
  if (!v.pause) return;
  if (x) for (const [p, d] of [[o.ton.bas.gain, x.bas_ || 0], [o.ton.tiz.gain, x.tiz || 0], [o.ton.pan.pan, x.denge || 0]]) if (p.value !== d) p.value = d;
  if (v.playbackRate !== hiz) v.playbackRate = hiz;
  const kayma = Math.abs(v.currentTime - hedef);
  if (!v.seeking && kayma > (oynuyor ? 0.25 * Math.max(1, hiz) : 0.02)) v.currentTime = hedef;
  o.kazanc.gain.value = oynuyor && !onizSessiz ? ses : 0;
  if (oynuyor && v.paused && !v.ended) v.play().catch(() => {});
  if (!oynuyor && !v.paused) v.pause();
}

const solma = (t, d, gir, cik) => sinirla(Math.min(gir ? t / gir : 1, cik ? (d - t) / cik : 1), 0, 1);

/* Anahtar: seçilen perde rengini ekran kartında siler. FFmpeg'in chromakey + despill hesabının aynısı. */
let anahtarGl = null, buyutme = 1, damla = null;   // damla: rengi tuvalden seçilen parça
function anahtarKur() {
  const c = document.createElement('canvas'), gl = c.getContext('webgl');
  if (!gl) return { yok: true };
  const golgeci = (tur, kod) => { const x = gl.createShader(tur); gl.shaderSource(x, kod); gl.compileShader(x); return x; };
  const pr = gl.createProgram();
  gl.attachShader(pr, golgeci(gl.VERTEX_SHADER, 'attribute vec2 a;varying vec2 p;void main(){p=vec2(a.x+1.,1.-a.y)*.5;gl_Position=vec4(a,0.,1.);}'));
  gl.attachShader(pr, golgeci(gl.FRAGMENT_SHADER, `precision highp float;varying vec2 p;uniform sampler2D s;uniform vec2 adim,uv;uniform vec4 ayar;
    void main(){
      float t=0.;
      for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec3 c=texture2D(s,p+vec2(float(x),float(y))*adim).rgb;
        t+=length(vec2(dot(c,vec3(-.1482,-.291,.4392)),dot(c,vec3(.4392,-.3678,-.0714)))-uv)/1.41421356;}
      float a=clamp((t/9.-ayar.x)/ayar.y,0.,1.);
      vec3 c=texture2D(s,p).rgb;
      if(ayar.w>.5)c.b-=ayar.z*max(c.b-(c.r+c.g)*.5,0.);else if(ayar.w>-.5)c.g-=ayar.z*max(c.g-(c.r+c.b)*.5,0.);
      gl_FragColor=vec4(c*a,a);}`));
  gl.linkProgram(pr); gl.useProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return { yok: true };
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'a');
  gl.vertexAttribPointer(gl.getAttribLocation(pr, 'a'), 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [a, b] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
  const yer = {};
  for (const a of ['adim', 'uv', 'ayar']) yer[a] = gl.getUniformLocation(pr, a);
  c.addEventListener('webglcontextlost', () => { anahtarGl = null; });
  return { c, gl, yer, son: null };
}
function anahtarla(el, k, g, y) {   // perdesi silinmiş kare; ekran kartı yoksa görüntü olduğu gibi kalır
  if (!k.yesil || damla === k.uid) return el;
  anahtarGl ??= anahtarKur();
  const G = anahtarGl;
  if (G.yok) return el;
  const a = anahtarAyar(k), { gl, c, yer } = G;
  g = Math.max(2, Math.round(g)); y = Math.max(2, Math.round(y));
  if (c.width !== g || c.height !== y) { c.width = g; c.height = y; gl.viewport(0, 0, g, y); }
  if (el.pause || G.son !== el) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, el);   // fotoğraf bir kez yüklenir
  G.son = el;
  gl.uniform2f(yer.adim, 1 / (g * buyutme), 1 / (y * buyutme));
  gl.uniform2f(yer.uv, (a.u - 128) / 255, (a.v - 128) / 255);
  gl.uniform4f(yer.ayar, a.sinir, a.gecis, a.dok, a.tur);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  return c;
}
// perde rengini karenin kenarlarından bulur; yeşil ya da mavi yoksa null
function perdeRengi(el) {
  if (!(el?.videoWidth || el?.naturalWidth)) return null;
  const c = document.createElement('canvas'), W = 64, H = 36;
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.drawImage(el, 0, 0, W, H);
  const d = g.getImageData(0, 0, W, H).data, l = [[], []];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (y > 5 && x > 5 && x < W - 6) continue;
    const i = (y * W + x) * 4, [r, ye, m] = [d[i], d[i + 1], d[i + 2]], t = ye > m ? 0 : 1;
    if ((t ? m - Math.max(r, ye) : ye - Math.max(r, m)) > 25) l[t].push([r, ye, m]);
  }
  const s = l[0].length >= l[1].length ? l[0] : l[1];
  if (s.length < 40) return null;
  return '#' + [0, 1, 2].map(i => s.map(p => p[i]).sort((a, b) => a - b)[s.length >> 1].toString(16).padStart(2, '0')).join('');
}

/* Klibi verilen bağlama tam kare olarak çizer (arka plan, renk, dönüş, solma). */
const egriSuzgecleri = new Set();
function egriSuzgeci(k) {   // renk tekeri ve eğri: tek SVG süzgeci
  const tk = tekerKat(k), eg = egriVar(k);
  if (!tk && !eg) return '';
  const t = eg ? egriTablo(k).map(v => v.toFixed(3)) : [], m = tk ? tk.map(v => v.toFixed(3)) : [];
  const id = 'r' + [...m, 'x', ...t].join('_').replace(/\./g, '');
  if (!egriSuzgecleri.has(id)) {
    const kap = document.getElementById('suzgecler');
    if (egriSuzgecleri.size > 200) { egriSuzgecleri.clear(); kap.textContent = ''; }   // sürüklerken birikmesin
    egriSuzgecleri.add(id);
    kap.insertAdjacentHTML('beforeend', `<filter id="${id}" color-interpolation-filters="sRGB">`
      + (tk ? `<feColorMatrix values="${m[0]} 0 0 0 0 0 ${m[1]} 0 0 0 0 0 ${m[2]} 0 0 0 0 0 1 0"/>` : '')
      + (eg ? `<feComponentTransfer>${['R', 'G', 'B'].map(c => `<feFunc${c} type="table" tableValues="${t.join(' ')}"/>`).join('')}</feComponentTransfer>` : '')
      + '</filter>');
  }
  return ` url(#${id})`;
}
const renkCss = (k, H) => `brightness(${k.parlaklik}) contrast(${k.kontrast}) saturate(${k.doygunluk}) hue-rotate(${k.ton}deg) grayscale(${k.gri}) sepia(${k.sepya})${egriSuzgeci(k)} blur(${k.bulanik * H / 1000}px)`;
function klipCiz(c, P, k, el, W, H, q = 0) {
  c.clearRect(0, 0, W, H);
  if (!altVar(P)) { c.fillStyle = '#000'; c.fillRect(0, 0, W, H); }   // altta satır varsa boş yer saydam kalır
  const en = el.videoWidth || el.naturalWidth, boy = el.videoHeight || el.naturalHeight;
  if (!en) return;
  if (P.dolgu === 'bulanik' && !k.yesil) {
    const o = Math.max(W / en, H / boy);
    c.filter = `blur(${H / 40}px)`;
    c.drawImage(el, (W - en * o) / 2, (H - boy * o) / 2, en * o, boy * o);
  }
  const y = yerlesim(k, en, boy, W, H);
  c.save();
  const [hs, hx, hy] = hareketDurumu(k, hizla(k.hhiz, sinirla(q, 0, 1)));
  const mx = y.x + y.g / 2, my = y.t + y.y / 2;
  c.translate(mx + hx * y.g, my + hy * y.y);
  c.scale(hs, hs);
  c.translate(-mx, -my);
  if (damla !== k.uid) c.filter = renkCss(k, H);
  c.translate(y.x + y.g / 2, y.t + y.y / 2);
  if (k.aynala) c.scale(-1, 1);
  c.rotate(k.dondur * Math.PI / 180);
  const [dw, dh] = k.dondur % 180 ? [y.y, y.g] : [y.g, y.y];
  c.drawImage(anahtarla(el, k, dw, dh), -dw / 2, -dh / 2, dw, dh);
  c.restore();
  c.filter = 'none';
}

const araTuvaller = [document.createElement('canvas'), document.createElement('canvas')];
function araKare(n, P, k, el, W, H, t) {
  const t2 = araTuvaller[n];
  if (t2.width !== W || t2.height !== H) { t2.width = W; t2.height = H; }
  const c = t2.getContext('2d');
  klipCiz(c, P, k, el, W, H, t / sureK(k));
  const a = solma(t, sureK(k), k.gir, k.cik);
  if (a < 1) { c.globalCompositeOperation = altVar(P) ? 'destination-out' : 'source-atop'; c.fillStyle = `rgba(0,0,0,${1 - a})`; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'source-over'; }
  return t2;
}

const maske = document.createElement('canvas');
const basamak = x => { x = sinirla(x, 0, 1); return x * x * (3 - 2 * x); };
// B'yi yumuşak kenarlı maskeyle A'nın üstüne çizer; alfa(u): merkezden uzaklığa (0..1) göre saydamlık
function yumusakCiz(cz, B, W, H, tur, alfa) {
  if (maske.width !== W || maske.height !== H) { maske.width = W; maske.height = H; }
  const m = maske.getContext('2d');
  m.globalCompositeOperation = 'copy';
  m.drawImage(B, 0, 0);
  m.globalCompositeOperation = 'destination-in';
  const g = tur === 'daire' ? m.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.hypot(W, H) / 2)
    : tur === 'dikey' ? m.createLinearGradient(0, 0, 0, H) : m.createLinearGradient(0, 0, W, 0);
  for (let i = 0; i <= 40; i++) g.addColorStop(i / 40, `rgba(0,0,0,${alfa(tur === 'daire' ? i / 40 : Math.abs(i / 20 - 1)).toFixed(3)})`);
  m.fillStyle = g;
  m.fillRect(0, 0, W, H);
  cz.drawImage(maske, 0, 0);
}

// xfade geçişlerinin tuvaldeki karşılığı, q: 0..1
function gecisCiz(cz, tur, A, B, q, W, H, saydam = false) {
  cz.save();
  if (saydam && tur === 'fade') {
    cz.globalCompositeOperation = 'lighter';
    cz.globalAlpha = 1 - q; cz.drawImage(A, 0, 0);
    cz.globalAlpha = q; cz.drawImage(B, 0, 0);
    return cz.restore();
  }
  cz.drawImage(A, 0, 0);
  cz.fillStyle = '#000';
  const parca = (x, y, g, h) => { if (g >= 1 && h >= 1) { if (saydam) cz.clearRect(x, y, g, h); cz.drawImage(B, x, y, g, h, x, y, g, h); } };
  const kay = (dx, dy) => { if (saydam) cz.clearRect(0, 0, W, H); else cz.fillRect(0, 0, W, H); cz.drawImage(A, dx * q * W, dy * q * H); cz.drawImage(B, dx * (q - 1) * W, dy * (q - 1) * H); };
  if (tur === 'fade') { cz.globalAlpha = q; cz.drawImage(B, 0, 0); }
  else if (tur === 'fadeblack' || tur === 'fadewhite') {
    cz.fillStyle = tur === 'fadeblack' ? '#000' : '#fff';
    // FFmpeg formülü: iki görüntünün ağırlığı, kalanı düz renk
    const P = 1 - q, a = P * basamak((P - 0.8) / 0.2), b = q * (1 - basamak((P - 0.2) / 0.8));
    cz.fillRect(0, 0, W, H);
    cz.globalAlpha = b < 1 ? a / (1 - b) : 0; cz.drawImage(A, 0, 0);
    cz.globalAlpha = b; cz.drawImage(B, 0, 0);
  } else if (tur === 'wipeleft') parca(W * (1 - q), 0, W * q, H);
  else if (tur === 'wiperight') parca(0, 0, W * q, H);
  else if (tur === 'wipeup') parca(0, H * (1 - q), W, H * q);
  else if (tur === 'wipedown') parca(0, 0, W, H * q);
  else if (tur === 'slideleft') kay(-1, 0);
  else if (tur === 'slideright') kay(1, 0);
  else if (tur === 'slideup') kay(0, -1);
  else if (tur === 'slidedown') kay(0, 1);
  else if (tur === 'coverleft') cz.drawImage(B, (1 - q) * W, 0);
  else if (tur === 'coverright') cz.drawImage(B, (q - 1) * W, 0);
  else if (tur === 'revealleft') { cz.drawImage(B, 0, 0); cz.drawImage(A, -q * W, 0); }
  else if (tur === 'revealright') { cz.drawImage(B, 0, 0); cz.drawImage(A, q * W, 0); }
  else if (tur === 'horzopen') yumusakCiz(cz, B, W, H, 'dikey', u => basamak(2 * q - u));
  else if (tur === 'vertopen') yumusakCiz(cz, B, W, H, 'yatay', u => basamak(2 * q - u));
  else if (tur === 'squeezeh') { cz.drawImage(B, 0, 0); if (q < 1) cz.drawImage(A, 0, H * q / 2, W, H * (1 - q)); }
  else if (tur === 'squeezev') { cz.drawImage(B, 0, 0); if (q < 1) cz.drawImage(A, W * q / 2, 0, W * (1 - q), H); }
  else if (tur === 'circleopen') yumusakCiz(cz, B, W, H, 'daire', u => 1 - basamak(u + (0.5 - q) * 3));
  else if (tur === 'circleclose') yumusakCiz(cz, B, W, H, 'daire', u => basamak(u + (q - 0.5) * 3));
  cz.restore();
}

/* Yazı katmanı: önizlemede ve çıktı resminde aynı kod çalışır. */
const yaziFont = (o, boy) => `${o.italik ? 'italic ' : ''}${o.kalin === false ? 400 : 700} ${boy}px "${o.font}", "Segoe UI Emoji", sans-serif`;
const yaziMetni = o => o.buyukHarf ? o.yazi.toLocaleUpperCase('tr') : o.yazi;

const bolucu = new Intl.Segmenter('tr');
const harfler = s => [...bolucu.segment(s)].map(x => x.segment);   // emoji ve birleşik harfler bölünmez
const kelimeler = s => s.split(/(?<= )/);
const rast = (i, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const saydamRenk = (r, a) => r.slice(0, 7) + Math.round(sinirla(a, 0, 1) * 255).toString(16).padStart(2, '0');

function yaziOlcu(c, o, W, H, ek = 0) {
  const boy = o.boyut * H, s = yaziMetni(o).split('\n');
  c.save();
  c.font = yaziFont(o, boy);
  c.letterSpacing = `${((o.aralik || 0) + ek) * boy}px`;
  const g = Math.max(1, ...s.map(q => c.measureText(q).width));
  c.restore();
  return { boy, g, y: s.length * boy * (o.satir ?? 1.2) };
}

/* etkiler: [{birim: 'satir'|'kelime'|'harf', f(i, n)}]; f her birim için {a, dx, dy, s, r, b, renk} döndürür */
function yaziCiz(c, o, W, H, ayar = {}) {
  const { metin, etkiler = [], ek = 0 } = ayar;
  const { boy, g: enGenis } = yaziOlcu(c, o, W, H, ek);
  c.save();
  c.globalAlpha *= o.saydam ?? 1;
  c.translate(o.x * W, o.y * H);
  c.rotate((o.aci || 0) * Math.PI / 180);
  c.font = yaziFont(o, boy);
  c.letterSpacing = `${((o.aralik || 0) + ek) * boy}px`;
  c.textAlign = 'left';
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  const tam = yaziMetni(o).split('\n'), gorunen = (metin ?? yaziMetni(o)).split('\n'), sy = boy * (o.satir ?? 1.2);
  const harfli = !!o.kavis || etkiler.some(e => e.birim === 'harf'), kelimeli = harfli || etkiler.some(e => e.birim === 'kelime');
  const toplam = { satir: tam.length, kelime: 0, harf: 0 }, no = { satir: 0, kelime: 0, harf: 0 };
  if (kelimeli) for (const s of tam) { toplam.kelime += kelimeler(s).length; toplam.harf += harfler(s).length; }
  // kavis: harfler bir çember yayına dizilir
  const R = o.kavis ? enGenis / (o.kavis * Math.PI * 1.9) : 0, sarkma = R ? R * (1 - Math.cos(enGenis / 2 / R)) / 2 : 0;
  const parcalar = [];
  tam.forEach((ts, i) => {
    const s = gorunen[i] ?? '', g = c.measureText(ts).width;
    const x = o.hiza === 'sol' ? -enGenis / 2 : o.hiza === 'sag' ? enGenis / 2 - g : -g / 2, y = (i - (tam.length - 1) / 2) * sy;
    if (o.zemin && s && !R) {
      c.fillStyle = o.zeminSaydam === undefined ? o.zeminRenk || '#000000a6' : saydamRenk(o.zeminRenk || '#000000', o.zeminSaydam);
      c.beginPath(); c.roundRect(x - boy * 0.25, y - sy / 2, c.measureText(s).width + boy * 0.5, sy, boy * (o.zeminYuvar ?? 0.18)); c.fill();
    }
    let once = '';
    no.satir = i;
    for (const k of kelimeli ? kelimeler(s) : [s]) {
      for (const p of harfli ? harfler(k) : [k]) {
        const px = x + c.measureText(once).width, e = { a: 1, dx: 0, dy: 0, s: 1, r: 0, b: 0, renk: '' };
        once += p;
        for (const { birim, f } of etkiler) {
          const q = f(no[birim], toplam[birim]);
          e.a *= q.a ?? 1; e.s *= q.s ?? 1; e.dx += q.dx || 0; e.dy += q.dy || 0; e.r += q.r || 0; e.b += q.b || 0; e.renk ||= q.renk || '';
        }
        no.harf++;
        if (e.a > 0 && p.trim()) parcalar.push({ p, e, y, g: c.measureText(p).width, u: px + c.measureText(p).width / 2 });
      }
      no.kelime++;
    }
  });

  const cizgi = (q, renk, kalin, dx = 0, dy = 0) => { c.strokeStyle = renk; c.lineWidth = boy * kalin; c.strokeText(q.p, -q.g / 2 + dx, dy); };
  const yaz = (q, renk, dx = 0, dy = 0) => {
    c.fillStyle = renk;
    c.fillText(q.p, -q.g / 2 + dx, dy);
    if (o.altcizgi) c.fillRect(-q.g / 2 + dx, dy + boy * 0.42, q.g, boy * 0.07);
  };
  const renkVer = q => {   // düz renk ya da bütün yazıya yayılan geçiş
    if (q.e.renk) return q.e.renk;
    if (!o.renk2Acik) return o.renk;
    const dikey = o.renkYon !== 'yatay', y0 = tam.length * sy / 2;
    const l = dikey ? c.createLinearGradient(0, -y0 + sy * 0.15 - q.y, 0, y0 - sy * 0.15 - q.y) : c.createLinearGradient(-enGenis / 2 - q.u, 0, enGenis / 2 - q.u, 0);
    l.addColorStop(0, o.renk); l.addColorStop(1, o.renk2);
    return l;
  };
  // katlar alttan üste: her kat bütün harflere uygulanır, komşu harfin çizgisi ötekini kapatmaz
  const kontur = o.kontur && !o.icbos, kk = o.konturKalin ?? 0.12, katlar = [];
  if (o.derin) katlar.push(q => {
    const n = Math.min(24, Math.max(2, Math.ceil(o.derin * boy)));
    for (let i = n; i > 0; i--) {
      const m = o.derin * boy * i / n;
      if (kontur) cizgi(q, o.derinRenk || '#7a2cff', kk, m, m);
      yaz(q, o.derinRenk || '#7a2cff', m, m);
      c.shadowColor = 'transparent';   // gölgeyi yalnız en arkadaki verir
    }
  });
  if (kontur && o.kontur2) katlar.push(q => cizgi(q, o.kontur2Renk || '#ffffff', kk + 0.16));
  if (kontur) katlar.push(q => cizgi(q, o.konturRenk || '#000', kk));
  if (o.golge === 'golge' && !katlar.length) katlar.push(q => o.icbos ? cizgi(q, renkVer(q), 0.04) : yaz(q, renkVer(q)));
  katlar.push(q => {
    const r = renkVer(q);
    if (o.golge === 'neon') {
      c.shadowColor = q.e.renk || o.renk; c.shadowBlur = boy * 0.45;
      if (o.icbos) { cizgi(q, r, 0.06); return cizgi(q, '#fff', 0.03); }
      yaz(q, r);
      return yaz(q, '#fff');
    }
    if (o.icbos) cizgi(q, r, 0.04); else yaz(q, r);
  });
  katlar.forEach((kat, no_) => {
    for (const q of parcalar) {
      const e = q.e;
      c.save();
      c.globalAlpha *= sinirla(e.a, 0, 1);
      if (R) { const t = q.u / R; c.translate(R * Math.sin(t), q.y + R * (1 - Math.cos(t)) - sarkma); c.rotate(t); } else c.translate(q.u, q.y);
      c.translate(e.dx * boy, e.dy * boy);
      if (e.r) c.rotate(e.r);
      if (e.s !== 1) c.scale(e.s, e.s);
      if (e.b > 0.3) c.filter = `blur(${e.b.toFixed(1)}px)`;
      if (o.golge === 'golge' && !no_) {
        const u = boy * (o.golgeUzak ?? 0.08), a = (o.golgeAci ?? 90) * Math.PI / 180;
        c.shadowColor = saydamRenk(o.golgeRenk || '#000000', 0.8); c.shadowBlur = boy * (o.golgeYum ?? 0.15);
        c.shadowOffsetX = u * Math.cos(a); c.shadowOffsetY = u * Math.sin(a);
      }
      kat(q);
      c.restore();
    }
  });
  c.restore();
}

const sekme_ = p => { const n = 7.5625, d = 2.75; return p < 1 / d ? n * p * p : p < 2 / d ? n * (p -= 1.5 / d) * p + 0.75 : p < 2.5 / d ? n * (p -= 2.25 / d) * p + 0.9375 : n * (p -= 2.625 / d) * p + 0.984375; };
const esnek_ = p => p >= 1 ? 1 : 1 - 2 ** (-9 * p) * Math.cos(p * 13);

/* Yazının t anındaki (0..uz) animasyonlu hali: giriş/çıkış ve üstüne sürekli dönen hareket. */
function yaziKare(c, o, t, uz, W, H) {
  const [g, ck] = animSureleri(o, uz);
  let tur = '', p = 1;
  if (g && t < g) { tur = o.giris; p = t / g; }
  else if (ck && t > uz - ck) { tur = o.cikis; p = (uz - t) / ck; }
  p = sinirla(p, 0, 1);
  const guc = o.aguc ?? 1, e = yaziHizla(o.ahiz, p), geri = (1 - e) * guc;
  const ayar = { etkiler: [] };
  c.save();
  if (tur && !['daktilo', 'sifre', 'sil', 'perde', 'maske', 'satirlar', 'kirpis'].includes(tur)) c.globalAlpha *= Math.min(1, p * (tur === 'belir' ? 1 : tur === 'esnek' || tur === 'dus' ? 5 : 2));
  const mx = o.x * W, my = o.y * H, aci = (o.aci || 0) * Math.PI / 180;
  const olcekle = (sx, don = 0, sy = sx) => { c.translate(mx, my); c.rotate(don); c.scale(sx, sy); c.translate(-mx, -my); };
  const kutu = () => { const q = yaziOlcu(c, o, W, H), pay = q.boy * 0.5; return [q.g / 2 + pay, (o.kavis ? Math.max(q.y, q.g) : q.y) / 2 + pay * 0.6]; };
  const kes = (x, y, w, h) => { c.translate(mx, my); c.rotate(aci); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.rotate(-aci); c.translate(-mx, -my); };
  if (tur === 'yukari') c.translate(0, geri * H * 0.12);
  if (tur === 'asagi') c.translate(0, -geri * H * 0.12);
  if (tur === 'sola') c.translate(geri * W * 0.25, 0);
  if (tur === 'saga') c.translate(-geri * W * 0.25, 0);
  if (tur === 'buyu') olcekle(Math.max(0.01, 1 - 0.6 * geri));
  if (tur === 'zipla') olcekle(Math.max(0.01, 1 + 2.7 * (p - 1) ** 3 + 1.7 * (p - 1) ** 2));
  if (tur === 'don') olcekle(Math.max(0.01, 1 - 0.7 * geri), -geri * 1.2);
  if (tur === 'carp') olcekle(1 + 2.2 * geri);
  if (tur === 'esnek') olcekle(Math.max(0.01, esnek_(p)));
  if (tur === 'dus') c.translate(0, -(1 - sekme_(p)) * (my + H * 0.1));
  if (tur === 'kapi') olcekle(Math.max(0.01, e), 0, 1);
  if (tur === 'cevir') olcekle(1, 0, Math.max(0.01, e));
  if (tur === 'sarkac') { const y = kutu()[1]; c.translate(mx, my - y); c.rotate(Math.cos(p * 11) * (1 - p) ** 1.5 * 0.9 * guc); c.translate(-mx, y - my); }
  if (tur === 'sars') { const s = Math.floor(t * 30), k = (1 - p) * guc * H * 0.05; c.translate((rast(s) - 0.5) * k, (rast(s, 1) - 0.5) * k); }
  if (tur === 'kirpis') c.globalAlpha *= p >= 1 ? 1 : rast(Math.floor(p * 14), 3) < p ? 1 : 0.12;
  if (tur === 'sil') { const [w, h] = kutu(); kes(-w, -h, 2 * w * e, 2 * h); }
  if (tur === 'perde') { const [w, h] = kutu(); kes(-w * e, -h, 2 * w * e, 2 * h); }
  if (tur === 'maske') { const [w, h] = kutu(); kes(-w, -h, 2 * w, 2 * h); c.translate(-Math.sin(aci) * (1 - e) * 2 * h, Math.cos(aci) * (1 - e) * 2 * h); }
  if (tur === 'daktilo') { const h = harfler(yaziMetni(o)); ayar.metin = h.slice(0, Math.round(h.length * p)).join(''); }
  if (tur === 'sifre') {
    const h = harfler(yaziMetni(o)), a = 'ABCDEFGHKLMNPRSTUVYZ0123456789#%&?', s = Math.floor(t * 18);
    ayar.metin = h.map((q, i) => /\s/.test(q) || i < h.length * (p * 1.3 - 0.3) ? q : i < h.length * p * 1.6 ? a[Math.floor(rast(i, s) * a.length)] : ' ').join('');
  }
  // birimler sırayla gelir: her biri komşusuyla biraz üst üste
  const sirali = (i, n) => {
    const s = o.asira === 'ters' ? n - 1 - i : o.asira === 'orta' ? Math.abs(2 * i - n + 1) : i;
    const q = sinirla((p * (n + 2) - s) / 3, 0, 1);
    return [q, o.ahiz ? yaziHizla(o.ahiz, q) : q];
  };
  const birer = (birim, f) => ayar.etkiler.push({ birim, f: (i, n) => { const [q, h] = sirali(i, n); return { a: q, ...f(o.ahiz ? 1 - h : (1 - q) ** 2, i, h, q) }; } });
  if (tur === 'kelime') birer('kelime', (k, i, h) => ({ s: Math.max(0.01, 1 - 0.4 * guc * (1 - h)) }));
  if (tur === 'harf') birer('harf', k => ({ dy: k * 0.8 * guc }));
  if (tur === 'satirlar') birer('satir', k => ({ dx: -k * 1.2 * guc }));
  if (tur === 'harfbuyu') birer('harf', (k, i, h, q) => ({ s: Math.max(0.01, 1 + (o.ahiz ? h - 1 : 2.7 * (q - 1) ** 3 + 1.7 * (q - 1) ** 2) * guc) }));
  if (tur === 'harfdus') birer('harf', (k, i, h, q) => ({ dy: -(o.ahiz ? 1 - h : 1 - sekme_(q)) * 2.2 * guc }));
  if (tur === 'harfdon') birer('harf', k => ({ r: -k * 2.4 * guc, s: Math.max(0.01, 1 - 0.6 * k) }));
  if (tur === 'harfnet') birer('harf', k => ({ b: k * H * 0.02 * guc }));
  if (tur === 'dagit') ayar.etkiler.push({ birim: 'harf', f: i => ({ dx: (rast(i) - 0.5) * 7 * geri, dy: (rast(i, 1) - 0.5) * 5 * geri, r: (rast(i, 2) - 0.5) * 4 * geri }) });
  if (tur === 'bulanik' && geri > 0) c.filter = `blur(${(geri * H * 0.03).toFixed(1)}px)`;
  if (tur === 'genisle') ayar.ek = geri * 0.6;

  if (o.dongu) {   // sürekli hareket; giriş ve çıkışta yavaşça açılıp kapanır
    const f = 2 * Math.PI * t / (o.dsure || 1.5), d = (o.dguc ?? 1) * p, ek = f_ => ayar.etkiler.push({ birim: 'harf', f: f_ });
    if (o.dongu === 'nabiz') olcekle(Math.max(0.01, 1 + 0.07 * d * Math.sin(f)));
    if (o.dongu === 'sallan') olcekle(1, 0.09 * d * Math.sin(f));
    if (o.dongu === 'yuzen') c.translate(0, 0.02 * H * d * Math.sin(f));
    if (o.dongu === 'titre') c.translate(0.004 * H * d * (Math.sin(7 * f) + Math.sin(11 * f + 1)), 0.004 * H * d * (Math.sin(9 * f + 2) + Math.sin(5 * f)));
    if (o.dongu === 'yanson') c.globalAlpha *= 1 - Math.min(1, 0.8 * d) * (0.5 - 0.5 * Math.cos(f));
    if (o.dongu === 'cevir') { const s = Math.cos(f); olcekle(Math.sign(s || 1) * Math.max(0.01, Math.abs(s)), 0, 1); }
    if (o.dongu === 'dalga') ek(i => ({ dy: 0.16 * d * Math.sin(f - i * 0.6) }));
    if (o.dongu === 'hop') ek(i => ({ dy: -0.4 * d * Math.max(0, Math.sin(f - i * 0.45)) ** 2 }));
    if (o.dongu === 'renkli') ek((i, n) => ({ renk: `hsl(${((f / 2 / Math.PI + i / Math.max(8, n)) * 360 % 360).toFixed(0)} 95% 62%)` }));
  }
  if (tur === 'glitch' && p < 1) {   // kayan kırmızı ve camgöbeği kopya
    const s = Math.floor(t * 20), k = (1 - p * 0.7) * guc * o.boyut * H * 0.35;
    const kopya = { ...o, kontur: false, golge: '', zemin: false, derin: 0, renk2Acik: false, icbos: false };
    [['#ff1f4f', 1], ['#19e6ff', 2]].forEach(([renk, n]) => {
      c.save(); c.globalAlpha *= 0.85; c.translate((rast(s, n) - 0.5) * 2 * k, (rast(s, n + 4) - 0.5) * k * 0.4); yaziCiz(c, { ...kopya, renk }, W, H, ayar); c.restore();
    });
    c.translate((rast(s, 9) - 0.5) * k * 0.4, 0);
    if (rast(s, 7) > 0.8) c.globalAlpha *= 0.35;
  }
  yaziCiz(c, o, W, H, ayar);
  c.restore();
}

const gecisTuval = document.createElement('canvas');
function pipCiz(o, el, t, W, H) {
  const en = el.videoWidth || el.naturalWidth, boy = el.videoHeight || el.naturalHeight;
  if (!en) return;
  const z = { ...RENKSIZ, ...o }, yan = z.dondur % 180;
  const g = cift(W * o.gen), y = cift(yan ? g * en / boy : g * boy / en);
  const [dw, dh] = yan ? [y, g] : [g, y];
  const kaynak = anahtarla(el, o, dw, dh);
  cz.save();
  cz.globalAlpha = o.opak * solma(t - o.bas, o.son - o.bas, z.gir, z.cik);
  if (damla !== o.uid) cz.filter = renkCss(z, H);
  cz.translate(o.x * W, o.y * H);
  if (z.aynala) cz.scale(-1, 1);
  cz.rotate(z.dondur * Math.PI / 180);
  cz.drawImage(kaynak, -dw / 2, -dh / 2, dw, dh);
  cz.restore();
}

/* t anındaki kareyi çizer ve medyayı eşler. */
function ciz2(P, t, oynuyor) {
  const [tw, th] = tuval(P);
  const oran = Math.min(1, 960 / Math.max(tw, th));   // önizleme küçük çizilir
  const W = cift(tw * oran), H = cift(th * oran);
  buyutme = tw / W;
  if (tuvalEl.width !== W || tuvalEl.height !== H) { tuvalEl.width = W; tuvalEl.height = H; }
  cz.fillStyle = '#000';
  cz.fillRect(0, 0, W, H);
  const kullanilan = new Set(), b = baslar(P), aktif = [];

  P.klipler.forEach((k, i) => {
    const bas = b[i], d = sureK(k);
    if (t >= bas - 1.5 && t < bas + d + 0.2) {
      const o = oge(k.uid, k.yol, k.tur);
      if (!o) return;
      kullanilan.add(k.uid);
      if (t >= bas && t < bas + d) aktif.push({ k, i, o, yerel: t - bas });
      else if (t < bas) esle(o, k.bas, k.hiz, 0, false);
      else if (o.el.pause) o.el.pause();
    }
  });
  const yer = satirlar(P.katmanlar), sirali = [...P.katmanlar].sort((x, y) => yer.get(x) - yer.get(y));
  const katmanCiz = o => {
    const icinde = t >= o.bas && t < o.son;
    if (o.tip === 'yazi') {
      if (icinde) yaziKare(cz, o, t - o.bas, o.son - o.bas, W, H);
    } else if (t >= o.bas - 1 && t < o.son) {
      const m = oge(o.uid, o.yol, o.tur), hiz = o.hiz || 1;
      if (!m) return;
      kullanilan.add(o.uid);
      if (icinde) { esle(m, o.kes + (t - o.bas) * hiz, hiz, sesKazanci(o, t - o.bas, o.son - o.bas, o.kes, hiz), oynuyor, o); pipCiz(o, m.el, t, W, H); }
      else esle(m, o.kes, hiz, 0, false);
    }
  };
  sirali.filter(o => yer.get(o) < 0).forEach(katmanCiz);
  if (aktif.length) {
    const [a, s] = aktif;
    const gs = s ? gecisS(P, a.i) : 0;
    const q = gs ? sinirla(s.yerel / gs, 0, 1) : 0;
    for (const x of aktif) {
      const agirlik = !gs ? 1 : sesEgri(a.k.gses || 'tri', x === a ? 1 - q : q);
      esle(x.o, x.k.bas + x.yerel * x.k.hiz, x.k.hiz, agirlik * sesKazanci(x.k, x.yerel, sureK(x.k), x.k.bas, x.k.hiz), oynuyor, x.k);
    }
    const A = araKare(0, P, a.k, a.o.el, W, H, a.yerel);
    if (gs && altVar(P)) {   // alttaki satırlar silinmesin diye geçiş ayrı tuvalde
      gecisTuval.width = W; gecisTuval.height = H;
      gecisCiz(gecisTuval.getContext('2d'), a.k.gecis, A, araKare(1, P, s.k, s.o.el, W, H, s.yerel), hizla(a.k.ghiz, q), W, H, true);
      cz.drawImage(gecisTuval, 0, 0);
    } else if (gs) gecisCiz(cz, a.k.gecis, A, araKare(1, P, s.k, s.o.el, W, H, s.yerel), hizla(a.k.ghiz, q), W, H);
    else cz.drawImage(A, 0, 0);
  }

  sirali.filter(o => yer.get(o) >= 0).forEach(katmanCiz);

  for (const s of P.sesler) {
    if (t < s.bas - 1 || t >= s.bas + s.uz) continue;
    const m = oge(s.uid, s.yol, 'ses');
    if (!m) continue;
    kullanilan.add(s.uid);
    const hiz = s.hiz || 1;
    if (t >= s.bas) esle(m, s.kes + (t - s.bas) * hiz, hiz, sesKazanci(s, t - s.bas, s.uz, s.kes, hiz), oynuyor, s);
    else esle(m, s.kes, hiz, 0, false);
  }

  for (const uid of [...ogeler.keys()]) if (!kullanilan.has(uid)) birakOge(uid);
}
