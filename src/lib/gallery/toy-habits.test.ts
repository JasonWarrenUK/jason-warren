import { describe, expect, it } from 'vitest';
import manifest from '$lib/data/toybox.json';
import habitsFile from '$lib/data/toybox-habits.json';
import type { Toy } from '$lib/data/toybox.js';
import { habitsFor } from './toy-habits.js';

const toys = manifest.toys as Toy[];
const tags = Object.entries(habitsFile.toys);

describe('the habits no prompt asked for', () => {
	it('tags only real toys, with values the findings know', () => {
		const slugs = new Set(toys.map(({ slug }) => slug));
		for (const [slug, { sky, title }] of tags) {
			expect(slugs.has(slug), slug).toBe(true);
			expect(['dark', 'day', 'none']).toContain(sky);
			expect(['trade', 'phrase', 'quote', 'plain']).toContain(title);
		}
	});

	it('uses every habit it tags, so a misspelt one shows up', () => {
		const known = ['orb', 'people', 'job', 'rescue', 'daily', 'opponent', 'hyperlegible'];
		expect(new Set(tags.flatMap(([, { habits }]) => habits))).toEqual(new Set(known));
	});

	it('leaves a toy nobody has tagged out of every count', () => {
		const untagged: Toy = { ...toys[0], slug: 'not-tagged-yet' };
		expect(habitsFor([...toys, untagged])).toEqual(habitsFor(toys));
	});

	it('only puts a sun or moon where there is a sky', () => {
		for (const [slug, { sky, habits }] of tags) {
			if (habits.includes('orb')) expect(sky, slug).not.toBe('none');
		}
	});
});
