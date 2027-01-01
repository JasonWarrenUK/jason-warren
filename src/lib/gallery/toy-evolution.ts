/**
 * The numbers behind the toybox's evolution chart: every toy in the order it
 * was built, laid out against the prompt version that built it. Everything
 * here counts from toybox.json, so a new toy moves the chart and its captions
 * by itself. What no prompt asked for is in toy-habits.ts, and what a build
 * could look up about the last toy is in toy-repeats.ts.
 */
import {
	NO_DATE,
	TOY_ITERATIONS,
	TOY_PROMPTS,
	TOY_QUALITIES,
	type Toy,
	type ToyIterations,
	type ToyQuality
} from '$lib/data/toybox.js';
import {
	inWords,
	isBanger,
	isWorked,
	type FindingBar,
	type FindingGroup,
	type Share
} from './toy-findings.js';
import { ITERATION_PITCHES, QUALITY_PITCHES, TOY_SUBJECTS, groupToys } from './toy-groups.js';
import { isBookish, promptedHabits } from './toy-habits.js';

export type EvolutionView = 'quality' | 'iterations' | 'genre' | 'theme' | 'when';

/** Each view answers a question, so it can't be mistaken for the page's own switch. */
export const evolutionViews: ReadonlyArray<{ id: EvolutionView; label: string }> = [
	{ id: 'quality', label: 'Are They Any Good?' },
	{ id: 'iterations', label: 'How Much Work Were They?' },
	{ id: 'genre', label: 'What Do You Do?' },
	{ id: 'theme', label: 'What Are They About?' },
	{ id: 'when', label: 'When Are They Set?' }
];

/** One of Jason's two judgements on a toy: a sticker, or how much work it took. */
export interface Level {
	label: ToyQuality | ToyIterations;
	means: string;
	/** What to draw it as. */
	as: { quality: ToyQuality } | { iterations: ToyIterations };
	/** Its colour on a graph. */
	tone: string;
	/** What is legible on that colour. */
	ink: string;
}

const QUALITY_INKS: Record<ToyQuality, string> = {
	'Certified Banger': 'var(--gallery-on-sky)',
	Respectable: 'var(--gallery-on-leaf)',
	'Not Bad For Slop': 'var(--gallery-on-sun)',
	'Damp Squib': 'var(--gallery-on-blaze)',
	'Proper Stinker': 'var(--gallery-on-siren)'
};

const QUALITY_TONES: Record<ToyQuality, string> = {
	'Certified Banger': 'var(--gallery-sky)',
	Respectable: 'var(--gallery-leaf)',
	'Not Bad For Slop': 'var(--gallery-sun)',
	'Damp Squib': 'var(--gallery-blaze)',
	'Proper Stinker': 'var(--gallery-siren)'
};

/** Every sticker, best first. */
export const QUALITY_LEVELS: readonly Level[] = TOY_QUALITIES.map((quality) => ({
	label: quality,
	means: QUALITY_PITCHES[quality],
	as: { quality },
	tone: QUALITY_TONES[quality],
	ink: QUALITY_INKS[quality]
}));

/** Every amount of work, least first, in one colour that deepens. */
export const ITERATION_LEVELS: readonly Level[] = TOY_ITERATIONS.map((iterations, index) => ({
	label: iterations,
	means: ITERATION_PITCHES[iterations],
	as: { iterations },
	tone: `color-mix(in oklab, var(--gallery-sticker-3) ${10 + index * 27}%, var(--gallery-print))`,
	ink: 'var(--gallery-on-sun)'
}));

/** One row of the chart. */
export interface Lane {
	label: string;
	/** The narrower rows this one opens into. A toy in two of them counts once here. */
	parts?: Lane[];
	/** The judgement this row is for, and what it means. */
	level?: Level;
	/** Positions (0 is the first toy ever) of the toys in this row. */
	at: number[];
}

/** A run of consecutive toys built from one version. */
export interface VersionBand {
	version: number;
	title?: string;
	changes: string;
	start: number;
	count: number;
}

export function versionBands(toys: readonly Toy[]): VersionBand[] {
	return TOY_PROMPTS.map(({ version, title, changes }) => ({
		version,
		title,
		changes,
		start: toys.findIndex((toy) => toy.prompt === version),
		count: toys.filter((toy) => toy.prompt === version).length
	})).filter(({ count }) => count > 0);
}

/**
 * The toybox's periods gathered into longer spans. Years only, as the periods
 * are, and every edge is one of theirs: 600 CE the end of Roman rule in the
 * west and its migrations, 1050 the end of the Viking Age, 1500 the Atlantic
 * voyages and print, 1760 industry, 1914 the first world war, 1991 the web.
 */
