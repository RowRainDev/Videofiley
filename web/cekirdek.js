// Proje modeli ve FFmpeg planı. Sayfaya bağlı değil, node ile de denenebilir.
'use strict';

const ORANLAR = { '16:9': [16, 9], '9:16': [9, 16], '1:1': [1, 1], '4:5': [4, 5], '4:3': [4, 3], '21:9': [21, 9] };
const GECISLER = { '': 'Yok', fade: 'Karışım', fadeblack: 'Siyah', fadewhite: 'Beyaz', wipeleft: 'Silme ←', wiperight: 'Silme →', wipeup: 'Silme ↑', wipedown: 'Silme ↓', slideleft: 'Kayma ←', slideright: 'Kayma →', slideup: 'Kayma ↑', slidedown: 'Kayma ↓', circleopen: 'Daire aç', circleclose: 'Daire kapa', coverleft: 'Sayfa ←', coverright: 'Sayfa →', revealleft: 'Sayfa aç ←', revealright: 'Sayfa aç →', horzopen: 'Perde ↕', vertopen: 'Perde ↔', squeezeh: 'Sıkıştır ↕', squeezev: 'Sıkıştır ↔' };
const HAREKETLER = { '': 'Yok', yakinlas: 'Yavaş yakınlaş', uzaklas: 'Yavaş uzaklaş', sol: 'Sola süzül', sag: 'Sağa süzül', ozel: 'Özel (başlangıç → bitiş)' };
const ANIMLER = { '': 'Yok', belir: 'Belir', yukari: 'Yukarı', asagi: 'Aşağı', sola: 'Sola', saga: 'Sağa', buyu: 'Büyü', zipla: 'Zıpla', don: 'Dön', daktilo: 'Daktilo', kelime: 'Kelime kelime', harf: 'Harf harf', bulanik: 'Netleş', cevir: 'Takla', genisle: 'Genişle',
  sil: 'Silerek aç', perde: 'Ortadan aç', maske: 'Çizgiden çık', dus: 'Düş', esnek: 'Esnek', carp: 'Çarp', kapi: 'Kapı', sarkac: 'Sarkaç', sars: 'Sars', glitch: 'Glitch', kirpis: 'Titrek ışık', sifre: 'Şifre çöz',
  satirlar: 'Satır satır', harfbuyu: 'Harf patlat', harfdus: 'Harf yağmuru', harfdon: 'Harf döndür', harfnet: 'Harf netleş', dagit: 'Dağınık topla' };
const SIRALI = ['kelime', 'harf', 'satirlar', 'harfbuyu', 'harfdus', 'harfdon', 'harfnet', 'dagit'];   // birimleri sırayla gelenler
const GUCSUZ = ['belir', 'daktilo', 'sifre', 'kirpis', 'zipla', 'cevir', 'sil', 'perde', 'maske', 'dus', 'esnek', 'kapi'];
const DONGULER = { '': 'Yok', nabiz: 'Nabız', sallan: 'Sallan', yuzen: 'Yüzen', dalga: 'Dalga', hop: 'Hopla', titre: 'Titre', yanson: 'Yanıp sön', renkli: 'Gökkuşağı', cevir: 'Çevir' };
// klip hareketi: ilerleme q (0..1) için ölçek ve yatay kayma (genişliğe oranla)
// dönen: [ölçek, yatay, dikey]; ikisi de q ile doğrusal, hız eğrisi q'ya önceden uygulanır
const hareketDurumu = (k, q) => {
  const g = k.hguc ?? 1, t = k.hareket;
  if (t === 'ozel') return ['hz', 'hx', 'hy'].map((a, i) => { const v = i ? 0 : 1, a0 = k[a + 0] ?? v; return a0 + ((k[a + 1] ?? v) - a0) * q; });
  return t === 'yakinlas' ? [1 + 0.2 * g * q, 0, 0] : t === 'uzaklas' ? [1 + 0.2 * g * (1 - q), 0, 0]
    : t === 'sol' ? [1 + 0.2 * g, (0.08 - 0.16 * q) * g, 0] : t === 'sag' ? [1 + 0.2 * g, (-0.08 + 0.16 * q) * g, 0] : [1, 0, 0];
};
// hız eğrileri: önizleme için işlev, çıktı için aynı formülün FFmpeg ifadesi
const HIZLAR = { '': 'Sabit', yumusak: 'Yumuşak', giris: 'Yavaş başla', cikis: 'Yavaş bitir' };
const hizla = (tur, q) => tur === 'yumusak' ? q * q * (3 - 2 * q) : tur === 'giris' ? q * q : tur === 'cikis' ? 1 - (1 - q) ** 2 : q;
const hizIfade = (tur, q) => tur === 'yumusak' ? `(${q}*${q}*(3-2*${q}))` : tur === 'giris' ? `(${q}*${q})` : tur === 'cikis' ? `(1-(1-${q})*(1-${q}))` : q;
const YAZI_HIZ = { '': 'Yumuşak', dogrusal: 'Sabit', sert: 'Sert dur', yay: 'Yaylan' };
const yaziHizla = (tur, p) => tur === 'dogrusal' ? p : tur === 'sert' ? 1 - (1 - p) ** 5 : tur === 'yay' ? 1 + 2.7 * (p - 1) ** 3 + 1.7 * (p - 1) ** 2 : 1 - (1 - p) ** 3;
const HARF_SIRA = { '': 'Baştan', ters: 'Sondan', orta: 'Ortadan' };

