/**
 * The gallery: which statistics it shows for a category and a search, how they are
 * grouped, which one is marked "New", and when the filters earn their place. DOM-free.
 */
import { CATEGORIES, type Category, categoryById } from './categories.ts';
import { newestFirst } from './registry.ts';
import type { Statistic } from './types.ts';

/**
 * From this many statistics on, the gallery shows its tools: the category filter and the
 * search field, and "All" is grouped by category. Below it a visitor sees every map at a
 * glance and the tools would only be in the way.
 */
export const GALLERY_TOOLS_FROM = 7;

/** A statistic is "New" for this long after it was added, and only while it is the latest. */
export const NEW_FOR_DAYS = 30;

export interface CategoryCount {
  readonly category: Category;
  readonly count: number;
}

/** The categories that have at least one statistic, in the fixed order, with their counts. */
export function populatedCategories(stats: readonly Statistic[]): CategoryCount[] {
  return CATEGORIES.map((category) => ({
    category,
    count: stats.filter((stat) => stat.category === category.id).length,
  })).filter((entry) => entry.count > 0);
}

/** Whether the gallery shows its filter and search. */
export function galleryHasTools(stats: readonly Statistic[]): boolean {
  return stats.length >= GALLERY_TOOLS_FROM;
}

/** Lower-case, without accents: "Économie" matches "economie". */
export function foldText(text: string): string {
  return text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
}

function haystack(stat: Statistic): string {
  return foldText(
    [stat.title, stat.question, stat.hook, categoryById(stat.category)?.label ?? '', ...stat.tags, ...stat.sources.map((s) => s.shortName)].join(' '),
  );
}

/** Statistics that match every word of the query (in title, question, hook, tags, category or source), newest first. */
export function searchStatistics(stats: readonly Statistic[], query: string): Statistic[] {
  const words = foldText(query).split(/\s+/).filter(Boolean);
  const sorted = newestFirst(stats);
  if (words.length === 0) return sorted;
  return sorted.filter((stat) => {
    const text = haystack(stat);
    return words.every((word) => text.includes(word));
  });
}

export interface GalleryFilter {
  /** A category id, or null for all. An unknown id counts as all. */
  readonly category: string | null;
  /** What was typed into the search field. */
  readonly query: string;
}

export interface GallerySection {
  /** The category that heads the section, or null for a list without a heading. */
  readonly category: Category | null;
  readonly stats: readonly Statistic[];
}

/**
 * What the gallery shows. Few statistics, or any search: one list, newest first. Many
 * statistics and no search: one section per category in the fixed order (all of them, or
 * only the chosen one).
 */
export function gallerySections(stats: readonly Statistic[], filter: GalleryFilter): GallerySection[] {
  const chosen = categoryById(filter.category);
  const inCategory = chosen ? stats.filter((stat) => stat.category === chosen.id) : stats;
  const matches = searchStatistics(inCategory, filter.query);
  if (matches.length === 0) return [];
  const searching = foldText(filter.query) !== '';
  if (chosen && !searching) return [{ category: chosen, stats: matches }];
  if (!galleryHasTools(stats) || searching) return [{ category: null, stats: matches }];
  return populatedCategories(matches).map(({ category }) => ({
    category,
    stats: matches.filter((stat) => stat.category === category.id),
  }));
}

function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

/** The statistic that is marked "New": the latest one, while it is fresh. `today` is `YYYY-MM-DD`. */
export function newStatistic(stats: readonly Statistic[], today: string): Statistic | null {
  const latest = newestFirst(stats)[0];
  if (!latest) return null;
  const age = daysBetween(latest.added, today);
  return age >= 0 && age <= NEW_FOR_DAYS ? latest : null;
}

/** The statistics before and after one, in gallery order (newest first), wrapping around. */
export function adjacentStatistics(stats: readonly Statistic[], id: string): { readonly previous: Statistic; readonly next: Statistic } | null {
  const ordered = newestFirst(stats);
  const at = ordered.findIndex((stat) => stat.id === id);
  if (at < 0 || ordered.length < 2) return null;
  return {
    previous: ordered[(at - 1 + ordered.length) % ordered.length]!,
    next: ordered[(at + 1) % ordered.length]!,
  };
}
