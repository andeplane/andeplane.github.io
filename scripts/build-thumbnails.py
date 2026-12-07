#!/usr/bin/env python3
"""Generate small card thumbnails for every project screenshot.

Cards on /projects (and the home carousel / games / music grids) show images
at ~400 CSS px wide, so the full-size screenshots (often 2-5 MB retina PNGs,
one a 21 MB GIF) are wasted bytes there. This writes an 800 px wide WebP
(enough for 2x screens) to public/thumbs/<original path>.webp. Detail pages
and the lightbox keep using the full-size originals.

Run after adding or changing a screenshot:  python3 scripts/build-thumbnails.py
Needs Pillow and ffmpeg (ffmpeg only for animated GIFs).
"""
import re, subprocess, sys, tempfile
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / 'public'
OUT = PUBLIC / 'thumbs'
CARD_W, CARD_H, MAX_H = 800, 450, 900
# Frame of an animated GIF that best shows the project in a still card.
GIF_FRAME = {'/projects/atomify/preview.gif': 100}

def screenshot_paths():
    paths = set()
    for f in (ROOT / 'src').rglob('*.ts*'):
        for m in re.finditer(r"screenshot:\s*['\"]([^'\"]+)['\"]", f.read_text()):
            paths.add(m.group(1).split('?')[0])
    return sorted(p for p in paths if p.startswith('/') and not p.endswith('.svg'))

def thumb_path(src: str) -> Path:
    return OUT / (src.lstrip('/').rsplit('.', 1)[0] + '.webp')

def make(src: str):
    path = PUBLIC / src.lstrip('/')
    if not path.exists():
        print(f'missing {src}', file=sys.stderr); return False
    dest = thumb_path(src)
    dest.parent.mkdir(parents=True, exist_ok=True)
    if path.suffix.lower() == '.gif':
        frame = GIF_FRAME.get(src, 0)
        with tempfile.TemporaryDirectory() as tmp:
            png = Path(tmp) / 'frame.png'
            subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', str(path), '-vf',
                            f"select=eq(n\\,{frame})", '-frames:v', '1', str(png)], check=True)
            im = Image.open(png); im.load()
    else:
        im = Image.open(path); im.load()
    has_alpha = im.mode in ('RGBA', 'LA') or 'transparency' in im.info
    im = im.convert('RGBA' if has_alpha else 'RGB')
    w, h = im.size
    # Cover a 800x450 card box, but never upscale and never exceed MAX_H.
    s = min(1.0, max(CARD_W / w, CARD_H / h), MAX_H / h)
    if s < 1:
        im = im.resize((round(w * s), round(h * s)), Image.LANCZOS)
    im.save(dest, 'WEBP', quality=80, method=6)
    print(f'{src}: {path.stat().st_size // 1024} KB -> {dest.stat().st_size // 1024} KB {im.size}')
    return True

if __name__ == '__main__':
    ok = all([make(p) for p in screenshot_paths()])
    sys.exit(0 if ok else 1)
