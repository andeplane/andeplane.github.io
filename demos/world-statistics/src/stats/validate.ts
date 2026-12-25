/**
 * The rules every statistic must meet before it can be shown: a complete entry with a
 * source and a licence, and numbers that are plausible and belong to known countries.
 *
 * Pure functions that return a list of problems in plain words (empty when all is well).
 * The tests run them over the whole registry and every data file, and `npm run
 * build-stat` runs them before it writes a file, so the same rules hold in both places.
 */
import { CATEGORIES } from './categories.ts';
import { type AtlasCountries, coverageOf } from './countries.ts';
import { BREAK_COUNT, breaksFor } from './scale.ts';
import { RESERVED_PARAMS, type Series, allSelections, seriesKey, seriesOf } from './series.ts';
import type { DataOrigin, PinnedOrigin, StagedOrigin, StatDataFile, StatSource, Statistic, ValueStatistic } from './types.ts';

/** Below this share of the UN member states a statistic must explain its gaps. */
export const MIN_MEMBER_COVERAGE = 0.9;

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const COMMIT = /^[0-9a-f]{40}$/;

function isDate(text: unknown): text is string {
  if (typeof text !== 'string' || !ISO_DATE.test(text)) return false;
  const date = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === text;
}

function filled(text: unknown): boolean {
  return typeof text === 'string' && text.trim().length > 0;
}

