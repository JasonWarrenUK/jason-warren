/** The shape of one finding about the toys, and the bar that backs it up. */
import { TOY_ITERATIONS, TOY_QUALITIES, type Toy } from '$lib/data/toybox.js';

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
	/** Toys laid out one mark each, in place of bars. */
	rows?: MarkRows;
	/** Groups of different sizes, compared by what share of each is what. */
	shares?: MarkRows;
}

/** Rows of toys, each drawn as its sticker or as how worn its card is. */
export interface MarkRows {
	by: 'quality' | 'iterations';
	rows: Array<{ label: string; toys: Toy[] }>;
}

export interface FindingGroup {
	title: string;
	findings: Finding[];
}

type Judgement = Pick<Toy, 'quality' | 'iterations'>;

/** One of the top two stickers. */
export const isGood = ({ quality }: Judgement): boolean =>
	TOY_QUALITIES.indexOf(quality) <= TOY_QUALITIES.indexOf('Respectable');
/** One of the bottom two. */
export const isBad = ({ quality }: Judgement): boolean =>
	TOY_QUALITIES.indexOf(quality) >= TOY_QUALITIES.indexOf('Damp Squib');
export const isBanger = ({ quality }: Judgement): boolean => quality === 'Certified Banger';
/** It took more than minor polishing: Moderate Meddling or a Director's Cut. */
export const isWorked = ({ iterations }: Judgement): boolean =>
	TOY_ITERATIONS.indexOf(iterations) >= TOY_ITERATIONS.indexOf('Moderate Meddling');

/** Best sticker first, or least work first. */
export function byJudgement(toys: readonly Toy[], by: MarkRows['by']): Toy[] {
	const place = (toy: Toy): number =>
		by === 'quality' ? TOY_QUALITIES.indexOf(toy.quality) : TOY_ITERATIONS.indexOf(toy.iterations);
	return toys.toSorted((a, b) => place(a) - place(b));
}

export interface Share {
	count: number;
	of: number;
}

/** "28%", or nothing at all for an empty group. */
export const asPercent = ({ count, of }: Share): string =>
	of === 0 ? '' : `${Math.round((count / of) * 100)}%`;

/** "all 8" or "3 of 32". */
export const inWords = ({ count, of }: Share): string =>
	count === of ? `all ${of}` : `${count === 0 ? 'none' : count} of ${of}`;

export function barOf(
	label: string,
	toys: readonly Toy[],
	test: (toy: Toy) => boolean
): FindingBar {
	const count = toys.filter(test).length;
	return {
		label,
		fill: toys.length === 0 ? 0 : count / toys.length,
		says: inWords({ count, of: toys.length })
	};
}
