<div align="center">

# Videofiley

**[RPP](https://rowrain.com/rpp) ile yazılmış, ücretsiz ve sade bir masaüstü video düzenleyici.**

[English](README.md) · **Türkçe**

![Videofiley](docs/screenshot.png)

</div>

## Özellikler

- **Çizelge** – video, katman, yazı ve ses satırları; satır başına kilit, ses ve gizleme; mıknatıs; kutuyla seçme, gruplama, toplu taşıma
- **Kurgu** – bölme, kırpma, hız, döndürme, aynalama, kare dondurma, ters çevirme, video ve seste solma tutamaçları
- **Yazı** – 30'dan fazla yazı tipi (kendininkini de ekleyebilirsin), 32 giriş/çıkış animasyonu, 9 döngü efekti, renk geçişi, 3B, kavis, kontur, neon; SRT altyazı
- **Anahtar** – yeşil ya da mavi perde silme, otomatik renk bulma ve damlalık
- **Geçişler** – hız eğrili 21 geçiş
- **Renk** – eğri, renk tekeri, hazır ayarlar
- **Ses** – ses çizgisi, solmalar, bas/tiz, sol/sağ, ses kaydı, sesi ayırma, videoyu sese dönüştürme
- **Notlar** – parçalara ve projeye özel not
- **Dışa aktarma** – MP4, MP3, GIF, 4K'ya kadar

## Gerekenler

- Windows 10 ya da 11 (WebView2 ile)
- [FFmpeg](https://ffmpeg.org/) — `ffmpeg` ve `ffprobe` `PATH` üzerinde olmalı (`winget install Gyan.FFmpeg`)
- [RPP](https://rowrain.com/rpp)

## Derleme ve çalıştırma

```sh
git clone https://github.com/RowRainDev/Videofiley.git
cd Videofiley
rpp build main.rpp
./main.exe
```

## Dosya yapısı

| Yol | Görevi |
| --- | --- |
| `main.rpp` | Masaüstü penceresi, dosya erişimi, FFmpeg işleri |
| `web/app.js` | Arayüz ve çizelge |
| `web/oynatici.js` | Canlı önizleme |
| `web/cekirdek.js` | Proje modeli ve FFmpeg dışa aktarma planı |

## Lisans

Kod: [MIT](LICENSE). Yazı tipleri: SIL Open Font License, bkz. [`web/fontlar/LISANS.txt`](web/fontlar/LISANS.txt) ve [`web/Urbanist-OFL.txt`](web/Urbanist-OFL.txt).
