import { describe, it, expect } from 'vitest';
import { countField, countTags, filterByField, filterByTags } from './tag-filter.js';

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

describe('countField and filterByField', () => {
	const toys = [
		{ slug: 'a', genres: ['puzzle'], themes: ['history', 'time'] },
		{ slug: 'b', genres: ['deduction', 'mystery'], themes: ['theatre', 'time'] },
		{ slug: 'c', genres: ['puzzle'], themes: ['mythology', 'religion'] }
	];

	it('counts any string-list field the same way countTags does', () => {
		expect(countField(toys, (toy) => toy.genres)).toEqual([
			{ tag: 'puzzle', count: 2 },
			{ tag: 'deduction', count: 1 },
			{ tag: 'mystery', count: 1 }
		]);
	});

	it('matches any selected value within a field, and ANDs across fields when chained', () => {
		const byTheme = filterByField(toys, (toy) => toy.themes, new Set(['time']));
		expect(byTheme.map((toy) => toy.slug)).toEqual(['a', 'b']);
		const both = filterByField(byTheme, (toy) => toy.genres, new Set(['puzzle']));
		expect(both.map((toy) => toy.slug)).toEqual(['a']);
		expect(filterByField(toys, (toy) => toy.genres, new Set())).toBe(toys);
	});
});
