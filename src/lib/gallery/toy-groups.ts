/**
 * How the toybox sorts its toys into groups: by sticker, by the work
 * they took, or by genre, subject, period or prompt. /gallery/toybox shows one grouping at a
 * time as picture tiles, and each tile opens /gallery/toybox/all with the
 * filter that selects its toys.
 *
 * A group is only ever one filter value, so a tile's count and the list
 * it opens cannot disagree. A toy sits in every group it answers to, which is
 * why the counts in one grouping can add up to more than the whole box.
 */
import { encodeTagSet, decodeTagSet } from '$lib/url-state.js';
import type { FilterRowSpec } from './tag-filter.js';
import {
	LIVE_THEMES,
	NO_DATE,
	TOY_GENRES,
	TOY_ITERATIONS,
	TOY_PROMPTS,
	TOY_WHENS,
	promptLabel,
	UNJUDGED,
	type Toy,
	type ToyIterations,
	type ToyQuality
} from '$lib/data/toybox.js';

export type ToyGrouping = 'sticker' | 'iterations' | 'genre' | 'subject' | 'when' | 'prompt';

export const DEFAULT_GROUPING: ToyGrouping = 'sticker';

/** The switch's choices, in order. */
export const toyGroupings: ReadonlyArray<{ by: ToyGrouping; label: string }> = [
	{ by: 'sticker', label: 'Stickers' },
	{ by: 'iterations', label: 'Iterations' },
	{ by: 'genre', label: 'Genre' },
	{ by: 'subject', label: 'Subject' },
	{ by: 'when', label: 'Period' },
	{ by: 'prompt', label: 'Prompt' }
];

/** The filter row (URL param) each grouping selects on. Stickers keep the param they had when there was only one. */
const groupingParams: Record<ToyGrouping, string> = {
	sticker: 'banger',
	iterations: 'iterations',
	genre: 'genres',
	subject: 'subjects',
	when: 'when',
	prompt: 'prompt'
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
	{
		label: 'History & Myth',
		themes: [
			'Historiography',
			'Mythology',
			'Religion',
			'Law',
			'War',
			'Economics',
			'Anthropology',
			'Crime',
			'Folklore',
			'Collapse',
			'Politics',
			'Family'
		]
	},
	{
		label: 'Words & Writing',
		themes: ['Linguistics', 'Scripts & Print', 'Literature', 'Poetry', 'Prose Fiction', 'Signals']
	},
	{
		label: 'Stage, Sound & Technology',
		themes: ['Theatre', 'Music', 'Art', 'Architecture', 'Colour', 'Technology', 'Engineering']
	},
	{
		label: 'Numbers, Games & Sorting',
		themes: ['Maths', 'Tabletop Games', 'Classification', 'Cryptography']
	},
	{
		label: 'Nature, Time & Minds',
		themes: [
			'Nature',
			'Time',
			'Psychology',
			'Landscape',
			'Animals',
			'Seafaring',
			'Stars & Space',
			'Decay'
		]
	}
];

/** The subjects as pages show them, without themes that are still latent. */
export const LIVE_SUBJECTS: typeof TOY_SUBJECTS = TOY_SUBJECTS.map(({ label, themes }) => ({
	label,
	themes: themes.filter((theme) => LIVE_THEMES.includes(theme))
})).filter(({ themes }) => themes.length > 0);

interface GroupSpec {
	by: ToyGrouping;
	label: string;
	pitch?: string;
	/** The filter value that selects this group. */
	value: string;
}

export interface ToyGroup extends GroupSpec {
	/** The group's toys, in the order they were given. */
	toys: Toy[];
}

const qualityTiles: ReadonlyArray<{ value: ToyQuality; label?: string; pitch: string }> = [
	{
		value: 'Certified Banger',
		label: 'Certified Bangers',
		pitch: 'Good enough to play even without caring about the underlying experiment'
	},
	{ value: 'Respectable', pitch: 'Worth your time, just short of a banger' },
	{ value: 'Not Bad For Slop', pitch: 'It works, and nobody is writing home about it' },
	{ value: 'Damp Squib', label: 'Damp Squibs', pitch: 'Promising idea, disappointing fizz' },
	{
		value: 'Proper Stinker',
		label: 'Proper Stinkers',
		pitch: 'Unsuccessful as toys, but often pivotal for refining the toybox prompt'
	}
];

const stickerGroups: GroupSpec[] = qualityTiles.map(({ value, label = value, pitch }) => ({
	by: 'sticker',
	label,
	pitch,
	value
}));

