/**
 * How the toybox sorts its toys into groups: by sticker, by genre or by
 * subject. /gallery/toybox shows one grouping at a time as picture tiles, and
 * each tile opens /gallery/toybox/all with the filters that select its toys.
 *
 * A group is only ever a set of filter values, so a tile's count and the list
 * it opens cannot disagree. A toy sits in every group it answers to, which is
 * why the counts in one grouping can add up to more than the whole box.
 */
import { encodeTagSet, decodeTagSet } from '$lib/url-state.js';
import {
	BANGER_LABEL,
	REWORKED_LABEL,
	STINKER_LABEL,
	TOY_GENRES,
	UNSTICKERED_LABEL,
	toyStickers,
	type Toy
} from '$lib/data/toybox.js';

export type ToyGrouping = 'sticker' | 'genre' | 'subject';

export const DEFAULT_GROUPING: ToyGrouping = 'sticker';

/** The switch's choices, in order. */
export const toyGroupings: ReadonlyArray<{ by: ToyGrouping; label: string }> = [
	{ by: 'sticker', label: 'Sticker' },
	{ by: 'genre', label: 'Genre' },
	{ by: 'subject', label: 'Subject' }
];

/** The filter row (URL param) each grouping selects on. */
const groupingParams: Record<ToyGrouping, string> = {
	sticker: 'banger',
	genre: 'genres',
	subject: 'themes'
};

/** Every filter row on the list page. Setting is a filter only, not a grouping. */
export const toyFilterParams: readonly string[] = [...Object.values(groupingParams), 'setting'];

/**
 * Broad subjects, each covering some of the closed theme list. There are too
 * many themes for a tile each and several have one toy. The tests insist every
 * theme belongs to exactly one subject, so a new theme needs a home here.
 */
export const TOY_SUBJECTS: ReadonlyArray<{ label: string; themes: readonly string[] }> = [
	{
		label: 'History and myth',
		themes: ['history', 'historiography', 'mythology', 'religion', 'law', 'war']
	},
	{
		label: 'Words and writing',
		themes: ['linguistics', 'etymology', 'writing', 'translation', 'literature']
	},
	{ label: 'Stage, sound and craft', themes: ['theatre', 'music', 'colour', 'craft'] },
	{
		label: 'Numbers, games and sorting',
		themes: ['maths', 'games', 'classification', 'cryptography']
	},
	{ label: 'Nature, time and minds', themes: ['nature', 'time', 'psychology'] }
];

interface GroupSpec {
	by: ToyGrouping;
	label: string;
	pitch?: string;
	/** Filter values that select this group; a toy needs any one of them. */
	values: readonly string[];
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
		values: [BANGER_LABEL]
	},
	{
		by: 'sticker',
		label: 'Director’s Cut',
		pitch: 'The ones I couldn’t leave alone.',
		values: [REWORKED_LABEL]
	},
	{
		by: 'sticker',
		label: 'No sticker',
		pitch: 'Perfectly fine.',
		values: [UNSTICKERED_LABEL]
	},
	{
		by: 'sticker',
		label: 'Proper Stinkers',
		pitch: 'Kept for science.',
		values: [STINKER_LABEL]
	}
];

const genreGroups: GroupSpec[] = TOY_GENRES.map((genre) => ({
	by: 'genre',
	label: genre.charAt(0).toUpperCase() + genre.slice(1),
	values: [genre]
}));

const subjectGroups: GroupSpec[] = TOY_SUBJECTS.map(({ label, themes }) => ({
	by: 'subject',
	label,
	pitch: themes.join(', '),
	values: themes
}));

const specs: Record<ToyGrouping, GroupSpec[]> = {
	sticker: stickerGroups,
	genre: genreGroups,
	subject: subjectGroups
};

/** The values a toy carries for a grouping's filter row. */
export function toyValues(toy: Toy, by: ToyGrouping): string[] {
	if (by === 'sticker') return toyStickers(toy);
	return by === 'genre' ? toy.genres : toy.themes;
}

/**
 * One grouping's groups, leaving out any with no toys. Genres run fullest
 * first; stickers and subjects keep the order written above.
 */
export function groupToys(toys: Toy[], by: ToyGrouping): ToyGroup[] {
	const groups = specs[by]
		.map((spec) => ({
			...spec,
			toys: toys.filter((toy) => toyValues(toy, by).some((value) => spec.values.includes(value)))
		}))
		.filter((group) => group.toys.length > 0);
	return by === 'genre' ? groups.sort((a, b) => b.toys.length - a.toys.length) : groups;
}

/** The query string that filters the list page down to a group. */
export function groupQuery(group: Pick<ToyGroup, 'by' | 'values'>): string {
	const query = new URLSearchParams();
	query.set(groupingParams[group.by], encodeTagSet(new Set(group.values)) ?? '');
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
	const selected = decodeTagSet(params.get(active[0]));
	return Object.values(specs)
		.flat()
		.find(
			({ by, values }) =>
				groupingParams[by] === active[0] &&
				values.length === selected.size &&
				values.every((value) => selected.has(value))
		);
}
