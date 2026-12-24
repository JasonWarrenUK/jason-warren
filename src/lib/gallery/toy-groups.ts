/**
 * How the toybox sorts its toys into groups: by sticker, genre,
 * subject, or when or where it is set. /gallery/toybox shows one grouping at a
 * time as picture tiles, and each tile opens /gallery/toybox/all with the
 * filter that selects its toys.
 *
 * A group is only ever one filter value, so a tile's count and the list
 * it opens cannot disagree. A toy sits in every group it answers to, which is
 * why the counts in one grouping can add up to more than the whole box.
 */
import { encodeTagSet, decodeTagSet } from '$lib/url-state.js';
import {
	BANGER_LABEL,
	REWORKED_LABEL,
	STINKER_LABEL,
	TOY_GENRES,
	TOY_PLACES,
	TOY_WHENS,
	UNSTICKERED_LABEL,
	toyStickers,
	type Toy
} from '$lib/data/toybox.js';

export type ToyGrouping = 'sticker' | 'genre' | 'subject' | 'when' | 'where';

export const DEFAULT_GROUPING: ToyGrouping = 'sticker';

/** The switch's choices, in order. */
export const toyGroupings: ReadonlyArray<{ by: ToyGrouping; label: string }> = [
	{ by: 'sticker', label: 'Sticker' },
	{ by: 'genre', label: 'Genre' },
	{ by: 'subject', label: 'Subject' },
	{ by: 'when', label: 'When' },
	{ by: 'where', label: 'Where' }
];

/** The filter row (URL param) each grouping selects on. */
const groupingParams: Record<ToyGrouping, string> = {
	sticker: 'banger',
	genre: 'genres',
	subject: 'subjects',
	when: 'when',
	where: 'where'
};

/** Every filter row on the list page. Themes are a filter only, not a grouping. */
export const toyFilterParams: readonly string[] = [...Object.values(groupingParams), 'themes'];

/**
 * Broad subjects, each covering some of the closed theme list. There are too
 * many themes for a tile each and several have one toy. The tests insist every
 * theme belongs to exactly one subject, so a new theme needs a home here. The
 * list page also uses them as headings over its theme chips.
 */
export const TOY_SUBJECTS: ReadonlyArray<{ label: string; themes: readonly string[] }> = [
	{ label: 'History & Myth', themes: ['Historiography', 'Mythology', 'Religion', 'Law', 'War'] },
	{ label: 'Words & Writing', themes: ['Linguistics', 'Scripts & Print', 'Literature'] },
	{ label: 'Stage, Sound & Technology', themes: ['Theatre', 'Music', 'Colour', 'Technology'] },
	{
		label: 'Numbers, Games & Sorting',
		themes: ['Maths', 'Tabletop Games', 'Classification', 'Cryptography']
	},
	{ label: 'Nature, Time & Minds', themes: ['Nature', 'Time', 'Psychology'] }
];

interface GroupSpec {
	by: ToyGrouping;
	label: string;
	pitch?: string;
	/** The heading this group's tile sits under, when its grouping has them. */
	section?: string;
	/** The filter value that selects this group. */
	value: string;
}

export interface ToyGroup extends GroupSpec {
	/** The group's toys, in the order they were given. */
	toys: Toy[];
}

const stickerGroups: GroupSpec[] = [
	{
		by: 'sticker',
		label: 'Certified Bangers',
		pitch: 'The ones I’d actually make you play.',
		value: BANGER_LABEL
	},
	{
		by: 'sticker',
		label: 'Director’s Cut',
		pitch: 'The ones I couldn’t leave alone.',
		value: REWORKED_LABEL
	},
	{
		by: 'sticker',
		label: 'No Sticker',
		pitch: 'Perfectly fine.',
		value: UNSTICKERED_LABEL
	},
	{
		by: 'sticker',
		label: 'Proper Stinkers',
		pitch: 'Kept for science.',
		value: STINKER_LABEL
	}
];

/** A group per value, labelled with the value itself. */
function valueGroups(by: ToyGrouping, values: readonly string[]): GroupSpec[] {
	return values.map((value) => ({ by, label: value, value }));
}

const subjectGroups: GroupSpec[] = TOY_SUBJECTS.map(({ label, themes }) => ({
	by: 'subject',
	label,
	pitch: themes.join(', '),
	value: label
}));

const specs: Record<ToyGrouping, GroupSpec[]> = {
	sticker: stickerGroups,
	genre: valueGroups('genre', TOY_GENRES),
	subject: subjectGroups,
	when: valueGroups('when', TOY_WHENS),
	where: TOY_PLACES.flatMap(({ label, places }) =>
		valueGroups('where', places).map((group) => ({ ...group, section: label }))
	)
};

/** The values a toy carries for a grouping's filter row. */
export function toyValues(toy: Toy, by: ToyGrouping): string[] {
	switch (by) {
		case 'sticker':
			return toyStickers(toy);
		case 'genre':
			return toy.genres;
		case 'subject':
			return TOY_SUBJECTS.filter(({ themes }) =>
				themes.some((theme) => toy.themes.includes(theme))
			).map(({ label }) => label);
		case 'when':
		case 'where':
			return toy.setting[by];
	}
}

/**
 * One grouping's groups, leaving out any with no toys. Genres run fullest
 * first; the rest keep their list's order (oldest first for when).
 */
export function groupToys(toys: Toy[], by: ToyGrouping): ToyGroup[] {
	const groups = specs[by]
		.map((spec) => ({
			...spec,
			toys: toys.filter((toy) => toyValues(toy, by).includes(spec.value))
		}))
		.filter((group) => group.toys.length > 0);
	return by === 'genre' ? groups.sort((a, b) => b.toys.length - a.toys.length) : groups;
}

/** Groups split under their headings, in order. A grouping without headings is one unnamed run. */
export function sectionGroups(
	groups: ToyGroup[]
): Array<{ label: string | undefined; groups: ToyGroup[] }> {
	const labels = [...new Set(groups.map(({ section }) => section))];
	return labels.map((label) => ({
		label,
		groups: groups.filter(({ section }) => section === label)
	}));
}

/** The query string that filters the list page down to a group. */
export function groupQuery(group: Pick<ToyGroup, 'by' | 'value'>): string {
	const query = new URLSearchParams();
	query.set(groupingParams[group.by], encodeTagSet(new Set([group.value])) ?? '');
	return `?${query}`;
}

/** A `?by=` value as a grouping, or the default when it is missing or unknown. */
export function parseGrouping(raw: string | null): ToyGrouping {
	return toyGroupings.find(({ by }) => by === raw)?.by ?? DEFAULT_GROUPING;
}

/**
 * The group a filtered URL shows, when its filters are exactly one group's.
 * Anything added or taken away is the reader's own filter, not a group.
 */
export function groupForFilters(
	params: URLSearchParams
): Pick<ToyGroup, 'by' | 'label' | 'pitch'> | undefined {
	const active = toyFilterParams.filter((param) => decodeTagSet(params.get(param)).size > 0);
	if (active.length !== 1) return undefined;
	const selected = [...decodeTagSet(params.get(active[0]))];
	if (selected.length !== 1) return undefined;
	return Object.values(specs)
		.flat()
		.find(
			({ by, value }) =>
				groupingParams[by] === active[0] && value.toLowerCase() === selected[0].toLowerCase()
		);
}
