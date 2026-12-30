'use strict';
const $ = id => document.getElementById(id);
const VIDEO = 'mp4 mov mkv avi webm m4v', FOTO = 'png jpg jpeg webp bmp gif', SES = 'mp3 wav m4a aac ogg flac webm';
const uzantisi = y => y.slice(y.lastIndexOf('.') + 1).toLowerCase();
const adi = y => y.slice(y.lastIndexOf('/') + 1);
const uid = () => Math.random().toString(36).slice(2, 10);
const saat = s => `${Math.floor(s / 60)}:${(Math.floor(s * 10) / 10 % 60).toFixed(1).padStart(4, '0')}`;
let mesajZaman = 0;
const bildir = m => {
  const e = $('mesaj');
  e.textContent = m;
  e.classList.add('gorunur');
  clearTimeout(mesajZaman);
  mesajZaman = setTimeout(() => e.classList.remove('gorunur'), 3500);
};
const iki = n => String(Math.floor(n)).padStart(2, '0');
const zamanKodu = s => `${iki(s / 3600)}:${iki(s / 60 % 60)}:${iki(s % 60)}:${iki((s % 1) * P.fps + 1e-6)}`;
const kisaKod = s => `${iki(s / 60)}:${iki(s % 60)}${s % 1 ? '.5' : ''}`;
const uzunSaat = s => `${iki(s / 3600)}:${iki(s / 60 % 60)}:${iki(s % 60)}`;
const kisaSaat = s => `${iki(s / 60)}:${iki(s % 60)}`;
let kayit = null;   // süren ses kaydı: {bas, sure, kaydedici}

const api = async (komut, veri = {}) => {
  const c = await rpp.call(komut, veri);
  if (c.hata) { bildir(c.hata); throw new Error(c.hata); }
  return c;
};

// büyük veriyi (yazı kareleri, ses kaydı) dosyaya yazar, yolunu döndürür
let kapiAdres = null;
async function veriYolla(uzanti, parcalar) {
  kapiAdres ??= (await api('kapi')).adres;
  const r = await fetch(kapiAdres + uzanti, { method: 'POST', body: new Blob(parcalar, { type: 'text/plain' }) });
  if (!r.ok) { bildir('Veri yazılamadı'); throw new Error('Veri yazılamadı'); }
  return (await r.json()).yol;
}

let P = yeniProje(), secili = null, an = 0, oynuyor = false, surukleniyor = false;
let projeYolu = '';

const hepsi = () => [...P.klipler, ...P.katmanlar, ...P.sesler];
const bul = id => hepsi().find(x => x.uid === id);
const liste = o => [P.klipler, P.katmanlar, P.sesler].find(l => l.includes(o));
const secilen = () => bul(secili);
// klipler yoksa yazı ve sesler de görülebilsin
const uzunluk = () => Math.max(toplamS(P), kayit ? kayit.bas + kayit.sure : 0, ...P.katmanlar.map(o => o.son), ...P.sesler.map(s => s.bas + s.uz), 0);

/* ---------- çoklu seçim ve grup ---------- */
let secililer = new Set();   // secili bu kümedeyse seçim çokludur, değilse yalnız secili
const secimListesi = () => secililer.has(secili) ? hepsi().filter(x => secililer.has(x.uid)) : secilen() ? [secilen()] : [];
const kilitliMi = x => !!bolgeler.get(x.uid)?.classList.contains('kilitli');
const grubu = x => x.grup ? hepsi().filter(q => q.grup === x.grup && !kilitliMi(q)) : [x];
function secimYap(l, ana = l.at(-1)) {
  secililer = new Set(l.length > 1 ? l.map(x => x.uid) : []);
  secili = ana?.uid ?? null;
}
const sonu = x => P.klipler.includes(x) ? baslar(P)[P.klipler.indexOf(x)] + sureK(x) : x.uz !== undefined ? x.bas + x.uz : x.son;
const basi = x => P.klipler.includes(x) ? baslar(P)[P.klipler.indexOf(x)] : x.bas;

function grupla() {
  const l = secimListesi();
  if (l.length < 2) return bildir('Gruplamak için en az iki parça seç');
  const g = uid();
  l.forEach(x => { x.grup = g; });
  degisti(); panel(); bildir(`${l.length} parça gruplandı`);
}
function grupCoz() {
  const l = secimListesi().filter(x => x.grup);
  if (!l.length) return bildir('Seçimde grup yok');
  l.forEach(x => { delete x.grup; });
  degisti(); panel(); bildir('Grup çözüldü');
}
const tumunuSec = () => { secimYap(hepsi().filter(x => !kilitliMi(x))); kesim = null; panel(); ciz(); };

// ana satırın sırası değişince komşusu değişen kliplerin geçişi kalkar
function gecisleriAyikla(once) {
  P.klipler.forEach((k, i) => { if (k.gecis && P.klipler[i + 1]?.uid !== once.get(k.uid)) k.gecis = ''; });
}
const komsular = () => new Map(P.klipler.map((k, i) => [k.uid, P.klipler[i + 1]?.uid]));
// üst, alt ve ses satırında aynı yere binen parça boş satıra geçer
function cakisanlariAyir(l) {
  for (const x of l) {
    const L = liste(x);
    if (L === P.klipler || x.sira === undefined) continue;
    x.sira = satirBul(satirlar(L.filter(q => q !== x)), x, x.sira, x.sira < 0 ? -1 : 1);
  }
}
// seçilenlerin hepsini f saniye kaydırır; tutulan: farenin tuttuğu parça
function topluKaydir(l, f, tutulan) {
  f = Math.max(f, -Math.min(...l.map(basi)));
  const ana = l.filter(x => P.klipler.includes(x));
  if (ana.length) {
    const once = komsular(), yerler = klipYerleri(), ref = ana.includes(tutulan) ? tutulan : ana[0], eski = basi(ref);
    if (P.miknatis) {   // seçilenler blok halinde sıraya girer
      const kalan = yerler.filter(([k]) => !ana.includes(k));
      const orta = eski + f + sureK(ref) / 2;
      const n = kalan.filter(([k, b]) => b + sureK(k) / 2 < orta).length;
      const yeni = kalan.map(([k]) => k);
      yeni.splice(n, 0, ...ana);
      ana.forEach(k => { k.bosluk = 0; });
      P.klipler = yeni;
    } else P.klipler = yerlestir(yerler.map(([k, b]) => [k, ana.includes(k) ? Math.max(0, kareyeYuvarla(b + f)) : b]));
    gecisleriAyikla(once);
    if (P.miknatis) f = basi(ref) - eski;   // ötekiler de klip kadar kayar
  }
  for (const x of l) {
    if (ana.includes(x)) continue;
    const bas = Math.max(0, x.bas + f);
    if (x.uz === undefined) x.son += bas - x.bas;
    x.bas = bas;
  }
  cakisanlariAyir(l);
}
// parçaların kopyasını, ilki t anında başlayacak şekilde koyar
function kopyaKoy(l, t) {
  if (!l.length) return;
  satirlariSabitle();
  const fark = t - Math.min(...l.map(x => x.yer)), gruplar = new Map(), yeniler = [];
  const once = komsular();
  for (const { yer: yeri_, dizi, ...x } of [...l].sort((a, b) => a.yer - b.yer)) {
    const y = { ...x, uid: uid(), bosluk: 0 };
    if (y.grup) { if (!gruplar.has(y.grup)) gruplar.set(y.grup, uid()); y.grup = gruplar.get(y.grup); }
    const bas = Math.max(0, yeri_ + fark);
    if (dizi === 'klipler') { y.gecis = ''; anayaKoy(y, bas + (P.miknatis ? sureK(y) / 2 + 0.001 : 0)); }
    else {
      if (y.uz === undefined) y.son = bas + (y.son - y.bas);
      y.bas = bas;
      P[dizi].push(y);
    }
    yeniler.push(y);
  }
  gecisleriAyikla(once);
  cakisanlariAyir(yeniler);
  secimYap(yeniler);
  degisti(); panel(); bildir(yeniler.length + ' parça eklendi');
}
const kopyala = l => l.map(x => ({ ...x, yer: basi(x), dizi: ['klipler', 'katmanlar', 'sesler'].find(a => P[a].includes(x)) }));

/* ---------- videoyu sese dönüştürme ---------- */
const sesliVideo = x => x.tip !== 'yazi' && x.uz === undefined && x.tur === 'video' && !!MEDYA[x.yol]?.ses;
// videonun sesini anlatan ses parçası; hız aynen taşınır
function sesParcasi(x) {
  const klip = P.klipler.includes(x), [sgir, scik] = sesSolma(x), hiz = x.hiz || 1;
  return { uid: uid(), yol: x.yol, bas: basi(x), kes: klip ? x.bas : x.kes, uz: klip ? sureK(x) : x.son - x.bas, hiz, ses: x.ses || 1, sgir, scik, segri: x.segri, zarf: x.zarf, bas_: x.bas_, tiz: x.tiz, denge: x.denge };
}
const ayrilmis = x => x.ayrildi && !x.ses;   // sesi zaten ayrı parçada
// çizelgede: görüntü kalkar, sesi aynı yerde ses parçası olur
function seseDonustur(l = secimListesi()) {
  const video = l.filter(sesliVideo);
  if (!video.length) return bildir('Seçimde sesli video yok');
  satirlariSabitle();
  const yeniler = video.filter(x => !ayrilmis(x)).map(x => ({ ...sesParcasi(x), grup: x.grup, not: x.not }));
  const once = komsular();
  P.klipler = yerlestir(klipYerleri().filter(([k]) => !video.includes(k)));   // yeri boş kalır, zamanlama bozulmaz
  gecisleriAyikla(once);
  P.katmanlar = P.katmanlar.filter(o => !video.includes(o));
  P.sesler.push(...yeniler);
  secimYap(yeniler);
  degisti(); panel(); bildir('Sese dönüştürüldü');
}
// sesi videodan ayırır: görüntü yerinde kalıp susar, sesi ayrı parça olur
function sesiAyir(l = secimListesi()) {
  const video = l.filter(x => sesliVideo(x) && !ayrilmis(x));
  if (!video.length) return bildir(l.some(sesliVideo) ? 'Sesi zaten ayrılmış' : 'Seçimde sesli video yok');
  satirlariSabitle();
  const yeniler = video.map(sesParcasi);
  video.forEach(x => { [x.sgir, x.scik] = sesSolma(x); x.ses = 0; x.ayrildi = true; });
  P.sesler.push(...yeniler);
  secimYap(yeniler);
  degisti(); panel(); bildir('Ses videodan ayrıldı');
}
// medyada: videonun sesinden MP3 dosyası çıkarır
async function mp3Cikar(yol) {
  const m = await medyaBilgi(yol), ad = adi(yol).replace(/\.[^.]+$/, '');
  const hedef = (await yeniYol('mp3')).replace(/[^/]+$/, q => `${ad} (ses) ${q}`);
  if (!await isYap('Sese dönüştürülüyor', [{ args: ['-i', yol, '-vn', '-c:a', 'libmp3lame', '-q:a', '2', hedef], sure: m.sure || 1 }])) return;
  await iceAktar(hedef);
  bildir('MP3 medyaya eklendi: ' + hedef);
}

/* ---------- solma üçgenleri ---------- */
// video parçasının baş ve sonunda: tutup içeri çekince o kadar saniyede belirir / kaybolur
function solmaCiz(el, x, uz) {
  let s = el.querySelector('.solmaCiz');
  if (!s) {
    el.insertAdjacentHTML('beforeend', '<svg class="solmaCiz" viewBox="0 0 100 100" preserveAspectRatio="none"><path class="golge"/><path class="cizgi"/></svg><b class="ucg bas" title="Açılış solması: sağa sürükle"></b><b class="ucg son" title="Kapanış solması: sola sürükle"></b>');
    s = el.querySelector('.solmaCiz');
  }
  const [gir, cik] = x.uz === undefined ? [x.gir || 0, x.cik || 0] : sesSolma(x);
  const g = sinirla(gir / uz, 0, 1) * 100, c = sinirla(cik / uz, 0, 1) * 100;
  s.firstChild.setAttribute('d', (g ? `M0 0H${g}L0 100Z` : '') + (c ? `M100 0H${100 - c}L100 100Z` : ''));
  s.lastChild.setAttribute('d', (g ? `M0 100L${g} 0` : '') + (c ? `M100 100L${100 - c} 0` : ''));
  const [bas, son] = el.querySelectorAll('.ucg');
  bas.style.left = `clamp(1px, calc(${g}% - 7px), calc(100% - 15px))`;
  son.style.left = `clamp(1px, calc(${100 - c}% - 7px), calc(100% - 15px))`;
  bas.classList.toggle('dolu', g > 0);
  son.classList.toggle('dolu', c > 0);
}
function solmaSurukle(e, x) {
  const bas = e.target.classList.contains('bas'), ses = x.uz !== undefined;
  const [alan, diger] = (ses ? ['sgir', 'scik'] : ['gir', 'cik'])[bas ? 'slice' : 'reverse']();
  [x.sgir, x.scik] = sesSolma(x);   // görüntü solarken sesin ayarı değişmesin
  const uz = ses ? x.uz : P.klipler.includes(x) ? sureK(x) : x.son - x.bas, ilk = x[alan] || 0, x0 = e.clientX;
  oynat(false);
  secimYap([x]); kesim = null; panel();
  surukleniyor = true;
  $('cizelge').classList.add('surukle2');
  const yazi = document.createElement('div');
  yazi.id = 'hayalet';
  document.body.append(yazi);
  const hareket = ev => {
    const f = (ev.clientX - x0) / pps * (bas ? 1 : -1);
    const v = sinirla(ilk + f, 0, uz - (x[diger] || 0));
    x[alan] = v < 0.05 ? 0 : +v.toFixed(2);
    yazi.textContent = (bas ? 'Açılış ' : 'Kapanış ') + x[alan].toFixed(1) + ' sn';
    yazi.style.left = ev.clientX + 10 + 'px';
    yazi.style.top = ev.clientY - 30 + 'px';
    ciz();
  };
  const birak = () => {
    removeEventListener('pointermove', hareket);
    removeEventListener('pointerup', birak);
    removeEventListener('pointercancel', birak);
    surukleniyor = false;
    $('cizelge').classList.remove('surukle2');
    yazi.remove();
    degisti(); panel();
  };
  hareket(e);
  addEventListener('pointermove', hareket);
  addEventListener('pointerup', birak);
  addEventListener('pointercancel', birak);
}

/* ---------- notlar ---------- */
const notIkonu = '<svg viewBox="0 0 24 24"><path d="M5 3h10l4 4v14H5zM15 3v4h4M8 12h8M8 16h5"/></svg>';
function notIsareti(el, x) {
  let b = el.querySelector('.notI');
  if (!x.not) return b?.remove();
  if (!b) { el.insertAdjacentHTML('beforeend', `<b class="notI">${notIkonu}</b>`); b = el.lastChild; }
  b.title = x.not;
}
function notAc(x = secilen()) {
  if (!x) { sekme('not'); return $('projeNotu')?.focus(); }
  secimYap([x]); kesim = null;
  $('hizli').classList.remove('kucuk');
  panel(); ciz();
  const t = $('parcaNotu');
  t.scrollIntoView({ block: 'nearest' });
  t.focus();
}
const parcaAdi = x => x.tip === 'yazi' ? x.yazi.replace(/\n/g, ' ') : adi(x.yol);
function notListesi() {
  const l = $('notlar');
  if (!l) return;
  l.textContent = '';
  const notlu = hepsi().filter(x => x.not).sort((a, b) => basi(a) - basi(b));
  for (const x of notlu) {
    const b = document.createElement('button');
    b.innerHTML = '<small></small><span></span>';
    b.firstChild.textContent = kisaSaat(basi(x)) + ' · ' + parcaAdi(x);
    b.lastChild.textContent = x.not;
    b.onclick = () => { oynat(false); git(basi(x) + 0.001); notAc(x); };
    l.append(b);
  }
  if (!notlu.length) l.innerHTML = '<p class="ipucu">Bir parçaya sağ tıkla, “Not ekle” de. Notlar burada sıralanır, tıklayınca oraya gider. Videoya yazılmaz.</p>';
}
function notSekmesi() {
  const k = $('s-not');
  k.innerHTML = '<textarea id="projeNotu" rows="4" placeholder="Bu video için notların…"></textarea><h6>Parça notları</h6><div id="notlar"></div>';
  const t = $('projeNotu');
  t.value = P.not || '';
  t.oninput = () => { P.not = t.value; };
  t.onchange = degisti;
  notListesi();
}

