import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { color } from 'd3-color';
import { interpolateMagma } from 'd3-scale-chromatic';
import { CLASS_COUNT, MAGMA_STOPS, MAP_PALETTES, classBounds, classColor, legendClasses, shareClass } from '../src/core/scale.ts';

test('the class boundaries are five round numbers around the share for everything covered', () => {
  // The first edition: 9.5, 17.9, 33.4 and 63.4 % within 3, 5, 10 and 20 years.
  assert.deepEqual(classBounds(0.095), [5, 10, 15, 20, 25]);
  assert.deepEqual(classBounds(0.179), [10, 15, 20, 25, 30]);
  assert.deepEqual(classBounds(0.334), [10, 20, 30, 40, 50]);
  assert.deepEqual(classBounds(0.634), [40, 50, 60, 70, 80]);
  // Never a boundary at 0 or at 100, whatever the share.
  assert.deepEqual(classBounds(0), [5, 10, 15, 20, 25]);
  assert.deepEqual(classBounds(0.02), [5, 10, 15, 20, 25]);
  assert.deepEqual(classBounds(0.97), [50, 60, 70, 80, 90]);
  assert.deepEqual(classBounds(1), [50, 60, 70, 80, 90]);
  for (let p = 0; p <= 100; p++) {
    const bounds = classBounds(p / 100);
    assert.equal(bounds.length, CLASS_COUNT - 1);
    assert.ok(bounds[0]! > 0 && bounds[4]! < 100, `${p}%: ${bounds}`);
    for (let i = 1; i < bounds.length; i++) assert.ok(bounds[i]! > bounds[i - 1]!);
    // Away from the two ends of the scale, the share for everything covered is in a middle class.
    if (p >= 10 && p < 90) {
      const index = shareClass(p / 100, bounds);
      assert.ok(index >= 1 && index <= 4, `${p}% is in class ${index} of ${bounds}`);
    }
  }
});

test('a share falls in the class whose lower bound it reaches', () => {
  const bounds = [10, 20, 30, 40, 50];
  assert.equal(shareClass(0, bounds), 0);
  assert.equal(shareClass(0.0999, bounds), 0);
  assert.equal(shareClass(0.1, bounds), 1);
  assert.equal(shareClass(5 / 35, bounds), 1);
  assert.equal(shareClass(0.3, bounds), 3);
  // 3 of 10 is exactly 30 %, whatever floating point makes of it.
  assert.equal(shareClass(3 / 10, bounds), 3);
  assert.equal(shareClass(9 / 14, bounds), 5);
  assert.equal(shareClass(1, bounds), 5);
});

test('the legend names the real boundaries', () => {
  const legend = legendClasses([10, 20, 30, 40, 50]);
  assert.deepEqual(legend.map((item) => item.tick), ['0', '10', '20', '30', '40', '50']);
  assert.equal(legend[0]!.longLabel, 'under 10 percent');
  assert.equal(legend[2]!.longLabel, '20 to 30 percent');
  assert.equal(legend[5]!.longLabel, '50 percent or more');
  assert.equal(legend.length, CLASS_COUNT);
});

test('the colours are magma at the stated stops', () => {
  for (const theme of ['light', 'dark'] as const) {
    const expected = MAGMA_STOPS[theme].map((stop) => color(interpolateMagma(stop))!.formatHex());
    assert.deepEqual(MAP_PALETTES[theme].classes, expected, theme);
    assert.equal(MAP_PALETTES[theme].classes.length, CLASS_COUNT);
  }
  assert.equal(classColor(-1, MAP_PALETTES.dark), MAP_PALETTES.dark.none);
  assert.equal(classColor(0, MAP_PALETTES.dark), MAP_PALETTES.dark.classes[0]);
  assert.equal(classColor(9, MAP_PALETTES.dark), MAP_PALETTES.dark.classes[5]);
});

test('lightness runs one way along each ramp, so the order reads without colour', () => {
  const luminance = (hex: string) => {
    const c = color(hex)!.rgb();
    const channel = (v: number) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
    return 0.2126 * channel(c.r) + 0.7152 * channel(c.g) + 0.0722 * channel(c.b);
  };
  const contrast = (a: string, b: string) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
    return (hi + 0.05) / (lo + 0.05);
  };
  const dark = MAP_PALETTES.dark.classes.map(luminance);
  const light = MAP_PALETTES.light.classes.map(luminance);
  for (let i = 1; i < CLASS_COUNT; i++) {
    assert.ok(dark[i]! > dark[i - 1]!, 'dark: more turnover is brighter');
    assert.ok(light[i]! < light[i - 1]!, 'light: more turnover is darker');
  }
  // The dots are small: even the quiet end stands 2:1 off the map surface.
  for (const theme of ['light', 'dark'] as const) {
    for (const shade of MAP_PALETTES[theme].classes) {
      assert.ok(contrast(shade, MAP_PALETTES[theme].surface) >= 2, `${theme} ${shade}`);
    }
  }
});

test('style.css declares the same map colours as scale.ts', () => {
  const css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');
  const darkStart = css.indexOf('@media (prefers-color-scheme: dark)');
  assert.ok(darkStart > 0);
  const blocks = { light: css.slice(0, darkStart), dark: css.slice(darkStart, css.indexOf('*,', darkStart)) };
  for (const theme of ['light', 'dark'] as const) {
    const palette = MAP_PALETTES[theme];
    const declared = (name: string) => new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`).exec(blocks[theme])?.[1];
    palette.classes.forEach((shade, i) => assert.equal(declared(`shade-${i}`), shade, `${theme} --shade-${i}`));
    assert.equal(declared('shade-none'), palette.none);
    assert.equal(declared('ground'), palette.ground);
    assert.equal(declared('ocean'), palette.surface);
    assert.equal(declared('outline'), palette.outline);
  }
});
