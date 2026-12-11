/**
 * Contract tests for toybox.json, mirroring toybox.schema.json. The nightly
 * job appends to this file unattended, so a malformed entry should fail the
 * suite rather than ship a broken card.
 */
import { describe, it, expect } from 'vitest';
import toyboxManifest from './toybox.json';
import toyboxSchema from './toybox.schema.json';
import { getToysNewestFirst } from './toybox.js';

const toySchema = toyboxSchema.$defs.Toy;
const requiredFields = toySchema.required;
const allowedFields = new Set(Object.keys(toySchema.properties));
const slugPattern = new RegExp(toySchema.properties.slug.pattern);
const urlPattern = new RegExp(toySchema.properties.url.pattern);
const datePattern = new RegExp(toySchema.properties.date.pattern);
const summaryMax = toySchema.properties.summary.maxLength;

const toys = toyboxManifest.toys as Record<string, unknown>[];

describe('toybox.json schema conformance', () => {
	it('has at least one toy', () => {
		expect(toys.length).toBeGreaterThan(0);
	});

	it('every toy has exactly the schema fields, all non-empty strings', () => {
		for (const toy of toys) {
			for (const field of requiredFields) {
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
			expect(summary, String(toy.slug)).not.toContain('—');
		}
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
