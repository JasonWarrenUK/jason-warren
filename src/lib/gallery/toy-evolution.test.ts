import { describe, expect, it } from 'vitest';
import manifest from '$lib/data/toybox.json';
import type { Toy } from '$lib/data/toybox.js';
import awareness from '$lib/data/toybox-awareness.json';
import {
	TEACHING_WORDS,
	awarenessSplit,
	evolutionViews,
	lanesFor,
	stack,
	versionBands
} from './toy-evolution.js';

const prompts = import.meta.glob<string>('../data/toybox-prompts/v*.md', {
	query: '?raw',
	import: 'default',
	eager: true
});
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

	it('only judges awareness from the first prompt that had genres to look up', () => {
		const { could, couldNot } = awarenessSplit(toysOldestFirst);
		const judged = [...could, ...couldNot];
		expect(judged.length).toBe(Object.keys(awareness.toys).length);
		expect(judged.every((toy) => toy.prompt >= 2)).toBe(true);
	});

	it('keeps every mark in a row clear of the others', () => {
		const column = 7;
		const footprint = 13;
		for (const { id } of evolutionViews) {
			for (const { at } of lanesFor(toysOldestFirst, id)) {
				const offsets = stack(at, column, footprint);
				expect(offsets.length).toBe(at.length);
				at.forEach((position, index) => {
					for (let other = index + 1; other < at.length; other++) {
						const clear =
							(at[other] - position) * column >= footprint || offsets[other] !== offsets[index];
						expect(clear).toBe(true);
					}
				});
			}
		}
	});

	// The bullet that says how to teach a new player, and its sub-bullets.
	it.each(TEACHING_WORDS)('counts v$version’s words on teaching from its text', (entry) => {
		const text = prompts[`../data/toybox-prompts/v${entry.version}.md`];
		const bullet =
			/- (?:\*\*First play|(?:The game should be )?[Ss]elf-explanatory)[^]*?(?=\n- |\n#)/.exec(
				text
			)?.[0];
		expect(bullet?.match(/\S*[\p{L}\d]\S*/gu)?.length).toBe(entry.words);
	});
});
