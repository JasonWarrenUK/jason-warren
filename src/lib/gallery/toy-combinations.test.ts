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
import { lanesFor } from './toy-evolution.js';
import { isBad, isWorked } from './toy-findings.js';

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
		expect(combinationCaption(toys, navigation)).toContain(`of ${all}, against`);
	});

	// The copy says these outright, so a toy that breaks one needs new words.
	it('still has the toys its findings claim', () => {
		const madeBy = (version: number): Toy[] =>
			toys.filter(({ prompt, quality }) => prompt === version && quality === 'Certified Banger');
		expect(toys.filter((toy) => isBad(toy) && !isWorked(toy))).toEqual([]);
		expect(madeBy(6).every(isWorked)).toBe(true);
		expect(madeBy(7).some(isWorked)).toBe(false);
		const bangers = lanesFor(toys, 'theme').map(
			({ at }) => at.filter((position) => toys[position].quality === 'Certified Banger').length
		);
		expect(bangers.slice(1).every((count) => count < bangers[0])).toBe(true);
		expect(bangers.filter((count) => count === 1)).toHaveLength(3);
		const isDeduction = (toy: Toy): boolean => toy.genres.includes('Deduction');
		expect(toys.filter((toy) => toy.prompt > 1 && isDeduction(toy) && isBad(toy))).toEqual([]);
	});

	it('gives every finding something to look at', () => {
		for (const { title, bars, rows } of findings) {
			expect(
				bars.length + (rows?.rows.flatMap((row) => row.toys).length ?? 0),
				title
			).toBeGreaterThan(0);
		}
	});
});
