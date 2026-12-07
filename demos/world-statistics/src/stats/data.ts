/**
 * Loading the atlas's data with `fetch`: the country table every statistic shares, the
 * numbers of one value statistic, and the small preview of the language map. Each file is
 * fetched when it is first needed and then kept; a failed fetch is not kept, so that
 * "Try again" really tries again.
 */
import { type Shade, SHADE_NONE, SHADE_SELF } from '../ui/scale.ts';
import type { AtlasCountries } from './countries.ts';
import { buildValueView, valueClasses } from './insight.ts';
import { type Series, defaultSeries, seriesFile } from './series.ts';
import type { StatDataFile, Statistic } from './types.ts';

/** `public/data/language-similarity/preview.json`: the language map as a gallery thumbnail. */
export interface LanguagePreview {
  /** The language the preview is seen from. */
  readonly language: string;
  /** Country code → colour class 0…5. */
  readonly classes: Readonly<Record<string, number>>;
  /** Countries that speak the language itself. */
  readonly self: readonly string[];
}

/**
 * Statistics that are not in `public/data/`: test and review fixtures hand their numbers
 * over directly, by data file name (`sample-3.json`, `sample-1/coal.total.json`).
 */
export type StatOverrides = ReadonlyMap<string, StatDataFile>;

export class AtlasData {
  private readonly baseUrl: string;
  private readonly cache = new Map<string, Promise<unknown>>();
  private readonly overrides: StatOverrides;

  /** `baseUrl` is the URL of the `data/` directory. */
  constructor(baseUrl: string, overrides: StatOverrides = new Map()) {
    this.baseUrl = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
    this.overrides = overrides;
  }

  private json<T>(file: string): Promise<T> {
    let request = this.cache.get(file) as Promise<T> | undefined;
    if (!request) {
      request = fetch(this.baseUrl + file).then((response) => {
        if (!response.ok) throw new Error(`${file}: HTTP ${response.status}`);
        return response.json() as Promise<T>;
      });
      this.cache.set(file, request);
      request.catch(() => {
        if (this.cache.get(file) === request) this.cache.delete(file);
      });
    }
    return request;
  }

  countries(): Promise<AtlasCountries> {
    return this.json('countries.json');
  }

  /** The numbers of one series of a value statistic. Only the series asked for is fetched. */
  series(series: Series): Promise<StatDataFile> {
    const file = seriesFile(series, series.key);
    const given = this.overrides.get(file);
    return given ? Promise.resolve(given) : this.json(`stats/${file}`);
  }

  languagePreview(): Promise<LanguagePreview> {
    return this.json('language-similarity/preview.json');
  }

  /**
   * What a statistic looks like on a small map: the shade of every country. This is the
   * real data; for a value statistic it is the file of its default series, the same one
   * the full map starts with.
   */
  async preview(stat: Statistic): Promise<Map<string, Shade>> {
    const shades = new Map<string, Shade>();
    if (stat.kind === 'value') {
      const series = defaultSeries(stat);
      const [file, countries] = await Promise.all([this.series(series), this.countries()]);
      for (const [code, index] of valueClasses(buildValueView(series, file, countries))) shades.set(code, { kind: 'class', index });
      return shades;
    }
    const preview = await this.languagePreview();
    for (const [code, index] of Object.entries(preview.classes)) shades.set(code, { kind: 'class', index });
    for (const code of preview.self) shades.set(code, SHADE_SELF);
    return shades;
  }
}

/** The shade to draw where a preview has nothing: "no data". */
export const PREVIEW_NONE: Shade = SHADE_NONE;
