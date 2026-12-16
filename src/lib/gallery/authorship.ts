/**
 * Who made a gallery item: Jason alone, or Jason with other people. Derived
 * from the item's `collaborators` (GitHub logins), never stored as a flag, so
 * the two cannot disagree.
 *
 * Deliberately worded apart from the games page's Players row ("solo",
 * "multiplayer"), which is about who plays. This is about who built it, so
 * neither label reuses "solo".
 */
import type { TagCount } from './tag-filter.js';
import type { Facet } from './facets.js';

export const MADE_ALONE = 'made alone';
export const MADE_WITH_OTHERS = 'made with others';

export type Authorship = typeof MADE_ALONE | typeof MADE_WITH_OTHERS;

export interface Credited {
	/** GitHub logins of the other people who built it; absent or empty for solo work. */
	collaborators?: string[];
}

export function authorshipOf(item: Credited): Authorship {
	return item.collaborators && item.collaborators.length > 0 ? MADE_WITH_OTHERS : MADE_ALONE;
}

/**
 * Chip counts for the authorship filter row, or null when the row would be
 * pointless: it only appears once a page holds at least one item of each
 * kind, so it turns up by itself the day the first collaborative (or first
 * solo) entry lands.
 */
export function authorshipCounts(items: Credited[]): TagCount[] | null {
	let alone = 0;
	for (const item of items) if (authorshipOf(item) === MADE_ALONE) alone++;
	const withOthers = items.length - alone;
	if (alone === 0 || withOthers === 0) return null;
	return [
		{ tag: MADE_ALONE, count: alone },
		{ tag: MADE_WITH_OTHERS, count: withOthers }
	];
}

/**
 * The "Made" filter row for a page's items, or null while the page holds
 * only one kind (see authorshipCounts).
 */
export function authorshipFacet<T extends Credited>(items: T[]): Facet<T> | null {
	if (!authorshipCounts(items)) return null;
	return {
		param: 'made',
		label: 'Made',
		values: (item) => [authorshipOf(item)],
		order: [MADE_ALONE, MADE_WITH_OTHERS]
	};
}

/** Items whose authorship is in the active set; an empty set keeps everything. */
export function filterByAuthorship<T extends Credited>(items: T[], active: Set<string>): T[] {
	if (active.size === 0) return items;
	return items.filter((item) => active.has(authorshipOf(item)));
}

/** Profile URL for a GitHub login. */
export function githubProfileUrl(login: string): string {
	return `https://github.com/${login}`;
}
