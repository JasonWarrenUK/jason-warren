/**
 * Genre, theme and period crossed with each other: which go together, and how
 * the toys that pair them turned out (Jason, 2 Jan 2027: everything in grids,
 * the notable trends in sections of their own).
 */
import { NO_DATE, type Toy } from '$lib/data/toybox.js';
import { PERIOD_SPANS, lanesFor, type Lane } from './toy-evolution.js';
import { choseFreely } from './toy-awareness.js';
import {
	barOf,
	isGood,
	shareOf,
	stillTrue,
	type FindingGroup,
	type MarkRows
} from './toy-findings.js';

type PairView = 'genre' | 'theme' | 'when';

export interface Pair {
	title: string;
	rows: PairView;
	columns: PairView;
}

export const PAIRS: readonly Pair[] = [
	{ title: 'Theme & Genre', rows: 'theme', columns: 'genre' },
	{ title: 'Time Period & Genre', rows: 'when', columns: 'genre' },
	{ title: 'Theme & Time Period', rows: 'theme', columns: 'when' }
];

/** A row's toys split by column. A toy can be in several. */
export function pairCells({ at }: Lane, columns: readonly Lane[]): number[][] {
	return columns.map((column) => at.filter((position) => column.at.includes(position)));
}

/** How much of a grid has anything in it. */
export function pairCaption(toys: Toy[], { rows, columns }: Pair): string {
	const across = lanesFor(toys, columns);
	const cells = lanesFor(toys, rows).flatMap((row) => pairCells(row, across));
	const made = cells.filter((at) => at.length > 0).length;
	return `It’s tried ${made} of the ${cells.length} pairings so far.`;
}

const yearsFrom = (first: string, last = first): ReadonlySet<string> => {
	const indexOf = (label: string): number => PERIOD_SPANS.findIndex((span) => span.label === label);
	return new Set(
		PERIOD_SPANS.slice(indexOf(first), indexOf(last) + 1).flatMap(({ ranges }) => ranges)
	);
};
const TO_1500 = yearsFrom('Before 1 CE', '1050 to 1500');
const INDUSTRIAL = yearsFrom('1760 to 1914');
const TWENTIETH = yearsFrom('1914 to 1991');
const RECENT = yearsFrom('1991 to Now');
const MODERN = yearsFrom('1914 to 1991', '1991 to Now');

const isSet =
	(years: ReadonlySet<string>) =>
	(toy: Toy): boolean =>
		toy.when.some((range) => years.has(range));
const isA =
	(genre: string) =>
	(toy: Toy): boolean =>
		toy.genres.includes(genre);

