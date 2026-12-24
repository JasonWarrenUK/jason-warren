/**
 * Contract tests for toybox.json, mirroring toybox.schema.json. The nightly
 * job appends to this file unattended, so a malformed entry should fail the
 * suite rather than ship a broken card.
 */
import { describe, it, expect } from 'vitest';
import { existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import toyboxManifest from './toybox.json';
import toyboxSchema from './toybox.schema.json';
import {
	BANGER_LABEL,
	NO_DATE,
	NO_PLACE,
	REWORKED_LABEL,
	STINKER_LABEL,
	TOY_GENRES,
	TOY_PLACES,
	TOY_THEMES,
	TOY_WHENS,
	TOY_WHERES,
	UNSTICKERED_LABEL,
	currentToySlug,
	describeSetting,
	getToysInDisplayOrder,
	toyImagePath,
	type Toy
} from './toybox.js';

import { TOY_SUBJECTS } from '$lib/gallery/toy-groups.js';

const toySchema = toyboxSchema.$defs.Toy;
const requiredFields = toySchema.required;
const allowedFields = new Set(Object.keys(toySchema.properties));
const slugPattern = new RegExp(toySchema.properties.slug.pattern);
const urlPattern = new RegExp(toySchema.properties.url.pattern);
const datePattern = new RegExp(toySchema.properties.date.pattern);
const summaryMax = toySchema.properties.summary.maxLength;
const genresRule = toySchema.properties.genres;
const themesRule = toySchema.properties.themes;
const settingRules = toySchema.properties.setting.properties;
const structuredFields = ['genres', 'themes', 'setting'];
const staticDir = fileURLToPath(new URL('../../../static', import.meta.url));

const toys = toyboxManifest.toys as Record<string, unknown>[];

describe('toybox.json schema conformance', () => {
	it('has at least one toy', () => {
		expect(toys.length).toBeGreaterThan(0);
	});

	it('every toy has exactly the schema fields, with non-empty strings where text is required', () => {
		for (const toy of toys) {
			for (const field of requiredFields.filter((name) => !structuredFields.includes(name))) {
				expect(typeof toy[field], `${String(toy.slug)}.${field}`).toBe('string');
				expect((toy[field] as string).trim(), `${String(toy.slug)}.${field}`).not.toBe('');
			}
			for (const key of Object.keys(toy)) {
				expect(allowedFields.has(key), `unexpected field ${String(toy.slug)}.${key}`).toBe(true);
			}
		}
	});

	it('slugs are kebab-case and unique', () => {
		const slugs = toys.map((toy) => toy.slug as string);
		for (const slug of slugs) expect(slug).toMatch(slugPattern);
		expect(new Set(slugs).size).toBe(slugs.length);
	});

	it('former slugs are kebab-case, belong to one toy and never shadow a live slug', () => {
		const live = new Set(toys.map((toy) => toy.slug as string));
		const former = toys.flatMap((toy) => (toy.formerSlugs as string[] | undefined) ?? []);
		for (const slug of former) {
			expect(slug).toMatch(slugPattern);
			expect(live.has(slug), `${slug} is still a live slug`).toBe(false);
		}
		expect(new Set(former).size).toBe(former.length);
	});

	it('banger, stinker and reworked are each either absent or exactly true', () => {
		for (const toy of toys) {
			if ('banger' in toy) expect(toy.banger, String(toy.slug)).toBe(true);
			if ('stinker' in toy) expect(toy.stinker, String(toy.slug)).toBe(true);
			if ('reworked' in toy) expect(toy.reworked, String(toy.slug)).toBe(true);
		}
	});

	it("the schema lets a Director's Cut sit alongside either verdict", () => {
		expect(toySchema.properties.reworked).toMatchObject({ const: true });
		expect(toySchema.not.required).not.toContain('reworked');
	});

	it('no toy is both a Certified Banger and a Proper Stinker', () => {
		const both = toys.filter((toy) => 'banger' in toy && 'stinker' in toy).map((toy) => toy.slug);
		expect(both).toEqual([]);
	});

	it('the schema itself forbids a toy carrying both marks', () => {
		expect(toySchema.not).toEqual({ required: ['banger', 'stinker'] });
	});

	it("titles drop the artifact's 'Toybox · ' prefix", () => {
		for (const toy of toys) expect(toy.title as string, String(toy.slug)).not.toMatch(/^Toybox\b/i);
	});

	it('urls are unique claude.ai artifact links', () => {
		const urls = toys.map((toy) => toy.url as string);
		for (const url of urls) expect(url).toMatch(urlPattern);
		expect(new Set(urls).size).toBe(urls.length);
	});

	it('dates are real UTC dates or timestamps, appended in order', () => {
		const dates = toys.map((toy) => toy.date as string);
		for (const date of dates) {
			expect(date).toMatch(datePattern);
			const parsed = new Date(date.length > 10 ? date : `${date}T00:00:00Z`);
			expect(`${parsed.toISOString().slice(0, 19)}Z`.slice(0, date.length)).toBe(date);
		}
		for (let i = 1; i < dates.length; i++) {
			const [before, after] = [dates[i - 1], dates[i]];
			// Compare at the precision both share: a bare date says nothing about the hour.
			const shared = Math.min(before.length, after.length);
			expect(
				after.slice(0, shared) >= before.slice(0, shared),
				`${after} comes after ${before}`
			).toBe(true);
		}
	});

	it(`summaries stay within ${summaryMax} characters and avoid em-dashes`, () => {
		for (const toy of toys) {
			const summary = toy.summary as string;
			expect(summary.length, String(toy.slug)).toBeLessThanOrEqual(summaryMax);
			expect(summary, String(toy.slug)).not.toContain('\u2014');
		}
	});
	it(`every toy has ${genresRule.minItems} to ${genresRule.maxItems} genres from the genre list`, () => {
		for (const toy of toys) {
			const genres = toy.genres as string[];
			expect(Array.isArray(genres), String(toy.slug)).toBe(true);
			expect(genres.length, String(toy.slug)).toBeGreaterThanOrEqual(genresRule.minItems);
			expect(genres.length, String(toy.slug)).toBeLessThanOrEqual(genresRule.maxItems);
			expect(new Set(genres).size, String(toy.slug)).toBe(genres.length);
			for (const genre of genres) expect(TOY_GENRES, String(toy.slug)).toContain(genre);
		}
	});

	it(`every toy has ${themesRule.minItems} to ${themesRule.maxItems} themes from the theme list`, () => {
		for (const toy of toys) {
			const themes = toy.themes as string[];
			expect(Array.isArray(themes), String(toy.slug)).toBe(true);
			expect(themes.length, String(toy.slug)).toBeGreaterThanOrEqual(themesRule.minItems);
			expect(themes.length, String(toy.slug)).toBeLessThanOrEqual(themesRule.maxItems);
			expect(new Set(themes).size, String(toy.slug)).toBe(themes.length);
			for (const theme of themes) expect(TOY_THEMES, String(toy.slug)).toContain(theme);
		}
	});

	it.each([
		{ half: 'when', values: TOY_WHENS, unsaid: NO_DATE },
		{ half: 'where', values: TOY_WHERES, unsaid: NO_PLACE }
	] as const)('every toy has a setting with a valid `$half`', ({ half, values, unsaid }) => {
		const rule = settingRules[half];
		for (const toy of toys) {
			const slug = String(toy.slug);
			const setting = toy.setting as Record<string, string[]> | undefined;
			expect(Object.keys(setting ?? {}).sort(), `${slug}.setting`).toEqual(['when', 'where']);
			const given = setting![half];
			expect(Array.isArray(given), `${slug}.setting.${half}`).toBe(true);
			expect(given.length, slug).toBeGreaterThanOrEqual(rule.minItems);
			expect(new Set(given).size, slug).toBe(given.length);
			for (const value of given) expect(values, slug).toContain(value);
			if (half === 'when') {
				expect(given, `${slug} oldest first`).toEqual(
					values.filter((value) => given.includes(value))
				);
			}
			// "None" cannot sit beside an answer.
			if (given.includes(unsaid)) expect(given, slug).toEqual([unsaid]);
		}
	});

	it('keeps the genre and theme lists apart and free of retired tags', () => {
		expect(TOY_GENRES.filter((genre) => TOY_THEMES.includes(genre))).toEqual([]);
		for (const retired of ['Old English', 'Bronze Age', 'Calendars', 'Maya']) {
			expect([...TOY_GENRES, ...TOY_THEMES]).not.toContain(retired);
		}
	});

	it('has no theme whose toys all sit inside another theme', () => {
		// Never retag a toy to get past this. A real overlap is Jason's to settle:
		// he drops the theme, or allows it here because it will outgrow the other.
		const allowed = ['Religion < Mythology'];
		const slugsBy = new Map(
			TOY_THEMES.map((theme) => [
				theme,
				toys.filter((toy) => (toy.themes as string[]).includes(theme)).map((toy) => toy.slug)
			])
		);
		const subsets = TOY_THEMES.flatMap((inner) =>
			TOY_THEMES.filter((outer) => {
				const [few, many] = [slugsBy.get(inner)!, slugsBy.get(outer)!];
				return few.length < many.length && few.every((slug) => many.includes(slug));
			}).map((outer) => `${inner} < ${outer}`)
		);
		expect(subsets.filter((pair) => !allowed.includes(pair))).toEqual([]);
	});

	it('title-cases every tag and heading, with ampersands for "and"', () => {
		const small = ['to', 'of', 'the', 'a', 'in'];
		const headings = [...TOY_SUBJECTS, ...TOY_PLACES].map(({ label }) => label);
		const stickers = [BANGER_LABEL, STINKER_LABEL, REWORKED_LABEL, UNSTICKERED_LABEL];
		const lists = [TOY_GENRES, TOY_THEMES, TOY_WHENS, TOY_WHERES, headings, stickers];
		for (const tag of lists.flat()) {
			expect(tag).not.toMatch(/\band\b/i);
			tag.split(/[ -]/).forEach((word, index) => {
				if (index === 0 || !small.includes(word)) expect(word, tag).toMatch(/^[A-Z0-9&]/);
			});
		}
	});

	it('a toy has alt text exactly when its screenshot exists', () => {
		for (const toy of toys) {
			const hasImage = existsSync(`${staticDir}${toyImagePath(toy.slug as string)}`);
			const alt = toy.imageAlt as string | undefined;
			expect(
				alt !== undefined,
				`${String(toy.slug)}: screenshot ${hasImage ? 'exists without' : 'missing for'} imageAlt`
			).toBe(hasImage);
			if (alt !== undefined) expect(alt.trim(), String(toy.slug)).not.toBe('');
		}
	});

	it('every screenshot in static/gallery/toybox belongs to a toy', () => {
		const slugs = new Set(toys.map((toy) => toy.slug as string));
		const orphans = readdirSync(`${staticDir}/gallery/toybox`).filter(
			(file) => !slugs.has(file.replace(/\.webp$/, ''))
		);
		expect(orphans).toEqual([]);
	});
});

describe('describeSetting', () => {
	it('gives when then where, leaving out whichever half the toy never says', () => {
		expect(describeSetting({ when: ['1200 to 1350'], where: ['Wales'] })).toBe(
			'1200 to 1350, Wales'
		);
		expect(describeSetting({ when: [NO_DATE], where: ['Wales'] })).toBe('Wales');
		expect(describeSetting({ when: ['1200 to 1350'], where: [NO_PLACE] })).toBe('1200 to 1350');
		expect(describeSetting({ when: [NO_DATE], where: [NO_PLACE] })).toBeUndefined();
	});

	it('names two places and counts the rest once there are more than three', () => {
		const when = [NO_DATE];
		expect(describeSetting({ when, where: ['Wales', 'France', 'Italy'] })).toBe(
			'Wales, France, Italy'
		);
		expect(describeSetting({ when, where: ['Wales', 'France', 'Italy', 'Iraq'] })).toBe(
			'Wales, France and 2 more'
		);
	});
});

describe('describeSetting year ranges', () => {
	const when = (...ranges: string[]): string | undefined =>
		describeSetting({ when: ranges, where: [NO_PLACE] });

	it('joins neighbouring ranges and keeps separate ones apart', () => {
		expect(when('500 to 800 CE', '800 to 1050 CE')).toBe('500 to 1050 CE');
		expect(when('3300 to 1200 BCE', '1200 to 500 BCE')).toBe('3300 to 500 BCE');
		expect(when('1200 to 500 BCE', '500 BCE to 500 CE', '500 to 800 CE')).toBe(
			'1200 BCE to 800 CE'
		);
		expect(when('800 to 1050 CE', '1050 to 1200')).toBe('800 CE to 1200');
		expect(when('1050 to 1200', '1914 to 1945')).toBe('1050 to 1200, 1914 to 1945');
		expect(when('Before 3300 BCE', '3300 to 1200 BCE')).toBe('Before 1200 BCE');
	});

	it('leaves every single range as the list words it', () => {
		for (const range of TOY_WHENS.filter((value) => value !== NO_DATE)) {
			expect(when(range)).toBe(range);
		}
	});

	it('meets end to end, so no year falls between two ranges', () => {
		const ranges = TOY_WHENS.filter((value) => value !== NO_DATE);
		expect(when(...ranges)).toBe('Before Now');
	});
});

describe('currentToySlug', () => {
	it("sends a renamed toy's old slug on to its new one", () => {
		expect(currentToySlug('sulis-minerva')).toBe('ten-thousand-names');
	});

	it('knows nothing of slugs no toy ever had, or of live ones', () => {
		expect(currentToySlug('no-such-toy')).toBeUndefined();
		expect(currentToySlug('ten-thousand-names')).toBeUndefined();
	});
});

describe('getToysInDisplayOrder', () => {
	const toy = (slug: string, date: string, mark?: 'banger' | 'stinker' | 'reworked'): Toy =>
		({ slug, date, ...(mark ? { [mark]: true } : {}) }) as Toy;

	it('shows every toy once', () => {
		expect(getToysInDisplayOrder()).toHaveLength(toys.length);
		expect(new Set(getToysInDisplayOrder().map((t) => t.slug)).size).toBe(toys.length);
	});

	it('puts every Certified Banger before every other toy', () => {
		const ordered = getToysInDisplayOrder();
		const firstPlain = ordered.findIndex((t) => !t.banger);
		expect(ordered.slice(firstPlain).some((t) => t.banger)).toBe(false);
	});

	it('puts every Proper Stinker after every other toy', () => {
		const ordered = getToysInDisplayOrder();
		const firstStinker = ordered.findIndex((t) => t.stinker);
		if (firstStinker === -1) return;
		expect(ordered.slice(firstStinker).every((t) => t.stinker)).toBe(true);
	});

	it("ignores the Director's Cut when sorting", () => {
		const plain = [
			toy('old', '2026-12-09'),
			toy('mid', '2026-12-10', 'stinker'),
			toy('new', '2026-12-11')
		];
		const recut = [
			toy('old', '2026-12-09', 'reworked'),
			{ ...toy('mid', '2026-12-10', 'stinker'), reworked: true },
			toy('new', '2026-12-11')
		];
		const slugs = (list: Toy[]): string[] => getToysInDisplayOrder(list).map((t) => t.slug);
		expect(slugs(recut)).toEqual(slugs(plain));
	});

	it('orders each group newest first, by day', () => {
		const ordered = getToysInDisplayOrder([
			toy('old-stinker', '2026-12-08', 'stinker'),
			toy('old-banger', '2026-12-09', 'banger'),
			toy('old', '2026-12-09'),
			toy('new-stinker', '2026-12-13', 'stinker'),
			toy('new-banger', '2026-12-11', 'banger'),
			toy('new', '2026-12-12')
		]);
		expect(ordered.map((t) => t.slug)).toEqual([
			'new-banger',
			'old-banger',
			'new',
			'old',
			'new-stinker',
			'old-stinker'
		]);
	});

	it('orders same-day toys by time when both have one, whatever the file order', () => {
		const ordered = getToysInDisplayOrder([
			toy('evening', '2026-12-12T21:00:00Z'),
			toy('morning', '2026-12-12T03:41:07Z')
		]);
		expect(ordered.map((t) => t.slug)).toEqual(['evening', 'morning']);
	});

	it('falls back to the later-appended toy as newer when a same-day toy has no time', () => {
		const ordered = getToysInDisplayOrder([
			toy('first', '2026-12-09'),
			toy('second', '2026-12-09T08:00:00Z'),
			toy('third', '2026-12-09')
		]);
		expect(ordered.map((t) => t.slug)).toEqual(['third', 'second', 'first']);
	});
});