/** What each verdict means, in the tiles' words. */
export const QUALITY_PITCHES = Object.fromEntries(
	qualityTiles.map(({ value, pitch }) => [value, pitch])
) as Readonly<Record<ToyQuality, string>>;

/** What each level of work means, in the words the cards and tiles share. */
export const ITERATION_PITCHES: Readonly<Record<ToyIterations, string>> = {
	'One Shot': 'Very little tweaking from me, if any',
	'Minor Tweaks': 'A few rounds of minor polishing',
	'Moderate Meddling': 'A bit of prompting back and forth after the initial result',
	"Director's Cut": 'Large amounts of human-led iteration after the initial result'
};

const iterationGroups: GroupSpec[] = TOY_ITERATIONS.map((value) => ({
	by: 'iterations',
	label: value,
	pitch: ITERATION_PITCHES[value],
	value
}));

/** A group per value, labelled with the value itself. */
function valueGroups(by: ToyGrouping, values: readonly string[]): GroupSpec[] {
	return values.map((value) => ({ by, label: value, value }));
}

const subjectGroups: GroupSpec[] = LIVE_SUBJECTS.map(({ label, themes }) => ({
	by: 'subject',
	label,
	pitch: themes.join(', '),
	value: label
}));

/** One subject's topic: a theme, and how many of the subject's toys carry it. */
export interface ToyTopic {
	label: string;
	count: number;
	query: string;
}

/** A subject group's themes that have toys, fullest first; empty for any other group. */
export function groupTopics(group: Pick<ToyGroup, 'by' | 'label' | 'toys'>): ToyTopic[] {
	if (group.by !== 'subject') return [];
	const themes = TOY_SUBJECTS.find(({ label }) => label === group.label)?.themes ?? [];
	return themes
		.map((theme) => ({
			label: theme,
			count: group.toys.filter((toy) => toy.themes.includes(theme)).length,
			query: `?${new URLSearchParams({ themes: encodeTagSet(new Set([theme])) ?? '' })}`
		}))
		.filter(({ count }) => count > 0)
		.sort((a, b) => b.count - a.count);
}

const specs: Record<ToyGrouping, GroupSpec[]> = {
	sticker: stickerGroups,
	iterations: iterationGroups,
	genre: valueGroups('genre', TOY_GENRES),
	subject: subjectGroups,
	when: valueGroups('when', TOY_WHENS),
	prompt: TOY_PROMPTS.map((prompt) => ({
		by: 'prompt',
		label: promptLabel(prompt),
		pitch: prompt.changes,
		value: `v${prompt.version}`
	}))
};

/** The values a toy carries for a grouping's filter row. */
export function toyValues(toy: Toy, by: ToyGrouping): string[] {
	switch (by) {
		case 'sticker':
			return [toy.quality];
		case 'iterations':
			return [toy.iterations];
		case 'genre':
			return toy.genres;
		case 'subject':
			return TOY_SUBJECTS.filter(({ themes }) =>
				themes.some((theme) => toy.themes.includes(theme))
			).map(({ label }) => label);
		case 'when':
			return toy.when;
		case 'prompt':
			return [`v${toy.prompt}`];
	}
}

/**
 * One grouping's groups, leaving out any with no toys. Genres run fullest
 * first; the rest keep their list's order (oldest first for when and prompt).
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

/** What a tile shows: the toys to picture, or none when earlier tiles have pictured them all. */
export type TileCovers = Toy[];

/**
 * The pictures for each tile, so that neighbours don't repeat one. Tiles pick
 * in order, taking toys nobody has pictured yet. A collage is always four,
 * topped up with repeats; a smaller group gets one picture. A tile with
 * nothing new to show gets none and names its toys instead.
 */
export function tileCovers(groups: ToyGroup[]): Map<ToyGroup, TileCovers> {
	const used = new Set<string>();
	return new Map(
		groups.map((group) => {
			const pictured = group.toys.filter((toy) => toy.imageAlt);
			const fresh = pictured.filter((toy) => !used.has(toy.slug));
			if (fresh.length === 0) return [group, []];
			const repeats = pictured.filter((toy) => used.has(toy.slug));
			const covers = pictured.length >= 4 ? [...fresh, ...repeats].slice(0, 4) : fresh.slice(0, 1);
			for (const toy of covers) used.add(toy.slug);
			return [group, covers];
		})
	);
}

/** The query string that filters the list page down to a group. */
export function groupQuery(group: Pick<ToyGroup, 'by' | 'value'>): string {
	const query = new URLSearchParams();
	query.set(groupingParams[group.by], encodeTagSet(new Set([group.value])) ?? '');
	return `?${query}`;
}