/* ---------- ses ---------- */
const SES_EGRI = { tri: 'Düz', qsin: 'Dengeli', hsin: 'Yumuşak' };   // adlar FFmpeg'inkiler
const sesEgri = (tur, p) => tur === 'qsin' ? Math.sin(p * Math.PI / 2) : tur === 'hsin' ? (1 - Math.cos(p * Math.PI)) / 2 : p;
const sesSolma = o => [o.sgir ?? o.gir ?? 0, o.scik ?? o.cik ?? 0];
// ses çizgisi: [[kaynaktaki saniye, çarpan], ...]; kaynağa bağlı olduğu için bölünce, kırpınca kaymaz
const zarfDeger = (z, t) => {
  if (!z?.length) return 1;
  if (t <= z[0][0]) return z[0][1];
  for (let i = 1; i < z.length; i++) if (t < z[i][0]) return z[i - 1][1] + (z[i][1] - z[i - 1][1]) * (t - z[i - 1][0]) / (z[i][0] - z[i - 1][0]);
  return z[z.length - 1][1];
};
// parçanın yerel t anındaki toplam ses çarpanı (uz: çizelgedeki uzunluk)
const sesKazanci = (o, t, uz, bas, hiz = 1) => {
  const [g, c] = sesSolma(o), e = o.segri || 'tri';
  return o.ses * zarfDeger(o.zarf, bas + t * hiz) * (g ? sesEgri(e, sinirla(t / Math.min(g, uz), 0, 1)) : 1) * (c ? sesEgri(e, sinirla((uz - t) / Math.min(c, uz), 0, 1)) : 1);
};
// WebAudio lowshelf (y=1) / highshelf (y=-1) katsayıları; FFmpeg'in bass/treble süzgeci farklı duyuluyor
const rafSuzgeci = (f, g, y) => {
  const A = 10 ** (g / 40), w = 2 * Math.PI * f / 48000, c = y * Math.cos(w), k = Math.sin(w) * Math.SQRT2 * Math.sqrt(A);
  const b = [A * ((A + 1) - (A - 1) * c + k), y * 2 * A * ((A - 1) - (A + 1) * c), A * ((A + 1) - (A - 1) * c - k)];
  const a = [(A + 1) + (A - 1) * c + k, y * -2 * ((A - 1) + (A + 1) * c), (A + 1) + (A - 1) * c - k];
  return 'aformat=sample_fmts=fltp,biquad=' + [...b.map((v, i) => `b${i}=${v.toFixed(10)}`), ...a.map((v, i) => `a${i}=${v.toFixed(10)}`)].join(':');
};
// aynı hesabın FFmpeg süzgeçleri
const sesSuzgeci = (o, uz, bas, hiz, kanal) => {
  const f = [kanal === 1 ? 'pan=stereo|c0=c0|c1=c0' : 'aformat=channel_layouts=stereo'];
  if (o.bas_ || o.tiz) f.push('aresample=48000');
  if (o.bas_) f.push(rafSuzgeci(150, o.bas_, 1));
  if (o.tiz) f.push(rafSuzgeci(4000, o.tiz, -1));
  const p = o.denge || 0;
  if (p) {
    const y = (p < 0 ? p + 1 : p) * Math.PI / 2, c = Math.cos(y), s = Math.sin(y);
    f.push(p < 0 ? `pan=stereo|c0=c0+${c.toFixed(4)}*c1|c1=${s.toFixed(4)}*c1` : `pan=stereo|c0=${c.toFixed(4)}*c0|c1=c1+${s.toFixed(4)}*c0`);
  }
  if (o.ses !== 1) f.push(`volume=${o.ses}`);
  if (o.zarf?.length) {
    const z = o.zarf.map(([t, v]) => [(t - bas) / hiz, v]);
    let e = String(z[z.length - 1][1]);
    for (let i = z.length - 1; i > 0; i--) {
      const [t0, v0] = z[i - 1], [t1, v1] = z[i];
      e = `if(lt(t,${t1.toFixed(4)}),${v0}+(t-(${t0.toFixed(4)}))*${((v1 - v0) / Math.max(0.001, t1 - t0)).toFixed(5)},${e})`;
    }
    f.push('asetnsamples=n=256:p=0', `volume='if(lt(t,${z[0][0].toFixed(4)}),${z[0][1]},${e})':eval=frame`);
  }
  const [g, c] = sesSolma(o), eg = o.segri || 'tri';
  if (g) f.push(`afade=t=in:st=0:d=${Math.min(g, uz)}:curve=${eg}`);
  if (c) f.push(`afade=t=out:st=${Math.max(0, uz - c)}:d=${Math.min(c, uz)}:curve=${eg}`);
  return f;
};

const animSureleri = (o, uz) => [o.giris ? Math.min(o.gsure || 0.5, uz / 2) : 0, o.cikis ? Math.min(o.csure || 0.5, uz / 2) : 0];

