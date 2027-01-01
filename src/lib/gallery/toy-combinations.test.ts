import { describe, expect, it } from 'vitest';
import {
	TOY_ITERATIONS,
	TOY_QUALITIES,
	LIVE_THEMES,
	TOY_WHENS,
	getToysInBuildOrder,
	type Toy
} from '$lib/data/toybox.js';
import {
	COMBINATIONS,
	combinationCaption,
	combinationFindings,
	combinationOf,
	slicesOf
} from './toy-combinations.js';

const toys = getToysInBuildOrder();
const findings = combinationFindings(toys).flatMap((group) => group.findings);

describe('the twenty combinations', () => {
	it('puts every toy in exactly one', () => {
		const placed = TOY_QUALITIES.flatMap((quality) =>
			TOY_ITERATIONS.flatMap((iterations) => combinationOf(toys, quality, iterations))
		);
		expect(COMBINATIONS).toBe(20);
		expect(new Set(placed).size).toBe(toys.length);
		expect(placed).toHaveLength(toys.length);
	});

	it('can be split by everything a toy is tagged with, each name once', () => {
		const ids = slicesOf(toys).flatMap(({ slices }) => slices.map(({ id }) => id));
		expect(new Set(ids).size).toBe(ids.length);
		for (const theme of LIVE_THEMES) expect(ids).toContain(`theme:${theme}`);
		const used = TOY_WHENS.filter((range) => toys.some(({ when }) => when.includes(range)));
		for (const range of used) expect(ids).toContain(`when:${range}`);
	});

	it('counts a slice against the whole box', () => {
		const navigation = slicesOf(toys)[1].slices.find(({ label }) => label === 'Navigation');
		const all = navigation?.toys.length;
		expect(combinationCaption(toys, navigation)).toContain(`of ${all}), against`);
	});

	// Nobody is about to reword anything when the nightly toy arrives.
	describe('when a new toy makes a claim untrue', () => {
		const titled = (list: Toy[], title: string) =>
			combinationFindings(list)
				.flatMap((group) => group.findings)
				.find((finding) => finding.title === title);
		const arrival = (changes: Partial<Toy>): Toy => ({
			...toys[toys.length - 1],
			slug: 'tonight',
			...changes
		});

		it('drops a claim the toy breaks', () => {
			const unloved = arrival({ quality: 'Damp Squib', iterations: 'One Shot' });
			expect(combinationCaption(toys)).toContain('without a fight');
			expect(combinationCaption([...toys, unloved])).not.toContain('without a fight');
			const worse = toys.map((toy): Toy => ({ ...toy, quality: 'Damp Squib' }));
			expect(titled(worse, 'Nature Is Perfectly Fine')).toBeUndefined();
		});

		it('keeps the picture of every subject, with words that are still true', () => {
			const allBangers = toys.map((toy): Toy => ({ ...toy, quality: 'Certified Banger' }));
			const finding = titled(allBangers, 'How Every Subject Did');
			expect(finding?.text).toContain('100% of the time');
			expect(finding?.shares?.rows.length).toBeGreaterThan(0);
		});

		it('copes with any theme, genre, period or sticker turning up', () => {
			const arrivals = [
				...LIVE_THEMES.map((theme) => arrival({ themes: [theme] })),
				...TOY_WHENS.map((range) => arrival({ when: [range] })),
				...new Set(toys.flatMap(({ genres }) => genres))
			].map((next) => (typeof next === 'string' ? arrival({ genres: [next] }) : next));
			for (const toy of arrivals) {
				for (const quality of TOY_QUALITIES) {
					for (const group of combinationFindings([...toys, { ...toy, quality }])) {
						for (const { title, text } of group.findings) {
							expect(text, title).not.toMatch(/^$|NaN|undefined/);
						}
					}
				}
			}
		});
	});

	it('gives every finding something to look at', () => {
		for (const { title, bars, rows, shares } of findings) {
			expect(
				bars.length + ((rows ?? shares)?.rows.flatMap((row) => row.toys).length ?? 0),
				title
			).toBeGreaterThan(0);
		}
	});
});