/* ---------- presetler: tek tıkla bütün ayar ---------- */
const ANIM_ALAN = ['giris', 'cikis', 'gsure', 'csure', 'ahiz', 'aguc', 'asira', 'dongu', 'dsure', 'dguc'];
const YAZI_ALAN = ['font', 'renk', 'boyut', 'kalin', 'italik', 'buyukHarf', 'altcizgi', 'hiza', 'renk2Acik', 'renk2', 'renkYon', 'kontur', 'konturRenk', 'konturKalin', 'kontur2', 'kontur2Renk', 'icbos', 'zemin', 'zeminRenk', 'zeminSaydam', 'zeminYuvar', 'golge', 'golgeRenk', 'golgeUzak', 'golgeAci', 'golgeYum', 'derin', 'derinRenk', 'kavis', 'aralik', 'satir', 'saydam', 'aci', ...ANIM_ALAN];
const VIDEO_ALAN = ['hareket', 'hguc', 'hhiz', 'hz0', 'hx0', 'hy0', 'hz1', 'hx1', 'hy1', 'gir', 'cik', 'parlaklik', 'kontrast', 'doygunluk', 'ton', 'gri', 'sepya', 'bulanik', 'egri', 'teker'];
const YAZI_BOS = { font: 'Segoe UI', renk: '#ffffff', boyut: 0.07, kalin: true, italik: false, buyukHarf: false, altcizgi: false, hiza: '', renk2Acik: false, renk2: '#c58bff', renkYon: '', kontur: true, konturRenk: '#000000', konturKalin: 0.12, kontur2: false, kontur2Renk: '#ffffff', icbos: false, zemin: false, zeminRenk: '#000000', zeminSaydam: 0.65, zeminYuvar: 0.18, golge: '', golgeRenk: '#000000', golgeUzak: 0.08, golgeAci: 90, golgeYum: 0.15, derin: 0, derinRenk: '#7a2cff', kavis: 0, aralik: 0, satir: 1.2, saydam: 1, aci: 0, giris: '', cikis: '', gsure: 0.5, csure: 0.5, ahiz: '', aguc: 1, asira: '', dongu: '', dsure: 1.5, dguc: 1 };
const VIDEO_BOS = { hareket: '', hguc: 1, hhiz: '', gir: 0, cik: 0, parlaklik: 1, kontrast: 1, doygunluk: 1, ton: 0, gri: 0, sepya: 0, bulanik: 0, egri: [0.25, 0.5, 0.75], teker: [0, 0] };
const HAZIR_ANIM = [
  ['Yok', {}],
  ['Yumuşak', { giris: 'belir', cikis: 'belir' }],
  ['Alttan', { giris: 'yukari', cikis: 'asagi' }],
  ['Enerjik', { giris: 'harfbuyu', cikis: 'buyu' }],
  ['Daktilo', { giris: 'daktilo', cikis: 'belir', gsure: 1.2 }],
  ['Glitch', { giris: 'glitch', cikis: 'glitch' }],
  ['Sinema', { giris: 'genisle', cikis: 'bulanik', gsure: 1.2, csure: 0.8 }],
  ['Dalgalı', { giris: 'harf', cikis: 'belir', dongu: 'dalga' }],
];
const HAZIR_VIDEO = [
  ['Temiz', {}],
  ['Yumuşak aç-kapa', { gir: 0.8, cik: 0.8 }],
  ['Yavaş yakınlaş', { hareket: 'yakinlas', hhiz: 'yumusak' }],
  ['Sinema', { kontrast: 1.2, doygunluk: 0.8, parlaklik: 0.95, sepya: 0.15, gir: 1, cik: 1, hareket: 'yakinlas', hguc: 0.5 }],
  ['Canlı', { doygunluk: 1.4, kontrast: 1.1 }],
  ['Siyah beyaz', { gri: 1, kontrast: 1.1 }],
  ['Eski film', { sepya: 0.8, kontrast: 0.9, gir: 0.5, cik: 0.5 }],
];
let presetler = [];   // kullanıcının kaydettikleri: {ad, tur: 'yazi' | 'video', ayar}
const presetleriOku = () => api('preset').then(c => {
  if (c.metin) presetler = JSON.parse(c.metin);
  if (acikSekme === 'yazi') sekme('yazi');
}).catch(() => {});
const presetleriYaz = () => api('preset', { metin: JSON.stringify(presetler) });
const secAlan = (o, alanlar) => Object.fromEntries(alanlar.filter(a => o[a] !== undefined).map(a => [a, structuredClone(o[a])]));
// bos: presette olmayan ayar varsayılana döner; yalnız animasyon presetinde öteki ayarlara dokunulmaz
function presetUygula(l, tur, ayar, alanlar) {
  const bos = tur === 'yazi' ? YAZI_BOS : VIDEO_BOS;
  for (const x of l) {
    if (tur === 'video') [x.sgir, x.scik] = sesSolma(x);   // görüntü presetinde sesin solması değişmesin
    Object.assign(x, secAlan({ ...bos, ...ayar }, alanlar));
    if (tur === 'video') { const uz = P.klipler.includes(x) ? sureK(x) : x.son - x.bas; x.gir = Math.min(x.gir, uz / 2); x.cik = Math.min(x.cik, uz / 2); }
  }
  degisti(); panel();
  bildir(l.length > 1 ? `${l.length} parçaya uygulandı` : 'Preset uygulandı');
}
const yaziMi = x => x.tip === 'yazi';
const goruntuMu = x => x.tip !== 'yazi' && x.uz === undefined;
// panel bölümü: hazırlar, kaydedilenler ve "bunu preset yap"
function presetBolumu(el, l, tur) {
  const yazi = tur === 'yazi';
  const sira = (baslik, liste_, alanlar, silinir) => {
    if (!liste_.length) return;
    el('small', baslik);
    const d = el('div');
    d.className = 'dizi presetler';
    for (const p of liste_) {
      const [ad, ayar] = silinir ? [p.ad, p.ayar] : p;
      const b = el('button', ad, d);
      b.onclick = () => presetUygula(l, tur, ayar, alanlar);
      if (!silinir) continue;
      const s = el('i', '×', b);
      s.title = 'Preseti sil';
      s.onclick = e => { e.stopPropagation(); presetler = presetler.filter(q => q !== p); presetleriYaz(); panel(); };
    }
  };
  sira('Senin presetlerin', presetler.filter(p => p.tur === tur), yazi ? YAZI_ALAN : VIDEO_ALAN, true);
  if (yazi) {
    sira('Stil', HAZIR_YAZILAR, YAZI_ALAN);
    sira('Yalnız animasyon', HAZIR_ANIM, ANIM_ALAN);
  } else sira('Hazır', HAZIR_VIDEO, VIDEO_ALAN);
  const d = el('div');
  d.className = 'presetKaydet';
  const ad = el('input', '', d);
  ad.type = 'text'; ad.maxLength = 30; ad.placeholder = 'Preset adı';
  const kaydet = () => {
    const isim = ad.value.trim() || `Preset ${presetler.filter(p => p.tur === tur).length + 1}`;
    presetler = [...presetler.filter(p => !(p.tur === tur && p.ad === isim)), { ad: isim, tur, ayar: secAlan(l[0], yazi ? YAZI_ALAN : VIDEO_ALAN) }];
    presetleriYaz(); panel();
    if (acikSekme === 'yazi') sekme('yazi');
    bildir('Preset kaydedildi: ' + isim);
  };
  ad.onkeydown = e => { if (e.key === 'Enter') kaydet(); };
  el('button', 'Bu ayarı kaydet', d).onclick = kaydet;
}

/* ---------- tek dosyalık proje paketi (.vfiley) ---------- */
const PAKET_DIZILERI = ['klipler', 'katmanlar', 'sesler', 'fontlar'];
async function paketKaydet(hedef) {
  const yollar = [...new Set([...P.medya, ...PAKET_DIZILERI.flatMap(a => (P[a] || []).map(x => x.yol))].filter(Boolean))];
  const adlar = new Map(yollar.map((y, i) => [y, `m${i}.${uzantisi(y).replace(/[^a-z0-9]/g, '').slice(0, 5) || 'bin'}`]));
  const kopya = JSON.parse(JSON.stringify(P)), ic = y => 'paket:' + adlar.get(y);
  kopya.medya = kopya.medya.map(ic);
  PAKET_DIZILERI.forEach(a => (kopya[a] || []).forEach(x => { if (x.yol) x.yol = ic(x.yol); }));
  const paket = { mod: 'paketle', hedef, proje: JSON.stringify(kopya), dosyalar: yollar.map(yol => ({ yol, ad: adlar.get(yol) })) };
  try { if (await isYap('Proje paketleniyor', [{ paket, sure: 1 }])) bildir('Proje paketi kaydedildi: ' + hedef); }
  finally { await api('temizle'); }
}
async function paketAc(yol) {
  const { klasor: yer } = await api('paketyeri');
  try {
    if (!await isYap('Proje açılıyor', [{ paket: { mod: 'ac', paket: yol, klasor: yer }, sure: 1 }])) return false;
  } finally { await api('temizle'); }
  const c = await api('oku', { yol: yer + '/proje.json' });
  if (!c.metin) { bildir('Bu dosyada proje yok'); return false; }
  const p = JSON.parse(c.metin), dis = y => typeof y === 'string' && /^paket:m\d+\.[a-z0-9]{1,5}$/.test(y) ? `${yer}/${y.slice(6)}` : null;
  // paketin dışındaki bir yolu gösteren kayıt alınmaz
  p.medya = (p.medya || []).map(dis).filter(Boolean);
  for (const a of PAKET_DIZILERI) p[a] = (p[a] || []).filter(x => x.tip === 'yazi' || dis(x.yol)).map(x => x.tip === 'yazi' ? x : { ...x, yol: dis(x.yol) });
  await projeYukle(JSON.stringify(p));
  degisti();
  return true;
}
async function projeAc(yol) {
  if (uzantisi(yol) === 'vfiley') { if (await paketAc(yol)) projeYolu = ''; return; }
  const c = await api('oku', { yol });
  await projeYukle(c.metin);
  projeYolu = yol;
}

/* ---------- medya ---------- */
async function medyaBilgi(yol) {
  if (MEDYA[yol]) return MEDYA[yol];
  const c = await api('bilgi', { yol });
  const pr = JSON.parse(c.probe);
  const v = pr.streams.find(s => s.codec_type === 'video' && !s.disposition?.attached_pic);
  const donuk = Math.abs(v?.side_data_list?.find(x => x.rotation !== undefined)?.rotation || 0) % 180 === 90;
  return MEDYA[yol] = {
    id: c.id, url: c.url,
    sure: parseFloat(pr.format.duration) || 0,
    en: (donuk ? v?.height : v?.width) || 0,
    boy: (donuk ? v?.width : v?.height) || 0,
    renk: v?.color_space && v.color_space !== 'unknown' ? v.color_space : '',
    kanal: pr.streams.find(s => s.codec_type === 'audio')?.channels || 0,
    ses: pr.streams.some(s => s.codec_type === 'audio'),
  };
}