function isWebAddress(text: unknown): boolean {
  if (typeof text !== 'string') return false;
  try {
    return new URL(text).protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Sites that are never a source, a route to one, or a figure to check against: the
 * numbers must be traceable to whoever produced them.
 */
const NEVER_A_SOURCE = /(^|\.)(wikipedia|wikimedia|wikidata)\.org$/i;

/** True for an address on Wikipedia or one of its sister projects. */
export function isForbiddenSource(address: string): boolean {
  try {
    return NEVER_A_SOURCE.test(new URL(address).hostname);
  } catch {
    return false;
  }
}

/** True when a text names Wikipedia or a sister project as where a figure is from. */
export function namesForbiddenSource(text: string): boolean {
  return /wiki(pedia|media|data)/i.test(text);
}

function sourceProblems(source: StatSource, where: string, today: string): string[] {
  const problems: string[] = [];
  const need = (value: unknown, name: string) => {
    if (!filled(value)) problems.push(`${where}: ${name} is missing`);
  };
  need(source.publisher, 'publisher');
  need(source.shortName, 'shortName');
  need(source.dataset, 'dataset');
  need(source.citation, 'citation');
  need(source.processing, 'processing (what was done to the numbers)');
  if (!isWebAddress(source.url)) problems.push(`${where}: url must be an https address`);
  need(source.licence?.name, 'licence name');
  if (!isWebAddress(source.licence?.url)) problems.push(`${where}: licence url must be an https address`);
  if (source.retrievedVia) {
    need(source.retrievedVia.name, 'retrievedVia name');
    need(source.retrievedVia.what, 'retrievedVia what (what the route did to the data)');
    if (!isWebAddress(source.retrievedVia.url)) problems.push(`${where}: retrievedVia url must be an https address`);
  }
  for (const address of [source.url, source.licence?.url, source.retrievedVia?.url]) {
    if (typeof address === 'string' && isForbiddenSource(address)) {
      problems.push(`${where}: ${address} is Wikipedia or a sister project; name the primary source instead`);
    }
  }
  for (const text of [source.publisher, source.shortName, source.dataset, source.citation, source.retrievedVia?.name]) {
    if (typeof text === 'string' && namesForbiddenSource(text)) {
      problems.push(`${where}: "${text}" names Wikipedia or a sister project; name the primary source instead`);
    }
  }
  if (!isDate(source.retrieved)) problems.push(`${where}: retrieved must be a date, YYYY-MM-DD`);
  else if (source.retrieved > today) problems.push(`${where}: retrieved (${source.retrieved}) is in the future`);
  return problems;
}

/** Problems of the filters of a statistic: their names, options and defaults, and the keys of `series`. */
function dimensionProblems(stat: ValueStatistic, where: string): string[] {
  const problems: string[] = [];
  const dimensions = stat.dimensions ?? [];
  const names = new Set<string>();
  for (const dimension of dimensions) {
    const at = `${where}, filter "${dimension.id}"`;
    if (!filled(dimension.id) || !SLUG.test(dimension.id)) problems.push(`${at}: the id must be lower-case words joined by hyphens`);
    if (RESERVED_PARAMS.includes(dimension.id)) problems.push(`${at}: "${dimension.id}" is a name the address already uses`);
    if (names.has(dimension.id)) problems.push(`${at}: the id is used twice`);
    names.add(dimension.id);
    if (!filled(dimension.label)) problems.push(`${at}: label is missing`);
    const options = Array.isArray(dimension.options) ? dimension.options : [];
    if (options.length < 2) problems.push(`${at}: a filter needs at least two options`);
    const ids = new Set<string>();
    for (const option of options) {
      if (!filled(option.id) || !SLUG.test(option.id)) problems.push(`${at}: option id "${option.id}" must be lower-case words joined by hyphens`);
      if (ids.has(option.id)) problems.push(`${at}: option "${option.id}" is listed twice`);
      ids.add(option.id);
      if (!filled(option.label)) problems.push(`${at}: option "${option.id}" has no label`);
    }
    if (!ids.has(dimension.default)) problems.push(`${at}: the default "${dimension.default}" is not one of its options`);
  }
  if (problems.length === 0) {
    const keys = new Set(allSelections(stat).map((selection) => seriesKey(stat, selection)));
    for (const key of Object.keys(stat.series ?? {})) {
      if (!keys.has(key)) problems.push(`${where}: series "${key}" matches no combination of the filters' options`);
    }
  }
  return problems;
}

/** Problems of a value statistic and of every one of its series. */
function valueStatisticProblems(stat: ValueStatistic, where: string, today: string): string[] {
  const problems = dimensionProblems(stat, where);
  if (problems.length > 0) return problems;
  if ((stat.dimensions ?? []).length === 0) return valueProblems(stat, where);
  for (const selection of allSelections(stat)) {
    const series = seriesOf(stat, selection);
    const at = `${where}, series "${series.key}"`;
    problems.push(...valueProblems(series, at));
    for (const field of ['question', 'period', 'coverage'] as const) {
      if (!filled(series[field])) problems.push(`${at}: ${field} is missing`);
    }
    if (series.sources.length === 0) problems.push(`${at}: at least one source is required`);
    else if (series.sources !== stat.sources) {
      series.sources.forEach((source, i) => problems.push(...sourceProblems(source, `${at}, source ${i + 1}`, today)));
    }
    if (series.caveats.some((caveat) => !filled(caveat))) problems.push(`${at}: a caveat is empty`);
  }
  return problems;
}

function valueProblems(stat: ValueStatistic, where: string): string[] {
  const problems: string[] = [];
  if (!filled(stat.measure)) problems.push(`${where}: measure is missing`);
  const { format, scale } = stat;
  if (!Number.isInteger(format?.decimals) || format.decimals < 0 || format.decimals > 4) {
    problems.push(`${where}: format.decimals must be a whole number from 0 to 4`);
  }
  if (!filled(format?.legendUnit)) problems.push(`${where}: format.legendUnit is missing`);
  if (format?.unit !== null && (!filled(format?.unit?.one) || !filled(format?.unit?.other))) {
    problems.push(`${where}: format.unit needs "one" and "other", or must be null`);
  }
  if (!filled(stat.inSentence) || !stat.inSentence.includes('{value}')) {
    problems.push(`${where}: inSentence must contain {value}`);
  }
  if (!['higher-better', 'higher-worse', 'neutral'].includes(stat.direction)) {
    problems.push(`${where}: direction must be higher-better, higher-worse or neutral`);
  }
  if (stat.extremes && (!filled(stat.extremes.highest) || !filled(stat.extremes.lowest))) {
    problems.push(`${where}: extremes needs both "highest" and "lowest"`);
  }
  if (stat.lowCoverageNote !== undefined && !filled(stat.lowCoverageNote)) {
    problems.push(`${where}: lowCoverageNote is empty`);
  }
  if (scale?.kind !== 'sequential' || !['linear', 'sqrt', 'log', 'quantile'].includes(scale.type)) {
    problems.push(`${where}: scale must be sequential with type linear, sqrt, log or quantile`);
    return problems;
  }
  const [low, high] = scale.domain ?? [];
  if (typeof low !== 'number' || typeof high !== 'number' || !Number.isFinite(low) || !Number.isFinite(high) || !(low < high)) {
    problems.push(`${where}: scale.domain must be [low, high] with low < high`);
    return problems;
  }
  if (scale.type === 'log' && low <= 0) problems.push(`${where}: a log scale needs a domain above zero`);
  if (scale.type === 'sqrt' && low < 0) problems.push(`${where}: a sqrt scale needs a domain from zero or above`);
  if (scale.breaks) {
    if (scale.breaks.length !== BREAK_COUNT) problems.push(`${where}: scale.breaks must have ${BREAK_COUNT} numbers (six classes)`);
    scale.breaks.forEach((value, i) => {
      if (!Number.isFinite(value)) problems.push(`${where}: scale.breaks[${i}] is not a number`);
      else if (value <= low || value >= high) problems.push(`${where}: scale.breaks[${i}] (${value}) is outside the domain`);
      if (i > 0 && !(value > scale.breaks![i - 1]!)) problems.push(`${where}: scale.breaks must rise`);
    });
  }
  return problems;
}

/** Problems of the registry: entries that are incomplete, ids used twice, dates in the future. `today` is `YYYY-MM-DD`. */
export function registryProblems(stats: readonly Statistic[], today: string): string[] {
  const problems: string[] = [];
  const seen = new Set<string>();
  const categories = new Set<string>(CATEGORIES.map((category) => category.id));
  for (const stat of stats) {
    const where = `statistic "${stat.id}"`;
    if (!filled(stat.id) || !SLUG.test(stat.id)) problems.push(`${where}: the id must be lower-case words joined by hyphens`);
    if (seen.has(stat.id)) problems.push(`${where}: the id is used twice`);
    seen.add(stat.id);
    for (const field of ['title', 'question', 'hook', 'period', 'coverage'] as const) {
      if (!filled(stat[field])) problems.push(`${where}: ${field} is missing`);
    }
    if (!filled(stat.category)) problems.push(`${where}: category is missing`);
    else if (!categories.has(stat.category)) problems.push(`${where}: unknown category "${stat.category}" (see src/stats/categories.ts)`);
    if (!Array.isArray(stat.tags) || stat.tags.some((tag) => !filled(tag) || tag !== tag.toLowerCase())) {
      problems.push(`${where}: tags must be a list of lower-case words`);
    }
    if (!isDate(stat.added)) problems.push(`${where}: added must be a date, YYYY-MM-DD`);
    else if (stat.added > today) problems.push(`${where}: added (${stat.added}) is in the future`);
    if (!Array.isArray(stat.sources) || stat.sources.length === 0) problems.push(`${where}: at least one primary source is required`);
    else stat.sources.forEach((source, i) => problems.push(...sourceProblems(source, `${where}, source ${i + 1}`, today)));
    if (!Array.isArray(stat.caveats) || stat.caveats.length === 0 || stat.caveats.some((caveat) => !filled(caveat))) {
      problems.push(`${where}: at least one caveat is required, and none may be empty`);
    }
    if (stat.kind === 'value') problems.push(...valueStatisticProblems(stat, where, today));
    else if (stat.kind !== 'language-similarity') problems.push(`${where}: unknown kind`);
  }
  return problems;
}

/**
 * Problems of one data file against the series it belongs to and the country table. For a
 * statistic without filters, pass the statistic itself.
 */
export function dataProblems(stat: ValueStatistic | Series, file: StatDataFile, countries: AtlasCountries): string[] {
  const problems: string[] = [];
  const key = 'key' in stat ? stat.key : '';
  const where = key ? `data of "${stat.id}", series "${key}"` : `data of "${stat.id}"`;
  if (file.id !== stat.id) problems.push(`${where}: the file says id "${file.id}"`);
  if ((file.series ?? '') !== key) problems.push(`${where}: the file says series "${file.series ?? ''}"`);
  const entries = Object.entries(file.values ?? {});
  if (entries.length === 0) {
    problems.push(`${where}: no values`);
    return problems;
  }
  const [low, high] = stat.scale.domain;
  const good: number[] = [];
  for (const [code, value] of entries) {
    if (!Object.hasOwn(countries, code)) problems.push(`${where}: unknown country code "${code}"`);
    if (typeof value !== 'number' || !Number.isFinite(value)) problems.push(`${where}: ${code} is not a finite number (${String(value)})`);
    else if (value < low || value > high) problems.push(`${where}: ${code} = ${value} is outside the declared domain ${low}…${high}`);
    else good.push(value);
  }
  for (const [code, why] of Object.entries(stat.leftOut ?? {})) {
    if (!Object.hasOwn(countries, code)) problems.push(`${where}: leftOut has an unknown country code "${code}"`);
    if (Object.hasOwn(file.values, code)) problems.push(`${where}: ${code} is in leftOut but has a value`);
    if (!filled(why)) problems.push(`${where}: leftOut says nothing about ${code}`);
  }
  const world = file.aggregates?.world;
  if (world !== undefined) {
    if (typeof world !== 'number' || !Number.isFinite(world)) problems.push(`${where}: the world aggregate is not a finite number`);
    else if (world < low || world > high) problems.push(`${where}: the world aggregate ${world} is outside the declared domain`);
  }
  const coverage = coverageOf(entries.map(([code]) => code));
  if (coverage.memberShare < MIN_MEMBER_COVERAGE && !stat.lowCoverageNote) {
    problems.push(
      `${where}: covers ${coverage.members} of ${coverage.members + coverage.missingMembers.length} UN member states, ` +
        `below ${Math.round(MIN_MEMBER_COVERAGE * 100)}%; say why in lowCoverageNote`,
    );
  }
  const breaks = breaksFor(stat.scale, good, stat.format.decimals);
  if (breaks.some((value, i) => i > 0 && !(value > breaks[i - 1]!))) {
    problems.push(`${where}: the class boundaries ${breaks.join(', ')} do not rise; choose another scale or give breaks`);
  }
  if (file.years !== undefined) {
    const yearOf = file.years as Readonly<Record<string, unknown>>;
    for (const [code] of entries) {
      const year = yearOf[code];
      if (typeof year !== 'number' || !Number.isInteger(year) || year < 1900 || year > 2100) {
        problems.push(`${where}: ${code} has no year, or not a year (${String(year)})`);
      }
    }
    for (const code of Object.keys(yearOf)) {
      if (!Object.hasOwn(file.values, code)) problems.push(`${where}: a year for ${code}, which has no value`);
    }
    if (new Set(Object.values(yearOf)).size < 2) problems.push(`${where}: years are given but all the same; leave them out`);
  }
  if (!Array.isArray(file.builtFrom) || file.builtFrom.length === 0) {
    problems.push(`${where}: builtFrom must name the files the numbers come from`);
  } else {
    for (const part of file.builtFrom) problems.push(...originProblems(part, stat.id, where));
  }
  return problems;
}

/**
 * An origin is either a file of a GitHub repository at a full commit, or a table committed
 * under `sources/<id>/` of this demo; both with the sha256 of the bytes that were read.
 * (Whether a staged file still has that hash is checked by the registry tests, which can
 * read the disk.)
 */
function originProblems(part: DataOrigin, id: string, where: string): string[] {
  const loose = part as Partial<PinnedOrigin & StagedOrigin>;
  if (!/^[0-9a-f]{64}$/.test(loose.sha256 ?? '')) return [`${where}: every builtFrom entry needs the sha256 of the file`];
  if ('file' in part) {
    const inside = `sources/${id}/`;
    if (typeof loose.file !== 'string' || !loose.file.startsWith(inside) || loose.file.split('/').includes('..')) {
      return [`${where}: a staged file must be under ${inside}, not "${String(loose.file)}"`];
    }
    return [];
  }
  if (!filled(loose.repo) || !filled(loose.path) || !COMMIT.test(loose.commit ?? '')) {
    return [`${where}: builtFrom entries need repo, path and a full commit hash (or a staged file under sources/${id}/)`];
  }
  return [];
}
