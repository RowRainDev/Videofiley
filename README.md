<div align="center">

# 🎬 Videofiley

### A free, clean and fast-to-learn video editor for Windows

**English** · [Türkçe](README.tr.md)

<a href="https://rowrain.com/rpp"><img src="docs/rpp-logo.png" alt="RPP - Rain Plus Plus" width="150"></a>

**Built with [RPP (Rain Plus Plus)](https://rowrain.com/rpp)**

![Windows](https://img.shields.io/badge/Windows-10%20%7C%2011-7c4dbd)
![License](https://img.shields.io/badge/license-MIT-7c4dbd)
![Price](https://img.shields.io/badge/price-free-7c4dbd)

<img src="docs/screenshot.png" alt="Videofiley editor window">

</div>

Videofiley is a desktop video editor with a dark, simple interface. It has no account, no watermark and no subscription. Your files stay on your computer.

> **Note:** the app's interface is currently in Turkish.

## ✨ Features

**Timeline**
- Separate lines for video, overlays, text and sound, each with lock, mute and hide
- Magnet toggle, drag-to-select box, grouping and moving many clips together

**Editing**
- Split, trim, change speed, rotate, mirror, freeze a frame, reverse
- Drag the small triangles to fade video or sound in and out

**Text**
- More than 30 fonts, or add your own
- 32 in/out animations and 9 looping effects
- Gradients, 3D depth, curved text, outlines, neon glow, SRT subtitles

**Picture**
- Green and blue screen removal with auto-detect and eyedropper
- 21 transitions with easing
- Color curves, color wheel and ready-made looks

**Sound**
- Volume envelope, fades, bass and treble, left/right balance
- Voice recording, detach audio from video, turn a video into audio

**Everything else**
- Private notes on clips and on the whole project
- Export to MP4, MP3 or GIF, up to 4K
- Save your own text and video presets and apply them with one click
- Save a project with all its media into a single `.vfiley` file

## 🚀 Getting started

**[⬇ Download Videofiley.exe](https://github.com/RowRainDev/Videofiley/releases/latest/download/Videofiley.exe)** — no installation needed, only FFmpeg (`winget install Gyan.FFmpeg`).

To build it yourself instead:

You need:

| Requirement | How to get it |
| --- | --- |
| Windows 10 or 11 | WebView2 is required (included with up-to-date Windows) |
| [FFmpeg](https://ffmpeg.org/) | `winget install Gyan.FFmpeg` |
| [RPP](https://rowrain.com/rpp) | Follow the setup guide on the website |

Then build and run:

```sh
git clone https://github.com/RowRainDev/Videofiley.git
cd Videofiley
rpp build main.rpp
./main.exe
```

## 🧩 How it works

The window and file handling are written in RPP. The interface runs inside that window as a web page, and FFmpeg renders the final video.

| File | What it does |
| --- | --- |
| `main.rpp` | Desktop window, file access, FFmpeg jobs |
| `web/app.js` | Interface and timeline |
| `web/oynatici.js` | Live preview |
| `web/cekirdek.js` | Project model and export plan |

## 📄 License

The code is released under the [MIT License](LICENSE). The bundled fonts use the SIL Open Font License: see [`web/fontlar/LISANS.txt`](web/fontlar/LISANS.txt) and [`web/Urbanist-OFL.txt`](web/Urbanist-OFL.txt).