/* ---------- yazı tipleri ---------- */
const FONTLAR = {
  Sade: [['Montserrat'], ['Poppins', 'Poppins-Regular', '400'], ['Poppins', 'Poppins-Bold', '700'], ['Comfortaa'], ['Baloo 2', 'Baloo2'], ['Segoe UI', ''], ['Arial', ''], ['Verdana', ''], ['Trebuchet MS', ''], ['Bahnschrift', ''], ['Calibri', ''], ['Candara', '']],
  Kalın: [['Anton'], ['Bebas Neue', 'BebasNeue'], ['Oswald'], ['Archivo Black', 'ArchivoBlack'], ['Russo One', 'RussoOne'], ['Teko'], ['Black Ops One', 'BlackOpsOne'], ['Rubik Mono One', 'RubikMonoOne'], ['Impact', ''], ['Arial Black', '']],
  Eğlenceli: [['Bangers'], ['Righteous'], ['Bungee'], ['Shrikhand'], ['Audiowide'], ['Monoton'], ['Comic Sans MS', '']],
  'El yazısı': [['Pacifico'], ['Lobster'], ['Dancing Script', 'DancingScript'], ['Caveat'], ['Great Vibes', 'GreatVibes'], ['Segoe Print', ''], ['Segoe Script', ''], ['Ink Free', ''], ['Gabriola', '']],
  Serifli: [['Playfair Display', 'PlayfairDisplay'], ['Abril Fatface', 'AbrilFatface'], ['Cinzel'], ['Georgia', ''], ['Times New Roman', ''], ['Palatino Linotype', ''], ['Constantia', ''], ['Cambria', '']],
  Daktilo: [['VT323'], ['Press Start 2P', 'PressStart2P'], ['Consolas', ''], ['Courier New', ''], ['Lucida Console', '']],
};
// uygulamayla gelenler; tek kalınlığı olanlarda tarayıcı sahte kalın çizmesin diye aralık geniş verilir
const fontHazir = Promise.all(Object.values(FONTLAR).flat().filter(f => f[1] !== '').map(([ad, dosya, kalin]) => {
  const f = new FontFace(ad, `url(/fontlar/${dosya || ad}.ttf)`, { weight: kalin || '100 900' });
  document.fonts.add(f);
  return f.load().catch(() => {});
}));
const kurulu = (() => {   // Windows yazı tipi bu bilgisayarda var mı?
  const c = document.createElement('canvas').getContext('2d'), olc = f => { c.font = `40px ${f}`; return c.measureText('mWilğş0@').width; };
  const taban = { monospace: olc('monospace'), serif: olc('serif') };
  return ad => ['monospace', 'serif'].some(t => olc(`"${ad}", ${t}`) !== taban[t]);
})();
const ozelFontlar = new Map();   // ad -> yükleme sözü
function fontYukle({ ad, yol }) {
  if (!ozelFontlar.has(ad)) ozelFontlar.set(ad, (async () => {
    const f = new FontFace(ad, `url("${(await api('font', { yol })).url}")`, { weight: '100 900' });
    await f.load();
    document.fonts.add(f);
  })());
  return ozelFontlar.get(ad).catch(() => { ozelFontlar.delete(ad); bildir('Yazı tipi açılamadı: ' + ad); return false; }).then(q => q !== false);
}
async function fontEkle(yol) {
  const ad = adi(yol).replace(/\.[^.]+$/, '').replace(/["\\]/g, '');
  if (!await fontYukle({ ad, yol })) return;
  P.fontlar = [...(P.fontlar || []).filter(f => f.ad !== ad), { ad, yol }];
  const x = secilen();
  if (x?.tip === 'yazi') x.font = ad;
  degisti(); panel(); bildir('Yazı tipi eklendi: ' + ad);
}

/* ---------- geçmiş ve otomatik kayıt ---------- */
let gecmis = [JSON.stringify(P)], yer = 0, otoZaman = 0;
function degisti() {
  // boşalan satırın kilit/gizle durumu, oraya sonradan konacak parçaya kalmasın
  const dolu = new Set(['ana', 'ust', 'ses', 'ust0', 'ses0', ...[...satirlar(P.katmanlar).values()].map(n => 'ust' + n), ...[...satirlar(P.sesler).values()].map(n => 'ses' + n)]);
  if (Object.keys(P.iz).some(k => !dolu.has(k))) P.iz = Object.fromEntries(Object.entries(P.iz).filter(([k]) => dolu.has(k)));
  const s = JSON.stringify(P);
  if (s !== gecmis[yer]) {
    gecmis = gecmis.slice(Math.max(0, yer - 99), yer + 1);
    gecmis.push(s);
    for (let boy = gecmis.reduce((t, q) => t + q.length, 0); boy > 8e6 && gecmis.length > 10;) boy -= gecmis.shift().length;
    yer = gecmis.length - 1;
    clearTimeout(otoZaman);
    otoZaman = setTimeout(() => api('yaz', { yol: '', metin: s }), 800);
  }
  ciz();
  notListesi();
}
// müzik parçasının üstünde ses çizgisi ve solmalar; yalnız ayarlanmışsa
function sesCizgisi(el, x) {
  let s = el.querySelector('.sesCizgi');
  const var_ = x.uid !== 'kayit' && (x.zarf?.length || sesSolma(x).some(Boolean));
  if (!var_) return s?.remove();
  if (!s) { el.insertAdjacentHTML('beforeend', '<svg class="sesCizgi" viewBox="0 0 100 100" preserveAspectRatio="none"><path/></svg>'); s = el.lastChild; }
  s.firstChild.setAttribute('d', 'M' + sesYolu(x, 100, 100));
}
function gecmiseGit(n) {
  if (n < 0 || n >= gecmis.length) return;
  oynat(false);
  yer = n;
  P = JSON.parse(gecmis[n]);
  clearTimeout(otoZaman);
  otoZaman = setTimeout(() => api('yaz', { yol: '', metin: gecmis[yer] }), 800);
  panel();
  medyaCiz();
  ciz();
  if (acikSekme === 'not') notSekmesi();
}
async function projeYukle(metin) {
  const p = { ...yeniProje(), ...JSON.parse(metin) };
  const eksik = [];
  for (const o of p.katmanlar) {
    if (o.anim === 'belir') Object.assign(o, { giris: 'belir', cikis: 'belir' });
    if (o.anim === 'kaydir') o.giris = 'yukari';
    delete o.anim;
  }
  const kullanilan = [...p.klipler, ...p.katmanlar, ...p.sesler];
  p.medya = [...new Set([...p.medya, ...kullanilan.map(x => x.yol).filter(Boolean)])];
  for (const x of [...p.medya.map(yol => ({ yol })), ...kullanilan]) {
    if (!x.yol) continue;
    try { await medyaBilgi(x.yol); } catch { eksik.push(x.yol); }
  }
  p.medya = p.medya.filter(y => !eksik.includes(y));
  await Promise.all((p.fontlar || []).map(fontYukle));
  for (const l of ['klipler', 'katmanlar', 'sesler']) p[l] = p[l].filter(x => !eksik.includes(x.yol));
  oynat(false);
  P = p; secili = null; an = 0;
  gecmis = [JSON.stringify(P)]; yer = 0;
  panel(); medyaCiz(); sigdir();
  if (acikSekme === 'not') notSekmesi();
  if (eksik.length) bildir('Bulunamayan dosya atlandı: ' + eksik.map(adi).join(', '));
}

/* ---------- oynatma ---------- */
function git(t) { if (!kayit) an = sinirla(t, 0, Math.max(0, uzunluk())); }
function oynat(evet) {
  oynuyor = evet && uzunluk() > 0;
  if (oynuyor) {
    sesBaglami ??= new AudioContext();
    sesBaglami.resume();
    if (an >= uzunluk() - 0.05) an = 0;
  }
  $('oynat').classList.toggle('duraklat', oynuyor);
}
let tekrar = false;
let onceki = performance.now();
function dongu(simdi) {
  requestAnimationFrame(dongu);
  const dt = Math.min(0.1, Math.max(0, (simdi - onceki) / 1000));
  onceki = simdi;
  if (kayit) {
    // kayıtta saat gerçek zamandır: video bitse de imleç ilerler
    kayit.sure = (performance.now() - kayit.t0) / 1000;
    an = kayit.bas + kayit.sure;
    if (oynuyor && an >= toplamS(P)) oynat(false);
    if (simdi - (kayit.cizildi || 0) > 100) { kayit.cizildi = simdi; ciz(); }
  } else if (oynuyor) {
    // video yüklenirken saat bekler
    const bekle = [...ogeler.values()].some(o => o.el.seeking && o.kazanc && o.kazanc.gain.value > 0);
    if (!bekle) an += dt;
    if (an >= uzunluk()) { if (tekrar) an = 0; else { an = uzunluk(); oynat(false); } }
  }
  // tam sonda son kare görünsün
  yakinlasAdim();
  galeriCiz(simdi / 1000);
  ciz2(etkinProje(P), !oynuyor && !kayit && uzunluk() && an >= uzunluk() ? uzunluk() - 0.001 : an, oynuyor);
  const x = an * pps;
  $('cizgi').style.left = x + 'px';
  $('simdi').textContent = kisaSaat(an);
  $('toplam').textContent = kisaSaat(uzunluk());
  $('kodKutu').textContent = uzunSaat(an);
  const oranI = uzunluk() ? sinirla(an / uzunluk(), 0, 1) : 0;
  $('tara').value = oranI;
  $('tara').style.setProperty('--dolu', oranI * 100 + '%');
  const c = $('cizelge');
  if ((oynuyor || kayit) && (x > c.scrollLeft + c.clientWidth - 60 || x < c.scrollLeft)) c.scrollLeft = x - 60;
}

/* ---------- çizelge ---------- */
const ikon = p => `<svg viewBox="0 0 24 24">${p}</svg>`;
const IKON = {
  gecis: ikon('<path d="M4 6v12l8-6zM20 6v12l-8-6z"/>'),
  film: ikon('<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M8 5v14M16 5v14M3 12h5M16 12h5"/>'),
  yazi: ikon('<path d="M6 7V5h12v2M12 5v14M10 19h4"/>'),
  efekt: ikon('<circle cx="12" cy="12" r="9"/><path d="M6 18 18 6M10 20 20 10M4 14 14 4"/>'),
  mik: ikon('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'),
  kilit: ikon('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'),
  sessiz: ikon('<path d="M11 5 6 9H3v6h3l5 4zM15.5 8.5a5 5 0 0 1 0 7"/>'),
  gizli: ikon('<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
};
let zumHedef = null;
let pps = 50;   // saniye başına piksel; süre değişse de ölçek sabit kalır
const olcek = () => pps;
const bolgeler = new Map();   // uid -> div

// [satır no, parçalar], alttan üste; dolu satırların ucunda hep boş bir satır durur, oraya bırakınca yeni satır açılır
function seritle(l, alt = false) {
  const yer = satirlar(l), no = [...yer.values()];
  const ust = Math.max(-1, ...no) + 1, dip = alt ? Math.min(0, ...no) - 1 : 0;
  return Array.from({ length: ust - dip + 1 }, (_, i) => [dip + i, l.filter(o => yer.get(o) === dip + i)]);
}

function dalga(el, m, bas, hiz) {   // kaynağın dalgasından yalnız kullanılan bölümü gösterir
  const s = el.style;
  s.webkitMaskSize = `${m.sure * pps / hiz}px 100%`;
  s.webkitMaskPosition = `${-bas * pps / hiz}px 0`;
  const url = `url("/dalga/${m.id}")`;
  if (s.webkitMaskImage !== url) s.webkitMaskImage = url;
}

// film şeridi: kareler sırayla yüklenir ki video akışını yavaşlatmasın
const hazirKare = new Set(), kareSira = [];
let kareIsci = 0;
function kareYukle(el, url) {
  if (hazirKare.has(url)) { el.style.backgroundImage = `url(${url})`; return; }
  kareSira.push([el, url]);
  if (kareIsci < 2) { kareIsci++; kareCalis(); }
}
async function kareCalis() {
  while (kareSira.length) {
    const [el, url] = kareSira.shift();
    if (!el.isConnected) continue;
    if (!hazirKare.has(url)) {
      const i = new Image();
      i.src = url;
      try { await i.decode(); hazirKare.add(url); } catch { continue; }
    }
    el.style.backgroundImage = `url(${url})`;
  }
  kareIsci--;
}
function filmCiz(el, x, m, gen) {
  const n = x.tur === 'foto' ? sinirla(Math.round(gen / 100), 1, 8) : sinirla(Math.round(gen / 100), 1, 16);
  const kareler = Array.from({ length: n }, (_, j) => x.tur === 'foto' ? 0 : Math.min(Math.round((x.bas + (j + 0.5) / n * (x.son - x.bas)) * 2) * 500, Math.max(0, Math.floor(m.sure * 1000) - 100)));
  const anahtar = m.id + ':' + kareler.join();
  if (el.dataset.k === anahtar) return;
  el.dataset.k = anahtar;
  el.textContent = '';
  for (const ms of kareler) { const b = document.createElement('b'); el.append(b); kareYukle(b, `/kare/${m.id}_${ms}`); }
}

// yazı/katman etiketinden videoya, ses parçaları arasında çizgiler
function baglantiCiz(o) {
  const kutu = $('satirlar'), ana = kutu.querySelector('.serit.ana');
  const kes = [];
  { const b = baslar(P); P.klipler.forEach((k, i) => kes.push([b[i] * o, (b[i] + sureK(k)) * o])); }
  let yol = '', nokta = '';
  const orta = s => s.offsetTop + s.offsetHeight / 2;
  for (const satir of kutu.querySelectorAll('.serit.ust:not(.alt)')) for (const el of satir.children) {
    if (el.classList.contains('video')) continue;
    const x = parseFloat(el.style.left) + parseFloat(el.style.width), y = orta(satir), y2 = ana.offsetTop;
    const hx = x + 46;
    if (!kes.some(([a, b]) => hx >= a && hx <= b)) continue;
    yol += `M${x} ${y} H${hx - 14} Q${hx} ${y} ${hx} ${y + 14} V${y2} `;
    nokta += `<circle cx="${x}" cy="${y}" r="2"/>`;
  }
  for (const satir of kutu.querySelectorAll('.serit.ses')) {
    const l = [...satir.children].map(e => [parseFloat(e.style.left), parseFloat(e.style.width)]).sort((a, b) => a[0] - b[0]);
    l.slice(1).forEach(([sol], i) => {
      const x = l[i][0] + l[i][1], y = orta(satir);
      if (sol - x < 4) return;
      yol += `M${x} ${y} H${sol} `;
      nokta += `<circle cx="${x}" cy="${y}" r="2"/><circle cx="${sol}" cy="${y}" r="2"/>`;
    });
  }
  $('baglanti').innerHTML = `<path d="${yol}"/>${nokta}`;
}

function ciz() {
  const o = olcek(), t = uzunluk(), b = baslar(P), c = $('cizelge');
  const genislik = Math.max(t * o + 200, c.clientWidth);
  $('ic').style.width = genislik + 'px';
  const kutu = $('satirlar'), basliklar = $('izler'), secik = new Set(secimListesi().map(q => q.uid));
  const ust = seritle(P.katmanlar, P.klipler.length > 0 || P.katmanlar.length > 0), ses = seritle(P.sesler);
  if (kayit) ses.push([ses.at(-1)[0] + 1, [{ uid: 'kayit', bas: kayit.bas, uz: Math.max(0.05, kayit.sure) }]]);
  const video = ([sira, l]) => ({ tur: 'ust', sira, ad: 'V' + (sira < 0 ? sira : sira + 2), l });
  const duzen = [
    ...ust.filter(([s]) => s >= 0).map(video).reverse(),
    { tur: 'ana', ad: 'V1', l: P.klipler },
    ...ust.filter(([s]) => s < 0).map(video).reverse(),
    ...ses.map(([sira, l]) => ({ tur: 'ses', sira, ad: 'A' + (sira + 1), l })),
  ];
  for (const r of duzen) {   // boş satır ince, videolu satır yüksek
    const tek = r.tur === 'ana' || (r.sira === 0 && duzen.filter(q => q.tur === r.tur && !(q.sira < 0)).length === 1);
    r.sinif = !r.l.length && !tek ? ' bos' : r.l.some(x => x.tip === 'katman') ? ' genisS' : '';
  }
  $('alt').classList.toggle('sik', duzen.filter(r => r.sinif !== ' bos').length > 3);
  const imza = duzen.map(r => r.ad + r.tur + r.sinif).join();
  if (!surukleniyor && kutu.dataset.imza !== imza) {
    kutu.dataset.imza = imza;
    kutu.textContent = '';
    basliklar.textContent = '';
    bolgeler.clear();
    for (const r of duzen) {
      const h = document.createElement('div');
      h.className = 'iz ' + r.tur + r.sinif;
      h.dataset.tur = r.tur;
      if (r.sira !== undefined) h.dataset.sira = r.sira;
      h.title = r.ad;
      basliklar.append(h);
      const satir = document.createElement('div');
      satir.className = 'serit ' + r.tur + (r.sira < 0 ? ' alt' : '') + r.sinif;
      if (r.sira !== undefined) satir.dataset.sira = r.sira;
      satir.dataset.tur = r.tur;
      kutu.append(satir);
    }
  }
  // her satırın kendi kilit, ses ve görünürlük düğmeleri (boş bırakma satırları hariç)
  for (const h of basliklar.children) {
    const tur = h.dataset.tur, ilk = !h.classList.contains('bos'), z = izDurumu(P, tur, h.dataset.sira);
    const liste_ = [['kilit', 'Kilitle'], ['sessiz', 'Sesi kapat'], ['gizli', tur === 'ses' ? 'Dalgayı gizle' : 'Gizle']];
    h.innerHTML = ilk ? liste_.map(([a, ad]) => `<button data-a="${a}" title="${ad}" class="${z[a] ? 'acik' : ''}">${z[a] && a !== 'kilit' ? IKON[a].replace('</svg>', '<path d="M4 4l16 16"/></svg>') : IKON[a]}</button>`).join('') : '';
  }
  const var_ = new Set(duzen.flatMap(r => r.l.map(x => x.uid)));
  if (!surukleniyor) for (const [id, el] of bolgeler) if (!var_.has(id)) { el.remove(); bolgeler.delete(id); }
  for (const [ri, r] of duzen.entries()) {
    const satir = kutu.children[ri];
    for (const x of r.l) {
      let el = bolgeler.get(x.uid);
      if (el && !surukleniyor && el.dataset.film !== String(r.tur === 'ana' || x.tip === 'katman')) { el.remove(); el = null; }   // satır türü değişmiş
      if (!el) {
        if (!satir) continue;
        el = document.createElement('div');
        el.dataset.uid = x.uid;
        el.dataset.film = r.tur === 'ana' || x.tip === 'katman';
        el.innerHTML = '<div class="dalga"></div><span></span><i class="sol"></i><i class="sag"></i>';
        if (r.tur === 'ana' || x.tip === 'katman') el.firstChild.className = 'film';
        bolgeler.set(x.uid, el);
      }
      if (!surukleniyor && satir && el.parentNode !== satir) satir.append(el);
      const klip = r.tur === 'ana';
      const bas = klip ? b[P.klipler.indexOf(x)] : x.bas;
      const uz = klip ? sureK(x) : x.uz ?? x.son - x.bas;
      const sinif = x.uid === 'kayit' ? 'kayit' : klip || x.tip === 'katman' ? 'video' : x.uz !== undefined ? 'ses' : x.tip;
      el.className = `parca ${sinif}${izDurumu(P, r.tur, r.sira).kilit ? ' kilitli' : ''}${r.tur !== 'ses' && izDurumu(P, r.tur, r.sira).gizli ? ' gizliS' : ''}${secik.has(x.uid) ? ' secik' : ''}${x.grup ? ' grupta' : ''}${el.classList.contains('tut') ? ' tut' : ''}`;
      if (x.grup) el.style.setProperty('--grup', `hsl(${parseInt(x.grup, 36) % 360} 85% 68%)`);
      if (!el.classList.contains('tut')) el.style.left = bas * o + 'px';
      el.style.width = Math.max(6, uz * o - 1) + 'px';
      const [dalgaEl, yazi] = el.children;
      const m = MEDYA[x.yol];
      let ad = x.uid === 'kayit' ? '● Kayıt ' + saat(uz) : x.tip === 'yazi' ? x.yazi.replace(/\n/g, ' ') : adi(x.yol);
      if (sinif === 'video') {
        ad += (x.hiz || 1) !== 1 ? '  ' + x.hiz + 'x' : '';
        if (m && !surukleniyor && !zumHedef) filmCiz(dalgaEl, klip ? x : { tur: x.tur, bas: x.kes, son: x.kes + uz * (x.hiz || 1) }, m, uz * o);
      } else if (sinif === 'ses' && m) { dalga(dalgaEl, m, x.kes, x.hiz || 1); dalgaEl.hidden = !!izDurumu(P, 'ses', r.sira).gizli; sesCizgisi(el, x); }
      yazi.textContent = ad;
      if (sinif === 'video' || (sinif === 'ses' && x.uid !== 'kayit')) solmaCiz(el, x, uz);
      notIsareti(el, x);
      if (sinif !== 'video') {
        const s = sinif === 'yazi' ? IKON.yazi : IKON.mik;
        yazi.insertAdjacentHTML('afterbegin', `<em>${s}</em>`);
      }
    }
  }
  // klipler arasındaki geçiş düğmeleri
  const ana = kutu.querySelector('.serit.ana');
  ana.querySelectorAll('.gecis').forEach(e => e.remove());
  if (!surukleniyor) P.klipler.slice(0, -1).forEach((k, i) => {
    if (P.klipler[i + 1].bosluk > 0) return;
    const d = document.createElement('button');
    d.className = 'gecis' + (k.gecis ? ' dolu' : '') + (kesim === k.uid ? ' secik' : '');
    d.title = k.gecis ? 'Geçiş: ' + GECISLER[k.gecis] : 'Geçiş ekle';
    d.textContent = k.gecis ? '⋈' : '+';
    d.style.left = (b[i + 1] + gecisS(P, i) / 2) * o + 'px';
    d.onpointerdown = e => e.stopPropagation();
    d.onclick = () => { sagSekme = 'anim'; kesim = k.uid; secili = null; sekme('gecis'); panel(); ciz(); };
    ana.append(d);
  });
  baglantiCiz(o);
  $('miknatis').classList.toggle('secik', P.miknatis);
  // cetvel
  const adim = [1, 5, 10, 15, 30, 60, 120, 300, 600].find(a => a * o >= 110) || 1200;
  let h = '';
  for (let s = 0; s * o < genislik; s += adim) h += `<span style="left:${s * o}px;width:${adim * o}px"><b>${uzunSaat(s)}</b></span>`;
  $('cetvel').innerHTML = h;
  for (const id of ['oynat', 'aktar', 'izle']) $(id).disabled = !t;
  $('geri').disabled = yer === 0;
  $('ileri').disabled = yer >= gecmis.length - 1;
}
$('cizelge').addEventListener('scroll', () => { $('izler').style.transform = `translateY(${-$('cizelge').scrollTop}px)`; });

// dikeyde bırakılacak yer: {tur, sira, el, yeni}; ses yalnız ses satırlarına, görüntü üst/ana/alt satırlara gider
function birakYeri(y, ses) {
  const l = [...$('satirlar').children].filter(s => (s.dataset.tur === 'ses') === ses).map(el => ({ el, r: el.getBoundingClientRect(), tur: el.dataset.tur, sira: +el.dataset.sira }));
  const ilk = l[0], son = l.at(-1);
  if (y < ilk.r.top - 4) return ses ? { ...ilk } : { ...ilk, tur: 'ust', sira: ilk.sira + 1, yeni: 'once' };
  if (y > son.r.bottom + 6) return ses ? { ...son, sira: son.sira + 1, yeni: 'sonra' } : { ...son, tur: 'ust', sira: Math.min(0, son.tur === 'ana' ? 0 : son.sira) - 1, yeni: 'sonra' };
  return l.reduce((a, b) => Math.abs((a.r.top + a.r.bottom) / 2 - y) < Math.abs((b.r.top + b.r.bottom) / 2 - y) ? a : b);
}
const yerGoster = h => {
  document.querySelectorAll('.serit.hedefSatir, .serit.once, .serit.sonra').forEach(s => s.classList.remove('hedefSatir', 'once', 'sonra'));
  h?.el.classList.add(h.yeni || 'hedefSatir');
};
// ana satırdaki kliplerin şu anki yerleri
const klipYerleri = () => { const b = baslar(P); return P.klipler.map((k, i) => [k, b[i]]); };
const kareyeYuvarla = t => Math.max(0, Math.round(t * P.fps) / P.fps);
function anayaKoy(x, t) {   // x: ana satırda olmayan ya da yerinden oynayan klip
  const l = klipYerleri().filter(([k]) => k !== x);
  if (P.miknatis) {
    const n = l.filter(([k, b]) => b + sureK(k) / 2 < t).length;
    P.klipler = l.map(([k]) => k);
    P.klipler.splice(n, 0, x);
    x.bosluk = 0;   // yalnız taşınan klip yapışır, öteki boşluklar kalır
    return;
  }
  // boşluğa sığmıyorsa ortasına göre öne ya da arkaya geçer
  t = kareyeYuvarla(t);
  const u = l.find(([k, b]) => t < b + sureK(k) - 0.02 && t + sureK(x) > b + 0.02);
  if (u && t + sureK(x) / 2 > u[1] + sureK(u[0]) / 2) t = Math.max(t, u[1] + sureK(u[0]) - 0.001);
  else if (u) t = Math.min(t, u[1] - 0.001);
  P.klipler = yerlestir([...l, [x, Math.max(0, t)]]);
  l.forEach(([k]) => { const n = P.klipler.indexOf(k); if (k.gecis && P.klipler[n + 1] === x) k.gecis = ''; });
}
// parçayı satırlar arasında taşır; yeni nesne dönebilir (klip <-> katman)
function satiraTasi(x, h, t) {
  const l = liste(x), klip = l === P.klipler;
  if (h.tur === 'ana') {
    if (x.tip === 'yazi') { x.sira = undefined; return x; }
    if (klip) { anayaKoy(x, t); return x; }
    P.katmanlar = P.katmanlar.filter(q => q !== x);
    const k = klipYap(P, x, MEDYA[x.yol]);
    anayaKoy(k, t);
    return k;
  }
  let y = x;
  if (klip) {
    const yerler = klipYerleri().filter(([k]) => k !== x), n = l.indexOf(x);
    if (n) l[n - 1].gecis = '';
    if (x.hareket) bildir('Hareket animasyonu yalnız ana satırda çalışır');
    if (P.miknatis) P.klipler = l.filter(q => q !== x); else P.klipler = yerlestir(yerler);
    y = katmanYap(P, x, MEDYA[x.yol], kareyeYuvarla(t), h.sira);
    P.katmanlar.push(y);
  }
  const yer = satirlar((liste(y)).filter(q => q !== y));
  y.sira = satirBul(yer, y, h.sira, h.sira < 0 ? -1 : 1);
  return y;
}
// satır numaraları sürüklemeden önce sabitlenir ki ötekiler yerinden oynamasın
const satirlariSabitle = () => { for (const l of [P.katmanlar, P.sesler]) for (const [o, s] of satirlar(l)) o.sira = s; };
function miknatisDegis(acik = !P.miknatis) {
  P.miknatis = acik;
  $('miknatis').classList.toggle('secik', acik);
  degisti(); ciz();
  bildir(acik ? 'Mıknatıs açık: bundan sonra taşıdığın klipler yapışır' : 'Mıknatıs kapalı: klipleri istediğin yere bırak');
}

$('cizelge').addEventListener('pointerdown', e => {
  if (e.button !== 0 || kayit) return;
  const ic = $('ic'), o = olcek(), x0 = e.clientX;
  const zaman = ev => (ev.clientX - ic.getBoundingClientRect().left) / o;
  const el = e.target.closest('.parca');
  if (el?.classList.contains('kilitli')) return bildir('Bu iz kilitli');
  const x = el && bul(el.dataset.uid);
  if (x && e.target.closest('.notI')) return notAc(x);
  if (x && e.target.classList.contains('ucg')) return solmaSurukle(e, x);
  const tur = !x ? 'cizgi' : e.target.classList.contains('sol') ? 'sol' : e.target.classList.contains('sag') ? 'sag' : 'tasi';
  oynat(false);
  if (document.activeElement !== document.body) document.activeElement.blur();
  if (!x && !e.target.closest('#cetvel')) return kutuSecim(e);
  if (x && (e.ctrlKey || e.shiftKey)) {   // tek tek ekle / çıkar
    const l = secimListesi(), g = e.altKey ? [x] : grubu(x), var_ = l.includes(x);
    secimYap(var_ ? l.filter(q => !g.includes(q)) : [...new Set([...l, ...g])]);
    kesim = null; panel(); return ciz();
  }
  let toplu = [];
  if (x) {
    const l = secimListesi();
    if (tur !== 'tasi') secimYap([x]);
    else if (l.length > 1 && l.includes(x)) secili = x.uid;   // seçili kümeden tutuldu
    else secimYap(e.altKey ? [x] : grubu(x), x);   // Alt: gruptan yalnız bunu seç
    toplu = secimListesi();
    panel();
  }
  surukleniyor = true;
  $('cizelge').classList.add('surukle');
  if (x) kesim = null;
  if (tur === 'cizgi') git(zaman(e));
  ciz();
  const ilk = x && { ...x }, ilkSol = el && parseFloat(el.style.left);
  const klip = x && P.klipler.includes(x);
  const ilkYerler = klip && klipYerleri(), ilkBas = klip ? ilkYerler.find(([k]) => k === x)[1] : 0;
  const ses = x?.uz !== undefined, uzun = x && (klip ? sureK(x) : ses ? x.uz : x.son - x.bas), y0 = e.clientY;
  let tasindi = false, hedef = null, yeniBas = 0;

  const noktalar = [0, an];
  if (x) {
    const b0 = baslar(P);
    P.klipler.forEach((k, i) => { if (k !== x) noktalar.push(b0[i], b0[i] + sureK(k)); });
    for (const q of [...P.katmanlar, ...P.sesler]) if (q !== x) noktalar.push(q.bas, q.uz !== undefined ? q.bas + q.uz : q.son);
  }
  const yapis = v => noktalar.find(n => Math.abs(n - v) * o < 8) ?? v;
  const topluYer = toplu.length > 1 && toplu.map(q => [bolgeler.get(q.uid), basi(q)]);
  const enBas = topluYer ? Math.min(...topluYer.map(q => q[1])) : 0;
  let topluF = 0;
  const hareket = ev => {
    const f = (ev.clientX - x0) / o;
    if (tur === 'cizgi') return git(zaman(ev));
    if (tur === 'tasi' && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 5 && !tasindi) return;
    if (tur === 'tasi' && !tasindi) satirlariSabitle();
    tasindi = true;
    if (topluYer) {   // hepsi birlikte, yalnız zamanda kayar
      topluF = Math.max(-enBas, f);
      for (const [q, b] of topluYer) if (q) q.style.left = (b + topluF) * o + 'px';
      return;
    }
    const sinir = x.tur === 'foto' ? 600 : klip ? MEDYA[x.yol].sure : 0;
    if (tur === 'tasi') {   // satır değiştirme
      hedef = birakYeri(ev.clientY, ses);
      if (x.tip === 'yazi' && hedef.tur === 'ana') hedef = null;
      yerGoster(hedef);
      el.classList.add('tut');
      el.style.transform = `translateY(${ev.clientY - y0}px)`;
    }
    if (klip) {
      if (tur === 'sol') x.bas = x.tur === 'foto' ? 0 : sinirla(ilk.bas + f * x.hiz, 0, x.son - 0.2);
      if (tur === 'sol' && x.tur === 'foto') x.son = sinirla(ilk.son - f, 0.2, sinir);
      if (tur === 'sag') x.son = sinirla(ilk.son + f * x.hiz, x.bas + 0.2, sinir);
      if (tur === 'tasi') {
        const h = ilkBas + f, a0 = yapis(h), a1 = yapis(h + uzun) - uzun;
        yeniBas = Math.max(0, P.miknatis && hedef.tur === 'ana' ? h : a0 !== h ? a0 : a1);
        el.style.left = yeniBas * o + 'px';
      } else if (!P.miknatis) {   // ötekiler yerinde kalır, taşan sağa iter
        const kay = tur === 'sol' ? (x.tur === 'foto' ? ilk.son - x.son : (x.bas - ilk.bas) / x.hiz) : 0;
        P.klipler = yerlestir(ilkYerler.map(([k, b]) => [k, k === x ? kareyeYuvarla(b + kay) : b]));
      }
    } else if (x.uz !== undefined) {          // ses
      const kaynak = MEDYA[x.yol].sure, hiz = x.hiz || 1;
      if (tur === 'tasi') {
        const a0 = yapis(ilk.bas + f), a1 = yapis(ilk.bas + f + ilk.uz) - ilk.uz;
        x.bas = Math.max(0, a0 !== ilk.bas + f ? a0 : a1);
      }
      if (tur === 'sol') {
        const d = sinirla(f, Math.max(-ilk.kes / hiz, -ilk.bas), ilk.uz - 0.2);
        x.bas = ilk.bas + d; x.kes = ilk.kes + d * hiz; x.uz = ilk.uz - d;
      }
      if (tur === 'sag') x.uz = sinirla(ilk.uz + f, 0.2, (kaynak - x.kes) / hiz);
    } else {                                   // yazı ve katman
      const hiz = x.hiz || 1, video = x.tip === 'katman' && x.tur !== 'foto', kaynak = video ? (MEDYA[x.yol].sure - x.kes) / hiz : 3600;
      if (tur === 'tasi') {
        const uz = ilk.son - ilk.bas, a0 = yapis(ilk.bas + f), a1 = yapis(ilk.bas + f + uz) - uz;
        x.bas = Math.max(0, a0 !== ilk.bas + f ? a0 : a1); x.son = x.bas + uz;
      }
      if (tur === 'sol') {
        x.bas = sinirla(ilk.bas + f, Math.max(0, video ? ilk.bas - ilk.kes / hiz : 0), x.son - 0.2);
        if (video) x.kes = ilk.kes + (x.bas - ilk.bas) * hiz;
      }
      if (tur === 'sag') x.son = sinirla(ilk.son + f, x.bas + 0.2, x.bas + kaynak);
    }
    ciz();
  };
  const birak = ev => {
    removeEventListener('pointermove', hareket);
    removeEventListener('pointerup', birak);
    removeEventListener('pointercancel', birak);
    surukleniyor = false;
    $('cizelge').classList.remove('surukle');
    yerGoster(null);
    if (el) el.style.transform = '';
    if (topluYer) {
      if (tasindi) topluKaydir(toplu, topluF, x);
      else { secimYap(e.altKey ? [x] : grubu(x), x); git(zaman(ev)); panel(); }
    } else if (tur === 'tasi' && tasindi) {
      const h = hedef || { tur: 'ust', sira: x.sira };
      // mıknatısla sıralarken fare yeri, yoksa parçanın başı esas alınır
      const y = satiraTasi(x, h, klip || h.tur === 'ana' ? (h.tur === 'ana' && P.miknatis ? zaman(ev) : klip ? yeniBas : x.bas) : 0);
      secili = y.uid;
    } else if (tur === 'tasi') git(zaman(ev));
    else if (x && !klip && tasindi) {   // uzayan parça komşusuna binerse boş satıra geçer
      const yer = satirlar(liste(x).filter(q => q !== x));
      if (x.sira !== undefined) x.sira = satirBul(yer, x, x.sira, x.sira < 0 ? -1 : 1);
    }
    el?.classList.remove('tut');
    degisti();
    if (x) panel();
  };
  addEventListener('pointermove', hareket);
  addEventListener('pointerup', birak);
  addEventListener('pointercancel', birak);
});

// boş yerden sürükleyince Windows'taki gibi kutu açılır
function kutuSecim(e) {
  const ic = $('ic'), c = $('cizelge'), x0 = e.clientX, y0 = e.clientY, r0 = ic.getBoundingClientRect(), ax = x0 - r0.left, ay = y0 - r0.top;
  const onceki_ = e.ctrlKey || e.shiftKey ? secimListesi() : [];
  let kutu = null;
  const hareket = ev => {
    if (!kutu) {
      if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 5) return;
      kutu = document.createElement('div');
      kutu.id = 'kutuSec';
      ic.append(kutu);
    }
    const s = c.getBoundingClientRect();
    if (ev.clientX > s.right - 24) c.scrollLeft += 14;
    if (ev.clientX < s.left + 24) c.scrollLeft -= 14;
    if (ev.clientY > s.bottom - 16) c.scrollTop += 8;
    if (ev.clientY < s.top + 56) c.scrollTop -= 8;
    const r = ic.getBoundingClientRect(), bx = sinirla(ev.clientX - r.left, 0, r.width), by = sinirla(ev.clientY - r.top, 0, r.height);
    const sol = Math.min(ax, bx), ust = Math.min(ay, by), sag = Math.max(ax, bx), alt = Math.max(ay, by);
    Object.assign(kutu.style, { left: sol + 'px', top: ust + 'px', width: sag - sol + 'px', height: alt - ust + 'px' });
    const deyen = [...$('satirlar').querySelectorAll('.parca:not(.kilitli)')].filter(p => {
      const q = p.getBoundingClientRect();
      return q.right > r.left + sol && q.left < r.left + sag && q.bottom > r.top + ust && q.top < r.top + alt;
    }).map(p => bul(p.dataset.uid)).filter(Boolean);
    secimYap([...new Set([...onceki_, ...deyen.flatMap(grubu)])]);
    kesim = null;
    ciz();
  };
  const birak = ev => {
    removeEventListener('pointermove', hareket);
    removeEventListener('pointerup', birak);
    removeEventListener('pointercancel', birak);
    if (kutu) kutu.remove();
    else {   // yalnız tık: imleç oraya gider, seçim kalkar
      git((ev.clientX - ic.getBoundingClientRect().left) / pps);
      if (!onceki_.length) { secimYap([]); kesim = null; }
    }
    panel(); ciz();
  };
  addEventListener('pointermove', hareket);
  addEventListener('pointerup', birak);
  addEventListener('pointercancel', birak);
}

function yakinlas(yeni, fare = $('cizelge').clientWidth / 2) {
  const c = $('cizelge');
  zumHedef = { pps: sinirla(yeni, 2, 400), t: (fare + c.scrollLeft) / pps, fare };
}
function yakinlasAdim() {
  if (!zumHedef) return;
  const { pps: h, t, fare } = zumHedef;
  pps += (h - pps) * 0.35;
  if (Math.abs(h - pps) < h * 0.01) { pps = h; zumHedef = null; }
  $('cizelge').classList.add('surukle2');
  ciz();
  $('cizelge').scrollLeft = t * pps - fare;
  if (!zumHedef) ciz();
  if (!zumHedef) requestAnimationFrame(() => $('cizelge').classList.remove('surukle2'));
}
const sigdir = () => { pps = sinirla(($('cizelge').clientWidth - 40) / Math.max(uzunluk(), 5), 2, 400); ciz(); $('cizelge').scrollLeft = 0; };
$('cizelge').addEventListener('wheel', e => {
  const c = $('cizelge');
  // düz tekerlek satırları, Shift ile yana kaydırır (tarayıcının kendisi); yalnız Ctrl büyütür
  if (!e.ctrlKey) return;
  e.preventDefault();
  yakinlas((zumHedef?.pps ?? pps) * (e.deltaY < 0 ? 1.25 : 0.8), e.clientX - c.getBoundingClientRect().left);
}, { passive: false });
// sol sütunda tekerlek satırları kaydırır
$('basSutun').addEventListener('wheel', e => { $('cizelge').scrollTop += e.deltaY; }, { passive: true });
// çizelge yüksekliği sürüklenerek ayarlanır
$('tutamac').addEventListener('pointerdown', e => {
  const y0 = e.clientY, h0 = $('alt').offsetHeight;
  const hareket = ev => { $('alt').style.height = sinirla(h0 + y0 - ev.clientY, 150, innerHeight - 330) + 'px'; };
  const birak = () => { removeEventListener('pointermove', hareket); removeEventListener('pointerup', birak); };
  addEventListener('pointermove', hareket);
  addEventListener('pointerup', birak);
});

/* ---------- medya paneli ---------- */
const sesDosyasi = m => !m.en;
let suz = '';   // '' hepsi, video, foto, ses
function medyaCiz() {
  const k = $('ogeler');
  k.textContent = '';
  for (const yol of P.medya) {
    const m = MEDYA[yol];
    if (!m || !adi(yol).toLowerCase().includes($('ara').value.trim().toLowerCase())) continue;
    const cins = sesDosyasi(m) ? 'ses' : FOTO.split(' ').includes(uzantisi(yol)) ? 'foto' : 'video';
    if (suz && suz !== cins) continue;
    const foto = FOTO.split(' ').includes(uzantisi(yol));
    const d = document.createElement('div');
    d.className = 'oge';
    d.title = yol + '\nÇift tık: çizelgeye ekle · Sürükle: istediğin ize bırak';
    d.innerHTML = '<div class="onizle"><em></em><button title="Projeden kaldır">✕</button></div><p></p>';
    const resim = d.firstChild;
    resim.style.backgroundImage = sesDosyasi(m) ? `url(/dalga/${m.id})` : `url(/kare/${m.id}_0)`;
    if (sesDosyasi(m)) resim.classList.add('ses');
    resim.firstChild.textContent = foto ? 'FOTO' : kisaKod(m.sure);
    d.lastChild.textContent = adi(yol);
    d.ondblclick = () => cizelgeyeEkle(yol);
    resim.lastChild.onclick = e => {
      e.stopPropagation();
      if (hepsi().some(x => x.yol === yol)) return bildir('Bu medya çizelgede kullanılıyor, önce oradaki parçayı sil');
      P.medya = P.medya.filter(y => y !== yol);
      degisti(); medyaCiz();
    };
    d.addEventListener('pointerdown', e => medyaSurukle(e, yol));
    d.oncontextmenu = e => {
      e.preventDefault();
      menuGoster(e.clientX, e.clientY, [['Çizelgeye ekle', () => cizelgeyeEkle(yol)], ...(cins === 'video' && m.ses ? [['Sese dönüştür (MP3)', () => mp3Cikar(yol)]] : [])]);
    };
    k.append(d);
  }
  $('bosMedya').hidden = P.medya.length > 0;
}

async function iceAktar(yol) {
  bildir('Açılıyor: ' + adi(yol));
  await medyaBilgi(yol);
  if (!P.medya.includes(yol)) P.medya.push(yol);
  degisti(); medyaCiz(); bildir('Medyaya eklendi: ' + adi(yol));
}

// çizelgeye koyar: tur = 'ana' | 'ust' | 'ses'
async function cizelgeyeEkle(yol, tur, t, sira) {
  const m = await medyaBilgi(yol);
  oynat(false);
  if (sesDosyasi(m) || tur === 'ses') { if (t !== undefined) an = t; return sesEkle(yol, sira); }
  if (tur === 'ust') { if (t !== undefined) an = t; return katmanEkle(yol, sira); }
  const k = { uid: uid(), ...yeniKlip(yol, FOTO.split(' ').includes(uzantisi(yol)) ? 'foto' : 'video', m.sure) };
  if (t !== undefined) anayaKoy(k, t); else P.klipler.push(k);
  secili = k.uid;
  an = baslar(P)[P.klipler.indexOf(k)];
  degisti(); panel(); bildir('Eklendi: ' + adi(yol));
}

function medyaSurukle(e, yol) {
  if (e.button !== 0 || e.target.closest('button')) return;
  const x0 = e.clientX, y0 = e.clientY;
  let hayalet = null;
  const hareket = ev => {
    if (!hayalet) {
      if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return;
      hayalet = document.createElement('div');
      hayalet.id = 'hayalet';
      hayalet.textContent = adi(yol);
      document.body.append(hayalet);
    }
    hayalet.style.left = ev.clientX + 10 + 'px';
    hayalet.style.top = ev.clientY + 8 + 'px';
    const ustunde = !!document.elementFromPoint(ev.clientX, ev.clientY)?.closest('#cizelge');
    $('cizelge').classList.toggle('hedef', ustunde);
    yerGoster(ustunde ? birakYeri(ev.clientY, sesDosyasi(MEDYA[yol])) : null);
  };
  const birak = ev => {
    removeEventListener('pointermove', hareket);
    removeEventListener('pointerup', birak);
    removeEventListener('pointercancel', birak);
    $('cizelge').classList.remove('hedef');
    if (!hayalet) return;
    hayalet.remove();
    yerGoster(null);
    const h = document.elementFromPoint(ev.clientX, ev.clientY);
    const t = Math.max(0, (ev.clientX - $('ic').getBoundingClientRect().left) / pps);
    if (h?.closest('#cizelge')) { const y = birakYeri(ev.clientY, sesDosyasi(MEDYA[yol])); satirlariSabitle(); cizelgeyeEkle(yol, y.tur, t, y.sira); }
    else if (h?.closest('#sahne')) cizelgeyeEkle(yol);
  };
  addEventListener('pointermove', hareket);
  addEventListener('pointerup', birak);
  addEventListener('pointercancel', birak);
}

addEventListener('resize', ciz);

/* ---------- sol panel: sekmeler ---------- */
let acikSekme = 'medya', kesim = null;
const HAZIR_YAZILAR = [
  ['Başlık', { yazi: 'BAŞLIK', boyut: 0.14, y: 0.5, font: 'Impact', giris: 'buyu' }],
  ['Alt yazı', { yazi: 'Alt yazı', boyut: 0.055, y: 0.86, kontur: false, zemin: true }],
  ['Neon', { yazi: 'NEON', boyut: 0.13, y: 0.5, renk: '#ff3df0', golge: 'neon', kontur: false }],
  ['Sade', { yazi: 'Sade yazı', boyut: 0.08, y: 0.5, font: 'Georgia', kontur: false, golge: 'golge', giris: 'yukari' }],
  ['Sarı', { yazi: 'DİKKAT!', boyut: 0.11, y: 0.3, renk: '#ffe100', font: 'Impact', giris: 'zipla' }],
  ['Daktilo', { yazi: 'Daktilo yazısı', boyut: 0.07, y: 0.5, font: 'Consolas', kontur: false, golge: 'golge', giris: 'daktilo', gsure: 1.2 }],
  ['Etiket', { yazi: 'YENİ', boyut: 0.08, x: 0.18, y: 0.16, renk: '#000000', kontur: false, zemin: true, zeminRenk: '#ffffff', giris: 'saga' }],
  ['Dönen', { yazi: 'WOW', boyut: 0.15, y: 0.5, font: 'Impact', giris: 'don', cikis: 'don' }],
  ['Kelimeler', { yazi: 'her kelime sırayla', boyut: 0.07, y: 0.5, giris: 'kelime', gsure: 1.2 }],
  ['Sinema', { yazi: 'sinema', boyut: 0.09, y: 0.5, font: 'Georgia', buyukHarf: true, aralik: 0.3, kalin: false, kontur: false, golge: 'golge', giris: 'genisle', cikis: 'bulanik', gsure: 1.2, csure: 0.8 }],
  ['Kapak', { yazi: 'YENİ BÖLÜM', boyut: 0.15, y: 0.5, font: 'Anton', renk: '#fff36b', renk2Acik: true, renk2: '#ff8a00', konturKalin: 0.1, kontur2: true, kontur2Renk: '#ffffff', giris: 'carp' }],
  ['3B', { yazi: 'OYUN', boyut: 0.17, y: 0.5, font: 'Rubik Mono One', kontur: false, derin: 0.12, derinRenk: '#7a2cff', giris: 'esnek', gsure: 1 }],
  ['Çizgi roman', { yazi: 'BOOM!', boyut: 0.18, y: 0.45, font: 'Bangers', renk: '#ffe100', aci: -8, derin: 0.06, derinRenk: '#d4162c', giris: 'esnek', gsure: 0.9 }],
  ['Glitch', { yazi: 'GLITCH', boyut: 0.14, y: 0.5, font: 'Bebas Neue', kontur: false, aralik: 0.06, giris: 'glitch', cikis: 'glitch', gsure: 0.8 }],
  ['Boş çizgi', { yazi: 'OUTLINE', boyut: 0.15, y: 0.5, font: 'Montserrat', kontur: false, icbos: true, giris: 'sil', gsure: 0.8 }],
  ['Neon tabela', { yazi: 'Open', boyut: 0.16, y: 0.5, font: 'Pacifico', renk: '#19d3ff', kontur: false, golge: 'neon', giris: 'kirpis', gsure: 1 }],
  ['Gökkuşağı', { yazi: 'PARTİ', boyut: 0.15, y: 0.5, font: 'Righteous', giris: 'harfbuyu', dongu: 'renkli', dsure: 2, gsure: 0.8 }],
  ['Dalga', { yazi: 'dalgalan', boyut: 0.11, y: 0.5, font: 'Baloo 2', giris: 'harf', dongu: 'dalga', gsure: 0.8 }],
  ['Kavisli', { yazi: 'ROZET YAZISI', boyut: 0.08, y: 0.5, font: 'Oswald', kontur: false, golge: 'golge', kavis: 0.5, aralik: 0.08, giris: 'buyu' }],
  ['Film adı', { yazi: 'Efsane', boyut: 0.13, y: 0.5, font: 'Cinzel', renk: '#fff3c4', renk2Acik: true, renk2: '#b9791f', kontur: false, golge: 'golge', giris: 'bulanik', cikis: 'bulanik', gsure: 1, csure: 0.8 }],
  ['El yazısı', { yazi: 'güzel bir gün', boyut: 0.11, y: 0.5, font: 'Dancing Script', kontur: false, golge: 'golge', giris: 'sil', gsure: 1.2 }],
  ['Manşet', { yazi: 'SON DAKİKA', boyut: 0.075, x: 0.24, y: 0.86, font: 'Oswald', kontur: false, zemin: true, zeminRenk: '#d4162c', zeminSaydam: 1, zeminYuvar: 0, giris: 'maske', cikis: 'maske' }],
  ['Şifre', { yazi: 'ERİŞİM İZNİ', boyut: 0.09, y: 0.5, font: 'VT323', renk: '#4dff88', kontur: false, golge: 'neon', giris: 'sifre', gsure: 1.2 }],
  ['8 bit', { yazi: 'GAME OVER', boyut: 0.07, y: 0.5, font: 'Press Start 2P', kontur: false, derin: 0.12, derinRenk: '#0a64ff', giris: 'daktilo', gsure: 1, dongu: 'yanson' }],
];
const STICKERLAR = '😂 😍 😎 😭 🔥 ❤️ ⭐ ✨ 👍 👎 👏 🎉 💯 ⚡ ❓ ❗ ➡️ ⬅️ ⬆️ ⬇️ ✅ ❌ 🎵 💥 👀 🤯 🥳 💀 🚀 🎮'.split(' ');
let galeri = [];   // canlı küçük önizlemeler
const gorunurler = new Set(), gorunurluk = new IntersectionObserver(l => l.forEach(q => q.isIntersecting ? gorunurler.add(q.target) : gorunurler.delete(q.target)));

function ornekKare(renk, harf) {
  const c = document.createElement('canvas');
  c.width = 160; c.height = 90;
  const g = c.getContext('2d');
  g.fillStyle = renk; g.fillRect(0, 0, 160, 90);
  g.fillStyle = '#fff'; g.font = '700 40px "Segoe UI"'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(harf, 80, 47);
  return c;
}
const ORNEK_A = ornekKare('#3b3b3b', 'A'), ORNEK_B = ornekKare('#9a9a9a', 'B');

function kart(kutu, ad, tikla, ciz_) {
  const d = document.createElement('button');
  d.className = 'kart';
  const c = document.createElement('canvas');
  c.width = 160; c.height = 90;
  const s = document.createElement('span');
  s.textContent = ad;
  d.append(c, s);
  d.onclick = tikla;
  kutu.append(d);
  galeri = galeri.filter(q => q.el.isConnected || (gorunurluk.unobserve(q.el), gorunurler.delete(q.el), false));
  gorunurluk.observe(d);
  galeri.push({ g: c.getContext('2d'), ciz: ciz_, el: d });
  return d;
}
function galeriCiz(t) {
  for (const { g, ciz, el } of galeri) if (el.isConnected && gorunurler.has(el)) ciz(g, t);
}

function sekme(ad) {
  acikSekme = ad;
  document.querySelectorAll('#sekmeler button').forEach(b => b.classList.toggle('secik', b.dataset.s === ad));
  for (const s of ['medya', 'yazi', 'sticker', 'gecis', 'not']) $('s-' + s).hidden = s !== ad;
  $('solBaslik').textContent = { medya: 'Proje medyası', yazi: 'Yazı stilleri', sticker: 'Sticker', gecis: 'Geçişler', not: 'Notlar' }[ad];
  $('medyaEkle').hidden = ad === 'not';
  if (ad === 'not') notSekmesi();
  galeri = [];
  if (ad === 'yazi') {
    const k = $('s-yazi');
    k.textContent = '';
    const srt = document.createElement('button');
    srt.className = 'genis';
    srt.textContent = 'Altyazı dosyası ekle (SRT)';
    srt.onclick = () => pencereAc('srt');
    k.append(srt);
    for (const [isim, ayar] of [...presetler.filter(p => p.tur === 'yazi').map(p => [p.ad, p.ayar]), ...HAZIR_YAZILAR]) {
      const o = yeniYazi(ayar);
      const kucuk = { ...o, x: 0.5, y: 0.5 };
      kart(k, isim, () => yaziEkle(ayar), (g, t) => {
        g.fillStyle = '#1b1b1b'; g.fillRect(0, 0, 160, 90);
        const q = yaziOlcu(g, { ...kucuk, boyut: 0.3 }, 160, 90);   // karta sığan boy
        yaziKare(g, { ...kucuk, boyut: Math.min(0.34, 0.3 * 128 / q.g) }, t % 2.6, 2.6, 160, 90);
      });
    }
  }
  if (ad === 'sticker') {
    const k = $('s-sticker');
    k.textContent = '';
    for (const s of STICKERLAR) {
      const b = document.createElement('button');
      b.textContent = s;
      b.onclick = () => yaziEkle({ yazi: s, boyut: 0.2, y: 0.5, kontur: false, giris: 'zipla' });
      k.append(b);
    }
  }
  if (ad === 'gecis') galeriGecis();
}
// seçili kesimin sırası, yoksa -1
const kesimNo = () => { const i = P.klipler.findIndex(q => q.uid === kesim); return i >= 0 && i < P.klipler.length - 1 && !(P.klipler[i + 1].bosluk > 0) ? i : -1; };
function gecisIzle(n) {
  if (!P.klipler[n].gecis) return git(baslar(P)[n + 1]);
  git(Math.max(0, baslar(P)[n + 1] - 0.7));
  oynat(true);
}
function galeriGecis() {
  const k = $('s-gecis');
  k.textContent = '';
  const i = P.klipler.findIndex(q => q.uid === kesim), klip = P.klipler[i];
  const ipucu = document.createElement('p');
  ipucu.className = 'ipucu';
  ipucu.textContent = P.klipler.length < 2 ? 'Geçiş için çizelgede en az iki klip olmalı.' : klip ? `${i + 1}. ve ${i + 2}. klip arası` : 'Bir geçiş seç. İki klip arasındaki + düğmesiyle tek tek de ayarlayabilirsin.';
  k.append(ipucu);
  for (const [tur, isim] of Object.entries(GECISLER)) {
    const d = kart(k, isim, () => {
      if (P.klipler.length < 2) return bildir('Önce iki klip ekle');
      let n = P.klipler.findIndex(q => q.uid === kesim);
      if (n < 0 || n >= P.klipler.length - 1) {   // imlece en yakın kesim
        const b = baslar(P);
        n = 0;
        P.klipler.slice(1).forEach((_, j) => { if (Math.abs(b[j + 1] - an) < Math.abs(b[n + 1] - an)) n = j; });
        kesim = P.klipler[n].uid;
      }
      if (P.klipler[n + 1].bosluk > 0) return bildir('İki klip arasında boşluk var, geçiş için bitişik olmalılar');
      P.klipler[n].gecis = tur;
      degisti();
      secili = null; sagSekme = 'anim';
      sekme('gecis'); panel();
      gecisIzle(n);
    }, (g, t) => {
      const q = sinirla((t % 1.8 - 0.4) / 1, 0, 1);
      if (tur) gecisCiz(g, tur, ORNEK_A, ORNEK_B, q, 160, 90);
      else g.drawImage(q < 0.5 ? ORNEK_A : ORNEK_B, 0, 0);
    });
    if (klip && klip.gecis === tur) d.classList.add('secik');
  }
}

/* ---------- sağ tık menüsü ---------- */
const menuKapat = () => $('menu').classList.add('kapali');
$('cizelge').addEventListener('contextmenu', e => {
  e.preventDefault();
  const el = e.target.closest('.parca'), x = el && bul(el.dataset.uid);
  if (!x || kayit || el.classList.contains('kilitli')) return menuKapat();
  if (!secimListesi().includes(x)) secimYap(grubu(x), x); else secili = x.uid;
  panel(); ciz();
  const l = secimListesi();
  if (l.length > 1) return menuGoster(e.clientX, e.clientY, [['Grupla', grupla, 'Ctrl+G'], ...(l.some(q => q.grup) ? [['Grubu çöz', grupCoz, 'Ctrl+Shift+G']] : []),
    ...(l.some(sesliVideo) ? [['Sesi ayır', () => sesiAyir()], ['Sese dönüştür', () => seseDonustur()]] : []), ['Çoğalt', () => cogalt(), 'Ctrl+D'], ['Sil', sil, 'Del']]);
  const ogeler_ = [['Böl', bol, 'S'], ['Çoğalt', () => cogalt(), 'Ctrl+D'], ['Baştan kes', () => kirp(true), 'I'], ['Sondan kes', () => kirp(false), 'O']];
  if (P.klipler.includes(x) && x.tur !== 'foto') ogeler_.push(['Kareyi dondur', kareyiDondur], ['Ters çevir', () => tersCevir(x)]);
  if (x.tip !== 'yazi' && x.uz === undefined) {
    const tasi = h => () => { satirlariSabitle(); const t = P.klipler.includes(x) ? klipYerleri().find(([k]) => k === x)[1] : x.bas; const y = satiraTasi(x, h, t); secili = y.uid; degisti(); panel(); };
    if (P.klipler.includes(x)) ogeler_.push(['Üst satıra al', tasi({ tur: 'ust', sira: 0 })], ['Alt satıra al', tasi({ tur: 'ust', sira: -1 })]);
    else ogeler_.push(['Ana satıra al', tasi({ tur: 'ana' })]);
  }
  if (sesliVideo(x)) ogeler_.push(['Sesi ayır', () => sesiAyir([x])], ['Sese dönüştür', () => seseDonustur([x])]);
  if (x.grup) ogeler_.push(['Grubu çöz', grupCoz, 'Ctrl+Shift+G']);
  ogeler_.push([x.not ? 'Notu düzenle' : 'Not ekle', () => notAc(x), 'M'], ['Bu kareyi kaydet', () => pencereAc('kare')], ['Sil', sil, 'Del']);
  menuGoster(e.clientX, e.clientY, ogeler_);
});
function menuGoster(x, y, ogeler_) {
  const m = $('menu');
  m.textContent = '';
  for (const [ad, is, tus] of ogeler_) {
    const b = document.createElement('button');
    b.innerHTML = '<span></span><em></em>';
    b.firstChild.textContent = ad;
    b.lastChild.textContent = tus || '';
    b.onclick = () => { menuKapat(); is(); };
    m.append(b);
  }
  m.classList.remove('kapali');
  m.style.left = Math.min(x, innerWidth - m.offsetWidth - 6) + 'px';
  m.style.top = Math.min(y, innerHeight - m.offsetHeight - 6) + 'px';
}
addEventListener('pointerdown', e => { if (!e.target.closest('#menu')) menuKapat(); }, true);

/* ---------- tuvalde seçme ve sürükleme ---------- */
function tuvalNokta(e) {
  const r = tuvalEl.getBoundingClientRect();
  const o = Math.min(r.width / tuvalEl.width, r.height / tuvalEl.height);
  const g = tuvalEl.width * o, y = tuvalEl.height * o;
  return { x: (e.clientX - r.left - (r.width - g) / 2) / g, y: (e.clientY - r.top - (r.height - y) / 2) / y, g, yuk: y };
}
function altindaki(n) {   // imleçteki yazı ya da katman
  const W = tuvalEl.width, H = tuvalEl.height, px = n.x * W, py = n.y * H;
  const yer = satirlar(P.katmanlar);
  return [...P.katmanlar].filter(o => an >= o.bas && an < o.son).sort((a, b) => yer.get(b) - yer.get(a)).find(o => {
    let g, y;
    if (o.tip === 'yazi') {
      const boy = o.boyut * H, s = yaziMetni(o).split('\n');
      cz.save(); cz.font = yaziFont(o, boy); cz.letterSpacing = `${(o.aralik || 0) * boy}px`;
      g = Math.max(...s.map(q => cz.measureText(q).width)); y = s.length * boy * (o.satir ?? 1.2);
      cz.restore();
    } else {
      const m = MEDYA[o.yol];
      if (!m) return false;
      g = W * o.gen; y = o.dondur % 180 ? g * m.en / m.boy : g * m.boy / m.en;
    }
    return Math.abs(px - o.x * W) <= g / 2 && Math.abs(py - o.y * H) <= y / 2;
  });
}
const damlaBitir = () => { damla = null; $('ekran').classList.remove('damla'); };
function damlaBasla(x) {
  oynat(false);
  damla = x.uid;
  $('ekran').classList.add('damla');
  bildir('Videoda silinecek renge tıkla (Esc: vazgeç)');
}
tuvalEl.addEventListener('pointerdown', e => {
  const n = tuvalNokta(e);
  if (damla) {
    const x = bul(damla), px = Math.round(n.x * tuvalEl.width), py = Math.round(n.y * tuvalEl.height);
    if (px < 0 || py < 0 || px >= tuvalEl.width || py >= tuvalEl.height) return;
    const d = cz.getImageData(px - 2, py - 2, 5, 5).data, t = [0, 0, 0];
    for (let i = 0; i < d.length; i += 4) for (const j of [0, 1, 2]) t[j] += d[i + j] / 25;
    damlaBitir();
    if (x) { x.arenk = '#' + t.map(v => Math.round(v).toString(16).padStart(2, '0')).join(''); x.yesil = true; degisti(); panel(); }
    return;
  }
  const x = altindaki(n);
  if (!x) return oynat(!oynuyor);
  oynat(false);
  if (secili !== x.uid) { secili = x.uid; panel(); ciz(); }
  const x0 = e.clientX, y0 = e.clientY, ilk = { x: x.x, y: x.y };
  const orta = v => Math.abs(v - 0.5) < 0.015 ? 0.5 : v;   // ortaya yapışır
  let oynadi = false;
  const hareket = ev => {
    oynadi = true;
    x.x = orta(sinirla(ilk.x + (ev.clientX - x0) / n.g, 0, 1));
    x.y = orta(sinirla(ilk.y + (ev.clientY - y0) / n.yuk, 0, 1));
  };
  const birak = () => { removeEventListener('pointermove', hareket); removeEventListener('pointerup', birak); if (oynadi) { degisti(); panel(); } };
  addEventListener('pointermove', hareket);
  addEventListener('pointerup', birak);
});
tuvalEl.addEventListener('dblclick', e => {
  if (altindaki(tuvalNokta(e))?.tip !== 'yazi') return;
  oynat(false);
  const t = $('panel').querySelector('textarea');
  t?.focus(); t?.select();
});

/* ---------- ses çizgisi ---------- */
const sesAralik = x => P.klipler.includes(x) ? [x.bas, x.son - x.bas] : [x.kes, (x.uz ?? x.son - x.bas) * (x.hiz || 1)];   // kaynaktaki [başlangıç, uzunluk]
function sesYolu(x, W, H) {   // çizgi + solmalar, 0..%200
  const [bas, uz] = sesAralik(x), hiz = x.hiz || 1, n = 80;
  return Array.from({ length: n + 1 }, (_, i) => `${(i / n * W).toFixed(1)} ${(H - Math.min(2, sesKazanci({ ...x, ses: 1 }, i / n * uz / hiz, uz / hiz, bas, hiz)) * H / 2).toFixed(1)}`).join(' L');
}
function zarfCiz(x, kutu) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), W = 240, H = 90;
  s.setAttribute('viewBox', `0 -5 ${W} ${H + 10}`);
  s.setAttribute('class', 'egri zarf');
  const yazi = document.createElement('p');
  yazi.className = 'ipucu';
  const BOS = 'Tıkla: nokta ekle · Çift tık: noktayı sil';
  yazi.textContent = BOS;
  const [bas, uz] = sesAralik(x);
  const ciz_ = () => {
    const yol = sesYolu(x, W, H);
    s.innerHTML = `<rect x="0" y="-5" width="${W}" height="${H + 10}" fill="transparent" stroke="none"/><path d="M0 ${H / 2}H${W}" stroke="#fff" stroke-opacity=".15" stroke-dasharray="3 4"/>`
      + `<path d="M${yol} L${W} ${H} L0 ${H} Z" fill="#c58bff" fill-opacity=".14" stroke="none"/><path d="M${yol}" stroke="#c58bff" stroke-width="1.6" fill="none"/>`
      + (x.zarf || []).map(([t, v], i) => { const q = (t - bas) / uz; return q < 0 || q > 1 ? '' : `<circle cx="${q * W}" cy="${H - v * H / 2}" r="3.5"/><circle class="tutma" cx="${q * W}" cy="${H - v * H / 2}" r="10" data-i="${i}"/>`; }).join('');
  };
  ciz_();
  s.addEventListener('pointerdown', e => {
    const yer_ = ev => { const r = s.getBoundingClientRect(); return [bas + sinirla((ev.clientX - r.left) / r.width, 0, 1) * uz, sinirla((H - ((ev.clientY - r.top) / r.height * (H + 10) - 5)) / H * 2, 0, 2)]; };
    x.zarf = [...(x.zarf || [])];
    let n;
    if (e.target.dataset.i !== undefined) { n = x.zarf[+e.target.dataset.i]; n = x.zarf[+e.target.dataset.i] = [...n]; }
    else { const [t] = yer_(e); n = [t, zarfDeger(x.zarf, t)]; x.zarf.push(n); x.zarf.sort((a, b) => a[0] - b[0]); }
    const i = x.zarf.indexOf(n), alt = Math.max(bas, i ? x.zarf[i - 1][0] + 0.01 : bas), ust = Math.min(bas + uz, i < x.zarf.length - 1 ? x.zarf[i + 1][0] - 0.01 : bas + uz);
    const goster = () => { yazi.textContent = `${((n[0] - bas) / (x.hiz || 1)).toFixed(1)} sn · %${Math.round(n[1] * 100)}`; ciz_(); };
    goster();
    const hareket = ev => {
      const [t, v] = yer_(ev);
      n[0] = +sinirla(t, alt, Math.max(alt, ust)).toFixed(3);
      n[1] = Math.abs(v - 1) < 0.05 ? 1 : +v.toFixed(2);   // %100'e yapışır
      goster();
    };
    const birak = () => { removeEventListener('pointermove', hareket); removeEventListener('pointerup', birak); degisti(); ciz(); };
    addEventListener('pointermove', hareket);
    addEventListener('pointerup', birak);
  });
  s.addEventListener('dblclick', e => {
    const i = e.target.dataset.i;
    if (i === undefined) return;
    x.zarf.splice(+i, 1); yazi.textContent = BOS; ciz_(); degisti(); ciz();
  });
  kutu.append(s, yazi);
}

