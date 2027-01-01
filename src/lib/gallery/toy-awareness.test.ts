import { describe, expect, it } from 'vitest';
import manifest from '$lib/data/toybox.json';
import awareness from '$lib/data/toybox-awareness.json';
import type { Toy } from '$lib/data/toybox.js';
import { TRAITS, awarenessFor, awarenessOf, repeatsOf } from './toy-awareness.js';
import { awarenessSplit, repeatsByTrait } from './toy-repeats.js';

const toys: Toy[] = manifest.toys;

describe('what each build could look up', () => {
	it('has a record for every toy since v2, still true of its labels today', () => {
		const since = toys.filter(({ prompt }) => prompt >= 2);
		expect(Object.keys(awareness.toys)).toEqual(since.map(({ slug }) => slug));
		for (const toy of since) {
			const before = toys[toys.indexOf(toy) - 1];
			expect(
				awarenessOf(toy)?.repeats,
				`${toy.slug} is out of date: run bun run toybox:awareness`
			).toEqual(repeatsOf(toy, before));
		}
	});

	it('splits every judged toy one way or the other', () => {
		const { could, couldNot } = awarenessSplit(toys);
		expect(could.length + couldNot.length).toBe(Object.keys(awareness.toys).length);
	});

	it.each(TRAITS)('fills as many %s squares as there are repeats', (trait) => {
		const { sides, repeats } = repeatsByTrait(toys, trait);
		expect(sides.reduce((sum, { count }) => sum + count, 0)).toBe(repeats.length);
		for (const side of sides) {
			expect(side.toys.filter(({ did }) => did).length).toBe(side.count);
		}
	});

	it('works out what a new build could find from when it started', () => {
		const before: Toy = { ...toys[0], slug: 'before', date: '2027-01-02T04:00:00Z' };
		const at = (date: string, listed: string[] = []) =>
			awarenessFor({ ...toys[0], slug: 'new', date }, before, () => new Set(listed)).lastToy;
		expect(at('2027-01-03T04:00:00Z', ['before'])).toBe('listed');
		expect(at('2027-01-03T04:00:00Z')).toBe('artifact');
		expect(at('2027-01-02T05:00:00Z')).toBe('unseen');
	});

	it('never counts two undated toys as sharing a period', () => {
		const undated: Toy = { ...toys[0], when: ['No Date'] };
		expect(repeatsOf(undated, undated).period).toEqual([]);
	});
});