const sinirla = (x, a, b) => Math.max(a, Math.min(b, x));
const cift = x => Math.max(2, Math.round(x / 2) * 2);

const yeniProje = () => ({ oran: '16:9', coz: 1080, fps: 30, dolgu: 'siyah', medya: [], klipler: [], katmanlar: [], sesler: [], not: '', fontlar: [], iz: {}, miknatis: true });

const yeniKlip = (yol, tur, sure) => ({
  yol, tur, bas: 0, son: tur === 'foto' ? 4 : sure, hiz: 1, ses: 1, gir: 0, cik: 0, sgir: 0, scik: 0,
  parlaklik: 1, kontrast: 1, doygunluk: 1, ton: 0, gri: 0, sepya: 0, bulanik: 0,
  egri: [0.25, 0.5, 0.75], teker: [0, 0], dondur: 0, aynala: false, yaklas: 1, kx: 0, ky: 0, hareket: '', gecis: '', gsure: 0.5,
});

const tuval = p => {
  const [a, b] = ORANLAR[p.oran];
  const kisa = p.coz;
  return a >= b ? [cift(kisa * a / b), cift(kisa)] : [cift(kisa), cift(kisa * b / a)];
};

const sureK = k => (k.son - k.bas) / k.hiz;
// i. klipten sonrakine geçiş süresi: iki klibin de yarısını aşamaz
const gecisS = (p, i) => {
  const k = p.klipler[i], s = p.klipler[i + 1];
  return k && s && k.gecis && !(s.bosluk > 0) ? Math.min(k.gsure, sureK(k) / 2, sureK(s) / 2) : 0;
};
const baslar = p => {
  const b = [];
  let t = 0;
  p.klipler.forEach((k, i) => { t += k.bosluk || 0; b.push(t); t += sureK(k) - gecisS(p, i); });
  return b;
};
const anaSon = p => {
  const n = p.klipler.length;
  return n ? baslar(p)[n - 1] + sureK(p.klipler[n - 1]) : 0;
};
// video, ana satırla üst/alt satırlardaki görüntülerin en geç biteni kadar sürer
const toplamS = p => p.toplam ?? Math.max(anaSon(p), ...p.katmanlar.filter(o => o.tip === 'katman').map(o => o.son));

/* Klipleri istenen başlangıç zamanlarına koyar: aradaki fark boşluk olur, üst üste binen sağa itilir.
   yerler: [[klip, başlangıç], ...]; yeni sırayı döndürür */
function yerlestir(yerler) {
  const l = [...yerler].sort((a, b) => a[1] - b[1]), q = { klipler: l.map(([k]) => k) };
  let t = 0;
  l.forEach(([k, bas], i) => {
    const fark = bas - t;
    k.bosluk = fark > 0.02 ? +fark.toFixed(4) : 0;
    t += k.bosluk - (i && !k.bosluk ? gecisS(q, i - 1) : 0) + sureK(k);
  });
  return q.klipler;
}

/* Satırlar: sira 0,1,2.. ana videonun üstünde, -1,-2.. altında. Büyük sıra öndedir.
   sira'sı olmayan parça, çakıştıklarının bir üstüne konur (önce katmanlar, sonra yazılar). */
const parcaSon = o => o.uz === undefined ? o.son : o.bas + o.uz;
const cakisir = (a, b) => a.bas < parcaSon(b) - 0.001 && b.bas < parcaSon(a) - 0.001;
function satirBul(yer, o, sira, yon = 1) {   // sira'dan başlayıp yön boyunca ilk boş satır
  while ([...yer].some(([q, s]) => s === sira && q !== o && cakisir(q, o))) sira += yon;
  return sira;
}
function satirlar(l) {   // parça -> satır numarası
  const yer = new Map(), ses = l.some(o => o.uz !== undefined);
  for (const o of l) if (o.sira !== undefined) yer.set(o, satirBul(yer, o, o.sira, o.sira < 0 ? -1 : 1));
  const kalan = l.filter(o => o.sira === undefined).sort((a, b) => (a.tip === 'yazi') - (b.tip === 'yazi') || a.bas - b.bas);
  for (const o of kalan) yer.set(o, ses ? satirBul(yer, o, 0) : Math.max(-1, ...[...yer].filter(([q, s]) => s >= 0 && cakisir(q, o)).map(([, s]) => s)) + 1);
  return yer;
}
const altVar = p => p.katmanlar.some(o => o.sira < 0);

