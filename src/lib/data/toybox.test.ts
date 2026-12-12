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
	TOY_GENRES,
	TOY_THEMES,
	currentToySlug,
	getToysNewestFirst,
	toyImagePath
} from './toybox.js';

const toySchema = toyboxSchema.$defs.Toy;
const requiredFields = toySchema.required;
const allowedFields = new Set(Object.keys(toySchema.properties));
const slugPattern = new RegExp(toySchema.properties.slug.pattern);
const urlPattern = new RegExp(toySchema.properties.url.pattern);
const datePattern = new RegExp(toySchema.properties.date.pattern);
const summaryMax = toySchema.properties.summary.maxLength;
const genresRule = toySchema.properties.genres;
const themesRule = toySchema.properties.themes;
const staticDir = fileURLToPath(new URL('../../../static', import.meta.url));

const toys = toyboxManifest.toys as Record<string, unknown>[];

describe('toybox.json schema conformance', () => {
	it('has at least one toy', () => {
		expect(toys.length).toBeGreaterThan(0);
	});

	it('every toy has exactly the schema fields, with non-empty strings where text is required', () => {
		for (const toy of toys) {
			for (const field of requiredFields.filter((name) => name !== 'genres' && name !== 'themes')) {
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

	it('banger is either absent or exactly true', () => {
		for (const toy of toys) {
			if ('banger' in toy) expect(toy.banger, String(toy.slug)).toBe(true);
		}
	});

	it("titles drop the artifact's 'Toybox · ' prefix", () => {
		for (const toy of toys) expect(toy.title as string, String(toy.slug)).not.toMatch(/^Toybox\b/i);
	});

	it('urls are unique claude.ai artifact links', () => {
		const urls = toys.map((toy) => toy.url as string);
		for (const url of urls) expect(url).toMatch(urlPattern);
		expect(new Set(urls).size).toBe(urls.length);
	});

	it('dates are real ISO dates, appended in order', () => {
		const dates = toys.map((toy) => toy.date as string);
		for (const date of dates) {
			expect(date).toMatch(datePattern);
			expect(new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10)).toBe(date);
		}
		for (let i = 1; i < dates.length; i++) {
			expect(dates[i] >= dates[i - 1], `${dates[i]} comes after ${dates[i - 1]}`).toBe(true);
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

	it('keeps the genre and theme lists apart, lowercase and free of retired tags', () => {
		const tagPattern = /^[a-z0-9]+([ -][a-z0-9]+)*$/;
		for (const tag of [...TOY_GENRES, ...TOY_THEMES]) expect(tag).toMatch(tagPattern);
		expect(TOY_GENRES.filter((genre) => TOY_THEMES.includes(genre))).toEqual([]);
		for (const retired of ['old english', 'bronze age', 'calendars', 'maya']) {
			expect([...TOY_GENRES, ...TOY_THEMES]).not.toContain(retired);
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

describe('currentToySlug', () => {
	it("sends a renamed toy's old slug on to its new one", () => {
		expect(currentToySlug('sulis-minerva')).toBe('ten-thousand-names');
	});

	it('knows nothing of slugs no toy ever had, or of live ones', () => {
		expect(currentToySlug('no-such-toy')).toBeUndefined();
		expect(currentToySlug('ten-thousand-names')).toBeUndefined();
	});
});

describe('getToysNewestFirst', () => {
	it('puts the last appended toy first and the first appended toy last', () => {
		const ordered = getToysNewestFirst();
		expect(ordered[0].slug).toBe(toys[toys.length - 1].slug);
		expect(ordered[ordered.length - 1].slug).toBe(toys[0].slug);
		expect(ordered).toHaveLength(toys.length);
	});
});
