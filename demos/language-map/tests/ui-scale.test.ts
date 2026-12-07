import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { interpolateMagma } from 'd3-scale-chromatic';
import { METRICS } from '../src/core/index.ts';
import {
  CLASS_BOUNDS,
  CLASS_COUNT,
  MAGMA_STOPS,
  MAP_PALETTES,
  SHADE_NONE,
  SHADE_SELF,
  formatPercent,
  legendClasses,
  scoreClass,
  shadeColor,
  shadeForScore,
} from '../src/ui/scale.ts';

test('scores fall into six classes with the documented bounds', () => {
  assert.equal(scoreClass(0, 'words-exact'), 0);
  assert.equal(scoreClass(0.0299, 'words-exact'), 0);
  assert.equal(scoreClass(0.03, 'words-exact'), 1);
  assert.equal(scoreClass(0.061, 'words-exact'), 2);
  assert.equal(scoreClass(0.133, 'words-exact'), 3);
  assert.equal(scoreClass(0.45, 'words-exact'), 4);
  assert.equal(scoreClass(0.5, 'words-exact'), 5);
  assert.equal(scoreClass(1, 'words-exact'), 5);

  // "No measurable similarity" ends at 0.03 for identical words and at 0.05 otherwise.
  assert.equal(scoreClass(0.04, 'words-exact'), 1);
  assert.equal(scoreClass(0.04, 'words-fuzzy'), 0);
  assert.equal(scoreClass(0.04, 'concepts'), 0);
  assert.equal(scoreClass(0.05, 'words-fuzzy'), 1);
  assert.equal(scoreClass(0.658, 'words-fuzzy'), 4);
  assert.equal(scoreClass(0.853, 'concepts'), 5);

  for (const metric of METRICS) {
    const bounds = CLASS_BOUNDS[metric];
    assert.equal(bounds.length, CLASS_COUNT - 1);
    // Non-linear: every class is wider than the one before it.
    const widths = [bounds[0]!, ...bounds.slice(1).map((b, i) => b - bounds[i]!), 1 - bounds.at(-1)!];
    for (let i = 2; i < widths.length; i++) assert.ok(widths[i]! > widths[i - 1]!, `${metric} class ${i}`);
  }
});

test('no score is never the same shade as a low score', () => {
  assert.deepEqual(shadeForScore(null, 'concepts'), SHADE_NONE);
  assert.deepEqual(shadeForScore(0, 'concepts'), { kind: 'class', index: 0 });
  for (const palette of Object.values(MAP_PALETTES)) {
    const used = [...palette.classes, palette.self, palette.noData];
    assert.equal(new Set(used).size, used.length);
    assert.equal(palette.classes.length, CLASS_COUNT);
    assert.equal(shadeColor(SHADE_NONE, palette), palette.noData);
    assert.equal(shadeColor(SHADE_SELF, palette), palette.self);
    assert.equal(shadeColor({ kind: 'class', index: 3 }, palette), palette.classes[3]);
  }
});

