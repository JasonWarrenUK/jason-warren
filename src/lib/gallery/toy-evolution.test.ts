import { describe, expect, it } from 'vitest';
import manifest from '$lib/data/toybox.json';
import { TOY_WHENS, type Toy } from '$lib/data/toybox.js';
import awareness from '$lib/data/toybox-awareness.json';
import {
	MOST_LINES,
	PERIOD_SPANS,
	cellsFor,
	everyLane,
	openingLines,
	scaleTop,
	TEACHING_WORDS,
	awarenessSplit,
	evolutionViews,
	lanesFor,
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

	it('files every toy in a row under exactly one version', () => {
		const bands = versionBands(toysOldestFirst);
		for (const { id } of evolutionViews) {
			for (const lane of everyLane(lanesFor(toysOldestFirst, id))) {
				expect(cellsFor(lane, bands).flat(), `${id}, ${lane.label}`).toEqual(lane.at);
			}
		}
	});

	it('opens each line graph with few enough lines to read, all of them real rows', () => {
		for (const { id } of evolutionViews) {
			const lanes = lanesFor(toysOldestFirst, id);
			const opening = openingLines(lanes);
			expect(opening.length, id).toBe(id === 'sticker' ? lanes.length - 1 : MOST_LINES);
			expect(lanes.map(({ label }) => label)).toEqual(expect.arrayContaining(opening));
		}
	});

	it('puts every period in one span, in order', () => {
		expect(PERIOD_SPANS.flatMap(({ ranges }) => ranges)).toEqual(TOY_WHENS);
	});

	it('gives every row its own name, and a broad row exactly the toys in its parts', () => {
		for (const { id } of evolutionViews) {
			const lanes = lanesFor(toysOldestFirst, id);
			const labels = everyLane(lanes).map(({ label }) => label);
			expect(new Set(labels).size, id).toBe(labels.length);
			expect(new Set(lanes.flatMap(({ at }) => at)).size, id).toBe(toysOldestFirst.length);
			for (const { at, parts } of lanes.filter((lane) => lane.parts)) {
				expect(new Set(parts?.flatMap((part) => part.at))).toEqual(new Set(at));
				expect(new Set(at).size).toBe(at.length);
			}
		}
	});

	it('fits the scale to the tallest share', () => {
		expect([[], [0.2, 0.1], [0.26], [0.5], [0.51, 0]].map(scaleTop)).toEqual([
			0.25, 0.25, 0.5, 0.5, 1
		]);
	});

	it.each(TEACHING_WORDS)('counts v$version’s words on teaching from its text', (entry) => {
		const text = prompts[`../data/toybox-prompts/v${entry.version}.md`];
		const bullet =
			/- (?:\*\*First play|(?:The game should be )?[Ss]elf-explanatory)[^]*?(?=\n- |\n#)/.exec(
				text
			)?.[0];
		expect(bullet?.match(/\S*[\p{L}\d]\S*/gu)?.length).toBe(entry.words);
	});
});
