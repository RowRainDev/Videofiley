<div align="center">

# Videofiley

**A free, simple desktop video editor written in [RPP](https://rowrain.com/rpp).**

**English** · [Türkçe](README.tr.md)

![Videofiley](docs/screenshot.png)

</div>

## Features

- **Timeline** – video, overlay, text and sound lines; lock, mute and hide per line; magnet toggle; box selection, grouping, multi-move
- **Editing** – split, trim, speed, rotate, mirror, freeze frame, reverse, fade handles on video and sound
- **Text** – 30+ fonts (or add your own), 32 in/out animations, 9 looping effects, gradients, 3D, curve, outline, neon; SRT subtitles
- **Chroma key** – green or blue screen removal with auto-detect and eyedropper
- **Transitions** – 21 transitions with easing
- **Color** – curves, color wheel, presets
- **Sound** – volume envelope, fades, bass/treble, panning, voice recording, detach audio, video to audio
- **Notes** – attach private notes to clips and to the project
- **Export** – MP4, MP3, GIF, up to 4K

The interface is currently **in Turkish**.

## Requirements

- Windows 10 or 11 (with WebView2)
- [FFmpeg](https://ffmpeg.org/) — `ffmpeg` and `ffprobe` on your `PATH` (`winget install Gyan.FFmpeg`)
- [RPP](https://rowrain.com/rpp)

## Build and run

```sh
git clone https://github.com/RowRainDev/Videofiley.git
cd Videofiley
rpp build main.rpp
./main.exe
```

## Project layout

| Path | Purpose |
| --- | --- |
| `main.rpp` | Desktop window, file access, FFmpeg jobs |
| `web/app.js` | Interface and timeline |
| `web/oynatici.js` | Live preview renderer |
| `web/cekirdek.js` | Project model and FFmpeg export plan |

## License

Code: [MIT](LICENSE). Fonts: SIL Open Font License, see [`web/fontlar/LISANS.txt`](web/fontlar/LISANS.txt) and [`web/Urbanist-OFL.txt`](web/Urbanist-OFL.txt).
