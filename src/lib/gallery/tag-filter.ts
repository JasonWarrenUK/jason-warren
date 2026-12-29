/**
 * Tag filtering for gallery listings (toybox, games). Framework-free so the
 * same rules hold on every gallery page and can be unit-tested directly.
 *
 * The filter helpers here match ANY active tag, like the /projects filter. The
 * gallery rooms don't use them: their panel matches every one (facets.ts).
 */

export interface Tagged {
	tags: string[];
}

export interface TagCount {
	tag: string;
	count: number;
}

/** Every tag in use, most common first, ties broken alphabetically. */
export function countTags(items: Tagged[]): TagCount[] {
	const counts = new Map<string, number>();
	for (const item of items) {
		for (const tag of item.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
	}
	return [...counts]
		.map(([tag, count]) => ({ tag, count }))
		.sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

/** Items carrying at least one active tag, in their original order. */
export function filterByTags<T extends Tagged>(items: T[], active: Set<string>): T[] {
	if (active.size === 0) return items;
	return items.filter((item) => item.tags.some((tag) => active.has(tag)));
}

/** A heading inside a filter row and the chips that belong under it. */
export interface FilterRowSection {
	label: string;
	tags: readonly string[];
}

/** One row of a gallery page's filter panel (see FilterPanel.svelte). */
export interface FilterRowSpec {
	/** URL search param that holds this row's selection, e.g. "genres". */
	param: string;
	/** Visible row name, e.g. "Genre". */
	label: string;
	/** Every value in the row, with how many items adding it would show. */
	counts: TagCount[];
	/** The selection, limited to values some item carries. */
	active: Set<string>;
	/** Values in the URL that no item carries; the panel drops them. */
	unknown: string[];
	/** Headings to sort the chips under; without them the row is one run of chips. */
	sections?: FilterRowSection[];
	/** The param of the broader row its sections belong under (see Facet.within). */
	within?: string;
}

/** Counts for any string-list field, e.g. a toy's genres, via countTags. */
export function countField<T>(items: T[], pick: (item: T) => string[]): TagCount[] {
	return countTags(items.map((item) => ({ tags: pick(item) })));
}

/** Items with at least one picked value in the active set; empty keeps all. */
export function filterByField<T>(
	items: T[],
	pick: (item: T) => string[],
	active: Set<string>
): T[] {
	if (active.size === 0) return items;
	return items.filter((item) => pick(item).some((value) => active.has(value)));
}
