#!/usr/bin/env python3
"""Generate lighter versions of every project screenshot.

Cards on /projects (and the home, games and music grids) show images
at ~400 CSS px wide, so the full-size screenshots (often 2-5 MB retina PNGs,
one a 21 MB GIF) are wasted bytes there. This writes an 800 px wide WebP
(enough for 2x screens) to public/thumbs/<original path>.webp.

It also writes, for each screenshot:
- public/thumbs/large/<path>.webp: at most 1600 px wide, for the picture at
  the top of a project page (drawn at most 800 CSS px wide). An animated GIF
  also gets public/thumbs/large/<path>.mp4, a looping video that is a small
  fraction of the GIF's size.
- public/thumbs/og/<path>.jpg: a 1200x630 link-preview picture, the size
  chat apps and social sites expect, used for og:image / twitter:image.
Clicking a project picture still opens the full-size original.

Run after adding or changing a screenshot:  python3 scripts/build-thumbnails.py
Needs Pillow and ffmpeg (ffmpeg only for animated GIFs).
"""
import re, subprocess, sys, tempfile
from pathlib import Path
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / 'public'
OUT = PUBLIC / 'thumbs'
CARD_W, CARD_H, MAX_H = 800, 450, 900
# Frame of an animated GIF that best shows the project in a still card.
GIF_FRAME = {'/projects/atomify/preview.gif': 100}

# At card size, focus on the subject instead of surrounding toolbars. These
# boxes use source pixels (left, top, right, bottom), after GIF frame selection.
# Detail and sharing images still use the full screenshot.
CARD_CROPS = {
    '/projects/atomify/preview.gif': (225, 265, 769, 571),
    '/projects/water-gpt/preview.png': (1190, 1094, 2342, 1742),
    '/projects/fem-lab/preview.png': (143, 206, 1167, 782),
    '/projects/world-statistics/preview.png': (737, 341, 1329, 642),
    '/projects/oslo-stability/preview.png': (560, 150, 1320, 578),
    '/projects/quantum-molecules/preview.png': (280, 115, 1310, 875),
}

def screenshot_paths():
    """Screenshot path -> whether its project is marked portrait."""
    paths = {}
    for f in (ROOT / 'src').rglob('*.ts*'):
        text = f.read_text()
        portrait = bool(re.search(r"portrait:\s*true", text))
        for m in re.finditer(r"screenshot:\s*['\"]([^'\"]+)['\"]", text):
            paths[m.group(1).split('?')[0]] = portrait
    # Link-preview pictures named directly in scripts/routes.mjs.
    for m in re.finditer(r"image:\s*['\"]([^'\"]+)['\"]", (ROOT / 'scripts/routes.mjs').read_text()):
        paths.setdefault(m.group(1).split('?')[0], False)
    return {p: v for p, v in sorted(paths.items()) if p.startswith('/') and not p.endswith('.svg')}

def thumb_path(src: str) -> Path:
    return OUT / (src.lstrip('/').rsplit('.', 1)[0] + '.webp')

LARGE_W = 1600
OG_W, OG_H = 1200, 630
BG = (10, 10, 10)

def out_path(kind: str, src: str, ext: str) -> Path:
    return OUT / kind / (src.lstrip('/').rsplit('.', 1)[0] + ext)

def write_large(src: str, path: Path, im: Image.Image):
    dest = out_path('large', src, '.webp')
    dest.parent.mkdir(parents=True, exist_ok=True)
    w, h = im.size
    if w > LARGE_W:
        im = im.resize((LARGE_W, round(h * LARGE_W / w)), Image.LANCZOS)
    im.save(dest, 'WEBP', quality=82, method=6)
    if path.suffix.lower() == '.gif':
        mp4 = out_path('large', src, '.mp4')
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', str(path),
                        '-vf', "scale='min(1280,iw)':-2:flags=lanczos,format=yuv420p",
                        '-c:v', 'libx264', '-preset', 'slow', '-crf', '30', '-an',
                        '-movflags', '+faststart', str(mp4)], check=True)

def write_og(src: str, im: Image.Image, portrait: bool):
    dest = out_path('og', src, '.jpg')
    dest.parent.mkdir(parents=True, exist_ok=True)
    im = im.convert('RGB')
    w, h = im.size
    if portrait or w / h < 1.2:
        # A tall picture would lose most of itself to a crop: fit it on a dark card.
        s = min(OG_W / w, OG_H / h)
        fitted = im.resize((round(w * s), round(h * s)), Image.LANCZOS)
        card = Image.new('RGB', (OG_W, OG_H), BG)
        card.paste(fitted, ((OG_W - fitted.width) // 2, (OG_H - fitted.height) // 2))
    else:
        s = max(OG_W / w, OG_H / h)
        big = im.resize((round(w * s), round(h * s)), Image.LANCZOS)
        left, top = (big.width - OG_W) // 2, (big.height - OG_H) // 2
        card = big.crop((left, top, left + OG_W, top + OG_H))
    card.save(dest, 'JPEG', quality=82, optimize=True, progressive=True)

def make(src: str, portrait: bool = False):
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
    write_large(src, path, im)
    write_og(src, im, portrait)
    im = card_image(src, im)
    im.save(dest, 'WEBP', quality=80, method=6)
    print(f'{src}: {path.stat().st_size // 1024} KB -> {dest.stat().st_size // 1024} KB {im.size}')
    return True

def card_image(src: str, im: Image.Image) -> Image.Image:
    if src in CARD_CROPS:
        # A solved cantilever viewed up close, captured from FEM Lab itself.
        # The full editor screenshot only has ~145 px of the beam.
        if src == '/projects/fem-lab/preview.png':
            im = Image.open(PUBLIC / 'projects/fem-lab/card.png').convert('RGB')
        area = im.crop(CARD_CROPS[src])
        # Preserve all of a map or molecule against the scene's own background.
        return ImageOps.pad(area, (CARD_W, CARD_H), Image.LANCZOS, color=area.getpixel((0, 0)))

    w, h = im.size
    # Cover an 800x450 card box, but never upscale and never exceed MAX_H.
    s = min(1.0, max(CARD_W / w, CARD_H / h), MAX_H / h)
    if s < 1:
        im = im.resize((round(w * s), round(h * s)), Image.LANCZOS)
    return im

if __name__ == '__main__':
    ok = all([make(p, portrait) for p, portrait in screenshot_paths().items()])
    sys.exit(0 if ok else 1)
