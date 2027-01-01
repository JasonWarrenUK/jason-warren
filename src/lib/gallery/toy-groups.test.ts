import { describe, expect, it } from 'vitest';
import { NO_DATE, TOY_THEMES, TOY_WHENS, getToysInDisplayOrder } from '$lib/data/toybox.js';
import { applyFacets } from './facets.js';
import { decodeTagSet } from '$lib/url-state.js';
import {
	DEFAULT_GROUPING,
	TOY_SUBJECTS,
	filterHeading,
	groupForFilters,
	groupQuery,
	groupTopics,
	groupToys,
	measurePeriod,
	modernToyQuery,
	parseGrouping,
	tileCovers,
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

	it('files a lone theme under subjects', () => {
		expect(groupForFilters(new URLSearchParams('themes=maths'))).toEqual({
			by: 'subject',
			label: 'Maths'
		});
	});

	it('is no group without filters, or once the reader changes them', () => {
		for (const query of [
			'',
			'genres=placement,design',
			'genres=placement&themes=maths',
			'themes=history',
			'when=no%20date&genres=placement',
			'banger=respectable&iterations=one%20shot',
			'by=genre'
		])
			expect(groupForFilters(new URLSearchParams(query)), query).toBeUndefined();
	});
});

describe('modernToyQuery', () => {
	/** The rewritten link's filters, decoded, or undefined when it was left alone. */
	const rewritten = (query: string): Record<string, string[]> | undefined => {
		const modern = modernToyQuery(new URLSearchParams(query));
		return (
			modern && Object.fromEntries([...modern].map(([key, raw]) => [key, [...decodeTagSet(raw)]]))
		);
	};

	it('sends each retired sticker to where it went', () => {
		expect(rewritten('banger=no+sticker')).toEqual({ banger: ['Not Bad For Slop'] });
		expect(rewritten('banger=Fine%20I%20Guess%3F')).toEqual({ banger: ['Not Bad For Slop'] });
		expect(rewritten('banger=one-shot+banger')).toEqual({
			banger: ['Certified Banger'],
			iterations: ['One Shot']
		});
		expect(rewritten("banger=director's+cut")).toEqual({ iterations: ["Director's Cut"] });
	});

	it('keeps the other filters, and a current sticker beside a retired one', () => {
		expect(rewritten("banger=proper+stinker,director's+cut&genres=placement")).toEqual({
			banger: ['proper stinker'],
			genres: ['placement'],
			iterations: ["Director's Cut"]
		});
	});

	it('leaves current links alone', () => {
		for (const current of ['', 'banger=certified+banger', "iterations=director's+cut", 'when=x'])
			expect(rewritten(current), current).toBeUndefined();
	});

	it('only ever points at a tile or a pair of filters that has toys', () => {
		for (const old of ['no sticker', 'one-shot banger', "director's cut"]) {
			const params = modernToyQuery(new URLSearchParams({ banger: old }))!;
			const { visible } = applyFacets(toys, facets, (param) => decodeTagSet(params.get(param)));
			expect(visible.length, old).toBeGreaterThan(0);
		}
	});
});

describe('groupTopics', () => {
	it('lists every theme a subject’s toys carry, each opening what it counts', () => {
		for (const group of groupToys(toys, 'subject')) {
			const topics = groupTopics(group);
			expect(topics.length, group.label).toBeGreaterThan(0);
			for (const { label, count, query } of topics) {
				expect(new URLSearchParams(query).get('themes')).not.toBe('');
				const picked = decodeTagSet(new URLSearchParams(query).get('themes'));
				expect([...picked], label).toEqual([label]);
				expect(
					toys.filter((toy) => toy.themes.includes(label)),
					label
				).toHaveLength(count);
			}
		}
	});

	it('gives the other groupings none', () => {
		for (const group of groupToys(toys, 'genre')) expect(groupTopics(group)).toEqual([]);
	});
});

describe('filterHeading', () => {
	const rows = (picks: Record<string, string[]>) =>
		Object.entries(picks).map(([param, values]) => ({ param, active: new Set(values) }));

	it('names what is picked', () => {
		expect(filterHeading(rows({ themes: ['Maths'] }))).toBe('Maths');
		expect(filterHeading(rows({ genres: ['Placement'], themes: ['Maths'] }))).toBe(
			'Placement + Maths'
		);
	});

	it('leaves out a subject its own theme already implies, and no other', () => {
		const sorting = 'Numbers, Games & Sorting';
		expect(filterHeading(rows({ subjects: [sorting], themes: ['Maths'] }))).toBe('Maths');
		expect(filterHeading(rows({ subjects: [sorting], themes: ['War'] }))).toBe(`${sorting} + War`);
	});

	it('says nothing for no filters or too many to list', () => {
		expect(filterHeading(rows({ genres: [] }))).toBeUndefined();
		expect(filterHeading(rows({ genres: ['a', 'b'], when: ['c', 'd'] }))).toBeUndefined();
	});
});

describe('measurePeriod', () => {
	it('reads the length and the era', () => {
		expect(measurePeriod('3300 to 1250 BCE', 2026)).toEqual({ years: 2050, era: 'BCE' });
		expect(measurePeriod('1 to 400 CE', 2026)).toEqual({ years: 399, era: 'CE' });
		expect(measurePeriod('2007 to Now', 2026)).toEqual({ years: 19, era: 'CE' });
		expect(measurePeriod('Before 3300 BCE', 2026)).toEqual({ era: 'BCE' });
		expect(measurePeriod(NO_DATE, 2026)).toEqual({});
	});

	it('has no period on the list that straddles BCE and CE', () => {
		for (const range of TOY_WHENS) expect(range).not.toMatch(/BCE to .*(CE|\d)$/);
	});

	it('gives every closed period on the list a positive length', () => {
		for (const range of TOY_WHENS) {
			const { years } = measurePeriod(range, 2026);
			if (range === NO_DATE || range.startsWith('Before ')) expect(years, range).toBeUndefined();
			else expect(years, range).toBeGreaterThan(0);
		}
	});
});

describe('parseGrouping', () => {
	it('falls back to the default for a missing or unknown value', () => {
		expect(parseGrouping('subject')).toBe('subject');
		expect(parseGrouping(null)).toBe(DEFAULT_GROUPING);
		expect(parseGrouping('flavour')).toBe(DEFAULT_GROUPING);
	});
});

describe.each(toyGroupings)('tileCovers for $by', ({ by }) => {
	const groups = groupToys(toys, by);
	const covers = tileCovers(groups);

	it('pictures only toys from the group, as one picture or four', () => {
		for (const group of groups) {
			const shown = covers.get(group) ?? [];
			expect([0, 1, 4], group.label).toContain(shown.length);
			for (const toy of shown) expect(group.toys).toContain(toy);
		}
	});

	it('gives every pictured tile at least one picture no earlier tile used', () => {
		const used = new Set<string>();
		for (const group of groups) {
			const shown = covers.get(group) ?? [];
			if (shown.length > 0)
				expect(
					shown.some((toy) => !used.has(toy.slug)),
					group.label
				).toBe(true);
			for (const toy of shown) used.add(toy.slug);
		}
	});
});