export const PERIOD_SPANS: ReadonlyArray<{ label: string; ranges: readonly string[] }> = [
	{
		label: 'Before 1 CE',
		ranges: [
			'Before 3300 BCE',
			'3300 to 1250 BCE',
			'1250 to 1150 BCE',
			'1150 to 500 BCE',
			'500 to 1 BCE'
		]
	},
	{ label: '1 to 600 CE', ranges: ['1 to 400 CE', '400 to 600 CE'] },
	{ label: '600 to 1050 CE', ranges: ['600 to 800 CE', '800 to 1050 CE'] },
	{ label: '1050 to 1500', ranges: ['1050 to 1200', '1200 to 1350', '1350 to 1500'] },
	{ label: '1500 to 1760', ranges: ['1500 to 1650', '1650 to 1760'] },
	{ label: '1760 to 1914', ranges: ['1760 to 1840', '1840 to 1914'] },
	{ label: '1914 to 1991', ranges: ['1914 to 1945', '1945 to 1970', '1970 to 1991'] },
	{ label: '1991 to Now', ranges: ['1991 to 2007', '2007 to Now'] },
	{ label: NO_DATE, ranges: [NO_DATE] }
];

/** One row per value that any toy has. */
function lanesOf(
	toys: readonly Toy[],
	values: readonly string[],
	valuesOf: (toy: Toy) => readonly string[]
): Lane[] {
	return values
		.map((label) => ({ label, at: positions(toys, (toy) => valuesOf(toy).includes(label)) }))
		.filter(({ at }) => at.length > 0);
}

/** A row holding every toy in any of its parts, which it can open into. */
function broadLane(toys: readonly Toy[], label: string, parts: Lane[]): Lane {
	const inside = new Set(parts.flatMap(({ at }) => at));
	const at = [...toys.keys()].filter((position) => inside.has(position));
	return parts.every((part) => part.label === label) ? { label, at } : { label, at, parts };
}

/** Every row, with each broad one followed by its parts. */
export function everyLane(lanes: readonly Lane[]): Lane[] {
	return lanes.flatMap((lane) => [lane, ...(lane.parts ?? [])]);
}

export function lanesFor(toys: Toy[], view: EvolutionView): Lane[] {
	if (view === 'theme') {
		return TOY_SUBJECTS.map(({ label, themes }) =>
			broadLane(
				toys,
				label,
				// In the order they turned up, so the arrivals step down the chart.
				lanesOf(toys, themes, (toy) => toy.themes).sort((a, b) => a.at[0] - b.at[0])
			)
		).filter(({ at }) => at.length > 0);
	}
	if (view === 'when') {
		return PERIOD_SPANS.map(({ label, ranges }) =>
			broadLane(
				toys,
				label,
				lanesOf(toys, ranges, (toy) => toy.when)
			)
		).filter(({ at }) => at.length > 0);
	}
	if (view === 'quality' || view === 'iterations') {
		const levels = view === 'quality' ? QUALITY_LEVELS : ITERATION_LEVELS;
		return levels
			.map((level) => ({
				label: level.label,
				level,
				at: positions(toys, (toy) => toy[view] === level.label)
			}))
			.filter(({ at }) => at.length > 0);
	}
	return groupToys(toys, view)
		.map((group) => ({
			label: group.label,
			at: positions(toys, (toy) => group.toys.includes(toy))
		}))
		.sort((a, b) => a.at[0] - b.at[0]);
}

/** A row's toys, split by the version that built them, one entry per band. */
export function cellsFor({ at }: Lane, bands: readonly VersionBand[]): number[][] {
	return bands.map(({ start, count }) =>
		at.filter((position) => position >= start && position < start + count)
	);
}

function positions(toys: readonly Toy[], test: (toy: Toy) => boolean): number[] {
	return toys.flatMap((toy, index) => (test(toy) ? [index] : []));
}

/** How many lines a graph can carry and still be read, where rows have no colour of their own. */
export const MOST_LINES = 3;

/** The rows a line graph opens with: every judgement, or the most common few of anything else. */
export function openingLines(lanes: readonly Lane[]): string[] {
	if (lanes.every(({ level }) => level)) return lanes.map(({ label }) => label);
	return lanes
		.toSorted((a, b) => b.at.length - a.at.length)
		.slice(0, MOST_LINES)
		.map(({ label }) => label);
}

/** The top of a graph's scale: the first of a quarter, half or whole that fits every share. */
export function scaleTop(shares: readonly number[]): number {
	const most = Math.max(0, ...shares);
	return [0.25, 0.5, 1].find((top) => most <= top) ?? 1;
}

/** How many of a run of versions' toys pass a test. */
function share(
	toys: readonly Toy[],
	[from, to]: readonly [number, number],
	test: (toy: Toy) => boolean
): Share {
	const run = toys.filter(({ prompt }) => prompt >= from && prompt <= to);
	return { count: run.filter(test).length, of: run.length };
}

const LATEST = Infinity;
const isStinker = (toy: Toy): boolean => toy.quality === 'Proper Stinker';
const isDeduction = (toy: Toy): boolean => toy.genres.includes('Deduction');
const isViking = (toy: Toy): boolean => toy.when.includes('800 to 1050 CE');

