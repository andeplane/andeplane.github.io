/**
 * Rewrite `public/data/language-similarity/preview.json` from the committed scores:
 *
 *   npm run build-preview
 *
 * `npm run build-data` does this too; run it alone after changing the colour classes of
 * the language map (`CLASS_BOUNDS` in `src/ui/scale.ts`).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { CountriesData, ScoresData } from '../src/core/index.ts';
import { languagePreview, languagePreviewText } from './lib/language-preview.ts';
import { dataDir, outDir } from './sources.ts';

const read = <T>(path: string): T => JSON.parse(readFileSync(path, 'utf8')) as T;
const preview = languagePreview(read<CountriesData>(join(dataDir, 'countries.json')), read<ScoresData>(join(outDir, 'scores.json')));
writeFileSync(join(outDir, 'preview.json'), languagePreviewText(preview));
console.log(`wrote preview.json: ${Object.keys(preview.classes).length} countries with a class, ${preview.self.length} that speak ${preview.language}`);
