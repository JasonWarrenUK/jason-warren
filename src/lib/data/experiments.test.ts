/**
 * Contract tests for experiments.json, mirroring experiments.schema.json, so
 * a malformed entry fails the suite rather than shipping a broken card.
 */
import { describe, it, expect } from 'vitest';
import { existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import experimentsManifest from './experiments.json';
import experimentsSchema from './experiments.schema.json';
import { getAllProjects } from './queries.js';
import { parseProse, plainProse } from '$lib/gallery/prose-links.js';
import {
	experimentImagePath,
	experimentLinkLabel,
	getExperimentsOldestFirst,
	orderExperiments,
	parseExperimentOrder
} from './experiments.js';

const schema = experimentsSchema.$defs.Experiment;
const allowedFields = new Set(Object.keys(schema.properties));
const slugPattern = new RegExp(schema.properties.slug.pattern);
const monthPattern = new RegExp(schema.properties.month.pattern);
const tagVocabulary = new Set<string>(experimentsSchema.$defs.Tag.enum);
const repoPattern = new RegExp(schema.properties.repo.pattern);
const straplineMax = schema.properties.strapline.maxLength;
const loginPattern = new RegExp(schema.properties.collaborators.items.pattern);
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
			for (const field of ['slug', 'title', 'strapline', 'month', 'summary', 'arc']) {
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

	it('a card that leads with a deployment still links its repository, and only then', () => {
		for (const entry of experiments) {
			const link = entry.link as { kind: string; url: string };
			const repo = entry.repo as string | undefined;
			if (link.kind === 'source') {
				expect(repo, `${slugOf(entry)}: link is already the repository`).toBeUndefined();
			} else if (repo !== undefined) {
				expect(repo, slugOf(entry)).toMatch(repoPattern);
				expect(repo, slugOf(entry)).not.toBe(link.url);
			}
		}
	});

	it('copy stays within its limits and avoids em-dashes', () => {
		for (const entry of experiments) {
			for (const field of ['summary', 'arc', 'postscript'] as const) {
				if (entry[field] === undefined) continue;
				const text = entry[field] as string;
				expect(plainProse(text).length, `${slugOf(entry)}.${field}`).toBeLessThanOrEqual(
					schema.properties[field].visibleMaxLength
				);
				expect(text, `${slugOf(entry)}.${field}`).not.toContain('—');
			}
		}
	});

	it(`straplines are fragments of at most ${straplineMax} characters`, () => {
		for (const entry of experiments) {
			const strapline = entry.strapline as string;
			expect(strapline.length, slugOf(entry)).toBeLessThanOrEqual(straplineMax);
			expect(strapline, slugOf(entry)).not.toMatch(/\.$/);
			expect(strapline, slugOf(entry)).not.toContain('—');
			expect(strapline.toLowerCase(), slugOf(entry)).not.toBe(
				(entry.title as string).toLowerCase()
			);
		}
	});

	it('collaborators, where present, are unique GitHub logins other than Jason', () => {
		for (const entry of experiments) {
			const collaborators = entry.collaborators as string[] | undefined;
			if (collaborators === undefined) continue;
			expect(collaborators.length, slugOf(entry)).toBeGreaterThan(0);
			expect(new Set(collaborators).size, slugOf(entry)).toBe(collaborators.length);
			for (const login of collaborators) {
				expect(login, slugOf(entry)).toMatch(loginPattern);
				expect(login.toLowerCase(), slugOf(entry)).not.toBe('jasonwarrenuk');
				expect(login, slugOf(entry)).not.toMatch(/\[bot\]$|^dependabot|^claude$/i);
			}
		}
	});

	it('tags are unique chips from the closed list, within the count limits', () => {
		for (const entry of experiments) {
			const tags = entry.tags as string[];
			expect(tags.length, slugOf(entry)).toBeGreaterThanOrEqual(schema.properties.tags.minItems);
			expect(tags.length, slugOf(entry)).toBeLessThanOrEqual(schema.properties.tags.maxItems);
			expect(new Set(tags).size, slugOf(entry)).toBe(tags.length);
			for (const tag of tags) expect(tagVocabulary.has(tag), `${slugOf(entry)}: ${tag}`).toBe(true);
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

describe('cross-links in card prose', () => {
	const proseFields = ['summary', 'arc', 'postscript'] as const;
	const proseOf = (entry: Record<string, unknown>): string[] =>
		proseFields
			.map((field) => entry[field] as string | undefined)
			.filter((text) => text !== undefined);
	const experimentSlugs = new Set(experiments.map(slugOf));
	const projects = getAllProjects();
	const projectSlugs = new Set<string>(projects.map((project) => project.slug));
	const escape = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
	/**
	 * Whole-word, case-sensitive: "the work is" must not read as The Work.
	 * Letters are Unicode-aware, so "Cafés" never counts as a mention of "Cafe".
	 */
	const mentions = (text: string, name: string): boolean =>
		new RegExp(`(^|[^\\p{L}\\p{N}_])${escape(name)}(?![\\p{L}\\p{N}_])`, 'u').test(text);

	it('every link parses and points at a card on the page or a portfolio project', () => {
		for (const entry of experiments) {
			for (const text of proseOf(entry)) {
				for (const segment of parseProse(text)) {
					if (segment.kind === 'card') {
						expect(experimentSlugs.has(segment.slug), `${slugOf(entry)} → #${segment.slug}`).toBe(
							true
						);
						expect(segment.slug, `${slugOf(entry)} links to itself`).not.toBe(slugOf(entry));
					}
					if (segment.kind === 'portfolio') {
						expect(projectSlugs.has(segment.slug), `${slugOf(entry)} → ${segment.slug}`).toBe(true);
						expect(
							experimentSlugs.has(segment.slug),
							`${slugOf(entry)}: ${segment.slug} has a card here, so link the card`
						).toBe(false);
					}
				}
			}
		}
	});

	it('every mention of another experiment links to its card', () => {
		for (const entry of experiments) {
			const unlinked = proseOf(entry)
				.flatMap((text) => parseProse(text))
				.filter((segment) => segment.kind === 'text')
				.map((segment) => segment.text)
				.join(' ');
			const linked = new Set(
				proseOf(entry)
					.flatMap((text) => parseProse(text))
					.flatMap((segment) => (segment.kind === 'card' ? [segment.slug] : []))
			);
			for (const other of experiments) {
				if (other === entry || linked.has(slugOf(other))) continue;
				expect(
					mentions(unlinked, other.title as string),
					`${slugOf(entry)} mentions ${other.title as string} without a link`
				).toBe(false);
			}
		}
	});

	it('every mention of a portfolio-only project links to it', () => {
		const portfolioOnly = projects.filter((project) => !experimentSlugs.has(project.slug));
		for (const entry of experiments) {
			const unlinked = proseOf(entry)
				.flatMap((text) => parseProse(text))
				.filter((segment) => segment.kind === 'text')
				.map((segment) => segment.text)
				.join(' ');
			const linked = new Set(
				proseOf(entry)
					.flatMap((text) => parseProse(text))
					.flatMap((segment) => (segment.kind === 'portfolio' ? [segment.slug] : []))
			);
			for (const project of portfolioOnly) {
				if (linked.has(project.slug)) continue;
				expect(
					mentions(unlinked, project.name),
					`${slugOf(entry)} mentions ${project.name} without a link`
				).toBe(false);
			}
		}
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

describe('experiment order', () => {
	it('defaults to newest first and only flips for ?sort=oldest', () => {
		expect(parseExperimentOrder(null)).toBe('newest');
		expect(parseExperimentOrder('newest')).toBe('newest');
		expect(parseExperimentOrder('rubbish')).toBe('newest');
		expect(parseExperimentOrder('oldest')).toBe('oldest');
	});

	it('newest first is an exact mirror of oldest first', () => {
		const oldest = getExperimentsOldestFirst();
		expect(orderExperiments(oldest, 'oldest')).toEqual(oldest);
		expect(orderExperiments(oldest, 'newest').map((entry) => entry.slug)).toEqual(
			oldest.map((entry) => entry.slug).reverse()
		);
		expect(oldest.map((entry) => entry.slug)).toEqual(experiments.map(slugOf));
	});
});

describe('experimentLinkLabel', () => {
	it('names every link kind', () => {
		expect(experimentLinkLabel('play')).toBe('Play');
		expect(experimentLinkLabel('site')).toBe('Open');
		expect(experimentLinkLabel('source')).toBe('See it on GitHub');
	});
});
