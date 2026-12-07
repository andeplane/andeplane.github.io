/**
 * Sharing: the link to the current view, and a picture of it (the title, the map, the
 * top of the list, the legend, the source and the address) drawn on a canvas in the
 * browser.
 */
import { MAP_PALETTES, type MapPalette } from '../ui/scale.ts';
import type { MapView } from './map.ts';

export interface CardRow {
  readonly name: string;
  readonly value: string;
  /** 0…1, the length of the bar; null for no bar (a value that does not start at zero). */
  readonly ratio: number | null;
  readonly color: string;
}

export interface CardContent {
  /** Small line above the title: "The world seen from", "Life expectancy, 2025". */
  readonly lead: string;
  /** The big line: the language, or the statistic's question. */
  readonly title: string;
  /** What the rows are: "Closest languages (similar words)", "Longest". */
  readonly caption: string;
  readonly rows: readonly CardRow[];
  /** The number at the left edge of each colour class. */
  readonly ticks: readonly string[];
  /** The lowest and highest value that occur, when the legend shows them. */
  readonly legendEnds?: { readonly low: string; readonly high: string } | null;
  /** What the legend's numbers are: "percent similar", "years". */
  readonly legendLabel: string;
  /** Where the numbers come from: "Source: UN World Population Prospects 2024". */
  readonly source: string;
  /** Where the page lives, without the scheme. */
  readonly address: string;
}

const SERIF = '"Gentium Book Plus", Georgia, serif';
const SANS = '"Schibsted Grotesk", system-ui, sans-serif';

/** Shrink a font until the text fits the width. */
function fitted(ctx: CanvasRenderingContext2D, text: string, weight: number, size: number, family: string, width: number): number {
  let px = size;
  do {
    ctx.font = `${weight} ${px}px ${family}`;
    if (ctx.measureText(text).width <= width) break;
    px -= 2;
  } while (px > 18);
  return px;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, Math.min(r, h / 2, w / 2));
}

/**
 * Draw the card. Tall formats put the map between the title and the list; wide ones
 * (the link preview, 1200×630) put the text on the left and the map on the right.
 * Always in the dark palette: it is the one that carries on a feed.
 */
