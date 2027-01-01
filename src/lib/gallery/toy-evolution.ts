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

export const evolutionViews: ReadonlyArray<{ id: EvolutionView; label: string }> = [
	{ id: 'sticker', label: 'Stickers' },
	{ id: 'genre', label: 'Genre' },
	{ id: 'theme', label: 'Theme' },
	{ id: 'when', label: 'Period' }
];

/** One row of the chart. `heading` opens a new family of rows. */
export interface Lane {
	label: string;
	heading?: string;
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

/** What the chart shows in each view, counted afresh each time. */
export function captionFor(toys: readonly Toy[], view: EvolutionView): string {
	const early = toys.filter((toy) => toy.prompt === 1);
	const later = toys.filter((toy) => toy.prompt > 1);
	const count = (list: readonly Toy[], test: (toy: Toy) => boolean): number =>
		list.filter(test).length;
	switch (view) {
		case 'sticker': {
			const reworked = (toy: Toy): boolean => toy.reworked === true;
			return `I reworked ${count(early, reworked)} of the ${early.length} toys from v1 and ${count(later, reworked)} of the ${later.length} since. All ${count(toys, (toy) => toy.oneShot === true)} one-shot bangers came from v3 or later.`;
		}
		case 'genre': {
			const deduction = (toy: Toy): boolean => toy.genres.includes('Deduction');
			return `v1 couldn’t leave deduction alone: ${count(early, deduction)} of its ${early.length} toys. Since then it’s ${count(later, deduction)} in ${later.length}.`;
		}
		case 'theme': {
			const known = new Set(early.flatMap((toy) => toy.themes));
			const all = new Set(toys.flatMap((toy) => toy.themes));
			return `The first ${early.length} toys covered ${known.size} themes. The next ${later.length} added ${all.size - known.size} more.`;
		}
		case 'when': {
			const crowded = (toy: Toy): boolean => toy.when.includes('800 to 1050 CE');
			return `v1 was stuck in the Viking Age: ${count(early, crowded)} of its ${early.length} toys touch 800 to 1050 CE.${later.some((toy) => toy.when.some((range) => range.endsWith('BCE'))) ? '' : ' Nothing since has been set before the year 1.'}`;
		}
	}
}

/**
 * What a build could find of the toy before it: its entry in toybox.json, genres
 * and all; only the artifact, so a title and a blurb; or nothing.
 */
export type LastToy = 'listed' | 'artifact' | 'unseen';

export interface Awareness {
	lastToy: LastToy;
	/** Its first genre matched that toy's, by the labels each was given at the time. */
	repeatedGenre: boolean;
}

const awarenessBySlug: Record<string, Awareness | undefined> = awareness.toys as Record<
	string,
	Awareness
>;

export function awarenessOf(toy: Toy): Awareness | undefined {
	return awarenessBySlug[toy.slug];
}

/** Toys split by what the job could find of the last one, repeats first. */
export function awarenessSplit(toys: readonly Toy[]): Record<LastToy, Toy[]> {
	const where = (lastToy: LastToy): Toy[] => {
		const found = toys.filter((toy) => awarenessOf(toy)?.lastToy === lastToy);
		return [
			...found.filter((toy) => awarenessOf(toy)?.repeatedGenre),
			...found.filter((toy) => !awarenessOf(toy)?.repeatedGenre)
		];
	};
	return { listed: where('listed'), artifact: where('artifact'), unseen: where('unseen') };
}