/** WCAG relative luminance of `#rrggbb`. */
function luminance(hex: string): number {
  const channel = (i: number) => {
    const v = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
};

test('the ramps run monotonically away from their surface', () => {
  const light = MAP_PALETTES.light;
  const dark = MAP_PALETTES.dark;
  const lightSteps = [...light.classes, light.self].map(luminance);
  const darkSteps = [...dark.classes, dark.self].map(luminance);
  for (let i = 1; i < lightSteps.length; i++) assert.ok(lightSteps[i]! < lightSteps[i - 1]!, `light step ${i}`);
  for (let i = 1; i < darkSteps.length; i++) assert.ok(darkSteps[i]! > darkSteps[i - 1]!, `dark step ${i}`);
  // Every class that means "measurably similar" clears 2:1 against the map surface.
  for (const palette of [light, dark]) {
    for (const step of [...palette.classes.slice(1), palette.self]) {
      assert.ok(contrast(step, palette.surface) >= 2, `${step} on ${palette.surface}`);
    }
    // The outline of "your language" and of the focused country is readable on the surface.
    assert.ok(contrast(palette.outline, palette.surface) >= 4.5);
  }
});

test('the map colours are magma, sampled where scale.ts says', () => {
  for (const theme of ['light', 'dark'] as const) {
    const stops = MAGMA_STOPS[theme];
    assert.deepEqual(MAP_PALETTES[theme].classes, stops.classes.map((t) => interpolateMagma(t)), theme);
    assert.equal(MAP_PALETTES[theme].self, interpolateMagma(stops.self), theme);
    // Neither end of magma is used in full.
    for (const t of [...stops.classes, stops.self]) assert.ok(t >= 0.08 && t <= 0.99);
  }
  // "No data" is a neutral grey: equal red and green, a touch of blue at most.
  for (const palette of Object.values(MAP_PALETTES)) {
    const [r, g, b] = [1, 3, 5].map((i) => Number.parseInt(palette.noData.slice(i, i + 2), 16));
    assert.ok(Math.abs(r! - g!) <= 2 && Math.abs(b! - r!) <= 12, palette.noData);
  }
});

test('percentages keep one decimal below ten percent', () => {
  assert.equal(formatPercent(0), '0%');
  assert.equal(formatPercent(0.0004), '0%');
  assert.equal(formatPercent(0.004), '0.4%');
  assert.equal(formatPercent(0.03), '3%');
  assert.equal(formatPercent(0.061), '6.1%');
  assert.equal(formatPercent(0.0996), '10%');
  assert.equal(formatPercent(0.133), '13%');
  assert.equal(formatPercent(0.658), '66%');
  assert.equal(formatPercent(1), '100%');
});

test('the legend shows the real class boundaries', () => {
  assert.deepEqual(
    legendClasses('words-exact').map((c) => c.label),
    ['0–3', '3–6', '6–12', '12–25', '25–50', '50+'],
  );
  assert.deepEqual(
    legendClasses('concepts').map((c) => c.label),
    ['0–5', '5–10', '10–20', '20–40', '40–70', '70+'],
  );
  assert.deepEqual(legendClasses('words-fuzzy'), legendClasses('concepts'));
  assert.equal(legendClasses('words-exact')[0]!.longLabel, 'under 3 percent');
  assert.equal(legendClasses('words-exact')[1]!.longLabel, '3 to 6 percent');
  assert.equal(legendClasses('words-exact')[5]!.longLabel, '50 percent or more');
  assert.deepEqual(legendClasses('words-exact').map((c) => c.tick), ['0', '3', '6', '12', '25', '50']);
  assert.deepEqual(legendClasses('concepts').map((c) => c.tick), ['0', '5', '10', '20', '40', '70']);
  // The same number of entries for every metric, so the legend never changes size.
  for (const metric of METRICS) assert.equal(legendClasses(metric).length, CLASS_COUNT);
});

test('style.css declares the same map colours as scale.ts', () => {
  const css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');
  const darkStart = css.indexOf('@media (prefers-color-scheme: dark)');
  assert.ok(darkStart > 0);
  const blocks = { light: css.slice(0, darkStart), dark: css.slice(darkStart, css.indexOf('*,', darkStart)) };
  for (const theme of ['light', 'dark'] as const) {
    const palette = MAP_PALETTES[theme];
    const declared = (name: string) => new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`).exec(blocks[theme])?.[1];
    palette.classes.forEach((color, i) => assert.equal(declared(`shade-${i}`), color, `${theme} --shade-${i}`));
    assert.equal(declared('shade-self'), palette.self);
    assert.equal(declared('shade-none'), palette.noData);
    assert.equal(declared('hatch'), palette.noDataHatch);
    assert.equal(declared('ocean'), palette.surface);
    assert.equal(declared('outline'), palette.outline);
    assert.equal(declared('page'), palette.backdrop);
  }
});
