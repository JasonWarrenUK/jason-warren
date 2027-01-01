/**
 * Jason's two judgements crossed: five stickers by four amounts of work, so
 * twenty combinations (his idea, 1 Jan 2027). What they say about the prompts
 * and about each genre, theme and period. Everything counts from toybox.json.
 */
import {
	NO_DATE,
	TOY_ITERATIONS,
	TOY_QUALITIES,
	type Toy,
	type ToyIterations,
	type ToyQuality
} from '$lib/data/toybox.js';
import { PERIOD_SPANS, everyLane, lanesFor, versionBands } from './toy-evolution.js';
import {
	barOf,
	byJudgement,
	inWords,
	isBad,
	isBanger,
	isGood,
	isWorked,
	type FindingBar,
	type FindingGroup,
	type MarkRows
} from './toy-findings.js';

export const COMBINATIONS = TOY_QUALITIES.length * TOY_ITERATIONS.length;

/** The toys with one sticker and one amount of work. */
export function combinationOf(
	toys: readonly Toy[],
	quality: ToyQuality,
	iterations: ToyIterations
): Toy[] {
	return toys.filter((toy) => toy.quality === quality && toy.iterations === iterations);
}

/** Some of the toys, to look at by themselves. */
export interface Slice {
	id: string;
	label: string;
	toys: Toy[];
}

/** Every prompt, genre, theme and period that has toys, under its own heading. */
export function slicesOf(toys: Toy[]): Array<{ label: string; slices: Slice[] }> {
	const fromLanes = (view: 'genre' | 'theme' | 'when'): Slice[] =>
		everyLane(lanesFor(toys, view)).map(({ label, at }) => ({
			id: `${view}:${label}`,
			label,
			toys: at.map((position) => toys[position])
		}));
	return [
		{
			label: 'Prompt',
			slices: versionBands(toys).map(({ version, title, start, count }) => ({
				id: `prompt:${version}`,
				label: title ? `v${version} ${title}` : `v${version}`,
				toys: toys.slice(start, start + count)
			}))
		},
		{ label: 'Genre', slices: fromLanes('genre') },
		{ label: 'Theme', slices: fromLanes('theme') },
		{ label: 'Time Period', slices: fromLanes('when') }
	];
}

/** A slice in two numbers, or the whole box in one. */
export function combinationCaption(all: readonly Toy[], slice?: Slice): string {
	if (!slice) {
		const made = new Set(all.map(({ quality, iterations }) => `${quality} ${iterations}`)).size;
		return `I’ve used ${made} of the ${COMBINATIONS} combinations so far.`;
	}
	const count = (test: (toy: Toy) => boolean): string =>
		inWords({ count: slice.toys.filter(test).length, of: slice.toys.length });
	const whole = (test: (toy: Toy) => boolean): string =>
		`${all.filter(test).length} of ${all.length}`;
	return `Respectable or better: ${count(isGood)}, against ${whole(isGood)} overall. Moderate Meddling or more: ${count(isWorked)}, against ${whole(isWorked)} overall.`;
}

const LATEST = Infinity;
const FIRST_MODERN = '1914 to 1991';
const modernRanges = PERIOD_SPANS.slice(
	PERIOD_SPANS.findIndex(({ label }) => label === FIRST_MODERN)
).flatMap(({ ranges }) => ranges.filter((range) => /^\d/.test(range)));
const isModern = (toy: Toy): boolean => toy.when.some((range) => modernRanges.includes(range));
const isPlacing = (toy: Toy): boolean =>
	toy.genres.some((genre) => genre === 'Placement' || genre === 'Management');

