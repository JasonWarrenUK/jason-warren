/**
 * The numbers behind the toybox's evolution chart: every toy in the order it
 * was built, laid out against the prompt version that built it. Everything
 * here counts from toybox.json, so a new toy moves the chart and its captions
 * by itself. Only the "could it read the last toy's labels" facts come from
 * elsewhere (toybox-awareness.json), since they are about the past state of
 * the list.
 */
import awareness from '$lib/data/toybox-awareness.json';
import { TOY_THEMES, TOY_PROMPTS, type Toy } from '$lib/data/toybox.js';
import { TOY_SUBJECTS, groupToys } from './toy-groups.js';

export type EvolutionView = 'sticker' | 'genre' | 'theme' | 'when';

/** Each view answers a question, so it can't be mistaken for the page's own switch. */
export const evolutionViews: ReadonlyArray<{ id: EvolutionView; label: string }> = [
	{ id: 'sticker', label: 'Are They Any Good?' },
	{ id: 'genre', label: 'What Do You Do?' },
	{ id: 'theme', label: 'What Are They About?' },
	{ id: 'when', label: 'When Are They Set?' }
];

export interface Sticker {
	label: string;
	means: string;
	/** A toy wearing only this, for drawing it. */
	as: Pick<Toy, 'banger' | 'oneShot' | 'stinker' | 'reworked'>;
}

/** Every sticker and its meaning, best first, with one-shots apart from other bangers. */
export const STICKERS: ReadonlyArray<Sticker & { test: (toy: Toy) => boolean }> = [
	{
		label: 'One-Shot Banger',
		means: 'great, first try',
		as: { banger: true, oneShot: true },
		test: (toy) => toy.oneShot === true
	},
	{
		label: 'Certified Banger',
		means: 'great, but not first try',
		as: { banger: true },
		test: (toy) => toy.banger === true && !toy.oneShot
	},
	{
		label: 'Director’s Cut',
		means: 'good idea, needed work',
		as: { reworked: true },
		test: (toy) => toy.reworked === true
	},
	{
		label: 'No Sticker',
		means: 'fine',
		as: {},
		test: (toy) => !toy.banger && !toy.stinker && !toy.reworked
	},
	{
		label: 'Proper Stinker',
		means: 'doesn’t really work',
		as: { stinker: true },
		test: (toy) => toy.stinker === true
	}
];