/** The one thing each view shows, counted afresh each time. */
export function captionFor(toys: readonly Toy[], view: EvolutionView): string {
	switch (view) {
		case 'quality': {
			const first = share(toys, [1, 1], isBanger);
			const middle = share(toys, [2, 5], isBanger);
			const late = share(toys, [6, LATEST], isBanger);
			return `v1 fluked ${first.count} banger in ${first.of} toys. v2 to v5 made ${middle.count || 'none'} in ${middle.of}. v6 has to pitch six ideas and let a second Claude kill the weak ones, and it’s been ${late.count} in ${late.of} since. Or I’ve been in a better mood.`;
		}
		case 'iterations': {
			const first = share(toys, [1, 1], isWorked);
			const middle = share(toys, [2, 6], isWorked);
			const late = share(toys, [7, LATEST], isWorked);
			return `I had to meddle properly with ${inWords(first)} of v1’s toys and ${inWords(middle)} from v2 to v6. Since v7 it’s ${inWords(late)}.`;
		}
		case 'genre': {
			const early = share(toys, [1, 1], isDeduction);
			const later = share(toys, [2, LATEST], isDeduction);
			return `v1 couldn’t leave deduction alone: ${early.count} of its ${early.of} toys. Since then it’s ${later.count} in ${later.of}.`;
		}
		case 'theme': {
			const early = share(toys, [1, 2], isBookish);
			const later = share(toys, [3, LATEST], isBookish);
			return `v1 and v2 barely left the library: ${early.count} of their ${early.of} toys are about history or words. Both prompts said I like things “historically or linguistically grounded”. I took that out in v3, and since then it’s ${later.count} in ${later.of}.`;
		}
		case 'when': {
			const early = share(toys, [1, 1], isViking);
			const later = share(toys, [2, LATEST], isViking);
			return `v1 was stuck in the Viking Age: ${early.count} of its ${early.of} toys touch 800 to 1050 CE. Since then it’s ${later.count} in ${later.of}.`;
		}
	}
}

/** What came of each version, in Jason's voice. A new version has none until he has lived with it. */
export const VERDICTS: Readonly<Record<number, string | undefined>> = {
	1: 'Every one of them needed fixing. Three fizzled anyway.',
	2: 'Bots could win Borrowed Letters. I called it “very opaque”.',
	3: 'Azure, a Bend Or and Ten Into Four only needed a polish.',
	4: 'The briefing lasted five days.',
	5: 'Started Respectable, went steadily downhill and finished on a Proper Stinker.',
	6: 'Three bangers in a row. Two toys later, Retrograde, which was “impenetrable”.',
	7: 'Six of them needed next to nothing from me.'
};

/** Words each version spends on teaching a new player, counted from its text. */
export const TEACHING_WORDS: ReadonlyArray<{ version: number; words: number }> = [
	{ version: 1, words: 14 },
	{ version: 2, words: 68 },
	{ version: 3, words: 67 },
	{ version: 4, words: 131 },
	{ version: 5, words: 236 },
	{ version: 6, words: 215 },
	{ version: 7, words: 320 }
];

/** What each rewrite was after, against what the toys did. */
export function findingsFor(toys: readonly Toy[]): FindingGroup[] {
	const bar = (
		label: string,
		range: readonly [number, number],
		test: (toy: Toy) => boolean
	): FindingBar => {
		const found = share(toys, range, test);
		return { label, fill: found.of === 0 ? 0 : found.count / found.of, says: inWords(found) };
	};
	const mostWords = Math.max(...TEACHING_WORDS.map(({ words }) => words));
	return [
		{
			title: 'What Stuck',
			findings: [
				{
					title: 'A Second Trick',
					text: 'v6 also asks for four kinds of problem per toy. These are the toys that need two genres to describe them.',
					bars: [
						bar('v1 to v5', [1, 5], (toy) => toy.genres.length > 1),
						bar('Since v6', [6, LATEST], (toy) => toy.genres.length > 1)
					]
				},
				{
					title: 'Stinkers Earn Their Keep',
					text: 'I wrote v5 the day I called Come Round a stinker, and it still gave me Desperate, Great. I wrote v7 the day I did it to Retrograde, and it’s never made one.',
					bars: [4, 5, 6, 7].map((version) => bar(`v${version}`, [version, version], isStinker))
				},
				...promptedHabits(toys)
			]
		},
		{
			title: 'What Didn’t',
			findings: [
				{
					title: 'Explaining Itself',
					text: 'v1 spent one sentence on teaching you how to play. v6 spent 215 words on it and still gave me Retrograde.',
					bars: TEACHING_WORDS.map(({ version, words }) => ({
						label: `v${version}`,
						fill: words / mostWords,
						says: `${words} words`
					}))
				},
				{
					title: 'Extras I Never Touched',
					text: 'v3 insisted on share codes, best scores and a harder mode. v6 tells it not to bother, because I’ve never used any of them.',
					bars: []
				}
			]
		}
	];
}
