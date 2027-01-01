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
	asPercent,
	barOf,
	byJudgement,
	inWords,
	isBad,
	isBanger,
	isGood,
	isWorked,
	type Finding,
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
		const used = `I’ve used ${made} of the ${COMBINATIONS} combinations so far.`;
		const untried = all.filter(isBad).every(isWorked) && COMBINATIONS - made === 4;
		return untried
			? `${used} The other four are for Damp Squibs and Proper Stinkers I only polished or left alone. There aren’t any, because I never gave up on one without a fight.`
			: used;
	}
	const rate = (toys: readonly Toy[], test: (toy: Toy) => boolean): string => {
		const found = { count: toys.filter(test).length, of: toys.length };
		return `${asPercent(found)} (${inWords(found)})`;
	};
	return `Respectable or better: ${rate(slice.toys, isGood)}, against ${rate(all, isGood)} overall. Moderate Meddling or more: ${rate(slice.toys, isWorked)}, against ${rate(all, isWorked)} overall.`;
}

const LATEST = Infinity;
/** Fewer toys than this and one good night swings the whole share. */
const FEW = 5;
const FIRST_MODERN = '1914 to 1991';
const modernRanges = PERIOD_SPANS.slice(
	PERIOD_SPANS.findIndex(({ label }) => label === FIRST_MODERN)
).flatMap(({ ranges }) => ranges.filter((range) => /^\d/.test(range)));
const isModern = (toy: Toy): boolean => toy.when.some((range) => modernRanges.includes(range));
const isPlacing = (toy: Toy): boolean =>
	toy.genres.some((genre) => genre === 'Placement' || genre === 'Management');

/** A finding whose words are only true while the toys bear them out. */
interface Claim extends Finding {
	/** Left out: true whatever the next toy is. */
	holds?: boolean;
	/** What to say once it stops being true. Without it, the finding goes. */
	otherwise?: string;
}

interface ClaimGroup {
	title: string;
	findings: Claim[];
}

/** A nightly toy can arrive with nobody about to reword anything. */
const stillTrue = (groups: ClaimGroup[]): FindingGroup[] =>
	groups
		.map(({ title, findings }) => ({
			title,
			findings: findings.flatMap(({ holds = true, otherwise, ...finding }) => {
				if (holds) return [finding];
				return otherwise ? [{ ...finding, text: otherwise }] : [];
			})
		}))
		.filter(({ findings }) => findings.length > 0);

const shareOf = (toys: readonly Toy[], test: (toy: Toy) => boolean): number =>
	toys.length === 0 ? 0 : toys.filter(test).length / toys.length;
