/** The shape of one finding about the toys, and the bar that backs it up. */
import type { Toy } from '$lib/data/toybox.js';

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

export interface Share {
	count: number;
	of: number;
}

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
