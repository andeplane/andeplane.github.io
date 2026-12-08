#!/usr/bin/env python3
"""App icon and launch image of the iOS app "Beat Yahtzee", drawn as SVG.

    python3 tools/app_icon.py          # from demos/maxi-yatzy/web

Writes ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png
(1024 x 1024, RGB without alpha, as the App Store requires) and
Splash.imageset/Splash.png (2732 x 2732, the launch screen). The palette is
the game's: table green, cream dice, gold for a held die. Needs rsvg-convert
(librsvg) and Pillow.
"""
from pathlib import Path
import subprocess
import tempfile

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "ios" / "App" / "App" / "Assets.xcassets"

GREEN_LIGHT = "#2a6e58"
GREEN = "#164b3d"
GREEN_DARK = "#0d3328"
CREAM = "#fffef9"
CREAM_EDGE = "#d8d9cf"
PIP = "#17251e"
GOLD = "#f1c75b"

# Pip positions on a unit die (0..1), by face.
PIPS = {
    1: [(0.5, 0.5)],
    2: [(0.27, 0.27), (0.73, 0.73)],
    3: [(0.27, 0.27), (0.5, 0.5), (0.73, 0.73)],
    4: [(0.27, 0.27), (0.73, 0.27), (0.27, 0.73), (0.73, 0.73)],
    5: [(0.27, 0.27), (0.73, 0.27), (0.5, 0.5), (0.27, 0.73), (0.73, 0.73)],
    6: [(0.27, 0.24), (0.73, 0.24), (0.27, 0.5), (0.73, 0.5), (0.27, 0.76), (0.73, 0.76)],
}


def die(x: float, y: float, size: float, face: int, angle: float, held: bool = False) -> str:
    """A cream die centred at (x, y), rotated by angle degrees."""
    r = size * 0.19
    half = size / 2
    pip_r = size * 0.085
    pips = "".join(
        f'<circle cx="{-half + px * size:.1f}" cy="{-half + py * size:.1f}" r="{pip_r:.1f}" fill="{PIP}"/>'
        for px, py in PIPS[face]
    )
    ring = (
        f'<rect x="{-half - size * 0.06:.1f}" y="{-half - size * 0.06:.1f}" width="{size * 1.12:.1f}" '
        f'height="{size * 1.12:.1f}" rx="{r * 1.25:.1f}" fill="none" stroke="{GOLD}" stroke-width="{size * 0.035:.1f}"/>'
        if held
        else ""
    )
    return f"""
  <g transform="translate({x:.1f} {y:.1f}) rotate({angle})">
    <rect x="{-half + size * 0.02:.1f}" y="{-half + size * 0.07:.1f}" width="{size:.1f}" height="{size:.1f}" rx="{r:.1f}"
      fill="{GREEN_DARK}" opacity="0.55" filter="url(#soft)"/>
    <rect x="{-half:.1f}" y="{-half:.1f}" width="{size:.1f}" height="{size:.1f}" rx="{r:.1f}" fill="url(#cream)"
      stroke="{CREAM_EDGE}" stroke-width="{size * 0.012:.1f}"/>
    {pips}
    {ring}
  </g>"""


def svg(width: int, height: int, body: str, scale: float) -> str:
    return f"""<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" viewBox="0 0 {width} {height}">
  <defs>
    <radialGradient id="felt" cx="50%" cy="22%" r="85%">
      <stop offset="0" stop-color="{GREEN_LIGHT}"/>
      <stop offset="0.7" stop-color="{GREEN}"/>
      <stop offset="1" stop-color="{GREEN_DARK}"/>
    </radialGradient>
    <linearGradient id="cream" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ffffff"/>
      <stop offset="1" stop-color="#f1efe3"/>
    </linearGradient>
    <filter id="soft" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="{14 * scale:.1f}"/>
    </filter>
  </defs>
  <rect width="{width}" height="{height}" fill="url(#felt)"/>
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


def dice_group(cx: float, cy: float, unit: float) -> str:
    """Two dice: a five behind, a held six in front."""
    return die(cx - unit * 0.5, cy - unit * 0.48, unit * 1.0, 5, -14) + die(
        cx + unit * 0.36, cy + unit * 0.36, unit * 1.22, 6, 9, held=True
    )


def main() -> None:
    icon = ASSETS / "AppIcon.appiconset" / "AppIcon-512@2x.png"
    render(svg(1024, 1024, dice_group(500, 505, 345), 1.0), icon, 1024)
    splash_dir = ASSETS / "Splash.imageset"
    for old in splash_dir.glob("*.png"):
        old.unlink()
    render(svg(2732, 2732, dice_group(1366, 1366, 300), 0.75), splash_dir / "Splash.png", 2732)
    (splash_dir / "Contents.json").write_text(
        '{\n  "images": [\n    {\n      "idiom": "universal",\n      "filename": "Splash.png",\n'
        '      "scale": "1x"\n    }\n  ],\n  "info": {\n    "version": 1,\n    "author": "xcode"\n  }\n}\n'
    )
    for path in (icon, splash_dir / "Splash.png"):
        image = Image.open(path)
        print(f"{path.relative_to(ROOT)}: {image.size[0]}x{image.size[1]} {image.mode}")


if __name__ == "__main__":
    main()
