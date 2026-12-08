#!/usr/bin/env python3
"""App icon and launch image of the iOS app "Beat Yahtzee", drawn as SVG.

    python3 tools/app_icon.py            # from demos/maxi-yatzy/web
    python3 tools/app_icon.py --preview /tmp/icon-sheet.png

The icon tells the app's story without words: ivory dice on the table green
and a row of gold "win" checkmarks, as on a scorecard of games won. Dice and
checkmarks only, no lettering or logo. Writes
ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png (1024 x 1024,
RGB without alpha, as the App Store requires) and Splash.imageset/Splash.png
(2732 x 2732, the launch screen). `--preview` also writes a sheet with the icon
at 1024, 180, 60 and 40 pixels, rounded as on the home screen, to check that it
reads when small. Needs rsvg-convert (librsvg) and Pillow.
"""
from math import cos, radians, sin
from pathlib import Path
import subprocess
import sys
import tempfile

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "ios" / "App" / "App" / "Assets.xcassets"

FELT_LIGHT = "#2b765c"
FELT = "#17533f"
FELT_DARK = "#0a2e22"

# Pip positions on a unit face (0..1), by value.
PIPS = {
    1: [(0.5, 0.5)],
    2: [(0.28, 0.28), (0.72, 0.72)],
    3: [(0.28, 0.28), (0.5, 0.5), (0.72, 0.72)],
    4: [(0.28, 0.28), (0.72, 0.28), (0.28, 0.72), (0.72, 0.72)],
    5: [(0.28, 0.28), (0.72, 0.28), (0.5, 0.5), (0.28, 0.72), (0.72, 0.72)],
    6: [(0.28, 0.25), (0.72, 0.25), (0.28, 0.5), (0.72, 0.5), (0.28, 0.75), (0.72, 0.75)],
}

DEFS = f"""
  <defs>
    <radialGradient id="felt" cx="46%" cy="30%" r="80%">
      <stop offset="0" stop-color="{FELT_LIGHT}"/>
      <stop offset="0.62" stop-color="{FELT}"/>
      <stop offset="1" stop-color="{FELT_DARK}"/>
    </radialGradient>
    <linearGradient id="top" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#fffef8"/>
      <stop offset="1" stop-color="#f4eedc"/>
    </linearGradient>
    <linearGradient id="left" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#f1ead6"/>
      <stop offset="1" stop-color="#d9d0b6"/>
    </linearGradient>
    <linearGradient id="right" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#dcd3b8"/>
      <stop offset="1" stop-color="#bdb294"/>
    </linearGradient>
    <radialGradient id="pip" cx="40%" cy="35%" r="70%">
      <stop offset="0" stop-color="#3a4a40"/>
      <stop offset="0.55" stop-color="#16241c"/>
      <stop offset="1" stop-color="#0b130f"/>
    </radialGradient>
    <linearGradient id="gold" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ffe28a"/>
      <stop offset="0.5" stop-color="#f6c443"/>
      <stop offset="1" stop-color="#d99a1c"/>
    </linearGradient>
    <filter id="blur" x="-50%" y="-50%" width="200%" height="200%">
      <feGaussianBlur stdDeviation="18"/>
    </filter>
    <filter id="blur-small" x="-50%" y="-50%" width="200%" height="200%">
      <feGaussianBlur stdDeviation="7"/>
    </filter>
  </defs>"""


def face(matrix, value: int, fill: str) -> str:
    """A rounded die face drawn on the unit square, mapped onto the cube by an affine matrix."""
    a, b, c, d, e, f = matrix
    pips = "".join(
        f'<circle cx="{x}" cy="{y}" r="0.092" fill="url(#pip)"/>'
        f'<path d="M {x - 0.07:.3f} {y + 0.045:.3f} A 0.092 0.092 0 0 0 {x + 0.07:.3f} {y + 0.045:.3f}" '
        f'fill="none" stroke="#fffaf0" stroke-opacity="0.55" stroke-width="0.016"/>'
        for x, y in PIPS[value]
    )
    return (
        f'<g transform="matrix({a:.3f} {b:.3f} {c:.3f} {d:.3f} {e:.2f} {f:.2f})">'
        f'<rect x="0.015" y="0.015" width="0.97" height="0.97" rx="0.17" fill="url(#{fill})"/>{pips}</g>'
    )