/** What the twenty combinations say, by everything they can be split by. */
export function combinationFindings(toys: Toy[]): FindingGroup[] {
	const madeBy = (from: number, to: number): Toy[] =>
		toys.filter(({ prompt }) => prompt >= from && prompt <= to);
	const took = (iterations: ToyIterations): Toy[] =>
		toys.filter((toy) => toy.iterations === iterations);
	const perLevel = (test: (toy: Toy) => boolean): FindingBar[] =>
		TOY_ITERATIONS.map((iterations) => barOf(iterations, took(iterations), test));
	const withGenre = (genre: string): Toy[] => toys.filter((toy) => toy.genres.includes(genre));
	const withTheme = (theme: string): Toy[] => toys.filter((toy) => toy.themes.includes(theme));
	const marks = (by: MarkRows['by'], rows: Array<[string, Toy[]]>): MarkRows => ({
		by,
		rows: rows.map(([label, list]) => ({ label, toys: byJudgement(list, by) }))
	});
	const spread = (view: 'genre' | 'theme' | 'when', by: MarkRows['by']): MarkRows =>
		marks(
			by,
			lanesFor(toys, view).map(({ label, at }) => [label, at.map((position) => toys[position])])
		);
	const cuts = took("Director's Cut");

	return [
		{
			title: 'Quality & Iterations',
			findings: [
				{
					title: 'I Never Gave Up Without a Fight',
					text: 'Every Damp Squib and Proper Stinker got some proper meddling before I gave up on it. The four empty squares are for bad toys I only polished or left alone, and there aren’t any.',
					bars: [],
					rows: marks('iterations', [['Squibs & stinkers', toys.filter(isBad)]])
				},
				{
					title: 'Meddling Mostly Doesn’t Help',
					text: 'The ones I left alone or just polished are better than the ones I kept poking. I poke the bad ones more, so the poking might be innocent. Here’s how many ended up Respectable or better.',
					bars: perLevel(isGood)
				},
				{
					title: 'Worth Fighting For',
					text: 'A Director’s Cut needed work, but the first try was interesting enough for me to bother. So when one ends up a squib, like Grue, or a stinker, like Retrograde, I saw something in it, put the hours in and still lost.',
					bars: [],
					rows: marks('quality', [['Director’s Cuts', cuts]])
				}
			]
		},
		{
			title: 'Prompt',
			findings: [
				{
					title: 'v6 Sweated for It',
					text: 'v6 and v7 are both good at making bangers. All of v6’s took proper meddling. None of v7’s did.',
					bars: [],
					rows: marks('iterations', [
						['v6’s bangers', madeBy(6, 6).filter(isBanger)],
						['v7’s bangers', madeBy(7, 7).filter(isBanger)]
					])
				},
				{
					title: 'v1 Ruined Deduction',
					text: 'v1 made five deduction toys and three were Damp Squibs. Nobody’s made a bad one since.',
					bars: [],
					rows: marks('quality', [
						['v1', madeBy(1, 1).filter((toy) => toy.genres.includes('Deduction'))],
						['Since', madeBy(2, LATEST).filter((toy) => toy.genres.includes('Deduction'))]
					])
				}
			]
		},
		{
			title: 'Genre',
			findings: [
				{
					title: 'How Every Genre Did',
					text: 'Management has never let me down. Navigation usually does.',
					bars: [],
					rows: spread('genre', 'quality')
				},
				{
					title: 'It’s Good at Putting Things in Places',
					text: 'Since v6, every toy about placing things or managing them has been Respectable or better. Before that it was a coin toss.',
					bars: [
						barOf('v1 to v5', madeBy(1, 5).filter(isPlacing), isGood),
						barOf('Since v6', madeBy(6, LATEST).filter(isPlacing), isGood)
					]
				},
				{
					title: 'Push Your Luck Never Pays',
					text: 'There have only been three, and I meddled with all of them. None made it to Respectable.',
					bars: [],
					rows: marks('quality', [['Push Your Luck', withGenre('Push Your Luck')]])
				}
			]
		},
		{
			title: 'Theme',
			findings: [
				{
					title: 'How Every Subject Did',
					text: 'History and myth has the most bangers, with stage, sound and technology just behind. The other three have managed one each.',
					bars: [],
					rows: spread('theme', 'quality')
				},
				{
					title: 'Words Take Work',
					text: 'Nearly everything about language, writing or books needed proper meddling. I might just be fussier about words.',
					bars: [],
					rows: spread('theme', 'iterations')
				},
				{
					title: 'Maths Was There Both Times',
					text: 'Two of the three stinkers are about maths. I still don’t blame the maths.',
					bars: [],
					rows: marks('quality', [['Maths', withTheme('Maths')]])
				},
				{
					title: 'Nature Is Perfectly Fine',
					text: 'Three nature toys, three Not Bad For Slops. It’s consistent, I’ll give it that.',
					bars: [],
					rows: marks('quality', [['Nature', withTheme('Nature')]])
				}
			]
		},
		{
			title: 'Time Period',
			findings: [
				{
					title: 'How Every Period Did',
					text: 'Mostly fine until 1914. Then the trouble starts.',
					bars: [],
					rows: spread('when', 'quality')
				},
				{
					title: 'Older Is Safer',
					text: 'A toy set since 1914 is far more likely to be a squib or a stinker. It’s the same for v1, for v2 to v5 and since v6, so I can’t pin it on a prompt.',
					bars: [
						barOf('1914 Onwards', toys.filter(isModern), isBad),
						barOf(
							'Before 1914',
							toys.filter((toy) => !isModern(toy) && !toy.when.includes(NO_DATE)),
							isBad
						)
					]
				}
			]
		}
	];
}