/** One row of the chart. `heading` opens a new family of rows. */
export interface Lane {
	label: string;
	heading?: string;
	/** The sticker this row is for, and what it means. */
	sticker?: Sticker;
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

export function lanesFor(toys: Toy[], view: EvolutionView): Lane[] {
	if (view === 'theme') {
		return TOY_SUBJECTS.flatMap(({ label: subject, themes }) =>
			themes
				.filter((theme) => TOY_THEMES.includes(theme))
				.map((theme) => ({
					label: theme,
					at: positions(toys, (toy) => toy.themes.includes(theme))
				}))
				.filter(({ at }) => at.length > 0)
				.sort((a, b) => a.at[0] - b.at[0])
				.map((lane, index) => (index === 0 ? { ...lane, heading: subject } : lane))
		);
	}
	if (view === 'sticker') {
		return STICKERS.map((sticker) => ({
			label: sticker.label,
			sticker,
			at: positions(toys, sticker.test)
		})).filter(({ at }) => at.length > 0);
	}
	const lanes = groupToys(toys, view).map((group) => ({
		label: group.label,
		at: positions(toys, (toy) => group.toys.includes(toy))
	}));
	// Genres in the order they turned up, so the arrivals step down the chart.
	return view === 'genre' ? lanes.sort((a, b) => a.at[0] - b.at[0]) : lanes;
}

function positions(toys: readonly Toy[], test: (toy: Toy) => boolean): number[] {
	return toys.flatMap((toy, index) => (test(toy) ? [index] : []));
}

/** How many of a run of versions' toys pass a test. */
export interface Share {
	count: number;
	of: number;
}

function share(
	toys: readonly Toy[],
	[from, to]: readonly [number, number],
	test: (toy: Toy) => boolean
): Share {
	const run = toys.filter(({ prompt }) => prompt >= from && prompt <= to);
	return { count: run.filter(test).length, of: run.length };
}

const LATEST = Infinity;
const isBanger = (toy: Toy): boolean => toy.banger === true;
const isStinker = (toy: Toy): boolean => toy.stinker === true;
const isReworked = (toy: Toy): boolean => toy.reworked === true;
/**
 * It caught Jason's interest: a banger, or a Director's Cut, which means the
 * first try needed work and was interesting enough to get it (Jason, 1 Jan 2027).
 */
const isWorthIt = (toy: Toy): boolean => isBanger(toy) || isReworked(toy);
const isDeduction = (toy: Toy): boolean => toy.genres.includes('Deduction');
const isViking = (toy: Toy): boolean => toy.when.includes('800 to 1050 CE');
const isBce = (toy: Toy): boolean => toy.when.some((range) => range.endsWith('BCE'));
const bookish = TOY_SUBJECTS.filter(({ label }) =>
	['History & Myth', 'Words & Writing'].includes(label)
).flatMap(({ themes }) => themes);
const isBookish = (toy: Toy): boolean => toy.themes.some((theme) => bookish.includes(theme));

/** "all 8" or "3 of 32". */
const inWords = ({ count, of }: Share): string =>
	count === of ? `all ${of}` : `${count === 0 ? 'none' : count} of ${of}`;

/** The one thing each view shows, counted afresh each time. */
export function captionFor(toys: readonly Toy[], view: EvolutionView): string {
	switch (view) {
		case 'sticker': {
			const middle = share(toys, [2, 5], isBanger);
			const late = share(toys, [6, LATEST], isBanger);
			const oneShots = share(toys, [2, LATEST], (toy) => toy.oneShot === true);
			return `v2 to v5 made ${middle.count} bangers in ${middle.of} toys. Since v6 it’s ${late.count} in ${late.of}. Of those ${middle.count + late.count}, ${oneShots.count} were one-shots.`;
		}
		case 'genre': {
			const early = share(toys, [1, 1], isDeduction);
			const later = share(toys, [2, LATEST], isDeduction);
			return `v1 couldn’t leave deduction alone: ${early.count} of its ${early.of} toys. Since then it’s ${later.count} in ${later.of}.`;
		}
		case 'theme': {
			const early = share(toys, [1, 2], isBookish);
			const later = share(toys, [3, LATEST], isBookish);
			return `v1 and v2 barely left the library: ${early.count} of their ${early.of} toys are about history or words. Since v3 it’s ${later.count} in ${later.of}.`;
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
	1: 'Every one was rough enough to need fixing and good enough to bother.',
	2: 'Bots could win Borrowed Letters. I called it “very opaque”.',
	3: 'Azure, a Bend Or came out right first time.',
	4: 'The briefing lasted five days.',
	5: 'A Frivolous Digression, then four that were only fine.',
	6: 'Three bangers in a row. Then Retrograde, which was “impenetrable”.',
	7: 'Two came out right first time.'
};

/** What a Director's Cut came to, given the sticker it ended up with. */
export function cutVerdict(toy: Toy): string | undefined {
	if (!isReworked(toy)) return undefined;
	if (isStinker(toy)) return 'Worth trying to save. I couldn’t.';
	return isBanger(toy) ? 'Rough at first, and worth the work.' : 'Needed work, and worth doing.';
}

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

export interface FindingBar {
	label: string;
	/** Nought to one. */
	fill: number;
	says: string;
}

export interface Finding {
	title: string;
	text: string;
	bars: FindingBar[];
}

export interface FindingGroup {
	title: string;
	findings: Finding[];
}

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
	const cuts = toys.filter(isReworked);
	const ofCuts = (label: string, test: (toy: Toy) => boolean): FindingBar => {
		const count = cuts.filter(test).length;
		return {
			label,
			fill: count / Math.max(1, cuts.length),
			says: inWords({ count, of: cuts.length })
		};
	};
	return [
		{
			title: 'What a Director’s Cut Says',
			findings: [
				{
					title: 'Worth Fighting For',
					text: 'A Director’s Cut needed work, but the first try was interesting enough for me to bother. So when one’s a stinker, like Distance Number or Three Times Nightly, I saw something in it, put the hours in and still lost.',
					bars: [
						ofCuts('Banger', isBanger),
						ofCuts('No verdict', (toy) => !isBanger(toy) && !isStinker(toy)),
						ofCuts('Stinker', isStinker)
					]
				},
				{
					title: 'I’ve Nearly Stopped Making Them',
					text: 'That’s good news if the toys need less work, and bad news if fewer are worth the bother.',
					bars: [bar('v1', [1, 1], isReworked), bar('Since', [2, LATEST], isReworked)]
				},
				{
					title: 'v1 Was a Beautiful Mess',
					text: 'Here’s everything that was either a banger or worth reworking. Nothing has matched v1 for that, though I may have been easier to please back then.',
					bars: [
						bar('v1', [1, 1], isWorthIt),
						bar('v2 to v5', [2, 5], isWorthIt),
						bar('Since v6', [6, LATEST], isWorthIt)
					]
				}
			]
		},
		{
			title: 'What Stuck',
			findings: [
				{
					title: 'Binning Bad Ideas',
					text: 'v6 has to pitch six ideas and let a second Claude kill the weak ones. More bangers since. Or I’ve been in a better mood.',
					bars: [
						bar('v1', [1, 1], isBanger),
						bar('v2 to v5', [2, 5], isBanger),
						bar('Since v6', [6, LATEST], isBanger)
					]
				},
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
					text: 'I wrote v5 the day I called Come Round a stinker and v7 the day I did it to Retrograde.',
					bars: [4, 5, 6, 7].map((version) => bar(`v${version}`, [version, version], isStinker))
				}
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
		},
		{
			title: 'What I Never Asked For',
			findings: [
				{
					title: 'Fewer Books',
					text: 'v1 and v2 said I like things “historically or linguistically grounded”. v3 dropped the line, and these are the toys about history or words.',
					bars: [bar('v1 & v2', [1, 2], isBookish), bar('Since v3', [3, LATEST], isBookish)]
				},
				{
					title: 'Goodbye, Bronze Age',
					text: 'No prompt has ever told it when to set a toy. It went off everything before the year 1 by itself.',
					bars: [bar('v1', [1, 1], isBce), bar('Since', [2, LATEST], isBce)]
				}
			]
		}
	];
}

/**
 * What a build could find of the toy before it: its entry in toybox.json, genres
 * and all; only the artifact, so a title and a blurb; or nothing.
 */
export type LastToy = 'listed' | 'artifact' | 'unseen';

export interface Awareness {
	lastToy: LastToy;
	/** Its first genre matched that toy's by the names in use at the time, since changed. */
	repeatedGenreThen: boolean;
}

const awarenessBySlug: Record<string, Awareness | undefined> = awareness.toys as Record<
	string,
	Awareness
>;

export function awarenessOf(toy: Toy): Awareness | undefined {
	return awarenessBySlug[toy.slug];
}

/** One toy that took a genre from the toy before it, by today's names. */
export interface Repeat {
	toy: Toy;
	before: Toy;
	genre: string;
}

export function repeatOf(toys: readonly Toy[], toy: Toy): Repeat | undefined {
	const before = toys[toys.indexOf(toy) - 1];
	const genre = before && toy.genres.find((each) => before.genres.includes(each));
	return genre ? { toy, before, genre } : undefined;
}

/** Toys from v2 on, by whether the last toy's genre was there to look up, repeats first. */
export function awarenessSplit(toys: readonly Toy[]): { could: Toy[]; couldNot: Toy[] } {
	const judged = toys.filter((toy) => awarenessOf(toy));
	const repeatsFirst = (list: Toy[]): Toy[] => [
		...list.filter((toy) => repeatOf(toys, toy)),
		...list.filter((toy) => !repeatOf(toys, toy))
	];
	return {
		could: repeatsFirst(judged.filter((toy) => awarenessOf(toy)?.lastToy === 'listed')),
		couldNot: repeatsFirst(judged.filter((toy) => awarenessOf(toy)?.lastToy !== 'listed'))
	};
}

/**
 * Sets marks that would overlap side by side onto levels above and below the
 * line. Returns each mark's offset in levels, 0 being the line itself.
 */
export function stack(at: readonly number[], column: number, footprint: number): number[] {
	const offsets: number[] = [];
	let run: number[] = [];
	const settle = (): void => {
		const levels = Math.min(run.length, Math.ceil(footprint / column));
		run.forEach((_, index) => offsets.push((index % levels) - (levels - 1) / 2));
		run = [];
	};
	for (const position of at) {
		const last = run.at(-1);
		if (last !== undefined && (position - last) * column >= footprint) settle();
		run.push(position);
	}
	if (run.length > 0) settle();
	return offsets;
}
