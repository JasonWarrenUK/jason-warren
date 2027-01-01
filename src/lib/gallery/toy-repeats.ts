/**
 * How often a build repeats the toy before it, by whether it could look that
 * toy up, and what else changes when it can't (Jason, 1 Jan 2027).
 */
import type { Toy } from '$lib/data/toybox.js';
import { awarenessOf, choseFreely, type Trait } from './toy-awareness.js';
import { isGood } from './toy-findings.js';

/** One toy that took something from the toy before it, by today's labels. */
export interface Repeat {
	toy: Toy;
	before: Toy;
	labels: string[];
}

/** One side of a comparison: its toys, those that did the thing first. */
export interface Side {
	label: string;
	toys: Array<{ toy: Toy; did: boolean }>;
	count: number;
}

export interface Comparison {
	title: string;
	text: string;
	/** What a filled square means. */
	key: string;
	sides: Side[];
}

/** Toys from v2 on, by whether the last toy was in the list to look up. */
export function awarenessSplit(toys: readonly Toy[]): { could: Toy[]; couldNot: Toy[] } {
	const judged = toys.filter((toy) => awarenessOf(toy) && choseFreely(toy));
	return {
		could: judged.filter((toy) => awarenessOf(toy)?.lastToy === 'listed'),
		couldNot: judged.filter((toy) => awarenessOf(toy)?.lastToy !== 'listed')
	};
}

function compare(
	toys: readonly Toy[],
	copy: Omit<Comparison, 'sides'>,
	test: (toy: Toy) => boolean
): Comparison {
	const side = (label: string, list: Toy[]): Side => {
		const did = list.filter(test);
		const rest = list.filter((toy) => !test(toy));
		return {
			label,
			toys: [
				...did.map((toy) => ({ toy, did: true })),
				...rest.map((toy) => ({ toy, did: false }))
			],
			count: did.length
		};
	};
	const { could, couldNot } = awarenessSplit(toys);
	return {
		...copy,
		sides: [side('Last Toy on the List', could), side('Last Toy Missing', couldNot)]
	};
}

const COPY: Record<Trait, Omit<Comparison, 'sides'>> = {
	genre: {
		title: 'Genre',
		text: 'I’ve told it not to make the same genre twice in a row. When the last toy’s missing from the list, it does it a lot more.',
		key: 'Same genre as the toy before'
	},
	theme: {
		title: 'Theme',
		text: 'Same rule, but it hardly ever breaks this one. The list doesn’t seem to make a difference.',
		key: 'Shares a theme with the toy before'
	},
	period: {
		title: 'Time Period',
		text: 'I’ve never said anything about time periods. It doesn’t repeat them much anyway.',
		key: 'Shares a period with the toy before'
	}
};

const repeated = (toy: Toy, trait: Trait): string[] => awarenessOf(toy)?.repeats[trait] ?? [];

export function repeatsByTrait(
	toys: readonly Toy[],
	trait: Trait
): Comparison & { trait: Trait; repeats: Repeat[] } {
	return {
		trait,
		...compare(toys, COPY[trait], (toy) => repeated(toy, trait).length > 0),
		repeats: toys
			.filter((toy) => choseFreely(toy) && repeated(toy, trait).length > 0)
			.map((toy) => ({
				toy,
				before: toys[toys.indexOf(toy) - 1],
				labels: repeated(toy, trait)
			}))
	};
}

const LANGUAGE = ['Linguistics', 'Scripts & Print', 'Literature'];
const SORTING = ['Placement', 'Management'];

/** What else changes when a build doesn't know what came before it. */
export function memoryComparisons(toys: readonly Toy[]): Comparison[] {
	return [
		compare(
			toys,
			{
				title: 'It Gives You Chores',
				text: 'When the last toy’s missing, it makes more toys about putting things in the right place or keeping somewhere running.',
				key: 'Placement or Management'
			},
			(toy) => toy.genres.some((genre) => SORTING.includes(genre))
		),
		compare(
			toys,
			{
				title: 'It Forgets I Like Words',
				text: 'When the last toy’s missing, it hardly ever makes one about language, writing or books. I can’t explain that one.',
				key: 'About language, writing or books'
			},
			(toy) => toy.themes.some((theme) => LANGUAGE.includes(theme))
		),
		compare(
			toys,
			{
				title: 'I Like Them Just as Much',
				text: 'Whether it can see the last toy makes no odds to how good the next one is.',
				key: 'Respectable or better'
			},
			isGood
		)
	];
}
