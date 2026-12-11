/**
 * Contract tests for experiments.json, mirroring experiments.schema.json, so
 * a malformed entry fails the suite rather than shipping a broken card.
 */
import { describe, it, expect } from 'vitest';
import { existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import experimentsManifest from './experiments.json';
import experimentsSchema from './experiments.schema.json';
import {
	experimentImagePath,
	experimentLinkLabel,
	getExperimentsOldestFirst
} from './experiments.js';

const schema = experimentsSchema.$defs.Experiment;
const allowedFields = new Set(Object.keys(schema.properties));
const slugPattern = new RegExp(schema.properties.slug.pattern);
const monthPattern = new RegExp(schema.properties.month.pattern);
const tagPattern = new RegExp(schema.properties.tags.items.pattern);
const linkKinds = new Set<string>(schema.properties.link.properties.kind.enum);
const staticDir = fileURLToPath(new URL('../../../static', import.meta.url));

const experiments = experimentsManifest.experiments as Record<string, unknown>[];
const slugOf = (entry: Record<string, unknown>): string => String(entry.slug);

describe('experiments.json schema conformance', () => {
	it('has at least one experiment', () => {
		expect(experiments.length).toBeGreaterThan(0);
	});

	it('every entry has exactly the schema fields, with non-empty text where required', () => {
		for (const entry of experiments) {
			for (const field of ['slug', 'title', 'month', 'summary', 'arc']) {
				expect(typeof entry[field], `${slugOf(entry)}.${field}`).toBe('string');
				expect((entry[field] as string).trim(), `${slugOf(entry)}.${field}`).not.toBe('');
			}
			for (const key of Object.keys(entry)) {
				expect(allowedFields.has(key), `unexpected field ${slugOf(entry)}.${key}`).toBe(true);
			}
		}
	});

	it('slugs are kebab-case and unique', () => {
		const slugs = experiments.map(slugOf);
		for (const slug of slugs) expect(slug).toMatch(slugPattern);
		expect(new Set(slugs).size).toBe(slugs.length);
	});

	it('months are real YYYY-MM values, in order', () => {
		const months = experiments.map((entry) => entry.month as string);
		for (const month of months) expect(month).toMatch(monthPattern);
		for (let i = 1; i < months.length; i++) {
			expect(months[i] >= months[i - 1], `${months[i]} comes after ${months[i - 1]}`).toBe(true);
		}
	});

	it('links have a known kind and an https url', () => {
		for (const entry of experiments) {
			const link = entry.link as { kind: string; url: string };
			expect(linkKinds.has(link.kind), slugOf(entry)).toBe(true);
			expect(link.url, slugOf(entry)).toMatch(/^https:\/\//);
		}
	});

	it('copy stays within its limits and avoids em-dashes', () => {
		for (const entry of experiments) {
			for (const field of ['summary', 'arc'] as const) {
				const text = entry[field] as string;
				expect(text.length, `${slugOf(entry)}.${field}`).toBeLessThanOrEqual(
					schema.properties[field].maxLength
				);
				expect(text, `${slugOf(entry)}.${field}`).not.toContain('—');
			}
		}
	});

	it('tags are one to three unique lowercase chips', () => {
		for (const entry of experiments) {
			const tags = entry.tags as string[];
			expect(tags.length, slugOf(entry)).toBeGreaterThanOrEqual(schema.properties.tags.minItems);
			expect(tags.length, slugOf(entry)).toBeLessThanOrEqual(schema.properties.tags.maxItems);
			expect(new Set(tags).size, slugOf(entry)).toBe(tags.length);
			for (const tag of tags) expect(tag).toMatch(tagPattern);
		}
	});

	it('an entry has alt text exactly when its screenshot exists', () => {
		for (const entry of experiments) {
			const hasImage = existsSync(`${staticDir}${experimentImagePath(slugOf(entry))}`);
			const alt = entry.imageAlt as string | undefined;
			expect(
				alt !== undefined,
				`${slugOf(entry)}: screenshot ${hasImage ? 'exists without' : 'missing for'} imageAlt`
			).toBe(hasImage);
		}
	});

	it('every screenshot in static/gallery/experiments belongs to an entry', () => {
		const slugs = new Set(experiments.map(slugOf));
		const orphans = readdirSync(`${staticDir}/gallery/experiments`).filter(
			(file) => !slugs.has(file.replace(/\.webp$/, ''))
		);
		expect(orphans).toEqual([]);
	});
});

describe('getExperimentsOldestFirst', () => {
	it('keeps file order and returns a copy', () => {
		const ordered = getExperimentsOldestFirst();
		expect(ordered.map((entry) => entry.slug)).toEqual(experiments.map(slugOf));
		ordered.pop();
		expect(getExperimentsOldestFirst()).toHaveLength(experiments.length);
	});
});

describe('experimentLinkLabel', () => {
	it('names every link kind', () => {
		expect(experimentLinkLabel('play')).toBe('Play');
		expect(experimentLinkLabel('site')).toBe('Open');
		expect(experimentLinkLabel('source')).toBe('See it on GitHub');
	});
});