export async function renderCard(map: MapView, content: CardContent, width: number, height: number): Promise<HTMLCanvasElement> {
  const palette: MapPalette = MAP_PALETTES.dark;
  try {
    await Promise.all([
      document.fonts.load(`700 80px ${SERIF}`, content.title),
      document.fonts.load(`600 30px ${SANS}`, content.lead),
      document.fonts.load(`400 30px ${SANS}`, content.caption),
    ]);
  } catch {
    // The fallback fonts will do.
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const ink = '#f0edf9';
  const ink2 = '#b1acc6';
  const wide = width > height;
  const unit = (wide ? height : width) / 100;
  const pad = 6.5 * unit;

  ctx.fillStyle = palette.backdrop;
  ctx.fillRect(0, 0, width, height);
  // A soft light behind the map.
  const glow = ctx.createRadialGradient(width * (wide ? 0.68 : 0.5), height * (wide ? 0.5 : 0.42), 0, width * (wide ? 0.68 : 0.5), height * (wide ? 0.5 : 0.42), Math.max(width, height) * 0.6);
  glow.addColorStop(0, `rgba(${palette.glow}, 0.16)`);
  glow.addColorStop(1, `rgba(${palette.glow}, 0)`);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  const textWidth = wide ? width * 0.36 : width - 2 * pad;
  let y = pad + 4.4 * unit;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = ink2;
  const leadSize = fitted(ctx, content.lead, 500, 4.1 * unit, SANS, wide ? textWidth : width - 2 * pad);
  ctx.font = `500 ${leadSize}px ${SANS}`;
  ctx.fillText(content.lead, pad, y);
  const titleSize = fitted(ctx, content.title, 700, (wide ? 9.6 : 11.5) * unit, SERIF, textWidth);
  y += titleSize * 1.02;
  ctx.fillStyle = ink;
  ctx.fillText(content.title, pad, y);
  // The underline of the picker, as on the page.
  ctx.fillStyle = palette.classes[5]!;
  ctx.fillRect(pad, y + 1.6 * unit, Math.min(textWidth, ctx.measureText(content.title).width), 0.5 * unit);
  y += 4.2 * unit;

  // Tall: title, map, legend, list, address. Wide: text column on the left, map on the
  // right with the legend under it, address under the list.
  // A list without bars has more rows: the map gives it a little of its height.
  const bars = content.rows.some((row) => row.ratio !== null);
  const mapBox = wide
    ? { x: width * 0.41, y: pad * 0.8, width: width * 0.59 - pad * 0.6, height: height - pad * 1.6 - 7 * unit }
    : { x: pad * 0.4, y: y + 1.5 * unit, width: width - pad * 0.8, height: height * (bars ? 0.36 : 0.31) };
  map.renderTo(ctx, mapBox, palette);
  ctx.setTransform(1, 0, 0, 1, 0, 0);

  // Legend: the classes with the number at the left edge of each, and what they count.
  const legendX = wide ? mapBox.x + 3 * unit : pad;
  const legendY = wide ? height - pad * 0.8 - 4 * unit : mapBox.y + mapBox.height + 2.5 * unit;
  const stepWidth = (wide ? 6.4 : 7.4) * unit;
  const rampEnd = legendX + palette.classes.length * stepWidth;
  palette.classes.forEach((color, i) => {
    ctx.fillStyle = color;
    ctx.fillRect(legendX + i * stepWidth, legendY, stepWidth, 1.3 * unit);
    ctx.fillStyle = ink2;
    ctx.font = `500 ${2.5 * unit}px ${SANS}`;
    ctx.fillText(content.ticks[i] ?? '', legendX + i * stepWidth, legendY + 4.4 * unit);
  });
  ctx.fillStyle = ink2;
  ctx.font = `500 ${2.5 * unit}px ${SANS}`;
  // The range that occurs, in words after the unit: "years, from 54.8 to 86.6". Beside
  // the ramp when there is room, under its numbers when the unit is a long one.
  const range = content.legendEnds ? `, from ${content.legendEnds.low} to ${content.legendEnds.high}` : '';
  const legendText = content.legendLabel + range;
  const legendRoom = (wide ? width - pad * 0.6 : width - pad) - (rampEnd + 1.6 * unit);
  const legendBeside = ctx.measureText(legendText).width <= legendRoom;
  if (legendBeside) ctx.fillText(legendText, rampEnd + 1.6 * unit, legendY + 1.5 * unit);
  else ctx.fillText(legendText, legendX, legendY + (wide ? -1.4 : 7.8) * unit);

  // The list.
  let listY = wide ? y + 5 * unit : legendY + (legendBeside ? 11 : 14) * unit;
  ctx.fillStyle = ink2;
  ctx.font = `500 ${3.5 * unit}px ${SANS}`;
  ctx.fillText(content.caption, pad, listY);
  listY += 2.6 * unit;
  const barWidth = textWidth;
  // The source and the address sit at the foot; the rows share what is left above them.
  const footTop = height - pad * 0.8 - 9.6 * unit;
  const rowHeight = Math.min((bars ? 9.4 : 7.6) * unit, (footTop - listY) / Math.max(1, content.rows.length));
  // Rows without a bar are one line each: the type follows the room a row has.
  const nameMax = bars ? 5.4 * unit : Math.min(5.4 * unit, rowHeight * 0.74);
  const valueSize = bars ? 4.8 * unit : Math.min(4.8 * unit, rowHeight * 0.66);
  const baseline = bars ? 5.6 * unit : rowHeight * 0.76;
  content.rows.forEach((row, i) => {
    const top = listY + i * rowHeight;
    ctx.font = `700 ${valueSize}px ${SANS}`;
    const valueWidth = ctx.measureText(row.value).width;
    const nameSize = fitted(ctx, row.name, 700, nameMax, SERIF, textWidth - valueWidth - 6 * unit);
    ctx.fillStyle = ink;
    ctx.font = `700 ${nameSize}px ${SERIF}`;
    ctx.fillText(row.name, pad + (bars ? 0 : 3.4 * unit), top + baseline);
    ctx.font = `700 ${valueSize}px ${SANS}`;
    ctx.textAlign = 'right';
    ctx.fillText(row.value, pad + barWidth, top + baseline);
    ctx.textAlign = 'left';
    if (row.ratio === null) {
      // No bar: a dot in the country's colour on the map.
      ctx.fillStyle = row.color;
      ctx.beginPath();
      ctx.arc(pad + 1.1 * unit, top + baseline - nameMax * 0.3, 1.1 * unit, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    ctx.fillStyle = 'rgba(255, 255, 255, 0.09)';
    roundRect(ctx, pad, top + 7 * unit, barWidth, 1.1 * unit, unit);
    ctx.fill();
    ctx.fillStyle = row.color;
    roundRect(ctx, pad, top + 7 * unit, Math.max(1.1 * unit, barWidth * row.ratio), 1.1 * unit, unit);
    ctx.fill();
  });

  // Where the numbers come from, and where to find the map.
  ctx.fillStyle = ink2;
  const sourceSize = fitted(ctx, content.source, 500, 2.7 * unit, SANS, wide ? textWidth : width - 2 * pad);
  ctx.font = `500 ${sourceSize}px ${SANS}`;
  ctx.fillText(content.source, pad, height - pad * 0.8 - 4.6 * unit);
  ctx.fillStyle = ink;
  ctx.font = `600 ${3.1 * unit}px ${SANS}`;
  ctx.fillText(content.address, pad, height - pad * 0.8);
  return canvas;
}

export function canvasBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('could not encode the picture'))), 'image/png');
  });
}

/** What happened to a share: handed to the system sheet, copied, saved, or nothing worked. */
export type ShareOutcome = 'shared' | 'copied' | 'saved' | 'cancelled' | 'failed';

/** Share a link through the system sheet where there is one, else copy it. */
export async function shareLink(data: { title: string; text: string; url: string }): Promise<ShareOutcome> {
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share(data);
      return 'shared';
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled';
    }
  }
  try {
    await navigator.clipboard.writeText(data.url);
    return 'copied';
  } catch {
    // Older browsers and insecure contexts: the selection trick.
    const field = document.createElement('textarea');
    field.value = data.url;
    field.setAttribute('readonly', '');
    field.style.position = 'fixed';
    field.style.opacity = '0';
    document.body.append(field);
    field.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    field.remove();
    return ok ? 'copied' : 'failed';
  }
}

/** Share a picture as a file where the system can, else download it. */
export async function sharePicture(blob: Blob, fileName: string, data: { title: string; text: string; url: string }): Promise<ShareOutcome> {
  const file = new File([blob], fileName, { type: 'image/png' });
  if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: data.title, text: `${data.text} ${data.url}` });
      return 'shared';
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled';
    }
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return 'saved';
}
