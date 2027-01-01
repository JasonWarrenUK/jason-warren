/**
 * How often a build repeats the toy before it, by what it could find out about
 * that toy, and what it makes when it can't (Jason, 1 Jan 2027).
 */
import type { Toy } from '$lib/data/toybox.js';
import { awarenessOf, repeatChance, repeatsOf, type LastToy, type Trait } from './toy-awareness.js';
import { barOf, type Finding, type FindingBar } from './toy-findings.js';

/** One toy that took something from the toy before it, by today's labels. */
export interface Repeat {
	toy: Toy;
	before: Toy;
	labels: string[];
}

export interface TraitRepeats {
	trait: Trait;
	title: string;
	text: string;
	bars: FindingBar[];
	repeats: Repeat[];
}

const SEEN: ReadonlyArray<{ label: string; lastToy: LastToy }> = [
	{ label: 'Last Toy in the List', lastToy: 'listed' },
	{ label: 'Title & Blurb Only', lastToy: 'artifact' },
	{ label: 'Couldn’t See It', lastToy: 'unseen' }
];

const COPY: Record<Trait, { title: string; text: string }> = {
	genre: {
		title: 'Genre',
		text: 'Every prompt since v2 says to pick a different genre from the last toy. It does, if it can look the genre up. If it can’t, it’s worse than picking at random.'
	},
	theme: {
		title: 'Theme',
		text: 'It’s told not to repeat these either, and hardly ever does. It doesn’t need the list, because a title and a blurb give away what a toy’s about. They don’t say what genre it is.'
	},
	period: {
		title: 'Time Period',
		text: 'I’ve never told it to change period, so this is what it does when I don’t ask. It’s about as good as picking at random, whatever it can see.'
	}
};

export function repeatsByTrait(toys: readonly Toy[], trait: Trait): TraitRepeats {
	const first = toys.filter((toy, at) => at > 0 && !awarenessOf(toy) && toy.prompt === 1);
	const judged = toys.filter((toy) => awarenessOf(toy));
	const repeated = (toy: Toy): boolean => (awarenessOf(toy)?.repeats[trait].length ?? 0) > 0;
	const chance = repeatChance(toys, trait);
	return {
		trait,
		...COPY[trait],
		bars: [
			barOf(
				'v1, No List at All',
				first,
				(toy) => repeatsOf(toy, toys[toys.indexOf(toy) - 1])[trait].length > 0
			),
			...SEEN.map(({ label, lastToy }) =>
				barOf(
					label,
					judged.filter((toy) => awarenessOf(toy)?.lastToy === lastToy),
					repeated
				)
			),
			{ label: 'Picking at Random', fill: chance, says: `1 in ${Math.round(1 / chance)}` }
		],
		repeats: judged.filter(repeated).map((toy) => ({
			toy,
			before: toys[toys.indexOf(toy) - 1],
			labels: awarenessOf(toy)?.repeats[trait] ?? []
		}))
	};
}

/** Toys from v2 on, by whether the last toy was in the list to look up. */
export function awarenessSplit(toys: readonly Toy[]): { could: Toy[]; couldNot: Toy[] } {
	const judged = toys.filter((toy) => awarenessOf(toy));
	return {
		could: judged.filter((toy) => awarenessOf(toy)?.lastToy === 'listed'),
		couldNot: judged.filter((toy) => awarenessOf(toy)?.lastToy !== 'listed')
	};
}

const LANGUAGE = ['Linguistics', 'Scripts & Print', 'Literature'];
const SORTING = ['Placement', 'Management'];

/** What a build makes knowing only what Jason likes, against one that can see it all. */
export function memoryFindings(toys: readonly Toy[], isWorthIt: (toy: Toy) => boolean): Finding[] {
	const { could, couldNot } = awarenessSplit(toys);
	const both = (test: (toy: Toy) => boolean): FindingBar[] => [
		barOf('Up-to-Date List', could, test),
		barOf('Out of Date', couldNot, test)
	];
	return [
		{
			title: 'It Gives You Chores',
			text: 'With no idea what it made last, it goes for Placement or Management. You put things where they go, or you keep a place running.',
			bars: both((toy) => toy.genres.some((genre) => SORTING.includes(genre)))
		},
		{
			title: 'It Forgets I Like Words',
			text: 'Nearly all the toys about language, writing and literature came from builds that could see everything. I can’t explain that one.',
			bars: both((toy) => toy.themes.some((theme) => LANGUAGE.includes(theme)))
		},
		{
			title: 'I Like Them Less',
			text: 'These are the bangers and the ones I thought were worth reworking.',
			bars: both(isWorthIt)
		}
	];
}