const isNear = (share: number, target: number): boolean => Math.abs(share - target) < 0.08;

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
	/** Highest share first, with groups too small to trust at the end. */
	const byShare = (spread: MarkRows, ...tests: Array<(toy: Toy) => boolean>): MarkRows => {
		return {
			...spread,
			rows: spread.rows.toSorted((a, b) => {
				const bySize = Number(a.toys.length < FEW) - Number(b.toys.length < FEW);
				if (bySize !== 0) return bySize;
				const deciding = tests.find((test) => shareOf(a.toys, test) !== shareOf(b.toys, test));
				return deciding ? shareOf(b.toys, deciding) - shareOf(a.toys, deciding) : 0;
			})
		};
	};
	const cuts = took("Director's Cut");

	const genres = byShare(spread('genre', 'quality'), isBanger, isGood);
	const subjects = byShare(spread('theme', 'quality'), isBanger, isGood);
	const subjectWork = byShare(spread('theme', 'iterations'), isWorked);
	const periods = spread('when', 'quality');
	const among = ({ rows }: MarkRows, label: string): Toy[] =>
		rows.find((row) => row.label === label)?.toys ?? [];
	/** The same share for every row but the ones named. */
	const others = ({ rows }: MarkRows, test: (toy: Toy) => boolean, ...named: string[]): number[] =>
		rows.filter(({ label }) => !named.includes(label)).map((row) => shareOf(row.toys, test));
	const topOf = ({ rows }: MarkRows, test: (toy: Toy) => boolean, what: string): string => {
		const [top] = rows
			.filter(({ toys: list }) => list.length >= FEW)
			.toSorted((a, b) => shareOf(b.toys, test) - shareOf(a.toys, test));
		if (!top) return '';
		const percent = (list: Toy[]): string =>
			asPercent({ count: list.filter(test).length, of: list.length });
		return `${top.label} ${what} ${percent(top.toys)} of the time. Across the whole box it’s ${percent(toys)}.`;
	};

	const pushing = withGenre('Push Your Luck');
	const big = { ...genres, rows: genres.rows.filter((row) => row.toys.length >= FEW) };
	const small = genres.rows.filter((row) => row.toys.length < FEW);
	const genresHold =
		shareOf(among(genres, 'Placement'), isBanger) >
			Math.max(...others(big, isBanger, 'Placement')) &&
		shareOf(among(genres, 'Management'), isGood) > Math.max(...others(big, isGood, 'Management')) &&
		isNear(shareOf(among(genres, 'Management'), isGood), 7 / 8) &&
		small.length === 4 &&
		small.every((row) => row.toys.length <= 3) &&
		pushing.every(isWorked) &&
		!pushing.some(isGood);

	const [history, stage, words] = [
		'History & Myth',
		'Stage, Sound & Technology',
		'Words & Writing'
	];
	const subjectsHold =
		[history, stage].every((label) => isNear(shareOf(among(subjects, label), isBanger), 1 / 4)) &&
		Math.max(...others(subjects, isBanger, history, stage)) <= 1 / 11 &&
		shareOf(among(subjects, stage), isBad) > Math.max(...others(subjects, isBad, stage));
	const wordsHold =
		isNear(shareOf(among(subjectWork, words), isWorked), 4 / 5) &&
		others(subjectWork, isWorked, words).every((share) => isNear(share, 1 / 2));

	const modern = [FIRST_MODERN, '1991 to Now'];
	const periodsHold =
		Math.min(...others(periods, isGood, ...modern)) >
		Math.max(...modern.map((label) => shareOf(among(periods, label), isGood)));
	const isOlder = (toy: Toy): boolean => !isModern(toy) && !toy.when.includes(NO_DATE);
	const olderHolds = [madeBy(1, 1), madeBy(2, 5), madeBy(6, LATEST)].every(
		(list) => shareOf(list.filter(isModern), isBad) > shareOf(list.filter(isOlder), isBad)
	);

	const deductionOf = (from: number, to: number): Toy[] =>
		madeBy(from, to).filter((toy) => toy.genres.includes('Deduction'));
	const maths = withTheme('Maths');
	const stinkers = toys.filter(({ quality }) => quality === 'Proper Stinker');
	const nature = withTheme('Nature');

	return stillTrue([
		{
			title: 'Quality & Iterations',
			findings: [
				{
					title: 'Meddling Mostly Doesn’t Help',
					text: 'The ones I left alone or just polished are better than the ones I kept poking. I poke the bad ones more, so the poking might be innocent. Here’s how many ended up Respectable or better.',
					holds:
						shareOf(
							toys.filter((toy) => !isWorked(toy)),
							isGood
						) > shareOf(toys.filter(isWorked), isGood),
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
					text: 'Half of v6’s toys are bangers, and so are four in ten of v7’s. All of v6’s took proper meddling. None of v7’s did.',
					holds:
						isNear(shareOf(madeBy(6, 6), isBanger), 1 / 2) &&
						isNear(shareOf(madeBy(7, 7), isBanger), 2 / 5) &&
						madeBy(6, 6).filter(isBanger).every(isWorked) &&
						!madeBy(7, 7).filter(isBanger).some(isWorked),
					bars: [],
					rows: marks('iterations', [
						['v6’s bangers', madeBy(6, 6).filter(isBanger)],
						['v7’s bangers', madeBy(7, 7).filter(isBanger)]
					])
				},
				{
					title: 'v1 Ruined Deduction',
					text: 'v1 made five deduction toys and three were Damp Squibs. Nobody’s made a bad one since.',
					holds: !deductionOf(2, LATEST).some(isBad),
					bars: [],
					rows: marks('quality', [
						['v1', deductionOf(1, 1)],
						['Since', deductionOf(2, LATEST)]
					])
				}
			]
		},
		{
			title: 'Genre',
			findings: [
				{
					title: 'How Every Genre Did',
					text: 'Placement makes the most bangers for its size. Management is the safest: seven in every eight are Respectable or better. The last four have three toys or fewer, so I wouldn’t bet on them. I meddled with every Push Your Luck and still never got one to Respectable.',
					holds: genresHold,
					otherwise: topOf(genres, isBanger, 'comes out a banger'),
					bars: [],
					shares: genres
				},
				{
					title: 'It’s Good at Putting Things in Places',
					text: 'Since v6, every toy about placing things or managing them has been Respectable or better. Before that it was a coin toss.',
					holds: madeBy(6, LATEST).filter(isPlacing).every(isGood),
					bars: [
						barOf('v1 to v5', madeBy(1, 5).filter(isPlacing), isGood),
						barOf('Since v6', madeBy(6, LATEST).filter(isPlacing), isGood)
					]
				}
			]
		},
		{
			title: 'Theme',
			findings: [
				{
					title: 'How Every Subject Did',
					text: 'Roughly one in four comes out a banger if it’s history and myth, or stage, sound and technology. For everything else it’s more like one in eleven or worse. Stage, sound and technology also has the biggest share of duds.',
					holds: subjectsHold,
					otherwise: topOf(subjects, isBanger, 'comes out a banger'),
					bars: [],
					shares: subjects
				},
				{
					title: 'Words Take Work',
					text: 'Four in five toys about language, writing or books needed proper meddling. For every other subject it’s about half. I might just be fussier about words.',
					holds: wordsHold,
					bars: [],
					shares: subjectWork
				},
				{
					title: 'Maths Was There Both Times',
					text: 'Only five toys are about maths, and two of those are stinkers. All the rest have managed one between them. I still don’t blame the maths.',
					holds:
						maths.length === 5 &&
						stinkers.length === 3 &&
						stinkers.filter((toy) => maths.includes(toy)).length === 2,
					bars: [],
					shares: marks('quality', [
						['Maths', maths],
						['Everything Else', toys.filter((toy) => !toy.themes.includes('Maths'))]
					])
				},
				{
					title: 'Nature Is Perfectly Fine',
					text: 'Three nature toys, three Not Bad For Slops. It’s consistent, I’ll give it that.',
					holds:
						nature.length === 3 && nature.every(({ quality }) => quality === 'Not Bad For Slop'),
					bars: [],
					rows: marks('quality', [['Nature', nature]])
				}
			]
		},
		{
			title: 'Time Period',
			findings: [
				{
					title: 'How Every Period Did',
					text: `Mostly fine until 1914. Then the trouble starts. Which, I suppose, is at least thematically coherent.${olderHolds ? ' It’s the same for v1, for v2 to v5 and since v6, so I can’t pin it on a prompt.' : ''}`,
					holds: periodsHold,
					otherwise: topOf(periods, isGood, 'comes out Respectable or better'),
					bars: [],
					shares: periods
				}
			]
		}
	]);
}