def cube(cx: float, cy: float, size: float, turn: float, faces: tuple[int, int, int]) -> str:
    """An ivory die seen from above at an angle: top, left and right faces.

    `turn` rotates the die about the vertical (degrees, 0..90), `faces` are the
    values on (top, left, right). (cx, cy) is the top face's front corner.
    """
    t = radians(turn)
    tilt, rise = 0.52, 0.86  # how far the ground plane is foreshortened, and the cube's height
    u = (size * cos(t), size * sin(t) * tilt)
    v = (-size * sin(t), size * cos(t) * tilt)
    w = (0.0, -size * rise)
    # P(1, 1, 1), the front corner of the top face, sits at (cx, cy).
    ox = cx - u[0] - v[0] - w[0]
    oy = cy - u[1] - v[1] - w[1]

    def at(x: float, y: float, z: float) -> tuple[float, float]:
        return (ox + x * u[0] + y * v[0] + z * w[0], oy + x * u[1] + y * v[1] + z * w[1])

    top = (u[0], u[1], v[0], v[1], *at(0, 0, 1))
    left = (u[0], u[1], -w[0], -w[1], *at(0, 1, 1))
    right = (-v[0], -v[1], -w[0], -w[1], *at(1, 1, 1))
    hull = [at(0, 0, 1), at(1, 0, 1), at(1, 0, 0), at(1, 1, 0), at(0, 1, 0), at(0, 1, 1)]
    body = " ".join(f"{x:.1f},{y:.1f}" for x, y in hull)
    fx, fy = at(1, 1, 0)
    lx, ly = at(0, 1, 0)
    rx, ry = at(1, 0, 0)
    shadow_cx, shadow_cy = (lx + rx + 2 * fx) / 4, (ly + ry + 2 * fy) / 4
    return f"""
  <ellipse cx="{shadow_cx:.1f}" cy="{shadow_cy + size * 0.06:.1f}" rx="{size * 0.95:.1f}" ry="{size * 0.26:.1f}"
    fill="#04140e" opacity="0.6" filter="url(#blur)"/>
  <polygon points="{body}" fill="#cfc5a8" stroke="#cfc5a8" stroke-width="{size * 0.05:.1f}" stroke-linejoin="round"/>
  {face(left, faces[1], "left")}
  {face(right, faces[2], "right")}
  {face(top, faces[0], "top")}"""


def check(x: float, y: float, size: float) -> str:
    """A bold gold checkmark with its short stroke starting at (x, y)."""
    path = f"M {x:.1f} {y:.1f} L {x + size * 0.36:.1f} {y + size * 0.34:.1f} L {x + size:.1f} {y - size * 0.42:.1f}"
    width = size * 0.26
    return f"""
  <path d="{path}" transform="translate(0 {size * 0.05:.1f})" fill="none" stroke="#04140e" stroke-opacity="0.55"
    stroke-width="{width:.1f}" stroke-linecap="round" stroke-linejoin="round" filter="url(#blur-small)"/>
  <path d="{path}" fill="none" stroke="#7a4f08" stroke-width="{width + size * 0.05:.1f}" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="{path}" fill="none" stroke="url(#gold)" stroke-width="{width:.1f}" stroke-linecap="round" stroke-linejoin="round"/>"""


def artwork() -> str:
    """Two dice and three checkmarks on a 1024 square."""
    dice = cube(334, 318, 250, 34, (6, 5, 4)) + cube(644, 428, 290, 58, (5, 6, 3))
    marks = "".join(check(176 + i * 240, 858, 186) for i in range(3))
    return dice + marks


def svg(size: int, body: str) -> str:
    return f"""<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" viewBox="0 0 {size} {size}">{DEFS}
  <rect width="{size}" height="{size}" fill="url(#felt)"/>
  {body}
</svg>"""


def render(svg_text: str, out: Path, size: int) -> None:
    with tempfile.TemporaryDirectory() as tmp:
        src = Path(tmp) / "art.svg"
        png = Path(tmp) / "art.png"
        src.write_text(svg_text)
        subprocess.run(["rsvg-convert", "-w", str(size), "-h", str(size), "-o", str(png), str(src)], check=True)
        # No alpha channel: iOS app icons must be opaque.
        Image.open(png).convert("RGB").save(out, optimize=True)


def preview(icon: Path, out: Path) -> None:
    """The icon at home-screen sizes, with the system's rounded mask, on a light and a dark strip."""
    image = Image.open(icon)
    sheet = Image.new("RGB", (1024 + 180 + 60 + 40 + 5 * 40, 1024 + 40), "#f2f2f2")
    x = 20
    for size in (1024, 180, 60, 40):
        small = image.resize((size, size), Image.LANCZOS)
        mask = Image.new("L", (size, size), 0)
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, size - 1, size - 1), radius=size * 0.225, fill=255)
        sheet.paste(small, (x, 20), mask)
        if size <= 180:  # also on a dark wallpaper
            sheet.paste(Image.new("RGB", (size + 20, size + 20), "#1c1c1e"), (x - 10, 20 + size + 30))
            sheet.paste(small, (x, 20 + size + 40), mask)
        x += size + 40
    sheet.save(out)


def main() -> None:
    icon = ASSETS / "AppIcon.appiconset" / "AppIcon-512@2x.png"
    render(svg(1024, artwork()), icon, 1024)
    splash_dir = ASSETS / "Splash.imageset"
    for old in splash_dir.glob("*.png"):
        old.unlink()
    # The launch image: the same artwork, small, in the middle of the table green.
    offset = 1366 - 512 * 0.42
    splash = svg(2732, f'<g transform="translate({offset:.1f} {offset:.1f}) scale(0.42)">{artwork()}</g>')
    render(splash, splash_dir / "Splash.png", 2732)
    (splash_dir / "Contents.json").write_text(
        '{\n  "images": [\n    {\n      "idiom": "universal",\n      "filename": "Splash.png",\n'
        '      "scale": "1x"\n    }\n  ],\n  "info": {\n    "version": 1,\n    "author": "xcode"\n  }\n}\n'
    )
    for path in (icon, splash_dir / "Splash.png"):
        image = Image.open(path)
        print(f"{path.relative_to(ROOT)}: {image.size[0]}x{image.size[1]} {image.mode}")
    if "--preview" in sys.argv:
        out = Path(sys.argv[sys.argv.index("--preview") + 1])
        preview(icon, out)
        print(f"preview: {out}")


if __name__ == "__main__":
    main()
