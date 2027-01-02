import { describe, expect, it } from 'vitest';
import { LIVE_THEMES, TOY_WHENS, getToysInBuildOrder, type Toy } from '$lib/data/toybox.js';
import { everyLane, lanesFor } from './toy-evolution.js';
import { PAIRS, pairCaption, pairCells, pairFindings } from './toy-pairs.js';

const toys = getToysInBuildOrder();

describe('genre, theme and period crossed', () => {
	it.each(PAIRS)(
		'puts every toy somewhere in $title, and only where both tags are its own',
		(pair) => {
			const columns = lanesFor(toys, pair.columns);
			const placed = new Set<number>();
			for (const row of everyLane(lanesFor(toys, pair.rows))) {
				pairCells(row, columns).forEach((at, index) => {
					for (const position of at) {
						expect(row.at).toContain(position);
						expect(columns[index].at).toContain(position);
						placed.add(position);
					}
				});
			}
			expect(placed.size).toBe(toys.length);
		}
	);

	it('counts the pairings that have a toy', () => {
		expect(pairCaption([toys[0]], PAIRS[0])).toBe('It’s tried 1 of the 1 pairings so far.');
	});

	it('leaves out a pairing Jason chose himself', () => {
		const title = 'Nobody Manages Numbers';
		const find = (list: Toy[]) =>
			pairFindings(list)
				.flatMap(({ findings }) => findings)
				.find((finding) => finding.title === title);
		const counting: Toy = {
			...toys[0],
			slug: 'his-idea',
			genres: ['Management'],
			themes: ['Maths'],
			steered: undefined
		};
		const today = find(toys);
		if (!today) return;
		expect(find([...toys, counting])).toBeUndefined();
		expect(find([...toys, { ...counting, steered: {} } as Toy])?.bars).toEqual(today.bars);
	});

	// A nightly toy arrives with nobody about to reword anything.
	it('only ever says things with something behind them', () => {
		const arrivals: Toy[] = [
			...LIVE_THEMES.map((theme): Partial<Toy> => ({ themes: [theme] })),
			...TOY_WHENS.map((range): Partial<Toy> => ({ when: [range] }))
		].map((changes) => ({ ...toys[toys.length - 1], slug: 'tonight', ...changes }));
		for (const toy of arrivals) {
			for (const { findings } of pairFindings([...toys, toy])) {
				for (const { title, bars, shares } of findings) {
					expect(bars.length + (shares?.rows.length ?? 0), title).toBeGreaterThan(1);
					expect(
						bars.some(({ fill }) => fill > 0) || shares?.rows.every((row) => row.toys.length > 0),
						title
					).toBe(true);
				}
			}
		}
		expect(pairFindings([])).toEqual([]);
	});
});