/**
 * Where sticker filter values from before 2 Jan 2027 went, lowercase. Stickers
 * then mixed the verdict with the work behind it, so some now filter another
 * row as well or instead.
 */
const retiredStickers: Readonly<
	Record<string, { quality?: ToyQuality; iterations?: ToyIterations }>
> = {
	'no sticker': { quality: UNJUDGED.quality },
	'fine i guess?': { quality: UNJUDGED.quality },
	'one-shot banger': { quality: 'Certified Banger', iterations: 'One Shot' },
	"director's cut": { iterations: "Director's Cut" }
};

/**
 * An old link's query rewritten for today's stickers, or undefined when there
 * is nothing to rewrite. The page replaces the URL with it, so the filter rows
 * only ever see values they have chips for.
 */
export function modernToyQuery(params: URLSearchParams): URLSearchParams | undefined {
	const stickers = [...decodeTagSet(params.get(groupingParams.sticker))];
	if (!stickers.some((value) => value.toLowerCase() in retiredStickers)) return undefined;
	const qualities = new Set<string>();
	const iterations = decodeTagSet(params.get(groupingParams.iterations));
	for (const value of stickers) {
		const moved = retiredStickers[value.toLowerCase()] ?? { quality: value };
		if (moved.quality) qualities.add(moved.quality);
		if (moved.iterations) iterations.add(moved.iterations);
	}
	const query = new URLSearchParams(params);
	for (const [param, values] of [
		[groupingParams.sticker, qualities],
		[groupingParams.iterations, iterations]
	] as const) {
		const encoded = encodeTagSet(values);
		if (encoded) query.set(param, encoded);
		else query.delete(param);
	}
	return query;
}

/** A `?by=` value as a grouping, or the default when it is missing or unknown. */
export function parseGrouping(raw: string | null): ToyGrouping {
	return toyGroupings.find(({ by }) => by === raw)?.by ?? DEFAULT_GROUPING;
}

/**
 * The group a filtered URL shows, when its filters are exactly one group's.
 * Anything added or taken away is the reader's own filter, not a group. A lone
 * theme counts as part of the subject grouping, whose tiles link to it.
 */
export function groupForFilters(
	params: URLSearchParams
): Pick<ToyGroup, 'by' | 'label' | 'pitch'> | undefined {
	const active = toyFilterParams.filter((param) => decodeTagSet(params.get(param)).size > 0);
	if (active.length !== 1) return undefined;
	const selected = [...decodeTagSet(params.get(active[0]))];
	if (selected.length !== 1) return undefined;
	const theme = LIVE_THEMES.find((name) => name.toLowerCase() === selected[0].toLowerCase());
	if (active[0] === 'themes') return theme ? { by: 'subject', label: theme } : undefined;
	return Object.values(specs)
		.flat()
		.find(
			({ by, value }) =>
				groupingParams[by] === active[0] && value.toLowerCase() === selected[0].toLowerCase()
		);
}

/** More filters than this and the heading stops listing them. */
const HEADING_MAX = 3;

/**
 * The list page's heading for the reader's own filters: "Maths", or "Design +
 * Maths". A subject goes unsaid once one of its themes is picked, since the
 * theme already says it. Undefined with nothing picked, or too much to list.
 */
export function filterHeading(
	rows: ReadonlyArray<Pick<FilterRowSpec, 'param' | 'active'>>
): string | undefined {
	const themes = rows.find(({ param }) => param === 'themes')?.active ?? new Set<string>();
	const implied = new Set(
		TOY_SUBJECTS.filter((subject) => subject.themes.some((theme) => themes.has(theme))).map(
			({ label }) => label
		)
	);
	const picked = rows.flatMap(({ param, active }) =>
		[...active].filter((value) => param !== groupingParams.subject || !implied.has(value))
	);
	return picked.length > 0 && picked.length <= HEADING_MAX ? picked.join(' + ') : undefined;
}

/** A period laid out for the timeline. */
export interface TimelinePeriod {
	/** How many years it covers; undefined for an open start or no date at all. */
	years?: number;
	era?: 'BCE' | 'CE';
}

/**
 * Reads a period label ("500 to 1 BCE") as a length and an era. No range on
 * the list straddles the two. `thisYear` stands in for "Now".
 */
export function measurePeriod(range: string, thisYear: number): TimelinePeriod {
	if (range === NO_DATE) return {};
	const era = range.endsWith('BCE') ? 'BCE' : 'CE';
	if (range.startsWith('Before ')) return { era };
	const [start, end] = range
		.split(' to ')
		.map((year) => (year === 'Now' ? thisYear : parseInt(year, 10)));
	return { years: Math.abs(end - start), era };
}
