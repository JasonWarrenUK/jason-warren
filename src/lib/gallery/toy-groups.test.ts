import { describe, expect, it } from 'vitest';
import { TOY_THEMES, getToysInDisplayOrder } from '$lib/data/toybox.js';
import { applyFacets } from './facets.js';
import { decodeTagSet } from '$lib/url-state.js';
import {
	DEFAULT_GROUPING,
	TOY_SUBJECTS,
	groupForFilters,
	groupQuery,
	groupToys,
	parseGrouping,
	toyFilterParams,
	toyGroupings,
	toyValues
} from './toy-groups.js';

const toys = getToysInDisplayOrder();
const facets = toyGroupings.map(({ by }, index) => ({
	param: toyFilterParams[index],
	label: by,
	values: (toy: (typeof toys)[number]) => toyValues(toy, by)
}));

describe('TOY_SUBJECTS', () => {
	it('gives every theme exactly one subject', () => {
		const covered = TOY_SUBJECTS.flatMap(({ themes }) => themes);
		expect([...covered].sort()).toEqual([...TOY_THEMES].sort());
	});
});

describe.each(toyGroupings)('grouping by $by', ({ by }) => {
	const groups = groupToys(toys, by);

	it('leaves no toy out and shows no empty group', () => {
		expect(new Set(groups.flatMap((group) => group.toys))).toEqual(new Set(toys));
		for (const group of groups) expect(group.toys.length, group.label).toBeGreaterThan(0);
	});

	it('opens a list holding exactly the toys each tile counts', () => {
		for (const group of groups) {
			const params = new URLSearchParams(groupQuery(group));
			const { visible } = applyFacets(toys, facets, (param) => decodeTagSet(params.get(param)));
			expect(visible, group.label).toEqual(group.toys);
		}
	});

	it('recognises its own links', () => {
		for (const group of groups) {
			const found = groupForFilters(new URLSearchParams(groupQuery(group)));
			expect(found).toMatchObject({ by, label: group.label });
		}
	});
});

describe('groupForFilters', () => {
	it('recognises lowercase links from before the values were title-cased', () => {
		expect(groupForFilters(new URLSearchParams('genres=word+game'))?.label).toBe('Word Game');
		expect(groupForFilters(new URLSearchParams('banger=certified+banger'))?.by).toBe('sticker');
	});

	it('is no group without filters, or once the reader changes them', () => {
		for (const query of [
			'',
			'genres=puzzle,strategy',
			'genres=puzzle&themes=maths',
			'themes=history',
			'when=no%20date&genres=puzzle',
			'banger=no%20sticker&when=no%20date',
			'by=genre'
		])
			expect(groupForFilters(new URLSearchParams(query)), query).toBeUndefined();
	});
});

describe('parseGrouping', () => {
	it('falls back to the default for a missing or unknown value', () => {
		expect(parseGrouping('subject')).toBe('subject');
		expect(parseGrouping(null)).toBe(DEFAULT_GROUPING);
		expect(parseGrouping('flavour')).toBe(DEFAULT_GROUPING);
	});
});