/** The pairings worth pointing at. Each one goes when the toys stop bearing it out. */
export function pairFindings(toys: Toy[]): FindingGroup[] {
	const subjects = lanesFor(toys, 'theme');
	const about = (label: string): Toy[] =>
		subjects.find((lane) => lane.label === label)?.at.map((position) => toys[position]) ?? [];
	/** Some toys and the rest, leaving out any whose pairing was Jason's own idea. */
	const split = (from: readonly Toy[], test: (toy: Toy) => boolean): [Toy[], Toy[]] => {
		const free = from.filter(choseFreely);
		return [free.filter(test), free.filter((toy) => !test(toy))];
	};
	const dated = toys.filter((toy) => !toy.when.includes(NO_DATE));

	const stage = about('Stage, Sound & Technology');
	const stagePlaced = stage.filter(isA('Placement'));
	const stageOther = stage.filter((toy) => !isA('Placement')(toy));

	const numbers = about('Numbers, Games & Sorting');
	const [counted, uncounted] = split(toys, (toy) => numbers.includes(toy));

	const [early, late] = split(dated, isSet(TO_1500));
	const [industrial, notIndustrial] = split(dated, isSet(INDUSTRIAL));
	const [twentieth, notTwentieth] = split(dated, isSet(TWENTIETH));
	const [recent, notRecent] = split(dated, isSet(RECENT));
	const nature = about('Nature, Time & Minds');
	const isNature = (toy: Toy): boolean => nature.includes(toy);

	const eras = (label: string): { before: Toy[]; since: Toy[] } => {
		const list = about(label).filter((toy) => dated.includes(toy));
		return {
			before: list.filter((toy) => !isSet(MODERN)(toy)),
			since: list.filter(isSet(MODERN))
		};
	};
	const slump = (label: string): number =>
		shareOf(eras(label).before, isGood) - shareOf(eras(label).since, isGood);
	const eraRows = (label: string): MarkRows['rows'] => [
		{ label: `${label}, before 1914`, toys: eras(label).before },
		{ label: `${label}, since 1914`, toys: eras(label).since }
	];

	return stillTrue([
		{
			title: 'Theme & Genre',
			findings: [
				{
					title: 'Technology Needs a Shelf',
					text: 'About half the toys on the stage, sound and technology are about putting things in the right place, and nearly all of those are Respectable or better. The rest are a coin toss.',
					holds:
						Math.abs(shareOf(stage, isA('Placement')) - 0.5) < 0.1 &&
						shareOf(stagePlaced, isGood) > 0.8 &&
						Math.abs(shareOf(stageOther, isGood) - 0.5) < 0.1,
					bars: [
						barOf('Placement', stagePlaced, isGood),
						barOf('Anything else', stageOther, isGood)
					]
				},
				{
					title: 'Nobody Manages Numbers',
					text: 'It’s never once put me in charge of anything to do with maths, games or sorting. Everything else gets a turn.',
					holds: !counted.some(isA('Management')) && shareOf(uncounted, isA('Management')) > 0.2,
					bars: [
						barOf('Numbers', counted, isA('Management')),
						barOf('Everything else', uncounted, isA('Management'))
					]
				}
			]
		},
		{
			title: 'Time Period & Genre',
			findings: [
				{
					title: 'Designed Before 1500',
					text: 'Every Design toy starts before 1500: runes, the Domesday Book, coats of arms, a carved-up valley and a painter’s workshop. After that it seems to think everything’s been designed.',
					holds: shareOf(early, isA('Design')) > 0.2 && !late.some(isA('Design')),
					bars: [
						barOf('Starts before 1500', early, isA('Design')),
						barOf('Starts later', late, isA('Design'))
					]
				},
				{
					title: '1760 to 1914 Puts You in Charge',
					text: 'You’ll probably be running something, like a telegraph company, a theatre or a lodging house full of spirits. You hardly ever do in any other period.',
					holds:
						shareOf(industrial, isA('Management')) > 0.6 &&
						shareOf(notIndustrial, isA('Management')) < 0.15,
					bars: [
						barOf('1760 to 1914', industrial, isA('Management')),
						barOf('Any other time', notIndustrial, isA('Management'))
					]
				},
				{
					title: '1914 to 1991 Is for Tidying Up',
					text: 'About half of these want things put in the right place: tape tracks, interpreters, floor tiles, library books, stage lights and undersea cable.',
					holds:
						Math.abs(shareOf(twentieth, isA('Placement')) - 0.5) < 0.1 &&
						shareOf(notTwentieth, isA('Placement')) < 0.25,
					bars: [
						barOf('1914 to 1991', twentieth, isA('Placement')),
						barOf('Any other time', notTwentieth, isA('Placement'))
					]
				}
			]
		},
		{
			title: 'Theme & Time Period',
			findings: [
				{
					title: 'Numbers Survived 1914',
					text: 'The trouble after 1914 lands on history and words. Maths, games and sorting carry on as if nothing happened.',
					holds:
						slump('History & Myth') > 0.3 &&
						slump('Words & Writing') > 0.3 &&
						slump('Numbers, Games & Sorting') < 0.05,
					bars: [],
					shares: {
						by: 'quality',
						rows: ['History & Myth', 'Words & Writing', 'Numbers, Games & Sorting'].flatMap(eraRows)
					}
				},
				{
					title: 'The Present Is Nature, Time & Minds',
					text: 'Set a toy after 1991 and it’s almost bound to be about one of them. So far that’s covered a rewilded farm, tree rings and the same murder three times over.',
					holds: shareOf(recent, isNature) > 0.75 && shareOf(notRecent, isNature) < 0.4,
					bars: [
						barOf('1991 to Now', recent, isNature),
						barOf('Any other time', notRecent, isNature)
					]
				}
			]
		}
	]);
}
