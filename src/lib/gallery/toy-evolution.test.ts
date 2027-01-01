import { describe, expect, it } from 'vitest';
import manifest from '$lib/data/toybox.json';
import type { Toy } from '$lib/data/toybox.js';
import awareness from '$lib/data/toybox-awareness.json';
import { awarenessSplit, evolutionViews, lanesFor, versionBands } from './toy-evolution.js';

const toysOldestFirst: Toy[] = manifest.toys;

describe('the evolution chart', () => {
	it('puts every toy in exactly one version band, in build order', () => {
		let next = 0;
		for (const { start, count } of versionBands(toysOldestFirst)) {
			expect(start).toBe(next);
			next += count;
		}
		expect(next).toBe(toysOldestFirst.length);
	});

	it.each(evolutionViews)('gives every toy a row in the $label view', ({ id }) => {
		const placed = new Set(lanesFor(toysOldestFirst, id).flatMap(({ at }) => at));
		expect(placed.size).toBe(toysOldestFirst.length);
	});

	it('only judges awareness from the first prompt that had labels to read', () => {
		const judged = Object.values(awarenessSplit(toysOldestFirst)).flat();
		expect(judged.length).toBe(Object.keys(awareness.toys).length);
		expect(judged.every((toy) => toy.prompt >= 2)).toBe(true);
	});
});