// görüntü ayarlarının boş hali; katmanlarda eksik alanlar bununla tamamlanır
const RENKSIZ = { parlaklik: 1, kontrast: 1, doygunluk: 1, ton: 0, gri: 0, sepya: 0, bulanik: 0, egri: [0.25, 0.5, 0.75], teker: [0, 0], dondur: 0, aynala: false, gir: 0, cik: 0, hiz: 1 };
// ana satırdaki klip <-> üst/alt satırdaki katman; tuvaldeki yeri ve ayarları korunur
function katmanYap(p, k, m, bas, sira) {
  const [W, H] = tuval(p), y = yerlesim(k, m.en, m.boy, W, H);
  return { ...k, tip: 'katman', bas, son: bas + sureK(k), kes: k.tur === 'foto' ? 0 : k.bas, x: 0.5 + k.kx, y: 0.5 + k.ky, gen: y.g / W, opak: k.opak ?? 1, yesil: k.yesil ?? false, sira, bosluk: 0, gecis: '', anadan: true };
}
function klipYap(p, o, m) {
  const [W, H] = tuval(p), { tip, x, y, gen, kes, sira, anadan, ...k } = { ...yeniKlip(o.yol, o.tur, 0), ...o };
  const uz = o.son - o.bas;
  Object.assign(k, { bas: o.tur === 'foto' ? 0 : kes, son: o.tur === 'foto' ? uz : kes + uz * k.hiz, bosluk: 0, gecis: '', yaklas: 1, kx: 0, ky: 0 });
  if (o.tur === 'foto') k.hiz = 1;
  if (anadan) Object.assign(k, { yaklas: gen * W / yerlesim(k, m.en, m.boy, W, H).g, kx: x - 0.5, ky: y - 0.5 });
  return k;
}

// satırın {kilit, sessiz, gizli} durumu; eski projelerde durum türün tamamına aitti
const izAdi = (tur, sira) => tur === 'ana' ? 'ana' : tur + sira;
const izDurumu = (p, tur, sira) => p.iz?.[izAdi(tur, sira)] ?? p.iz?.[tur] ?? {};
function etkinProje(p) {   // gizlenen ve susturulan satırlar uygulanmış hali
  if (!Object.values(p.iz || {}).some(z => z.sessiz || z.gizli)) return p;
  const ana = izDurumu(p, 'ana'), ust = satirlar(p.katmanlar), ses = satirlar(p.sesler);
  return {
    ...p,
    toplam: toplamS(p),
    klipler: p.klipler.map(k => ({ ...k, ses: ana.sessiz ? 0 : k.ses, parlaklik: ana.gizli ? 0 : k.parlaklik })),
    katmanlar: p.katmanlar.filter(o => !izDurumu(p, 'ust', ust.get(o)).gizli)
      .map(o => ({ ...o, sira: ust.get(o), ...(izDurumu(p, 'ust', ust.get(o)).sessiz ? { ses: 0 } : {}) })),
    sesler: p.sesler.filter(o => !izDurumu(p, 'ses', ses.get(o)).sessiz),
  };
}

// CSS süzgeçlerinin renk matrisleri (önizleme ile çıktı aynı olsun diye)
const doyMat = s => [
  [0.213 + 0.787 * s, 0.715 - 0.715 * s, 0.072 - 0.072 * s],
  [0.213 - 0.213 * s, 0.715 + 0.285 * s, 0.072 - 0.072 * s],
  [0.213 - 0.213 * s, 0.715 - 0.715 * s, 0.072 + 0.928 * s]];
const tonMat = d => {
  const c = Math.cos(d * Math.PI / 180), n = Math.sin(d * Math.PI / 180);
  return [
    [0.213 + c * 0.787 - n * 0.213, 0.715 - c * 0.715 - n * 0.715, 0.072 - c * 0.072 + n * 0.928],
    [0.213 - c * 0.213 + n * 0.143, 0.715 + c * 0.285 + n * 0.140, 0.072 - c * 0.072 - n * 0.283],
    [0.213 - c * 0.213 - n * 0.787, 0.715 - c * 0.715 + n * 0.715, 0.072 + c * 0.928 + n * 0.072]];
};
const sepyaMat = m => {
  const q = 1 - m;
  return [
    [0.393 + 0.607 * q, 0.769 - 0.769 * q, 0.189 - 0.189 * q],
    [0.349 - 0.349 * q, 0.686 + 0.314 * q, 0.168 - 0.168 * q],
    [0.272 - 0.272 * q, 0.534 - 0.534 * q, 0.131 + 0.869 * q]];
};
const EGRI_N = 16;
// 5 noktadan geçen, taşmayan yumuşak eğri; 17 örnekli tablo hem önizlemede hem çıktıda kullanılır
const egriTablo = k => {
  const y = [0, ...(k.egri || [0.25, 0.5, 0.75]), 1], h = 0.25;
  const e = y.slice(1).map((v, i) => (v - y[i]) / h);
  const m = y.map((_, i) => i === 0 ? e[0] : i === 4 ? e[3] : e[i - 1] * e[i] <= 0 ? 0 : 2 * e[i - 1] * e[i] / (e[i - 1] + e[i]));
  return Array.from({ length: EGRI_N + 1 }, (_, n) => {
    const x = n / EGRI_N, i = Math.min(3, Math.floor(x / h)), t = (x - i * h) / h, t2 = t * t, t3 = t2 * t;
    return sinirla((2 * t3 - 3 * t2 + 1) * y[i] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * y[i + 1] + (t3 - t2) * h * m[i + 1], 0, 1);
  });
};
const egriVar = k => !!k.egri && k.egri.some((v, i) => Math.abs(v - (i + 1) / 4) > 0.001);
const egriIfade = t => {   // lutrgb için
  const n = t.length - 1, g = 255 / n;
  let e = (255 * t[n]).toFixed(2);
  for (let i = n - 1; i >= 0; i--) e = `if(lt(val,${((i + 1) * g).toFixed(3)}),${(t[i] * 255).toFixed(2)}+(val-${(i * g).toFixed(3)})*${((t[i + 1] - t[i]) * n).toFixed(4)},${e})`;
  return `clip(${e},0,255)`;
};
// renk tekeri: [açı, güç] -> kanal çarpanları
const tekerKat = k => {
  const [a, s] = k.teker || [0, 0];
  if (!s) return null;
  const c = [0, 120, 240].map(b => (1 + Math.cos((a - b) * Math.PI / 180)) / 2);
  return c.map(v => 1 + s * (v - 0.5));
};
const mikser = m => 'colorchannelmixer=' + ['r', 'g', 'b'].map((c, i) =>
  ['r', 'g', 'b'].map((d, j) => `${c}${d}=${sinirla(m[i][j], -2, 2).toFixed(4)}`).join(':')).join(':');

