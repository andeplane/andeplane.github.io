#!/usr/bin/env python3
"""Draw the 1200x630 link-preview pictures that are not project screenshots.

- public/thumbs/og/home.jpg: the site's card (name, tagline, three featured
  projects). Used by the homepage and every page without a picture of its own.
- public/thumbs/og/blog/<slug>.jpg: one card per blog post (title, summary).

Project pages use their screenshot, cropped by build-thumbnails.py; run that
first, since the home card reuses three of those crops.

Run after adding a post or changing the featured order:
    python3 scripts/build-og-cards.py
Needs Pillow and the Inter font family installed (fc-match must find "Inter").
"""
import json, re, subprocess, sys, textwrap
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'public' / 'thumbs' / 'og'
W, H = 1200, 630
BG = (10, 10, 10)
TEXT = (255, 255, 255)
MUTED = (161, 161, 170)
ACCENT = (129, 140, 248)
TAGLINE = 'Physics simulations and interactive explanations that run in your browser.'


def font_file(pattern: str) -> str:
    path = subprocess.run(['fc-match', '-f', '%{file}', pattern], capture_output=True, text=True).stdout
    if 'nter' not in Path(path).name:
        sys.exit(f'Inter font not found for "{pattern}" (fc-match gave {path!r}); install Inter first.')
    return path


BOLD = font_file('Inter Display:extrabold')
MEDIUM = font_file('Inter:medium')
REGULAR = font_file('Inter:regular')


def background() -> Image.Image:
    """Near-black with a faint indigo glow in the top-right corner, like the site."""
    im = Image.new('RGB', (W, H), BG)
    glow = Image.new('L', (W, H), 0)
    d = ImageDraw.Draw(glow)
    for r in range(700, 0, -20):
        d.ellipse((W - r, -r, W + r, r), fill=int(40 * (1 - r / 700)))
    im.paste(Image.new('RGB', (W, H), (79, 70, 229)), mask=glow)
    return im


def wrap(draw, text, font, width):
    words, lines, line = text.split(), [], ''
    for w in words:
        trial = f'{line} {w}'.strip()
        if draw.textlength(trial, font=font) <= width:
            line = trial
        else:
            lines.append(line); line = w
    if line: lines.append(line)
    return lines


def save(im: Image.Image, dest: Path):
    dest.parent.mkdir(parents=True, exist_ok=True)
    im.save(dest, 'JPEG', quality=86, optimize=True, progressive=True)
    print(f'{dest.relative_to(ROOT)}: {dest.stat().st_size // 1024} KB')


def featured_slugs():
    src = (ROOT / 'src/content/featured.ts').read_text()
    return re.findall(r"^\s*'([a-z0-9-]+)',", src, re.M)


def screenshot_of(slug: str):
    f = ROOT / 'src/content/projects' / f'{slug}.ts'
    m = re.search(r"screenshot:\s*['\"]([^'\"]+)['\"]", f.read_text()) if f.exists() else None
    if not m or m.group(1).endswith('.svg'): return None
    p = OUT / (m.group(1).split('?')[0].lstrip('/').rsplit('.', 1)[0] + '.jpg')
    return p if p.exists() else None


def rounded(im: Image.Image, radius: int) -> Image.Image:
    mask = Image.new('L', im.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, *im.size), radius, fill=255)
    out = Image.new('RGBA', im.size); out.paste(im, mask=mask)
    return out


def home_card():
    im = background(); d = ImageDraw.Draw(im)
    d.text((72, 64), 'andeplane.github.io', font=ImageFont.truetype(MEDIUM, 26), fill=ACCENT)
    d.text((72, 104), 'Anders Hafreager', font=ImageFont.truetype(BOLD, 76), fill=TEXT)
    tf = ImageFont.truetype(REGULAR, 32)
    for i, line in enumerate(wrap(d, TAGLINE, tf, W - 144)):
        d.text((72, 200 + i * 44), line, font=tf, fill=MUTED)
    shots = [p for p in (screenshot_of(s) for s in featured_slugs()) if p][:3]
    gap, top = 24, 330
    tw = (W - 144 - gap * 2) // 3; th = round(tw * 9 / 16)
    for i, p in enumerate(shots):
        tile = Image.open(p).convert('RGB').resize((tw, round(tw * 630 / 1200)), Image.LANCZOS)
        tile = tile.crop((0, (tile.height - th) // 2, tw, (tile.height - th) // 2 + th))
        im.paste(rounded(tile, 14), (72 + i * (tw + gap), top), rounded(tile, 14))
    save(im, OUT / 'home.jpg')


def blog_card(slug: str, title: str, description: str):
    im = background(); d = ImageDraw.Draw(im)
    d.text((72, 64), 'Writing · andeplane.github.io', font=ImageFont.truetype(MEDIUM, 26), fill=ACCENT)
    size = 68
    while True:
        tf = ImageFont.truetype(BOLD, size)
        lines = wrap(d, title, tf, W - 144)
        if len(lines) <= 3 or size <= 44: break
        size -= 4
    y = 120
    for line in lines[:3]:
        d.text((72, y), line, font=tf, fill=TEXT); y += round(size * 1.18)
    df = ImageFont.truetype(REGULAR, 28)
    dl = wrap(d, description, df, W - 144)
    room = max(0, (H - 120 - y) // 40)
    if len(dl) > room and room:
        dl = dl[:room]; dl[-1] = dl[-1].rstrip('.,;:') + '…'
    for line in dl[:room]:
        d.text((72, y + 24), line, font=df, fill=MUTED); y += 40
    d.text((72, H - 84), 'Anders Hafreager', font=ImageFont.truetype(MEDIUM, 28), fill=TEXT)
    save(im, OUT / 'blog' / f'{slug}.jpg')


def frontmatter(raw: str) -> dict:
    m = re.match(r'^---\r?\n([\s\S]*?)\r?\n---', raw)
    data = {}
    for line in (m.group(1).splitlines() if m else []):
        key, sep, value = line.partition(':')
        if not sep: continue
        try: data[key.strip()] = json.loads(value.strip())
        except ValueError: data[key.strip()] = value.strip()
    return data


if __name__ == '__main__':
    home_card()
    for f in sorted((ROOT / 'src/content/blog').glob('*.md')):
        fm = frontmatter(f.read_text())
        blog_card(f.stem, str(fm.get('title', f.stem)), str(fm.get('description', '')))
