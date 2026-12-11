import { describe, it, expect } from 'vitest';
import { countTags, filterByTags } from './tag-filter.js';

const items = [
	{ slug: 'a', tags: ['puzzle', 'history'] },
	{ slug: 'b', tags: ['puzzle', 'maya'] },
	{ slug: 'c', tags: ['strategy', 'history'] },
	{ slug: 'd', tags: ['mystery'] }
];

describe('countTags', () => {
	it('orders by count, then alphabetically', () => {
		expect(countTags(items)).toEqual([
			{ tag: 'history', count: 2 },
			{ tag: 'puzzle', count: 2 },
			{ tag: 'maya', count: 1 },
			{ tag: 'mystery', count: 1 },
			{ tag: 'strategy', count: 1 }
		]);
	});

	it('returns nothing for no items', () => {
		expect(countTags([])).toEqual([]);
	});
});

describe('filterByTags', () => {
	const slugs = (active: string[]): string[] =>
		filterByTags(items, new Set(active)).map((item) => item.slug);

	it('shows everything when nothing is selected', () => {
		expect(slugs([])).toEqual(['a', 'b', 'c', 'd']);
	});

	it('matches any selected tag, keeping the original order', () => {
		expect(slugs(['maya', 'strategy'])).toEqual(['b', 'c']);
		expect(slugs(['history'])).toEqual(['a', 'c']);
	});

	it('ignores a selected tag no item carries', () => {
		expect(slugs(['nonsense'])).toEqual([]);
		expect(slugs(['nonsense', 'mystery'])).toEqual(['d']);
	});
});
