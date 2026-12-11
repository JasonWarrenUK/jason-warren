/**
 * Faceted filtering for gallery room pages (games, toybox, experiments).
 * Framework-free so the rules can be unit-tested and hold on every page.
 *
 * Each facet is one filter row with its own URL param. Within a row an item
 * matches ANY selected value; across rows it must match every row that has a
 * selection.
 *
 * Counts answer "how many would I see if I added this chip?": a chip's count
 * is the items carrying that value which also pass every OTHER row's
 * selection. Its own row is left out, so picking one chip in a row never
 * shrinks its siblings (they are ORed, so adding one can only add items).
 * A chip that would add nothing has a count of 0 and is shown disabled
 * rather than hidden, so the row keeps its shape as you click.
 *
 * Values in the URL that no item carries (a stale or mistyped link) are
 * dropped from the selection and reported as `unknown`, so the panel can
 * rewrite the URL and never count a selection it cannot show.
 */
import { countField, type FilterRowSpec, type TagCount } from './tag-filter.js';

export interface Facet<T> {
	/** URL search param holding this row's selection, e.g. "genres". */
	param: string;
	/** Visible row name, e.g. "Genre". */
	label: string;
	/** The values an item carries for this row. */
	values: (item: T) => string[];
	/** Fixed chip order. Without it, most common first (over every item). */
	order?: string[];
}

export interface FacetResult<T> {
	rows: FilterRowSpec[];
	/** Items passing every row, in their original order. */
	visible: T[];
}

function passes<T>(item: T, facet: Facet<T>, active: Set<string>): boolean {
	return active.size === 0 || facet.values(item).some((value) => active.has(value));
}

/**
 * Resolve every row against the items and the raw URL selection.
 * `selected` maps a facet's param to the values in the URL.
 */
export function applyFacets<T>(
	items: T[],
	facets: Facet<T>[],
	selected: (param: string) => Set<string>
): FacetResult<T> {
	const resolved = facets.map((facet) => {
		const everyValue: string[] =
			facet.order ?? countField(items, facet.values).map(({ tag }) => tag);
		const known = new Set(everyValue);
		const raw = selected(facet.param);
		const active = new Set([...raw].filter((value) => known.has(value)));
		const unknown = [...raw].filter((value) => !known.has(value));
		return { facet, everyValue, active, unknown };
	});

	const visible = items.filter((item) =>
		resolved.every(({ facet, active }) => passes(item, facet, active))
	);

	const rows: FilterRowSpec[] = resolved.map(({ facet, everyValue, active, unknown }) => {
		const others = resolved.filter((other) => other.facet !== facet);
		const pool = items.filter((item) =>
			others.every((other) => passes(item, other.facet, other.active))
		);
		const counts: TagCount[] = everyValue.map((tag) => ({
			tag,
			count: pool.filter((item) => facet.values(item).includes(tag)).length
		}));
		return { param: facet.param, label: facet.label, counts, active, unknown };
	});

	return { rows, visible };
}
