<div align="center">

# 🎬 Videofiley

### Windows için ücretsiz, sade ve kolay öğrenilen video düzenleyici

[English](README.md) · **Türkçe**

<a href="https://rowrain.com/rpp"><img src="docs/rpp-logo.png" alt="RPP - Rain Plus Plus" width="150"></a>

**[RPP (Rain Plus Plus)](https://rowrain.com/rpp) ile yapıldı**

![Windows](https://img.shields.io/badge/Windows-10%20%7C%2011-7c4dbd)
![Lisans](https://img.shields.io/badge/lisans-MIT-7c4dbd)
![Fiyat](https://img.shields.io/badge/fiyat-%C3%BCcretsiz-7c4dbd)

<img src="docs/screenshot.tr.png" alt="Videofiley düzenleyici penceresi">

</div>

Videofiley, koyu ve sade arayüzlü bir masaüstü video düzenleyicisidir. Hesap, filigran ve abonelik yoktur. Dosyaların bilgisayarında kalır.

## ✨ Özellikler

**Çizelge**
- Video, katman, yazı ve ses için ayrı satırlar; her satırda kilit, ses ve gizleme
- Mıknatıs, sürükleyerek kutuyla seçme, gruplama ve toplu taşıma

**Kurgu**
- Bölme, kırpma, hız, döndürme, aynalama, kare dondurma, ters çevirme
- Küçük üçgenleri sürükleyerek videoyu ya da sesi yavaşça açma ve kapatma

**Yazı**
- 30'dan fazla yazı tipi; kendininkini de ekleyebilirsin
- 32 giriş/çıkış animasyonu ve 9 döngü efekti
- Renk geçişi, 3B derinlik, kavisli yazı, kontur, neon ışık, SRT altyazı

**Görüntü**
- Otomatik renk bulma ve damlalıkla yeşil/mavi perde silme
- Hız eğrili 21 geçiş
- Renk eğrisi, renk tekeri ve hazır görünümler

**Ses**
- Ses çizgisi, solmalar, bas ve tiz, sol/sağ dengesi
- Ses kaydı, videodan sesi ayırma, videoyu sese dönüştürme

**Diğer**
- Parçalara ve projeye özel notlar
- MP4, MP3 ya da GIF olarak, 4K'ya kadar dışa aktarma
- Kendi yazı ve video presetlerini kaydedip tek tıkla uygulama
- Projeyi bütün medyasıyla tek `.vfiley` dosyasına kaydetme

## 🚀 Başlarken

**[⬇ Videofiley.exe indir](https://github.com/RowRainDev/Videofiley/releases/latest/download/Videofiley.exe)** — kurulum yok, yalnız FFmpeg gerekir (`winget install Gyan.FFmpeg`).

Kendin derlemek istersen:

Gerekenler:

| Gereksinim | Nasıl edinilir |
| --- | --- |
| Windows 10 ya da 11 | WebView2 gerekir (güncel Windows'ta hazır gelir) |
| [FFmpeg](https://ffmpeg.org/) | `winget install Gyan.FFmpeg` |
| [RPP](https://rowrain.com/rpp) | Sitedeki kurulum adımlarını izle |

Sonra derleyip çalıştır:

```sh
git clone https://github.com/RowRainDev/Videofiley.git
cd Videofiley
rpp build main.rpp
./main.exe
```

## 🧩 Nasıl çalışır

Pencere ve dosya işleri RPP ile yazıldı. Arayüz bu pencerenin içinde bir web sayfası olarak çalışır, videoyu FFmpeg üretir.

| Dosya | Görevi |
| --- | --- |
| `main.rpp` | Masaüstü penceresi, dosya erişimi, FFmpeg işleri |
| `web/app.js` | Arayüz ve çizelge |
| `web/oynatici.js` | Canlı önizleme |
| `web/cekirdek.js` | Proje modeli ve dışa aktarma planı |

## 📄 Lisans

Kod [MIT Lisansı](LICENSE) ile yayınlanır. Birlikte gelen yazı tipleri SIL Open Font License kullanır: [`web/fontlar/LISANS.txt`](web/fontlar/LISANS.txt) ve [`web/Urbanist-OFL.txt`](web/Urbanist-OFL.txt).
