// Textures drawn on 2D canvases at start-up: no image files, no network.
import { CanvasTexture, SRGBColorSpace, type Texture } from "three";
import { FACE_VALUES } from "./orientation.ts";

/** Pip centres in face coordinates (the face spans -0.5..0.5). */
const O = 0.245;
const PIPS: Record<number, [number, number][]> = {
  1: [[0, 0]],
  2: [[-O, -O], [O, O]],
  3: [[-O, -O], [0, 0], [O, O]],
  4: [[-O, -O], [O, -O], [-O, O], [O, O]],
  5: [[-O, -O], [O, -O], [0, 0], [-O, O], [O, O]],
  6: [[-O, -O], [-O, 0], [-O, O], [O, -O], [O, 0], [O, O]],
};

function canvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("2D canvas unavailable");
  return [c, ctx];
}

/**
 * Face coordinates to texture pixels for RoundedBoxGeometry: its UVs wrap the
 * rounded edges, so the flat part of a face covers only the middle of the texture.
 */
function faceToPixel(radius: number, size: number) {
  const arc = (Math.PI * radius) / 2;
  const flat = 1 - 2 * radius;
  const scale = flat / (arc + flat) / flat; // uv per unit of face
  return (g: number) => (0.5 + g * scale) * size;
}

export interface FaceTextures {
  maps: Texture[];
  bumps: Texture[];
}

/** One colour map and one bump map per face, in BoxGeometry group order. */
export function faceTextures(radius: number, size = 256): FaceTextures {
  const px = faceToPixel(radius, size);
  const unit = px(1) - px(0);
  const maps: Texture[] = [];
  const bumps: Texture[] = [];
  for (const value of FACE_VALUES) {
    const r = (value === 1 ? 0.118 : 0.086) * unit;
    // Colour: warm ivory, a faint sheen toward the centre, dark lacquered pips.
    const [c, ctx] = canvas(size);
    const base = ctx.createRadialGradient(size / 2, size / 2, size * 0.1, size / 2, size / 2, size * 0.75);
    base.addColorStop(0, "#fbf7ec");
    base.addColorStop(1, "#ece3cf");
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, size, size);
    for (const [gx, gy] of PIPS[value]) {
      const x = px(gx);
      const y = px(gy);
      // A thin warm shadow ring where the bevel of the hole starts.
      ctx.beginPath();
      ctx.arc(x, y, r * 1.16, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(120, 96, 60, 0.18)";
      ctx.fill();
      const pip = ctx.createRadialGradient(x - r * 0.25, y - r * 0.3, r * 0.1, x, y, r);
      pip.addColorStop(0, value === 1 ? "#a3192b" : "#2a2f33");
      pip.addColorStop(1, value === 1 ? "#5e0c18" : "#0c0f11");
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = pip;
      ctx.fill();
    }
    const map = new CanvasTexture(c);
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 4;
    maps.push(map);

    // Bump: white is high; each pip is a bowl sunk into the face.
    const [b, bctx] = canvas(size);
    bctx.fillStyle = "#fff";
    bctx.fillRect(0, 0, size, size);
    for (const [gx, gy] of PIPS[value]) {
      const x = px(gx);
      const y = px(gy);
      const bowl = bctx.createRadialGradient(x, y, 0, x, y, r * 1.12);
      bowl.addColorStop(0, "#000");
      bowl.addColorStop(0.62, "#2a2a2a");
      bowl.addColorStop(0.9, "#bdbdbd");
      bowl.addColorStop(1, "#fff");
      bctx.beginPath();
      bctx.arc(x, y, r * 1.12, 0, Math.PI * 2);
      bctx.fillStyle = bowl;
      bctx.fill();
    }
    const bump = new CanvasTexture(b);
    bump.anisotropy = 4;
    bumps.push(bump);
  }
  return { maps, bumps };
}

/** A soft round shadow: black, opaque in the middle, fading out. */
export function softShadowTexture(size = 128): Texture {
  const [c, ctx] = canvas(size);
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, "rgba(0,0,0,0.62)");
  g.addColorStop(0.45, "rgba(0,0,0,0.38)");
  g.addColorStop(0.75, "rgba(0,0,0,0.12)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return new CanvasTexture(c);
}

/** A tight contact shadow: a blurred rounded square, the footprint of a die on the felt. */
export function contactShadowTexture(size = 128): Texture {
  const [c, ctx] = canvas(size);
  // Canvas `filter` is missing before Safari 18, so blur with a shadow of a
  // shape drawn outside the canvas: only its shadow lands inside.
  ctx.shadowColor = "rgba(0,0,0,0.85)";
  ctx.shadowBlur = size * 0.09;
  ctx.shadowOffsetX = size * 2;
  ctx.fillStyle = "#000";
  const inset = size * 0.21;
  const w = size - 2 * inset;
  const r = w * 0.22;
  const x = inset - size * 2;
  const y = inset;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + w, r);
  ctx.arcTo(x + w, y + w, x, y + w, r);
  ctx.arcTo(x, y + w, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.fill();
  return new CanvasTexture(c);
}

/** A warm gold halo for held dice. */
export function glowTexture(size = 128): Texture {
  const [c, ctx] = canvas(size);
  const g = ctx.createRadialGradient(size / 2, size / 2, size * 0.18, size / 2, size / 2, size / 2);
  g.addColorStop(0, "rgba(255, 214, 110, 0.95)");
  g.addColorStop(0.45, "rgba(255, 196, 70, 0.6)");
  g.addColorStop(0.75, "rgba(240, 170, 40, 0.2)");
  g.addColorStop(1, "rgba(240, 170, 40, 0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}