/* ---------- özellik paneli ---------- */
const bolumler = {};
let fontAcik = false, animYon = 'giris', hareketUcu = 0;
let sagSekme = 'video', renkSekme = 'egri', sonSecili = null;
const EGRI0 = [0.25, 0.5, 0.75];
const RENK0 = { parlaklik: 1, kontrast: 1, doygunluk: 1, ton: 0, gri: 0, sepya: 0, bulanik: 0 };
const HAZIR_RENK = { Normal: {}, Canlı: { doygunluk: 1.4, kontrast: 1.1 }, Sinema: { kontrast: 1.2, doygunluk: 0.8, parlaklik: 0.95, sepya: 0.15 }, 'Siyah beyaz': { gri: 1, kontrast: 1.1 }, Eski: { sepya: 0.8, kontrast: 0.9 }, Soğuk: { ton: 15, doygunluk: 0.9 }, Sıcak: { sepya: 0.3, doygunluk: 1.2 } };
const SEKME_BOS = { video: 'Çizelgeden bir parça seç.', anim: 'Animasyon için bir klip ya da yazı seç.', ses: 'Ses ayarı için bir klip ya da ses seç.' };
function sagFiltre() {
  const cocuk = [...$('panel').children].filter(c => !c.classList.contains('bosSekme'));
  const var_ = g => cocuk.some(c => (c.dataset.g || 'video') === g);
  if (secili !== sonSecili) {   // yeni seçimde dolu bir sekme açılır
    sonSecili = secili;
    if (sagSekme !== 'anim' || !var_('anim')) sagSekme = ['video', 'anim', 'ses'].find(var_) || 'video';
  }
  for (const c of cocuk) c.hidden = c.dataset.g !== 'hepsi' && (c.dataset.g || 'video') !== sagSekme;
  $('panel').querySelector('.bosSekme')?.remove();
  if (!var_(sagSekme)) {
    const p = document.createElement('p');
    p.className = 'ipucu bosSekme';
    p.textContent = SEKME_BOS[sagSekme];
    $('panel').append(p);
  }
  document.querySelectorAll('#sagSekme button').forEach(b => b.classList.toggle('secik', b.dataset.g === sagSekme));
}
// üstteki ses kartı: seçili parçanın sesi, seçim yoksa müziğin
function sesKarti() {
  const s = secilen();
  const x = s && (P.sesler.includes(s) || (s.yol && s.tur === 'video')) ? s : P.sesler[0];
  const ad = $('sesAd'), r = $('sesDuzey');
  ad.textContent = '';
  const liste_ = [...P.sesler, ...P.klipler.filter(k => k.tur === 'video'), ...P.katmanlar.filter(k => k.tur === 'video')];
  if (!liste_.length) ad.append(new Option('Henüz ses yok', ''));
  for (const o of liste_) ad.append(new Option(adi(o.yol), o.uid));
  ad.value = x?.uid || '';
  r.disabled = !x;
  r.value = x ? x.ses : 0;
  const goster = () => { r.style.setProperty('--dolu', r.value * 50 + '%'); $('sesYuzde').textContent = Math.round(+r.value * 100) + '%'; r.style.setProperty('--dolu', r.value * 50 + '%'); $('sesTur').textContent = x && P.sesler.includes(x) ? 'Müzik' : 'Ses'; };
  goster();
  r.oninput = () => { if (x) x.ses = +r.value; goster(); };
  r.onchange = degisti;
  ad.onchange = () => { secili = ad.value; panel(); ciz(); };
}
function egriCiz(x, kutu) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 240 120');
  s.setAttribute('class', 'egri');
  const Y = v => 114 - v * 104;
  let tutulan_ = 2;
  const ciz_ = () => {
    const n = [0, ...(x.egri || EGRI0), 1], t = egriTablo(x);
    const yol = 'M' + t.map((v, i) => `${i * 15} ${Y(v).toFixed(1)}`).join(' L');
    s.innerHTML = '<defs><pattern id="tarama" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><path d="M0 0V4" stroke="#d9b8ff" stroke-opacity=".5"/></pattern><linearGradient id="egriR"><stop stop-color="#fff"/><stop offset=".5" stop-color="#c58bff"/><stop offset="1" stop-color="#fff"/></linearGradient></defs>'
      + `<path d="M0 ${Y(0)} L240 ${Y(1)}" stroke="#a39a3a"/>`
      + `<path d="${yol} L240 120 L0 120 Z" fill="url(#tarama)"/><path d="${yol}" stroke="url(#egriR)" stroke-width="1.6"/>`
      + `<path d="M${tutulan_ * 60} 0 V120" stroke="#fff" stroke-opacity=".35"/>`
      + n.slice(1, 4).map((v, i) => `<circle cx="${(i + 1) * 60}" cy="${Y(v)}" r="3.5"/><circle class="tutma" cx="${(i + 1) * 60}" cy="${Y(v)}" r="14" data-i="${i}"/>`).join('');
  };
  ciz_();
  s.addEventListener('pointerdown', e => {
    const i = e.target.dataset.i;
    if (i === undefined) return;
    x.egri = [...(x.egri || EGRI0)];
    tutulan_ = +i + 1;
    const hareket = ev => {
      const r = s.getBoundingClientRect();
      x.egri[i] = +sinirla((114 - (ev.clientY - r.top) / r.height * 120) / 104, 0, 1).toFixed(3);
      ciz_();
    };
    const birak = () => { removeEventListener('pointermove', hareket); removeEventListener('pointerup', birak); degisti(); };
    addEventListener('pointermove', hareket);
    addEventListener('pointerup', birak);
  });
  s.addEventListener('dblclick', () => { x.egri = EGRI0; ciz_(); degisti(); });
  kutu.append(s);
}
function tekerCiz(x, kutu) {
  const d = document.createElement('div');
  d.className = 'teker';
  d.title = 'Çift tık: sıfırla';
  d.innerHTML = '<i></i>';
  const yerlestir = () => {
    const [a, g] = x.teker || [0, 0], r = a * Math.PI / 180;
    d.firstChild.style.left = 50 + Math.sin(r) * g * 50 + '%';
    d.firstChild.style.top = 50 - Math.cos(r) * g * 50 + '%';
  };
  yerlestir();
  d.addEventListener('pointerdown', e => {
    const hareket = ev => {
      const r = d.getBoundingClientRect(), dx = (ev.clientX - r.left) / r.width * 2 - 1, dy = (ev.clientY - r.top) / r.height * 2 - 1;
      x.teker = [Math.round((Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 360), +Math.min(1, Math.hypot(dx, dy)).toFixed(3)];
      yerlestir();
    };
    const birak = () => { removeEventListener('pointermove', hareket); removeEventListener('pointerup', birak); degisti(); };
    hareket(e);
    addEventListener('pointermove', hareket);
    addEventListener('pointerup', birak);
  });
  d.addEventListener('dblclick', () => { x.teker = [0, 0]; yerlestir(); degisti(); });
  kutu.append(d);
}
function renkKarti(x, p, kaydirici) {
  const d = document.createElement('div');
  d.className = 'kartK';
  d.innerHTML = '<small>Medya</small><h5>Renk</h5><div class="altSekme"></div>';
  p.append(d);
  const bar = d.lastChild;
  for (const [a, ad] of [['egri', 'Eğri'], ['hsl', 'HSL'], ['teker', 'Renk tekeri'], ['temel', 'Temel']]) {
    const b = document.createElement('button');
    b.textContent = ad;
    b.className = renkSekme === a ? 'secik' : '';
    b.onclick = () => { renkSekme = a; panel(); };
    bar.append(b);
  }
  const kaydir = l => { for (const [alan, ad, a, b, c] of l) kaydirici(x, alan, ad, a, b, c, d); };
  if (renkSekme === 'egri') egriCiz(x, d);
  else if (renkSekme === 'teker') tekerCiz(x, d);
  else if (renkSekme === 'hsl') kaydir([['ton', 'Ton', -180, 180, 5], ['doygunluk', 'Doygunluk', 0, 2, 0.05], ['parlaklik', 'Parlaklık', 0.3, 2, 0.05]]);
  else {
    const k = document.createElement('div');
    k.className = 'dizi';
    for (const [ad, ayar] of Object.entries(HAZIR_RENK)) {
      const b = document.createElement('button');
      b.textContent = ad;
      b.onclick = () => { Object.assign(x, RENK0, { egri: EGRI0, teker: [0, 0] }, ayar); degisti(); panel(); };
      k.append(b);
    }
    d.append(k);
    kaydir([['kontrast', 'Kontrast', 0.3, 2, 0.05], ['gri', 'Gri', 0, 1, 0.05], ['sepya', 'Sepya', 0, 1, 0.05], ['bulanik', 'Bulanıklık', 0, 20, 1]]);
  }
}
// karşılama kartı, seçim olunca o parçanın özellik kartına dönüşür
function kartBirlestir() {
  const x = secilen(), k = $('hizli'), cok = secimListesi().length;
  const n = x ? -1 : kesimNo(), dolu = !!x || n >= 0, kimlik = cok > 1 ? 'c' + cok : x?.uid || (n >= 0 ? 'k' + kesim : '');
  let [ad, ikon_] = n >= 0 ? ['Geçiş', IKON.gecis] : !x ? ['', 'V'] : P.klipler.includes(x) ? [x.tur === 'foto' ? 'Fotoğraf' : 'Video', IKON.film] : x.tip === 'yazi' ? ['Yazı', IKON.yazi] : x.tip === 'katman' ? [x.tur === 'foto' ? 'Fotoğraf' : 'Video', IKON.film] : ['Ses', IKON.mik];
  if (cok > 1) ad = cok + ' parça';
  $('hIkon').innerHTML = ikon_;
  $('hSecili').firstChild.textContent = ad;
  $('hSecili').lastChild.textContent = n >= 0 ? `${n + 1}. ve ${n + 2}. klip arası` : !x ? '' : x.tip === 'yazi' ? x.yazi.replace(/\n/g, ' ') : adi(x.yol);
  if (cok > 1) $('hSecili').lastChild.textContent = 'Birlikte taşı, kopyala, sil';
  // ses çubuğu seçimdeyken kartın içine girer, sesi olmayan parçada görünmez
  const ses = $('sesAlan'), sesli = cok < 2 && !!x && (P.sesler.includes(x) || (x.tur === 'video' && MEDYA[x.yol]?.ses));
  if (dolu && ses.parentNode !== k) k.querySelector('.hBas').after(ses);
  if (!dolu && ses.parentNode === k) k.before(ses);
  ses.hidden = dolu && !sesli;
  $('hBuyut').title = dolu ? 'Seçimi bırak (Esc)' : 'Küçült / büyüt';
  if (k.dataset.uid !== kimlik) {   // yalnız seçim değişince canlanır
    k.dataset.uid = kimlik;
    k.classList.toggle('birlesik', dolu);
    if (dolu) k.classList.remove('kucuk');
    $('panel').scrollTop = 0;
    k.animate([{ opacity: 0.55, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }
}
function panel() {
  panelKur();
  sesKarti();
  sagFiltre();
  kartBirlestir();
}
function panelKur() {
  const p = $('panel');
  p.textContent = '';
  const x = secilen();
  const el = (tur, ic = '', nere) => { const d = document.createElement(tur); d.textContent = ic; (nere ?? ust ?? p).append(d); return d; };
  let ust = p;
  const bolum = (ad, acik = false) => {   // açık/kapalı durumu hatırlanır
    const d = el('details', '', p);
    el('summary', ad, d);
    d.open = bolumler[ad] ?? acik;
    d.dataset.g = { Animasyon: 'anim', Geçiş: 'anim', Ses: 'ses', 'Ton ve denge': 'ses' }[ad] || 'video';
    d.ontoggle = () => { bolumler[ad] = d.open; };
    ust = d;
  };
  const satir = (ad, nere = ust) => { const l = el('label', '', nere); el('span', ad, l); return l; };
  const kaydirici = (o, alan, ad, min, max, adim, nere) => {
    const l = satir(ad, nere), i = el('input', '', l), c = el('output', '', l);
    Object.assign(i, { type: 'range', min, max, step: adim });
    i.value = o[alan];
    c.textContent = +(+o[alan]).toFixed(2);
    i.oninput = () => { o[alan] = +i.value; c.textContent = +(+i.value).toFixed(2); ciz(); };
    i.onchange = degisti;
  };
  const secim = (o, alan, ad, secenekler, sonra) => {
    const l = satir(ad), s = el('select', '', l);
    for (const [deger, yazi] of secenekler) s.append(new Option(yazi, deger));
    s.value = o[alan];
    s.onchange = () => { o[alan] = typeof o[alan] === 'number' ? +s.value : s.value; degisti(); sonra?.(); };
  };
  const onay = (o, alan, ad) => {
    const l = satir(ad), i = el('input', '', l);
    i.type = 'checkbox';
    i.checked = o[alan];
    i.onchange = () => { o[alan] = i.checked; degisti(); panel(); };
  };
  const dugmeler = list => { const d = el('div'); d.className = 'dizi'; for (const [ad, is] of list) el('button', ad, d).onclick = is; return d; };

  // ses bölümleri: klip, katman ve müzikte aynı
  const sesBolumu = enCok => {
    bolum('Ses', true);
    [x.sgir, x.scik] = sesSolma(x);
    x.segri ??= 'tri'; x.denge ??= 0; x.bas_ ??= 0; x.tiz ??= 0;
    zarfCiz(x, ust);
    kaydirici(x, 'sgir', 'Açılış', 0, enCok, 0.1);
    kaydirici(x, 'scik', 'Kapanış', 0, enCok, 0.1);
    secim(x, 'segri', 'Solma biçimi', Object.entries(SES_EGRI), panel);
    dugmeler([['Çizgiyi sıfırla', () => { x.zarf = []; degisti(); panel(); ciz(); }], ...(sesliVideo(x) ? [['Sesi ayır', () => sesiAyir([x])], ['Sese dönüştür', () => seseDonustur([x])]] : [])]);
    bolum('Ton ve denge');
    kaydirici(x, 'bas_', 'Bas (dB)', -12, 12, 1);
    kaydirici(x, 'tiz', 'Tiz (dB)', -12, 12, 1);
    kaydirici(x, 'denge', 'Sol / sağ', -1, 1, 0.05);
    dugmeler([['Sıfırla', () => { x.bas_ = x.tiz = x.denge = 0; degisti(); panel(); }]]);
  };

  // yeşil/mavi perde silme: klip ve katmanda aynı
  const anahtarBolumu = () => {
    bolum('Anahtar (yeşil / mavi perde)', !!x.yesil);
    const otomatik = () => { const r = perdeRengi(ogeler.get(x.uid)?.el); if (r) x.arenk = r; return !!r; };
    const l = satir('Perdeyi sil'), i = el('input', '', l);
    i.type = 'checkbox'; i.checked = !!x.yesil;
    i.onchange = () => {
      x.yesil = i.checked;
      if (i.checked && !x.arenk && !otomatik()) bildir('Perde rengi bulunamadı, damlalıkla seç');
      degisti(); panel();
    };
    if (!x.yesil) return;
    x.arenk ??= '#00ff00'; x.atol ??= 0.4; x.ayum ??= 0.25; x.adok ??= 0.8;
    const d = dugmeler([]);
    d.classList.add('renkler');
    for (const r of ['#00ff00', '#0047ff']) {
      const b = el('button', '', d);
      b.style.background = r; b.title = r === '#00ff00' ? 'Yeşil' : 'Mavi';
      b.onclick = () => { x.arenk = r; degisti(); panel(); };
    }
    const c = el('input', '', d);
    c.type = 'color'; c.value = x.arenk; c.title = 'Silinen renk';
    c.oninput = () => { x.arenk = c.value; };
    c.onchange = degisti;
    for (const [ad, is] of [['Otomatik', () => { if (!otomatik()) return bildir('Karenin kenarında yeşil ya da mavi perde yok'); degisti(); panel(); }], ['Damlalık', () => damlaBasla(x)]]) {
      const b = el('button', ad, d); b.className = 'yaziD'; b.onclick = is;
    }
    kaydirici(x, 'atol', 'Hassasiyet', 0.05, 0.95, 0.01);
    kaydirici(x, 'ayum', 'Kenar', 0.01, 0.8, 0.01);
    kaydirici(x, 'adok', 'Renk sızması', 0, 1, 0.05);
    if (P.klipler.includes(x) && !altVar(P)) el('p', 'Silinen yer siyah görünür. Arka plan için bir videoyu ya da fotoğrafı alt satıra bırak.').className = 'ipucu';
  };

  const cok = secimListesi();
  if (cok.length > 1) {
    bolum('Seçim', true);
    dugmeler([['Grupla', grupla], ...(cok.some(q => q.grup) ? [['Grubu çöz', grupCoz]] : [])]);
    dugmeler([['Çoğalt', () => cogalt()], ['Sil', sil], ...(cok.some(sesliVideo) ? [['Sesi ayır', () => sesiAyir()], ['Sese dönüştür', () => seseDonustur()]] : [])]);
    el('p', 'Ctrl+tık: ekle / çıkar. Alt+tık: gruptan yalnız birini seç.').className = 'ipucu';
    for (const [tur, l, ad] of [['yazi', cok.filter(yaziMi), 'Yazı presetleri'], ['video', cok.filter(goruntuMu), 'Video presetleri']]) {
      if (!l.length) continue;
      bolum(ad, true);
      presetBolumu(el, l, tur);
    }
    return;
  }
  if (!x && kesimNo() >= 0) {
    const n = kesimNo(), k = P.klipler[n];
    k.ghiz ??= ''; k.gses ??= 'tri';
    bolum('Geçiş', true);
    secim(k, 'gecis', 'Tür', Object.entries(GECISLER), () => { sekme('gecis'); panel(); ciz(); gecisIzle(n); });
    if (!k.gecis) return;
    kaydirici(k, 'gsure', 'Süre (sn)', 0.1, 3, 0.1);
    secim(k, 'ghiz', 'Hız', Object.entries(HIZLAR), () => gecisIzle(n));
    secim(k, 'gses', 'Ses geçişi', Object.entries(SES_EGRI));
    dugmeler([['▶ İzle', () => gecisIzle(n)],
      ['Tümüne uygula', () => { P.klipler.forEach(q => { for (const a of ['gecis', 'gsure', 'ghiz', 'gses']) q[a] = k[a]; }); degisti(); bildir('Tüm kesimlere uygulandı'); }],
      ['Kaldır', () => { k.gecis = ''; degisti(); sekme('gecis'); panel(); ciz(); }]]);
    return;
  }
  if (!x) {
    bolum('Proje', true);
    secim(P, 'oran', 'En boy', Object.keys(ORANLAR).map(k => [k, k]));
    secim(P, 'dolgu', 'Boşluklar', [['siyah', 'Siyah'], ['bulanik', 'Bulanık']]);
    return;
  }
  if (yaziMi(x) || goruntuMu(x)) {
    bolum('Preset', yaziMi(x));
    ust.dataset.g = 'hepsi';
    presetBolumu(el, [x], yaziMi(x) ? 'yazi' : 'video');
    ust = p;
  }
  if (P.klipler.includes(x)) {
    renkKarti(x, p, kaydirici);
    bolum('Klip', true);
    if (x.tur !== 'foto') {
      kaydirici(x, 'hiz', 'Hız', 0.25, 4, 0.05);
    }
    dugmeler([
      ['⟳ Döndür', () => { x.dondur = (x.dondur + 90) % 360; degisti(); }],
      ['⇋ Aynala', () => { x.aynala = !x.aynala; degisti(); }],
    ]);
    anahtarBolumu();
    bolum('Animasyon', true);
    x.hareket ||= ''; x.hguc ??= 1; x.hhiz ??= '';
    secim(x, 'hareket', 'Hareket', Object.entries(HAREKETLER), panel);
    if (x.hareket === 'ozel') {
      const s = el('div'); s.className = 'altSekme';
      for (const [n, ad] of [[0, 'Başlangıç'], [1, 'Bitiş']]) {
        const b = el('button', ad, s);
        b.className = hareketUcu === n ? 'secik' : '';
        b.onclick = () => { hareketUcu = n; panel(); oynat(false); git(baslar(P)[P.klipler.indexOf(x)] + (n ? sureK(x) - 0.03 : 0)); };
      }
      for (const n of [0, 1]) { x['hz' + n] ??= n ? 1.3 : 1; x['hx' + n] ??= 0; x['hy' + n] ??= 0; }
      kaydirici(x, 'hz' + hareketUcu, 'Yakınlık', 0.2, 3, 0.05);
      kaydirici(x, 'hx' + hareketUcu, 'Yatay', -1, 1, 0.01);
      kaydirici(x, 'hy' + hareketUcu, 'Dikey', -1, 1, 0.01);
    } else if (x.hareket) kaydirici(x, 'hguc', 'Güç', 0.25, 3, 0.25);
    if (x.hareket) secim(x, 'hhiz', 'Hız', Object.entries(HIZLAR));
    [x.sgir, x.scik] = sesSolma(x);   // görüntü ve ses solması ayrı ayarlanır
    kaydirici(x, 'gir', 'Açılış solması', 0, Math.max(3, x.gir || 0), 0.1);
    kaydirici(x, 'cik', 'Kapanış solması', 0, Math.max(3, x.cik || 0), 0.1);
    if (x.tur !== 'foto' && MEDYA[x.yol]?.ses) sesBolumu(5);
    bolum('Konum');
    kaydirici(x, 'yaklas', 'Ölçek', 0.2, 3, 0.05);
    kaydirici(x, 'kx', 'Yatay', -0.5, 0.5, 0.01);
    kaydirici(x, 'ky', 'Dikey', -0.5, 0.5, 0.01);
  } else if (x.tip === 'yazi') {
    bolum('Yazı', true);
    const t = el('textarea');
    t.value = x.yazi; t.rows = 2;
    t.oninput = () => { x.yazi = t.value; $('hSecili').lastChild.textContent = t.value.replace(/\n/g, ' '); ciz(); };
    t.onchange = degisti;
    const fs = el('button', x.font);
    fs.className = 'fontSec'; fs.style.fontFamily = `"${x.font}"`;
    fs.onclick = () => { fontAcik = !fontAcik; panel(); };
    if (fontAcik) {
      const l = el('div'); l.className = 'fontlar';
      const ekle = (ad, nere = l) => {
        const b = el('button', ad, nere);
        b.style.fontFamily = `"${ad}"`;
        if (ad === x.font) b.className = 'secik';
        b.onclick = () => { x.font = ad; l.querySelector('.secik')?.classList.remove('secik'); b.className = 'secik'; fs.textContent = ad; fs.style.fontFamily = `"${ad}"`; degisti(); };
      };
      el('button', '+ Kendi yazı tipini ekle', l).onclick = () => pencereAc('font');
      if (P.fontlar?.length) { el('small', 'Eklediklerin', l); P.fontlar.forEach(f => ekle(f.ad)); }
      for (const [grup, liste_] of Object.entries(FONTLAR)) {
        el('small', grup, l);
        for (const ad of new Set(liste_.filter(f => f[1] !== '' || kurulu(f[0])).map(f => f[0]))) ekle(ad);
      }
      requestAnimationFrame(() => { const q = l.querySelector('.secik'); if (q) l.scrollTop = q.offsetTop - l.offsetTop - 80; });
    }
    const renk = dugmeler([]);
    renk.classList.add('renkler');
    for (const r of ['#ffffff', '#000000', '#ffe100', '#ff3b30', '#34c759', '#0a84ff', '#ff3df0']) {
      const b = el('button', '', renk);
      b.style.background = r;
      b.onclick = () => { x.renk = r; degisti(); };
    }
    const ozel = el('input', '', renk);
    ozel.type = 'color'; ozel.value = x.renk;
    ozel.oninput = () => { x.renk = ozel.value; };
    ozel.onchange = degisti;
    x.renk2Acik ??= false;
    onay(x, 'renk2Acik', 'Renk geçişi');
    if (x.renk2Acik) {
      x.renk2 ??= '#c58bff'; x.renkYon ??= '';
      const l = satir('İkinci renk'), i = el('input', '', l);
      i.type = 'color'; i.value = x.renk2; i.oninput = () => { x.renk2 = i.value; }; i.onchange = degisti;
      secim(x, 'renkYon', 'Yön', [['', 'Yukarıdan aşağı'], ['yatay', 'Soldan sağa']]);
    }
    kaydirici(x, 'boyut', 'Boyut', 0.03, 0.4, 0.005);
    x.kalin ??= true;
    const bicim = dugmeler([['B', 'kalin'], ['I', 'italik'], ['AA', 'buyukHarf'], ['U', 'altcizgi']].map(([ad, a]) => [ad, () => { x[a] = !x[a]; degisti(); panel(); }]));
    ['kalin', 'italik', 'buyukHarf', 'altcizgi'].forEach((a, i) => bicim.children[i].classList.toggle('secik', !!x[a]));
    if (x.yazi.includes('\n')) {
      const h = dugmeler([['sol', '⇤ Sol'], ['', 'Orta'], ['sag', 'Sağ ⇥']].map(([v, ad]) => [ad, () => { x.hiza = v; degisti(); panel(); }]));
      ['sol', '', 'sag'].forEach((v, i) => h.children[i].classList.toggle('secik', (x.hiza || '') === v));
    }

    bolum('Animasyon', true);
    const parca_ = el('div'); parca_.className = 'altSekme';
    for (const [a, ad] of [['giris', 'Giriş'], ['cikis', 'Çıkış'], ['dongu', 'Döngü']]) {
      const b = el('button', ad, parca_);
      b.className = animYon === a ? 'secik' : '';
      b.onclick = () => { animYon = a; panel(); };
    }
    const izgara = el('div'); izgara.className = 'kartlar uzunKart';
    const donuyor = animYon === 'dongu';
    const ornek = { ...x, yazi: 'Abc de', x: 0.5, y: 0.5, boyut: 0.3, aci: 0, saydam: 1, zemin: false, buyukHarf: false, aralik: 0, kavis: 0, dongu: '' };
    for (const [tur, ad] of Object.entries(donuyor ? DONGULER : ANIMLER)) {
      const d = kart(izgara, ad, () => {
        x[animYon] = tur;
        degisti(); panel();
        const [gs, cs] = animSureleri(x, x.son - x.bas);
        git(animYon === 'giris' ? x.bas : donuyor ? x.bas + gs : x.son - cs - 0.4);
        oynat(true);
      }, (g, t) => {
        g.fillStyle = '#121116'; g.fillRect(0, 0, 160, 90);
        if (donuyor) return yaziKare(g, { ...ornek, giris: '', cikis: '', dongu: tur, dsure: 1.5 }, t, 1e9, 160, 90);
        const o = { ...ornek, giris: animYon === 'giris' ? tur : '', cikis: animYon === 'cikis' ? tur : '', gsure: 0.9, csure: 0.9 };
        yaziKare(g, o, animYon === 'giris' ? t % 1.8 : 0.4 + t % 1.6, 2, 160, 90);
      });
      if ((x[animYon] || '') === tur) d.classList.add('secik');
    }
    x.ahiz ??= ''; x.aguc ??= 1; x.asira ??= '';
    requestAnimationFrame(() => { const q = izgara.querySelector('.secik'); if (q) izgara.scrollTop = q.offsetTop - izgara.offsetTop - 70; });
    if (donuyor && x.dongu) {
      x.dsure ??= 1.5; x.dguc ??= 1;
      kaydirici(x, 'dsure', 'Tur (sn)', 0.2, 5, 0.1);
      if (!['cevir', 'renkli'].includes(x.dongu)) kaydirici(x, 'dguc', 'Güç', 0.25, 3, 0.25);
    }
    if (!donuyor && x[animYon]) {
      kaydirici(x, animYon === 'giris' ? 'gsure' : 'csure', 'Süre (sn)', 0.1, 3, 0.1);
      if (!['belir', 'daktilo', 'sifre', 'kirpis', 'zipla', 'dus', 'esnek', 'sars', 'sarkac', 'glitch'].includes(x[animYon])) {
        secim(x, 'ahiz', 'Hız', Object.entries(YAZI_HIZ), panel);
      }
      if (!GUCSUZ.includes(x[animYon])) kaydirici(x, 'aguc', 'Güç', 0.25, 3, 0.25);
      if (SIRALI.includes(x[animYon]) && x[animYon] !== 'dagit') secim(x, 'asira', 'Sıra', Object.entries(HARF_SIRA), panel);
    }

    bolum('Stil');
    const varsayilan = { saydam: 1, aci: 0, aralik: 0, satir: 1.2, konturKalin: 0.12, konturRenk: '#000000', zeminSaydam: x.zeminRenk ? 1 : 0.65, zeminRenk: '#000000', zeminYuvar: 0.18, golge: '', golgeRenk: '#000000', golgeUzak: 0.08, golgeAci: 90, golgeYum: 0.15, derin: 0, derinRenk: '#7a2cff', kavis: 0, icbos: false, kontur2: false, kontur2Renk: '#ffffff' };
    for (const [a, v] of Object.entries(varsayilan)) x[a] ??= v;
    const renkSec = (alan, ad) => {
      const l = satir(ad), i = el('input', '', l);
      i.type = 'color'; i.value = x[alan].slice(0, 7);
      i.oninput = () => { x[alan] = i.value; };
      i.onchange = degisti;
    };
    onay(x, 'icbos', 'İçi boş');
    if (!x.icbos) onay(x, 'kontur', 'Kontur');
    if (x.kontur && !x.icbos) {
      renkSec('konturRenk', 'Kontur rengi'); kaydirici(x, 'konturKalin', 'Kalınlık', 0.02, 0.35, 0.01);
      onay(x, 'kontur2', 'İkinci kontur');
      if (x.kontur2) renkSec('kontur2Renk', 'İkinci renk');
    }
    onay(x, 'zemin', 'Zemin');
    if (x.zemin) { renkSec('zeminRenk', 'Zemin rengi'); kaydirici(x, 'zeminSaydam', 'Zemin gücü', 0.05, 1, 0.05); kaydirici(x, 'zeminYuvar', 'Köşe', 0, 0.6, 0.02); }
    secim(x, 'golge', 'Işık', [['', 'Yok'], ['golge', 'Gölge'], ['neon', 'Neon']], panel);
    if (x.golge === 'golge') {
      renkSec('golgeRenk', 'Gölge rengi');
      kaydirici(x, 'golgeUzak', 'Uzaklık', 0, 0.5, 0.01); kaydirici(x, 'golgeYum', 'Yumuşaklık', 0, 0.6, 0.01); kaydirici(x, 'golgeAci', 'Yönü', 0, 360, 5);
    }
    kaydirici(x, 'derin', '3B derinlik', 0, 0.3, 0.01);
    renkSec('derinRenk', '3B rengi');
    kaydirici(x, 'kavis', 'Kavis', -1, 1, 0.05);
    kaydirici(x, 'aralik', 'Harf arası', -0.05, 0.6, 0.01);
    kaydirici(x, 'satir', 'Satır arası', 0.9, 2, 0.05);
    kaydirici(x, 'saydam', 'Saydamlık', 0.05, 1, 0.05);
    kaydirici(x, 'aci', 'Eğim', -180, 180, 1);
    kaydirici(x, 'x', 'Yatay', 0, 1, 0.01);
    kaydirici(x, 'y', 'Dikey', 0, 1, 0.01);
    dugmeler([['Bu stili tüm yazılara ver', () => {
      const alanlar = ['renk2Acik', 'renk2', 'renkYon', 'altcizgi', 'hiza', 'dongu', 'dsure', 'dguc', 'zeminSaydam', 'zeminYuvar', 'golgeRenk', 'golgeUzak', 'golgeAci', 'golgeYum', 'derin', 'derinRenk', 'kavis', 'icbos', 'kontur2', 'kontur2Renk', 'font', 'renk', 'boyut', 'kalin', 'italik', 'buyukHarf', 'kontur', 'konturRenk', 'konturKalin', 'zemin', 'zeminRenk', 'golge', 'aralik', 'satir', 'saydam', 'aci', 'giris', 'cikis', 'gsure', 'csure', 'ahiz', 'aguc', 'asira', 'x', 'y'];
      P.katmanlar.filter(k => k.tip === 'yazi').forEach(k => alanlar.forEach(a => { k[a] = x[a]; }));
      degisti();
    }]]);
  } else if (x.tip === 'katman') {
    bolum('Yerleşim', true);
    kaydirici(x, 'gen', 'Boyut', 0.05, 1.5, 0.01);
    kaydirici(x, 'opak', 'Saydamlık', 0.05, 1, 0.05);
    kaydirici(x, 'x', 'Yatay', 0, 1, 0.01);
    kaydirici(x, 'y', 'Dikey', 0, 1, 0.01);
    for (const [a, v] of Object.entries(RENKSIZ)) x[a] ??= v;
    dugmeler([['⟳ Döndür', () => { x.dondur = (x.dondur + 90) % 360; degisti(); }], ['⇋ Aynala', () => { x.aynala = !x.aynala; degisti(); }]]);
    anahtarBolumu();
    renkKarti(x, p, kaydirici);
    bolum('Animasyon', true);
    kaydirici(x, 'gir', 'Açılış solması', 0, Math.max(3, x.gir || 0), 0.1);
    kaydirici(x, 'cik', 'Kapanış solması', 0, Math.max(3, x.cik || 0), 0.1);
    [x.sgir, x.scik] = sesSolma(x);
    if (x.tur === 'video' && MEDYA[x.yol]?.ses) sesBolumu(5);
  } else {
    sesBolumu(10);
  }
  bolum('Not', !!x.not);
  ust.dataset.g = 'hepsi';   // her sekmede görünür
  const not_ = el('textarea');
  not_.id = 'parcaNotu'; not_.rows = 3; not_.value = x.not || '';
  not_.placeholder = 'Bu parça için not…';
  not_.oninput = () => { if (not_.value.trim()) x.not = not_.value; else delete x.not; ciz(); };
  not_.onchange = degisti;
}

/* ---------- düzenleme ---------- */
function bol() {
  let x = secilen();
  const b = baslar(P);
  const icinde = o => {
    if (P.klipler.includes(o)) { const s = b[P.klipler.indexOf(o)]; return an > s + 0.1 && an < s + sureK(o) - 0.1; }
    return an > o.bas + 0.1 && an < (o.uz !== undefined ? o.bas + o.uz : o.son) - 0.1;
  };
  if (!x || !icinde(x)) x = P.klipler.find(icinde);
  if (!x) return bildir('Bölmek için imleci parçanın içine getir');
  const l = liste(x), yeni = { ...x, uid: uid() }, ycik = sesSolma(x)[1];
  if (l === P.klipler) {
    const d = an - b[l.indexOf(x)];
    if (x.tur === 'foto') { yeni.son = x.son - d; x.son = d; }
    else { const k = x.bas + d * x.hiz; yeni.bas = k; x.son = k; }
    x.gecis = ''; x.cik = 0; yeni.gir = 0; yeni.bosluk = 0;
  } else if (x.uz !== undefined) {
    const d = an - x.bas;
    Object.assign(yeni, { bas: an, kes: x.kes + d * (x.hiz || 1), uz: x.uz - d, gir: 0 });
    x.uz = d; x.cik = 0;
  } else {
    if (x.tip === 'katman') { yeni.kes = x.kes + (an - x.bas) * (x.hiz || 1); yeni.gir = 0; x.cik = 0; }
    yeni.bas = an; x.son = an;
  }
  if (x.tip !== 'yazi') { [x.sgir, x.scik] = [sesSolma(x)[0], 0]; [yeni.sgir, yeni.scik] = [0, ycik]; }
  delete yeni.not;
  l.splice(l.indexOf(x) + 1, 0, yeni);
  secili = yeni.uid;
  degisti(); panel(); bildir('Bölündü');
}
function sil() {
  const x = secilen();
  if (!x) return;
  oynat(false);
  const cok = secimListesi();
  if (cok.length > 1) {
    const once = komsular();
    P.klipler = P.miknatis ? P.klipler.filter(k => !cok.includes(k)) : yerlestir(klipYerleri().filter(([k]) => !cok.includes(k)));
    gecisleriAyikla(once);
    P.katmanlar = P.katmanlar.filter(o => !cok.includes(o));
    P.sesler = P.sesler.filter(o => !cok.includes(o));
    secimYap([]);
    git(an); degisti(); panel(); return bildir(cok.length + ' parça silindi (Ctrl+Z ile geri al)');
  }
  const l = liste(x);
  if (l === P.klipler && !P.miknatis) P.klipler = yerlestir(klipYerleri().filter(([k]) => k !== x));   // yeri boş kalır
  else l.splice(l.indexOf(x), 1);
  secili = null;
  git(an); degisti(); panel(); bildir('Silindi (Ctrl+Z ile geri al)');
}
function cogalt(x) {
  if (!x) {
    const cok = secimListesi();
    if (cok.length > 1) return kopyaKoy(kopyala(cok), Math.max(...cok.map(sonu)));
    x = secilen();
  }
  if (!x) return;
  const l = liste(x) || (x.tip ? P.katmanlar : x.uz !== undefined ? P.sesler : P.klipler);
  const y = { ...x, uid: uid(), bosluk: 0 };
  delete y.grup;
  if (l !== P.klipler) {
    const uz = x.uz ?? x.son - x.bas;
    y.bas = x.bas + uz;
    if (x.uz === undefined) y.son = y.bas + uz;
    if (y.sira !== undefined) y.sira = satirBul(satirlar(l.filter(q => q !== y)), y, y.sira, y.sira < 0 ? -1 : 1);
  }
  l.splice(l.includes(x) ? l.indexOf(x) + 1 : l.length, 0, y);
  secili = y.uid;
  degisti(); panel();
}
function kirp(bastan) {
  const x = secilen();
  if (!x) return;
  if (P.klipler.includes(x)) {
    const d = an - baslar(P)[P.klipler.indexOf(x)];
    if (d < 0.1 || d > sureK(x) - 0.1) return bildir('İmleci parçanın içine getir');
    const yerler = klipYerleri();
    if (x.tur === 'foto') x.son = bastan ? x.son - d : d;
    else if (bastan) x.bas += d * x.hiz;
    else x.son = x.bas + d * x.hiz;
    if (!P.miknatis) P.klipler = yerlestir(yerler.map(([k, b]) => [k, k === x && bastan ? an : b]));
  } else {
    const son = x.uz !== undefined ? x.bas + x.uz : x.son;
    if (an < x.bas + 0.1 || an > son - 0.1) return bildir('İmleci parçanın içine getir');
    if (bastan) {
      if (x.kes !== undefined && x.tur !== 'foto') x.kes += (an - x.bas) * (x.hiz || 1);
      x.bas = an;
    }
    if (x.uz !== undefined) x.uz = bastan ? son - an : an - x.bas;
    else if (!bastan) x.son = an;
  }
  degisti();
}

/* ---------- FFmpeg işleri ---------- */
async function isYap(baslik, isler) {
  oynat(false);
  await api('isler', { isler });
  $('ilerleme').classList.remove('kapali');
  $('dolan').style.width = '0';
  while (true) {
    const d = await rpp.call('durum');   // api() hatayı fırlatır, ilerleme penceresi açık kalırdı
    $('dolan').style.width = d.oran * 100 + '%';
    $('yuzde').textContent = `${baslik}  %${Math.floor(d.oran * 100)}`;
    if (!d.calisiyor) {
      $('ilerleme').classList.add('kapali');
      if (d.iptal) { bildir('İptal edildi'); return false; }
      if (d.hata) { bildir(d.hata); return false; }
      return true;
    }
    await new Promise(r => setTimeout(r, 200));
  }
}
const yeniYol = async (uzanti, gecici = false) => (await api('yeni', { uzanti, gecici })).yol;

async function tersCevir(x) {
  if (x.son - x.bas > 60) return bildir('Ters çevirme en fazla 60 saniyelik parçada çalışır. Önce böl.');
  const yol = await yeniYol('mp4'), m = MEDYA[x.yol];
  const args = ['-ss', String(x.bas), '-t', String(x.son - x.bas), '-i', x.yol, '-vf', 'scale=-2:min(1080\\,ih),reverse'];
  if (m.ses) args.push('-af', 'areverse');
  args.push('-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', '-c:a', 'aac', yol);
  if (!await isYap('Ters çevriliyor', [{ args, sure: x.son - x.bas }])) return;
  const y = await medyaBilgi(yol);
  const zarf = (x.zarf || []).map(([t, v]) => [x.son - t, v]).reverse();
  Object.assign(x, { yol, bas: 0, son: y.sure, zarf });
  degisti(); bildir('Ters çevrildi');
}
async function kareyiDondur() {
  const b = baslar(P);
  const i = P.klipler.findIndex((k, n) => an >= b[n] && an < b[n] + sureK(k));
  const k = P.klipler[i];
  if (!k || k.tur === 'foto') return bildir('İmleci bir video klibinin içine getir');
  const d = an - b[i], t = k.bas + d * k.hiz, yol = await yeniYol('png');
  if (!await isYap('Kare alınıyor', [{ args: ['-ss', String(t), '-i', k.yol, '-frames:v', '1', '-update', '1', yol], sure: 1 }])) return;
  await medyaBilgi(yol);
  const onBosluk = d > 0.1 ? 0 : k.bosluk || 0;
  const kare = { ...k, bosluk: onBosluk, uid: uid(), yol, tur: 'foto', bas: 0, son: 2, hiz: 1, gir: 0, cik: 0, sgir: 0, scik: 0, hareket: '', gecis: '' };
  let n = i;
  if (d > 0.1 && sureK(k) - d > 0.1) {
    const sag = { ...k, bosluk: 0, uid: uid(), bas: t, gir: 0, sgir: 0, scik: sesSolma(k)[1] };
    [k.sgir, k.scik] = [sesSolma(k)[0], 0];
    k.son = t; k.gecis = ''; k.cik = 0;
    P.klipler.splice(i + 1, 0, kare, sag);
  } else {
    if (d > 0.1) n = i + 1; else k.bosluk = 0;
    P.klipler.splice(n, 0, kare);
  }
  secili = kare.uid;
  degisti(); panel(); bildir('2 saniyelik donmuş kare eklendi');
}

// yazı katmanları çıktı boyutunda saydam PNG olarak çizilir; animasyon kare kare
async function yaziResimleri(E = etkinProje(P), isler = []) {
  await fontHazir;
  await Promise.all(E.katmanlar.filter(o => o.tip === 'yazi').map(o => document.fonts.load(yaziFont(o, 40), o.yazi).catch(() => {})));
  const [W, H] = tuval(P), c = document.createElement('canvas'), sonuc = {};
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const kare = (o, t, uz) => { g.clearRect(0, 0, W, H); yaziKare(g, o, t, uz, W, H); return Uint8Array.from(atob(c.toDataURL('image/png').split(',')[1]), q => q.charCodeAt(0)); };
  const kaydet = parcalar => veriYolla('png', parcalar);
  for (const [i, o_] of E.katmanlar.entries()) {
    let o = o_;
    if (o.tip !== 'yazi' || o.bas >= toplamS(P)) continue;
    const uz = Math.min(o.son, toplamS(P)) - o.bas;
    if (uz <= 0.01) continue;
    const [gs, cs] = animSureleri(o, uz), r = {};
    const tur = o.dongu ? Math.max(2, Math.round((o.dsure || 1.5) * P.fps)) : 0;   // döngünün bir turu, tam kare sayısı
    if (tur) o = { ...o, dsure: tur / P.fps };
    if (gs || cs || tur) bildir('Yazı animasyonu hazırlanıyor...');
    // animasyon kareleri art arda tek dosyada
    const dizi = async (bas, sure, o_ = o) => {
      const n = Math.max(1, Math.round(sure * P.fps)), kareler = [];
      for (let k = 0; k < n; k++) kareler.push(kare(o_, bas + k / P.fps, uz));
      return { n, yol: await kaydet(kareler) };
    };
    if (gs) r.giris = await dizi(0, gs);
    if (cs) r.cikis = await dizi(uz - cs, cs);
    if (tur) {   // bir tur çizilir, FFmpeg onu başa sarar
      const q = await dizi((r.giris?.n || 0) / P.fps, tur / P.fps, { ...o, giris: '', cikis: '' });
      r.dongu = await yeniYol('mov', true);
      isler.push({ args: ['-f', 'image2pipe', '-c:v', 'png', '-framerate', String(P.fps), '-i', q.yol, '-c', 'copy', r.dongu], sure: 0.1 });
    } else r.sabit = await kaydet([kare(o, uz / 2, uz)]);
    sonuc[i] = r;
  }
  return sonuc;
}

async function disaAktar(hedef, bicim) {
  try { await aktarYap(hedef, bicim); } finally { await api('temizle'); }
}
async function aktarYap(hedef, bicim) {
  if (!toplamS(P)) return bildir('Önce en az bir video ya da fotoğraf ekle');
  if (hepsi().some(x => x.yol === hedef)) return bildir('Kaynak dosyanın üstüne yazılamaz');
  for (const x of hepsi()) if (x.yol) await medyaBilgi(x.yol);
  const E = etkinProje(P), isler = [], ara = [], resimler = await yaziResimleri(E, isler);
  for (const k of E.klipler) {
    const yol = await yeniYol(altVar(E) ? 'mkv' : 'mov', true);
    ara.push(yol);
    isler.push(klipIsi(E, k, MEDYA[k.yol], yol));
  }
  const tam = bicim === 'mp4' ? hedef : await yeniYol('mp4', true);
  isler.push(sonIs(E, ara, MEDYA, resimler, tam));
  const T = toplamS(P);
  if (bicim === 'mp3') isler.push({ args: ['-i', tam, '-vn', '-c:a', 'libmp3lame', '-q:a', '2', hedef], sure: T / 10 });
  if (bicim === 'gif') isler.push({ args: ['-i', tam, '-filter_complex', 'fps=12,scale=min(480\\,iw):-2:flags=lanczos,split[a][b];[a]palettegen[p];[b][p]paletteuse', hedef], sure: T / 2 });
  if (await isYap('Dışa aktarılıyor', isler)) bildir('Kaydedildi: ' + hedef);
}

/* ---------- uygulama içi dosya penceresi ---------- */
let mod = null, klasor = '', secimler = new Set(), mevcut = [];
const MODLAR = {
  medya: { baslik: 'Video ya da fotoğraf seç', uzanti: `${VIDEO} ${FOTO}`, coklu: true },
  katman: { baslik: 'Katman olacak video ya da fotoğraf', uzanti: `${VIDEO} ${FOTO}` },
  ses: { baslik: 'Müzik ya da ses seç', uzanti: `${SES} mp4 mov mkv`, coklu: true },
  srt: { baslik: 'Altyazı dosyası seç', uzanti: 'srt' },
  font: { baslik: 'Yazı tipi dosyası seç', uzanti: 'ttf otf woff2' },
  ac: { baslik: 'Proje aç', uzanti: 'rkurgu vfiley' },
  paket: { baslik: 'Tek dosya olarak kaydet (videolar içinde)', uzanti: 'vfiley', yaz: true },
  kaydet: { baslik: 'Projeyi kaydet', uzanti: 'rkurgu', yaz: true },
  aktar: { baslik: 'Dışa aktar', uzanti: 'mp4 mp3 gif', yaz: true },
  kare: { baslik: 'Kareyi kaydet', uzanti: 'png', yaz: true },
};
let bicim = 'mp4';
const hedefUzanti = () => ({ kaydet: 'rkurgu', paket: 'vfiley', aktar: bicim, kare: 'png' })[mod];

async function gez(yol) {
  const c = await api('gez', { yol, uzanti: MODLAR[mod].uzanti });
  klasor = c.yol.replace(/\/$/, '');
  secimler.clear();
  mevcut = c.dosyalar;
  $('yol').textContent = c.yol;
  const l = $('liste');
  l.textContent = '';
  const satir = (ad, sinif, tikla) => {
    const d = document.createElement('div');
    d.textContent = ad; d.className = sinif; d.onclick = () => tikla(d);
    l.append(d);
  };
  for (const k of c.klasorler) satir(k + '  /', 'klasor', () => gez(`${klasor}/${k}`));
  for (const a of c.dosyalar) satir(a, '', d => {
    if (MODLAR[mod].yaz) { $('ad').value = a.replace(/\.[^.]+$/, ''); tamamDurumu(); return; }
    if (!MODLAR[mod].coklu) { secimler.clear(); l.querySelectorAll('.secik').forEach(x => x.classList.remove('secik')); }
    if (secimler.delete(a)) d.classList.remove('secik'); else { secimler.add(a); d.classList.add('secik'); }
    tamamDurumu();
  });
  tamamDurumu();
}
function tamamDurumu() {
  const t = $('tamam');
  if (MODLAR[mod].yaz) {
    t.textContent = mevcut.includes(`${$('ad').value}.${hedefUzanti()}`) ? 'Üzerine yaz' : 'Kaydet';
    t.disabled = !$('ad').value;
    $('uzanti').textContent = '.' + hedefUzanti();
  } else {
    t.textContent = secimler.size > 1 ? `Ekle (${secimler.size})` : mod === 'ac' ? 'Aç' : 'Ekle';
    t.disabled = !secimler.size;
  }
}
function ayarlar() {
  const a = $('ayarlar');
  a.textContent = '';
  if (mod !== 'aktar') return;
  const ekle = (ad, secenekler, deger, degis) => {
    a.append(ad);
    const s = document.createElement('select');
    for (const [d, y] of secenekler) s.append(new Option(y, d));
    s.value = deger; s.onchange = () => degis(s.value);
    a.append(s);
  };
  ekle('Biçim', [['mp4', 'MP4 video'], ['mp3', 'MP3 (yalnız ses)'], ['gif', 'GIF']], bicim, v => { bicim = v; tamamDurumu(); });
  ekle('Çözünürlük', [[480, '480p'], [720, '720p'], [1080, '1080p'], [1440, '2K'], [2160, '4K']], P.coz, v => { P.coz = +v; degisti(); });
  ekle('Kare hızı', [[24, '24'], [30, '30'], [60, '60']], P.fps, v => { P.fps = +v; degisti(); });
}
function pencereAc(m) {
  oynat(false);
  mod = m;
  $('baslik').textContent = MODLAR[m].baslik;
  $('ad').hidden = $('uzanti').hidden = !MODLAR[m].yaz;
  if (m === 'paket') $('ad').value = projeYolu ? adi(projeYolu).replace('.rkurgu', '') : 'proje';
  if (m === 'kaydet') $('ad').value = projeYolu ? adi(projeYolu).replace('.rkurgu', '') : 'proje';
  if (m === 'aktar') $('ad').value = 'video';
  if (m === 'kare') $('ad').value = 'kare';
  $('perde').classList.remove('kapali');
  ayarlar();
  gez(klasor);
}
const pencereKapat = () => { $('perde').classList.add('kapali'); mod = null; };

async function tamam() {
  if ($('tamam').disabled) return;
  const m = mod, yollar = [...secimler].map(a => `${klasor}/${a}`), hedef = MODLAR[m].yaz ? `${klasor}/${$('ad').value.replace(/[\\/:*?"<>|]/g, '')}.${hedefUzanti()}` : '';
  pencereKapat();
  if (m === 'medya') for (const y of yollar) await iceAktar(y);
  if (m === 'ses') for (const y of yollar) { await iceAktar(y); await sesEkle(y); }
  if (m === 'katman') await katmanEkle(yollar[0]);
  if (m === 'srt') await altyaziEkle(yollar[0]);
  if (m === 'font') await fontEkle(yollar[0]);
  if (m === 'ac') await projeAc(yollar[0]);
  if (m === 'paket') await paketKaydet(hedef);
  if (m === 'kaydet') { await api('yaz', { yol: hedef, metin: JSON.stringify(P) }); projeYolu = hedef; bildir('Proje kaydedildi: ' + hedef); }
  if (m === 'aktar') await disaAktar(hedef, bicim);
  if (m === 'kare') await kareKaydet(hedef);
}

/* ---------- ekleme ---------- */
async function sesEkle(yol, sira) {
  const m = await medyaBilgi(yol);
  if (!m.ses) return bildir('Dosyada ses yok: ' + adi(yol));
  let sure = m.sure;
  if (!sure) return bildir('Ses süresi okunamadı: ' + adi(yol));
  const s = { uid: uid(), yol, bas: an, kes: 0, uz: sure, ses: 0.8, gir: 0, cik: 0 };
  if (sira !== undefined) s.sira = satirBul(satirlar(P.sesler), s, sira);
  P.sesler.push(s);
  secili = s.uid;
  degisti(); panel(); bildir('Ses eklendi: ' + adi(yol));
}
async function katmanEkle(yol, sira) {
  const m = await medyaBilgi(yol);
  const tur = FOTO.split(' ').includes(uzantisi(yol)) ? 'foto' : 'video';
  const k = { uid: uid(), tip: 'katman', yol, tur, bas: an, son: an + (tur === 'foto' ? 4 : m.sure), kes: 0, x: 0.75, y: 0.25, gen: 0.35, opak: 1, yesil: false, ses: 1 };
  if (sira !== undefined) k.sira = satirBul(satirlar(P.katmanlar), k, sira, sira < 0 ? -1 : 1);
  if (sira < 0) Object.assign(k, { x: 0.5, y: 0.5, gen: Math.min(1, tuval(P)[1] * m.en / m.boy / tuval(P)[0]) });   // alta konan tam boy başlar
  P.katmanlar.push(k);
  secili = k.uid;
  degisti(); panel(); bildir('Katman eklendi, tuvalde sürükleyebilirsin');
}
const yeniYazi = d => ({ uid: uid(), tip: 'yazi', bas: an, son: an + 3, x: 0.5, y: 0.82, boyut: 0.07, yazi: 'Yazı', font: 'Segoe UI', renk: '#ffffff', kontur: true, zemin: false, golge: '', giris: 'belir', cikis: 'belir', gsure: 0.5, csure: 0.5, ...d });
function yaziEkle(d) {
  oynat(false);
  const y = yeniYazi(d);
  P.katmanlar.push(y);
  secili = y.uid;
  degisti(); panel();
}
async function altyaziEkle(yol) {
  const c = await api('oku', { yol });
  const l = srtOku(c.metin);
  for (const s of l) P.katmanlar.push(yeniYazi({ ...s, boyut: 0.055, giris: '', cikis: '' }));
  degisti(); bildir(`${l.length} altyazı eklendi`);
}
async function kareKaydet(hedef) {
  try { await kareYaz(hedef); } finally { await api('temizle'); }
}
async function kareYaz(hedef) {
  const resimler = await yaziResimleri(), [W, H] = tuval(P);
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  // görünen kare tam çıktı boyutunda yeniden çizilir
  ciz2(etkinProje(P), an, false);
  c.getContext('2d').drawImage(tuvalEl, 0, 0, W, H);
  const png = await veriYolla('png', [await new Promise(r => c.toBlob(r, 'image/png'))]);
  if (await isYap('Kare kaydediliyor', [{ args: ['-i', png, '-frames:v', '1', '-update', '1', hedef], sure: 1 }])) bildir('Kare kaydedildi: ' + hedef);
}

/* ---------- ses kaydı ---------- */
let kayitAciliyor = false;
async function sesKaydi() {
  if (kayit) return kayit.kaydedici.stop();
  if (kayitAciliyor) return;
  kayitAciliyor = true;
  bildir('Mikrofon açılıyor... izin penceresi çıkarsa izin ver');
  let akis;
  try { akis = await navigator.mediaDevices.getUserMedia({ audio: true }); }
  catch { return bildir('Mikrofon açılamadı ya da izin verilmedi'); }
  finally { kayitAciliyor = false; }
  oynat(false);
  const parcalar = [], kaydedici = new MediaRecorder(akis, { mimeType: 'audio/webm' });
  kaydedici.ondataavailable = e => parcalar.push(e.data);
  kaydedici.onstop = async () => {
    const { bas, sure } = kayit;
    akis.getTracks().forEach(t => t.stop());
    kayit = null;
    oynat(false);
    $('kayit').classList.remove('kayitta');
    an = bas; ciz();
    const ham = await veriYolla('webm', parcalar);
    const yol = await yeniYol('wav');   // tarayıcı kaydında süre bilgisi olmaz, wav'a çevrilir
    if (!await isYap('Kayıt hazırlanıyor', [{ args: ['-i', ham, yol], sure }])) return;
    await iceAktar(yol);
    an = bas;
    await sesEkle(yol);
  };
  kaydedici.start();
  if (an < toplamS(P) - 0.1) oynat(true);   // görüntü de oynasın
  kayit = { bas: an, sure: 0, t0: performance.now(), kaydedici };
  $('kayit').classList.add('kayitta');
  bildir('Kaydediliyor... bitirmek için Boşluk');
}

/* ---------- düğmeler ve klavye ---------- */
$('medyaEkle').onclick = () => pencereAc('medya');
$('acP').onclick = () => pencereAc('ac');
$('kaydetP').onclick = () => pencereAc('kaydet');
$('aktar').onclick = () => pencereAc('aktar');
$('yeniP').onclick = () => { oynat(false); P = yeniProje(); secili = null; an = 0; projeYolu = ''; degisti(); panel(); medyaCiz(); if (acikSekme === 'not') notSekmesi(); bildir('Yeni proje (Ctrl+Z ile eskisine dönebilirsin)'); };
document.querySelectorAll('#sekmeler button').forEach(b => { b.onclick = () => sekme(b.dataset.s); });
$('kayit').onclick = sesKaydi;
$('geri').onclick = () => gecmiseGit(yer - 1);
$('ileri').onclick = () => gecmiseGit(yer + 1);
$('oynat').onclick = () => oynat(!oynuyor);
$('tara').oninput = () => { oynat(false); git(+$('tara').value * uzunluk()); };
$('tamEkran').onclick = () => document.fullscreenElement ? document.exitFullscreen() : $('sahne').requestFullscreen();
$('ara').oninput = medyaCiz;
$('suzgec').onclick = () => {
  const sira = ['', 'video', 'foto', 'ses'];
  suz = sira[(sira.indexOf(suz) + 1) % 4];
  $('suzgec').classList.toggle('acik', !!suz);
  bildir('Gösterilen: ' + { '': 'hepsi', video: 'videolar', foto: 'fotoğraflar', ses: 'sesler' }[suz]);
  medyaCiz();
};
function menuAc(dugme, ogeler_) {
  const m = $('menu'), r = dugme.getBoundingClientRect();
  m.textContent = '';
  for (const [ad, is, tus] of ogeler_) {
    const b = document.createElement('button');
    b.innerHTML = '<span></span><em></em>';
    b.firstChild.textContent = ad;
    b.lastChild.textContent = tus || '';
    b.onclick = () => { menuKapat(); is(); };
    m.append(b);
  }
  m.classList.remove('kapali');
  m.style.left = Math.max(6, Math.min(r.left, innerWidth - m.offsetWidth - 6)) + 'px';
  m.style.top = (r.bottom + m.offsetHeight + 12 > innerHeight ? r.top - m.offsetHeight - 6 : r.bottom + 6) + 'px';
}
$('geriDon').onclick = () => menuAc($('geriDon'), [['Yeni proje', () => $('yeniP').click()], ['Proje aç', () => $('acP').click(), 'Ctrl+O'], ['Kaydet', () => $('kaydetP').click(), 'Ctrl+S'], ['Tek dosya olarak kaydet', () => pencereAc('paket'), 'Ctrl+Shift+S']]);
$('sec').onclick = () => menuAc($('sec'), [
  ['Seçimi bırak', () => { secili = null; kesim = null; panel(); ciz(); }, 'Esc'], ['Böl', bol, 'S'], ['Sil', sil, 'Del'], ['Çoğalt', () => cogalt(), 'Ctrl+D'],
  ['Baştan kes', () => kirp(true), 'I'], ['Sondan kes', () => kirp(false), 'O'], ['Kareyi dondur', kareyiDondur], ['Ses kaydı', sesKaydi], ['Tümünü seç', tumunuSec, 'Ctrl+A'], ['Grupla', grupla, 'Ctrl+G'], ['Sesi ayır', () => sesiAyir()], ['Sese dönüştür', () => seseDonustur()], ['Tümünü sığdır', sigdir]]);
$('kose').onclick = sigdir;
$('miknatis').onclick = e => { e.stopPropagation(); miknatisDegis(); };
$('izle').onclick = () => { $('sahne').requestFullscreen(); oynat(true); };
$('tekrar').onclick = () => { tekrar = !tekrar; $('tekrar').classList.toggle('acik', tekrar); };
$('geri5').onclick = () => git(an - 5);
$('ileri5').onclick = () => git(an + 5);
$('oranBtn').onclick = () => menuAc($('oranBtn'), [...Object.keys(ORANLAR).map(k => [k, () => { P.oran = k; degisti(); panel(); }, P.oran === k ? '✓' : '']),
  ['Boşluklar: ' + (P.dolgu === 'siyah' ? 'siyah' : 'bulanık'), () => { P.dolgu = P.dolgu === 'siyah' ? 'bulanik' : 'siyah'; degisti(); panel(); }]]);
$('hYazi').onclick = () => yaziEkle();
$('hGorsel').onclick = () => pencereAc('katman');
$('hSes').onclick = () => pencereAc('ses');
$('hBuyut').onclick = () => { if (secilen() || kesimNo() >= 0) { secili = null; kesim = null; panel(); ciz(); } else $('hizli').classList.toggle('kucuk'); };
const sesKis = () => { onizSessiz = !onizSessiz; for (const id of ['sesKapat', 'sustur']) $(id).classList.toggle('acik', onizSessiz); };
$('sustur').onclick = $('sesKapat').onclick = sesKis;
document.querySelectorAll('#sagSekme button').forEach(b => { b.onclick = () => { sagSekme = b.dataset.g; sagFiltre(); }; });
$('izler').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  const { tur, sira } = b.closest('.iz').dataset, a = b.dataset.a, z = izDurumu(P, tur, sira);
  P.iz = { ...P.iz, [izAdi(tur, sira)]: { ...z, [a]: !z[a] } };
  degisti();
});
$('kapat').onclick = pencereKapat;
$('tamam').onclick = tamam;
$('ad').oninput = tamamDurumu;
$('yukari').onclick = () => { const u = klasor.slice(0, klasor.lastIndexOf('/')); if (u) gez(u.endsWith(':') ? u + '/' : u); };
for (const [ad, yol] of [['Masaüstü', '~/Desktop'], ['Videolar', '~/Videos'], ['Resimler', '~/Pictures'], ['İndirilenler', '~/Downloads'], ['Müzik', '~/Music'], ['C:', 'C:/'], ['D:', 'D:/']]) {
  const b = document.createElement('button');
  b.textContent = ad;
  b.onclick = () => gez(yol);
  $('yerler').append(b);
}
$('iptal').onclick = () => api('iptal');

rpp.on('birak', async yollar => {
  for (const y of yollar) {
    const u = uzantisi(y);
    if (u === 'rkurgu' || u === 'vfiley') await projeAc(y);
    else if (u === 'srt') await altyaziEkle(y);
    else if (['ttf', 'otf', 'woff2'].includes(u)) await fontEkle(y);
    else if (`${VIDEO} ${FOTO} ${SES}`.split(' ').includes(u)) await iceAktar(y);
    else bildir('Bu dosya türü açılamıyor: ' + adi(y));
  }
});

let pano = null;
addEventListener('keydown', e => {
  if (kayit) { e.preventDefault(); if (e.key === ' ' || e.key === 'Escape') sesKaydi(); return; }
  if (mod) { if (e.key === 'Escape') pencereKapat(); if (e.key === 'Enter') tamam(); return; }
  if (!$('ilerleme').classList.contains('kapali')) { if (e.key === 'Escape') api('iptal'); return; }
  if (e.target.matches('textarea, input[type=text], input[type=search], select')) return;
  const k = e.key.toLowerCase();
  const is = e.ctrlKey
    ? { z: () => gecmiseGit(yer + (e.shiftKey ? 1 : -1)), y: () => gecmiseGit(yer + 1), d: () => cogalt(), s: () => pencereAc(e.shiftKey ? 'paket' : 'kaydet'), o: () => pencereAc('ac'),
        c: () => { const l = secimListesi(); pano = l.length > 1 ? kopyala(l) : l[0] && { ...l[0] }; }, v: () => pano && (Array.isArray(pano) ? kopyaKoy(pano, an) : cogalt(pano)),
        g: () => e.shiftKey ? grupCoz() : grupla(), a: tumunuSec }[k]
    : { ' ': () => oynat(!oynuyor), s: bol, n: () => miknatisDegis(), m: () => notAc(), delete: sil, backspace: sil, i: () => kirp(true), o: () => kirp(false),
        arrowleft: () => { oynat(false); git(an - (e.shiftKey ? 5 : 1 / P.fps)); }, arrowright: () => { oynat(false); git(an + (e.shiftKey ? 5 : 1 / P.fps)); },
        home: () => git(0), end: () => git(uzunluk()), escape: () => { secili = null; kesim = null; panel(); ciz(); } }[k];
  if (damla && k === 'escape') return damlaBitir();
  if (is) { e.preventDefault(); is(); }
});
document.addEventListener('click', e => { if (e.target.closest('button')) document.activeElement?.blur(); });
document.addEventListener('click', e => {
  if (kayit && !e.target.closest('#kayit')) { e.stopPropagation(); e.preventDefault(); bildir('Önce kaydı bitir'); }
}, true);

panel();
medyaCiz();
sekme('medya');
ciz();
requestAnimationFrame(dongu);
// son çalışmayı geri getir
presetleriOku();
api('oku', { yol: '' }).then(c => c.metin && projeYukle(c.metin)).catch(() => {});