/* Anahtar (yeşil/mavi perde): renk uzaklığı UV düzleminde ölçülür. Ayarlar perdenin kendi
   canlılığına oranlıdır, bu yüzden soluk perdede de aynı değerler çalışır. */
const anahtarAyar = k => {
  const [r, g, b] = [1, 3, 5].map(i => parseInt((k.arenk || '#00ff00').slice(i, i + 2), 16));
  const u = Math.round(128 - 0.1482 * r - 0.291 * g + 0.4392 * b), v = Math.round(128 + 0.4392 * r - 0.3678 * g - 0.0714 * b);
  const D = Math.max(0.03, Math.hypot(u - 128, v - 128) / (255 * Math.SQRT2));
  return { u, v, sinir: Math.max(0.002, (k.atol ?? 0.4) * D), gecis: Math.max(0.001, (k.ayum ?? 0.25) * D), dok: k.adok ?? 0.8, tur: g >= r && g >= b ? 0 : b >= r ? 1 : -1 };
};
const anahtarSuzgeci = k => {
  const a = anahtarAyar(k), hx = n => n.toString(16).padStart(2, '0');
  const f = ['scale=out_color_matrix=bt601:out_range=tv', 'format=yuva444p', `chromakey=color=0x80${hx(a.u)}${hx(a.v)}:yuv=1:similarity=${a.sinir.toFixed(5)}:blend=${a.gecis.toFixed(5)}`, 'scale=in_color_matrix=bt601:in_range=tv', 'format=rgba'];
  if (a.dok && a.tur >= 0) f.push(a.tur ? `despill=type=blue:green=0:blue=${-a.dok}` : `despill=type=green:green=${-a.dok}`);
  return f;
};

function renkSuzgeci(k, H) {
  const f = [];
  if (k.parlaklik !== 1 || k.kontrast !== 1) {
    const e = `clip((clip(val*${k.parlaklik},0,255)-127.5)*${k.kontrast}+127.5,0,255)`;
    f.push(`lutrgb=r='${e}':g='${e}':b='${e}'`);
  }
  if (k.doygunluk !== 1) f.push(mikser(doyMat(k.doygunluk)));
  if (k.ton) f.push(mikser(tonMat(k.ton)));
  if (k.gri) f.push(mikser(doyMat(1 - k.gri)));
  if (k.sepya) f.push(mikser(sepyaMat(k.sepya)));
  const tk = tekerKat(k);
  if (tk) f.push(`colorchannelmixer=rr=${tk[0].toFixed(4)}:gg=${tk[1].toFixed(4)}:bb=${tk[2].toFixed(4)}`);
  if (egriVar(k)) { const e = egriIfade(egriTablo(k)); f.push(`lutrgb=r='${e}':g='${e}':b='${e}'`); }
  if (k.bulanik) f.push(`gblur=sigma=${(k.bulanik * H / 1000).toFixed(2)}`);
  return f;
}

// kaynağın tuvaldeki yeri (önizleme ve çıktı aynı hesabı kullanır)
function yerlesim(k, en, boy, W, H) {
  if (k.dondur % 180) [en, boy] = [boy, en];
  const o = Math.min(W / en, H / boy) * k.yaklas;
  const g = cift(en * o), y = cift(boy * o);
  return { g, y, x: Math.round((W - g) / 2 + k.kx * W), t: Math.round((H - y) / 2 + k.ky * H) };
}

const tempo = h => {
  const f = [];
  while (h < 0.5) { f.push('atempo=0.5'); h /= 0.5; }
  if (h !== 1) f.push(`atempo=${h}`);
  return f;
};

// etiketsiz videoda tarayıcının varsaydığı matris kullanılır; çıktı hep BT.709
const girisMat = (m, tur) => tur === 'foto' || m.renk ? 'auto' : m.boy >= 720 ? 'bt709' : 'bt601';
const YUV709 = 'scale=out_color_matrix=bt709:out_range=tv';
const ETIKET = ['-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv'];

/* Tek klibi tuval boyutunda, sabit kare hızında bir ara dosyaya çevirir.
   m: {en, boy, ses} */
