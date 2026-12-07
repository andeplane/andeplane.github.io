/**
 * The language map as a gallery thumbnail: the colour class of every country seen from
 * English, on the measure and script mode the map starts with. Written to
 * `public/data/language-similarity/preview.json` (640 bytes of numbers instead of the
 * 590 kB of scores the full map needs). A test keeps it in step with the scores.
 */
import type { CountriesData, ScoresData } from '../../src/core/index.ts';
import type { LanguagePreview } from '../../src/stats/data.ts';
import { shadeCountries } from '../../src/ui/ranking.ts';

export const PREVIEW_LANGUAGE = 'en';

export function languagePreview(countries: CountriesData, scores: ScoresData): LanguagePreview {
  const classes: Record<string, number> = {};
  const self: string[] = [];
  const shades = shadeCountries(countries, PREVIEW_LANGUAGE, scores, 'words-fuzzy', 'translit');
  for (const code of Object.keys(countries).sort()) {
    const shade = shades.get(code)!.shade;
    if (shade.kind === 'self') self.push(code);
    else if (shade.kind === 'class') classes[code] = shade.index;
  }
  return { language: PREVIEW_LANGUAGE, classes, self };
}

export function languagePreviewText(preview: LanguagePreview): string {
  return JSON.stringify(preview) + '\n';
}
