import { describe, it, expect } from 'vitest';
import { applyFacets, type Facet } from './facets.js';

interface Item {
	slug: string;
	players: string[];
	tags: string[];
}

const items: Item[] = [
	{ slug: 'a', players: ['solo'], tags: ['rpg', 'history'] },
	{ slug: 'b', players: ['solo'], tags: ['rpg'] },
	{ slug: 'c', players: ['multiplayer'], tags: ['card game'] },
	{ slug: 'd', players: ['solo', 'multiplayer'], tags: ['card game', 'history'] }
];

const facets: Facet<Item>[] = [
	{ param: 'players', label: 'Players', values: (item) => item.players },
	{ param: 'tags', label: 'Tags', values: (item) => item.tags }
];

function run(selection: Record<string, string[]>) {
	return applyFacets(items, facets, (param) => new Set(selection[param] ?? []));
}

const countsOf = (result: ReturnType<typeof run>, param: string): Record<string, number> =>
	Object.fromEntries(
		result.rows.find((row) => row.param === param)!.counts.map(({ tag, count }) => [tag, count])
	);

describe('applyFacets', () => {
	it('shows everything and whole-set counts with nothing selected', () => {
		const result = run({});
		expect(result.visible.map((item) => item.slug)).toEqual(['a', 'b', 'c', 'd']);
		expect(countsOf(result, 'tags')).toEqual({ 'card game': 2, history: 2, rpg: 2 });
	});

	it("narrows a row's counts by the other rows' selections", () => {
		const result = run({ players: ['multiplayer'] });
		expect(countsOf(result, 'tags')).toEqual({ 'card game': 2, history: 1, rpg: 0 });
	});

	it("narrows a row's own counts when one of its chips is picked", () => {
		const result = run({ players: ['multiplayer'] });
		expect(countsOf(result, 'players')).toEqual({ solo: 1, multiplayer: 2 });
	});

	it('counts exactly what picking each chip would show, zero for one that cannot be added', () => {
		const start = { tags: ['history'] };
		const { rows } = run(start);
		for (const { param, counts } of rows) {
			for (const { tag, count } of counts) {
				const before = (start as Record<string, string[]>)[param] ?? [];
				const next = run({ ...start, [param]: [...before, tag] });
				expect(next.visible, `${param}: ${tag}`).toHaveLength(count);
			}
		}
	});

	it('keeps every chip in the row, zero or not, in whole-set order', () => {
		const tags = run({ players: ['multiplayer'] }).rows[1].counts.map(({ tag }) => tag);
		expect(tags).toEqual(['card game', 'history', 'rpg']);
	});

	it('matches every selected value, within a row and across rows', () => {
		expect(run({ tags: ['rpg', 'history'] }).visible.map((item) => item.slug)).toEqual(['a']);
		expect(run({ tags: ['rpg', 'card game'] }).visible).toEqual([]);
		expect(
			run({ players: ['multiplayer'], tags: ['history'] }).visible.map((item) => item.slug)
		).toEqual(['d']);
	});

	it('shows nothing for a link asking for a combination no item has', () => {
		expect(run({ players: ['multiplayer'], tags: ['rpg'] }).visible).toEqual([]);
	});

	it('drops values no item carries and reports them', () => {
		const result = run({ tags: ['nonsense', 'rpg'] });
		const tags = result.rows[1];
		expect([...tags.active]).toEqual(['rpg']);
		expect(tags.unknown).toEqual(['nonsense']);
		expect(result.visible.map((item) => item.slug)).toEqual(['a', 'b']);
	});

	it('treats a selection of only unknown values as no selection', () => {
		const result = run({ tags: ['nonsense'] });
		expect(result.rows[1].active.size).toBe(0);
		expect(result.visible).toHaveLength(4);
	});

	it("matches URL values whatever their case, under the row's own spelling", () => {
		const tags = run({ tags: ['RPG', 'History'] }).rows[1];
		expect([...tags.active]).toEqual(['rpg', 'history']);
		expect(tags.unknown).toEqual([]);
	});

	it('honours a fixed chip order', () => {
		const ordered: Facet<Item>[] = [{ ...facets[0], order: ['multiplayer', 'solo'] }];
		const result = applyFacets(items, ordered, () => new Set());
		expect(result.rows[0].counts.map(({ tag }) => tag)).toEqual(['multiplayer', 'solo']);
	});
});