function klipIsi(p, k, m, cikti, alfa = altVar(p)) {   // alfa: klibin kaplamadığı yer saydam kalır
  const [W, H] = tuval(p), d = sureK(k), r = p.fps;
  const giris = k.tur === 'foto'
    ? ['-loop', '1', '-framerate', String(r), '-t', String(d), '-i', k.yol]
    : ['-ss', String(k.bas), '-t', String(k.son - k.bas), '-i', k.yol];
  const y = yerlesim(k, m.en, m.boy, W, H);
  const on = [`setpts=(PTS-STARTPTS)/${k.hiz}`, `fps=${r}`];
  if (k.dondur === 90) on.push('transpose=clock');
  if (k.dondur === 180) on.push('hflip', 'vflip');
  if (k.dondur === 270) on.push('transpose=cclock');
  if (k.aynala) on.push('hflip');
  const mat = girisMat(m, k.tur);
  on.push(`scale=${y.g}:${y.y}:in_color_matrix=${mat}`, 'setsar=1', 'format=rgb24', ...(k.yesil ? anahtarSuzgeci(k) : []), ...renkSuzgeci(k, H));
  let ox = String(y.x), oy = String(y.t);
  if (k.hareket) {   // ölçek her karede yeniden hesaplanır
    const q = hizIfade(k.hhiz, `min(1,t/${d.toFixed(4)})`);
    const [s0, x0, y0] = hareketDurumu(k, 0), [s1, x1, y1] = hareketDurumu(k, 1);
    const s = `(${s0.toFixed(4)}+${(s1 - s0).toFixed(4)}*${q})`;
    on.push(`scale=w='trunc(${y.g}*${s}/2)*2':h='trunc(${y.y}*${s}/2)*2':eval=frame`);
    ox = `'${y.x + y.g / 2}-w/2+${y.g}*(${x0.toFixed(4)}+${(x1 - x0).toFixed(4)}*${q})'`;
    oy = `'${y.t + y.y / 2}-h/2+${y.y}*(${y0.toFixed(4)}+${(y1 - y0).toFixed(4)}*${q})'`;
  }
  let g;
  const solma = [];
  const saydam = alfa ? ':alpha=1' : '';   // altta satır varsa siyaha değil saydama solar
  if (k.gir) solma.push(`fade=t=in:st=0:d=${Math.min(k.gir, d)}${saydam}`);
  if (k.cik) solma.push(`fade=t=out:st=${Math.max(0, d - k.cik)}:d=${Math.min(k.cik, d)}${saydam}`);
  const son = [...solma, `tpad=stop_mode=clone:stop_duration=1`, YUV709, `format=${alfa ? 'yuva420p' : 'yuv420p'}`, 'setsar=1'].join(',');
  if (p.dolgu === 'bulanik' && !k.yesil) {
    g = `[0:v]split[a][b];[a]setpts=(PTS-STARTPTS)/${k.hiz},fps=${r},scale=${W}:${H}:force_original_aspect_ratio=increase:in_color_matrix=${mat},format=gbrp,crop=${W}:${H},gblur=sigma=${H / 40},setsar=1[bg];`
      + `[b]${on.join(',')}[fg];[bg][fg]overlay=format=gbrp:x=${ox}:y=${oy}:eof_action=repeat,${son}[v]`;
  } else {
    g = `color=black${alfa ? '@0' : ''}:s=${W}x${H}:r=${r}:d=${d},format=${alfa ? 'gbrap' : 'gbrp'}[bg];[0:v]${on.join(',')}[fg];[bg][fg]overlay=format=gbrp:x=${ox}:y=${oy}:eof_action=repeat,${son}[v]`;
  }
  const args = [...giris];
  if (k.tur !== 'foto' && m.ses) {
    const a = ['asetpts=PTS-STARTPTS', ...tempo(k.hiz), ...sesSuzgeci(k, d, k.bas, k.hiz, m.kanal)];
    g += `;[0:a]${a.join(',')},aresample=48000,aformat=channel_layouts=stereo,apad[a]`;
  } else g += `;anullsrc=r=48000:cl=stereo[a]`;
  args.push('-filter_complex', g, '-map', '[v]', '-map', '[a]', '-t', d.toFixed(4),
    ...(alfa ? ['-c:v', 'ffv1', '-level', '3', '-slices', '12', '-pix_fmt', 'yuva420p'] : ['-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '12', '-pix_fmt', 'yuv420p']), ...ETIKET, '-c:a', 'pcm_s16le', cikti);
  return { args, sure: d };
}

/* Hız eğrili geçiş: xfade hep sabit hızlıdır. Bu yüzden geçiş boyunca karelerin zamanı
   eğilir, xfade eğik zamanda çalışır, sonra kareler sırasına göre düz zamana döner. */
const egikZaman = (tur, bas, s) => {
  const q = `((T-${bas.toFixed(6)})/${s.toFixed(6)})`;
  return `settb=1/1000000,setpts='if(between(${q},0,1),${bas.toFixed(6)}+${s.toFixed(6)}*${hizIfade(tur, q)},T)/TB'`;
};

/* Ara dosyaları birleştirir, katmanları ve sesleri ekler.
   medya: yol -> {en, boy, ses};  resimler: yazı katmanı sırası -> png yolu */
function sonIs(p, ara, medya, resimler, cikti) {
  const [W, H] = tuval(p), r = p.fps, T = toplamS(p), alfa = altVar(p);
  const args = [], g = [];
  let n = 0;
  const giris = (...a) => { args.push(...a); return n++; };
  const b = baslar(p);
  ara.forEach(yol => giris('-i', yol));
  let v = '', a = '', gn = 0;
  const bosluk = sure => {   // boş aralık: siyah (altta satır varsa saydam) görüntü ve sessizlik
    const i = gn++;
    g.push(`color=black${alfa ? '@0' : ''}:s=${W}x${H}:r=${r}:d=${sure.toFixed(4)},format=${alfa ? 'yuva420p' : 'yuv420p'},setsar=1,settb=AVTB[bv${i}]`, `anullsrc=r=48000:cl=stereo:d=${sure.toFixed(4)},asettb=AVTB[ba${i}]`);
    return [`[bv${i}]`, `[ba${i}]`];
  };
  const ekle = (v2, a2) => {
    if (!v) { v = v2; a = a2; return; }
    const i = gn++;
    g.push(`${v}${a}${v2}${a2}concat=n=2:v=1:a=1[xx${i}][yy${i}]`, `[xx${i}]settb=AVTB,fps=${r}[xf${i}]`);
    v = `[xf${i}]`; a = `[yy${i}]`;
  };
  ara.forEach((_, i) => {
    g.push(`[${i}:v]settb=AVTB,fps=${r}[c${i}]`, `[${i}:a]asettb=AVTB,asetpts=PTS-STARTPTS[d${i}]`);
    if (p.klipler[i].bosluk > 0) ekle(...bosluk(p.klipler[i].bosluk));
    const s = i ? gecisS(p, i - 1) : 0;
    if (!s) return ekle(`[c${i}]`, `[d${i}]`);
    const o = p.klipler[i - 1], ge = o.gses || 'tri';
    if (o.ghiz) {
      g.push(`${v}${egikZaman(o.ghiz, b[i], s)}[e${i}]`, `[c${i}]${egikZaman(o.ghiz, 0, s)}[f${i}]`);
      v = `[e${i}]`;
    }
    g.push(`${v}[${o.ghiz ? 'f' : 'c'}${i}]xfade=transition=${o.gecis}:duration=${s.toFixed(4)}:offset=${b[i].toFixed(4)},${o.ghiz ? `setpts=N/(${r}*TB),` : ''}settb=AVTB,fps=${r}[x${i}]`);
    g.push(`${a}[d${i}]acrossfade=d=${s.toFixed(4)}:c1=${ge}:c2=${ge}[y${i}]`);
    v = `[x${i}]`; a = `[y${i}]`;
  });
  const kuyruk = T - anaSon(p);   // ana satır bittikten sonra süren üst/alt görüntüler
  if (kuyruk > 0.001) ekle(...bosluk(kuyruk));
  const karisim = [a];
  let no = 0;
  const yer = satirlar(p.katmanlar);
  const sirali = [...p.katmanlar.entries()].sort((x, y) => yer.get(x[1]) - yer.get(y[1]));
  const katmanla = ([i, o]) => {
    const bas = o.bas, uz = Math.min(o.son, T) - bas;
    if (uz <= 0.01) return;
    let kaynak, x, y;
    const an = `enable='between(t,${bas.toFixed(3)},${(bas + uz).toFixed(3)})'`;
    if (o.tip === 'yazi') {
      const R = resimler[i], kare = x2 => Math.round(x2 * r) / r;
      const t0 = kare(bas), t3 = kare(bas + uz), t1 = R.giris ? kare(t0 + R.giris.n / r) : t0, t2 = R.cikis ? kare(t3 - R.cikis.n / r) : t3;
      const bolumler = [];
      if (R.giris) bolumler.push([t0, t1, ['-f', 'image2pipe', '-c:v', 'png', '-framerate', String(r), '-i', R.giris.yol]]);
      if (t2 > t1) bolumler.push([t1, t2, R.dongu ? ['-stream_loop', '-1', '-t', (t2 - t1).toFixed(4), '-i', R.dongu] : ['-i', R.sabit]]);
      if (R.cikis) bolumler.push([Math.max(t1, t2), t3, ['-f', 'image2pipe', '-c:v', 'png', '-framerate', String(r), '-i', R.cikis.yol]]);
      for (const [a0, a1, g3] of bolumler) {
        const idx = giris(...g3);
        g.push(`[${idx}:v]format=rgba,${YUV709},format=yuva420p,setpts=PTS-STARTPTS+${a0.toFixed(4)}/TB[k${no}]`,
          `${v}[k${no}]overlay=eof_action=repeat:enable='gte(t,${(a0 - 0.001).toFixed(4)})*lt(t,${(a1 - 0.001).toFixed(4)})'[o${no}]`);
        v = `[o${no}]`;
        no++;
      }
      return;
    } else {
      const m = medya[o.yol], z = { ...RENKSIZ, ...o };
      const idx = o.tur === 'foto'
        ? giris('-i', o.yol)
        : giris('-ss', String(o.kes), '-t', (uz * z.hiz).toFixed(3), '-i', o.yol);
      const [men, mboy] = z.dondur % 180 ? [m.boy, m.en] : [m.en, m.boy];
      const g2 = cift(W * o.gen), y2 = cift(g2 * mboy / men);
      const f = [`setpts=(PTS-STARTPTS)/${z.hiz}`, `fps=${r}`, ...({ 90: ['transpose=clock'], 180: ['hflip', 'vflip'], 270: ['transpose=cclock'] }[z.dondur] || []), ...(z.aynala ? ['hflip'] : []), `scale=${g2}:${y2}:in_color_matrix=${girisMat(m, o.tur)}`, 'format=rgba'];
      if (o.tur === 'foto') f.splice(1, 1);
      if (o.yesil) f.push(...anahtarSuzgeci(o));
      f.push(...renkSuzgeci(z, H));
      if (o.tur === 'foto' && (z.gir || z.cik)) f.push(`loop=-1:1`, `fps=${r}`, `trim=duration=${uz.toFixed(3)}`);
      if (z.gir || z.cik) f.push('format=rgba');
      if (z.gir) f.push(`fade=t=in:st=0:d=${Math.min(z.gir, uz)}:alpha=1`);
      if (z.cik) f.push(`fade=t=out:st=${Math.max(0, uz - z.cik).toFixed(3)}:d=${Math.min(z.cik, uz)}:alpha=1`);
      if (o.opak < 1) f.push(`colorchannelmixer=aa=${o.opak}`);
      f.push(YUV709, 'format=yuva420p', `setpts=PTS+${bas}/TB`);
      kaynak = `[${idx}:v]${f.join(',')}`;
      x = String(Math.round(o.x * W - g2 / 2));
      y = String(Math.round(o.y * H - y2 / 2));
      if (o.tur !== 'foto' && m.ses && o.ses > 0) {
        g.push(`[${idx}:a]asetpts=PTS-STARTPTS,${[...tempo(z.hiz), ...sesSuzgeci(o, uz, o.kes, z.hiz, m.kanal)].join(',')},aresample=48000,aformat=channel_layouts=stereo,adelay=${Math.round(bas * 1000)}:all=1[pa${no}]`);
        karisim.push(`[pa${no}]`);
      }
    }
    g.push(`${kaynak}[k${no}]`, `${v}[k${no}]overlay=x=${x}:y=${y}:eof_action=${o.tur === 'foto' ? 'repeat' : 'pass'}:${an}[o${no}]`);
    v = `[o${no}]`;
    no++;
  };
  if (alfa) {   // önce alttaki satırlar, sonra saydam yerleriyle ana görüntü
    const ana = v;
    g.push(`color=black:s=${W}x${H}:r=${r}:d=${T.toFixed(4)},format=yuv420p,setsar=1,settb=AVTB[taban]`);
    v = '[taban]';
    sirali.filter(([, o]) => yer.get(o) < 0).forEach(katmanla);
    g.push(`${v}${ana}overlay=eof_action=pass[alt]`);
    v = '[alt]';
  }
  sirali.filter(([, o]) => yer.get(o) >= 0).forEach(katmanla);
  p.sesler.forEach((s, i) => {
    const uz = Math.min(s.uz, T - s.bas);
    if (uz <= 0.01) return;
    const hiz = s.hiz || 1, idx = giris('-ss', String(s.kes), '-t', (uz * hiz).toFixed(3), '-i', s.yol);
    const f = ['asetpts=PTS-STARTPTS', ...tempo(hiz), ...sesSuzgeci(s, uz, s.kes, hiz, medya[s.yol]?.kanal)];
    f.push('aresample=48000', 'aformat=channel_layouts=stereo', `adelay=${Math.round(s.bas * 1000)}:all=1`);
    g.push(`[${idx}:a]${f.join(',')}[s${i}]`);
    karisim.push(`[s${i}]`);
  });
  g.push(`${v}format=yuv420p[vson]`);
  g.push(karisim.length > 1
    ? `${karisim.join('')}amix=inputs=${karisim.length}:duration=first:normalize=0[ason]`
    : `${a}anull[ason]`);
  args.push('-filter_complex', g.join(';'), '-map', '[vson]', '-map', '[ason]', '-t', T.toFixed(4),
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', ...ETIKET, '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', cikti);
  return { args, sure: T };
}

function srtOku(metin) {
  const sn = s => { const m = s.match(/(\d+):(\d+):(\d+)[,.](\d+)/); return m ? +m[1] * 3600 + +m[2] * 60 + +m[3] + +('0.' + m[4]) : null; };
  const sonuc = [];
  for (const blok of metin.replace(/\r/g, '').split(/\n\s*\n/)) {
    const s = blok.trim().split('\n');
    const i = s.findIndex(x => x.includes('-->'));
    if (i < 0) continue;
    const [a, b] = s[i].split('-->').map(sn);
    const yazi = s.slice(i + 1).join('\n').replace(/<[^>]*>/g, '').trim();
    if (a !== null && b !== null && b > a && yazi) sonuc.push({ bas: a, son: b, yazi });
  }
  return sonuc;
}

if (typeof module !== 'undefined') module.exports = { yeniProje, yeniKlip, tuval, sureK, gecisS, baslar, toplamS, klipIsi, sonIs, srtOku, yerlesim, GECISLER, ORANLAR, hareketDurumu, egriTablo, egriVar, tekerKat, etkinProje, egikZaman, yerlestir, satirlar, katmanYap, klipYap, altVar, anaSon, sesSuzgeci, sesKazanci, anahtarAyar, anahtarSuzgeci };
