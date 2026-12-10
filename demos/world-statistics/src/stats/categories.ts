/**
 * The categories of the atlas. Every statistic is in exactly one.
 *
 * This list is the one place they are defined: the order here is the order of the
 * gallery's filters and sections, and the labels and descriptions are used as they are.
 * To rename, reword, reorder or add a category, edit this list only (keep an `id` once
 * statistics use it: it is in shared links as `?category=<id>`).
 */
export const CATEGORIES = [
  { id: 'health', label: 'Health', description: 'How long and how well people live.' },
  { id: 'people', label: 'People', description: 'Population, age, births and migration.' },
  { id: 'language-culture', label: 'Language & Culture', description: 'What people speak, write and share.' },
  { id: 'economy', label: 'Economy', description: 'Income, work, prices and trade.' },
  { id: 'environment-energy', label: 'Environment & Energy', description: 'Land, climate, emissions and power.' },
  { id: 'technology', label: 'Technology', description: 'Connections, devices and what they are used for.' },
  { id: 'education', label: 'Education', description: 'Schooling, literacy and research.' },
  { id: 'society', label: 'Society', description: 'How people live together and are governed.' },
] as const satisfies readonly Category[];

export interface Category {
  /** The URL slug. */
  readonly id: string;
  readonly label: string;
  /** One line, shown where the category heads a group. */
  readonly description: string;
}

export type CategoryId = (typeof CATEGORIES)[number]['id'];

export function categoryById(id: string | null | undefined): Category | undefined {
  return CATEGORIES.find((category) => category.id === id);
}

/** The label of a category id; the id itself when it is unknown (validation reports that). */
export function categoryLabel(id: string): string {
  return categoryById(id)?.label ?? id;
}
