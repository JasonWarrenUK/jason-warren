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
	ONE_SHOT_LABEL,
	REWORKED_LABEL,
	STINKER_LABEL,
	TOY_GENRES,
	TOY_PROMPTS,
	TOY_THEMES,
	TOY_WHENS,
	FINE_LABEL,
	currentToySlug,
	describeSteer,
	describeWhen,
	getToysInDisplayOrder,
	getToysNewestFirst,
	isOnOrAfter,
	promptChanges,
	promptLabel,
	promptToys,
	promptVersionAt,
	toyImagePath,
	toyStickers,
	type Toy
} from './toybox.js';
import { promptTextLoader } from './toybox-prompt-texts.js';

import { TOY_SUBJECTS } from '$lib/gallery/toy-groups.js';

const toySchema = toyboxSchema.$defs.Toy;
const requiredFields = toySchema.required;
const allowedFields = new Set(Object.keys(toySchema.properties));
const slugPattern = new RegExp(toySchema.properties.slug.pattern);
const urlPattern = new RegExp(toySchema.properties.url.pattern);
const datePattern = new RegExp(toySchema.properties.date.pattern);
const summaryMax = toySchema.properties.summary.maxLength;
const straplineMax = toySchema.properties.strapline.maxLength;
const genresRule = toySchema.properties.genres;
const themesRule = toySchema.properties.themes;
const whenRule = toySchema.properties.when;
const structuredFields = ['prompt', 'genres', 'themes', 'when'];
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

	it('banger, oneShot, stinker and reworked are each either absent or exactly true', () => {
		for (const toy of toys) {
			if ('banger' in toy) expect(toy.banger, String(toy.slug)).toBe(true);
			if ('oneShot' in toy) expect(toy.oneShot, String(toy.slug)).toBe(true);
			if ('stinker' in toy) expect(toy.stinker, String(toy.slug)).toBe(true);
			if ('reworked' in toy) expect(toy.reworked, String(toy.slug)).toBe(true);
		}
	});

	it("the schema lets a Director's Cut sit alongside either verdict", () => {
		expect(toySchema.properties.reworked).toMatchObject({ const: true });
		expect(toySchema.not.required).not.toContain('reworked');
	});

	it('a one-shot is always a banger and never reworked', () => {
		for (const toy of toys.filter((each) => 'oneShot' in each)) {
			expect(toy.banger, String(toy.slug)).toBe(true);
			expect('reworked' in toy, String(toy.slug)).toBe(false);
		}
		expect(toySchema.dependencies.oneShot).toEqual({
			required: ['banger'],
			not: { required: ['reworked'] }
		});
	});

	it('a one-shot answers to both banger filters', () => {
		const oneShot = { banger: true, oneShot: true } as Toy;
		expect(toyStickers(oneShot)).toEqual([BANGER_LABEL, ONE_SHOT_LABEL]);
	});

	it('every toy wears exactly one verdict, Fine when Jason has given no other', () => {
		const verdicts = [BANGER_LABEL, FINE_LABEL, STINKER_LABEL];
		for (const toy of getToysInDisplayOrder()) {
			const worn = toyStickers(toy).filter((label) => verdicts.includes(label));
			expect(worn, toy.slug).toHaveLength(1);
			expect(worn[0] === FINE_LABEL, toy.slug).toBe(!toy.banger && !toy.stinker);
		}
		expect(toyStickers({ reworked: true } as Toy)).toEqual([FINE_LABEL, REWORKED_LABEL]);
	});

	it('no toy is both a Certified Banger and a Proper Stinker', () => {
		const both = toys.filter((toy) => 'banger' in toy && 'stinker' in toy).map((toy) => toy.slug);
		expect(both).toEqual([]);
	});

	it('the schema itself forbids a toy carrying both marks', () => {
		expect(toySchema.not).toEqual({ required: ['banger', 'stinker'] });
	});

	it('steered holds only picks from the closed lists, and never an empty row', () => {
		const lists: Record<string, readonly string[]> = {
			genres: TOY_GENRES,
			themes: TOY_THEMES,
			when: TOY_WHENS
		};
		expect(Object.keys(toySchema.properties.steered.properties)).toEqual(Object.keys(lists));
		for (const toy of toys.filter((each) => 'steered' in each)) {
			const rows = Object.entries(toy.steered as Record<string, string[]>);
			expect(rows.length, String(toy.slug)).toBeGreaterThan(0);
			for (const [row, picks] of rows) {
				expect(picks.length, `${String(toy.slug)} ${row}`).toBeGreaterThan(0);
				for (const pick of picks) expect(lists[row], String(toy.slug)).toContain(pick);
			}
		}
	});

	it('words what a steered toy was asked for', () => {
		expect(describeSteer({})).toBeUndefined();
		expect(describeSteer({ steered: { themes: ['Law'] } })).toBe('Law');
		expect(
			describeSteer({ steered: { genres: ['Deduction'], themes: ['Law'], when: [NO_DATE] } })
		).toBe('Deduction, Law and no date');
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
			expect(isOnOrAfter(after, before), `${after} comes after ${before}`).toBe(true);
		}
	});

	it(`summaries stay within ${summaryMax} characters and avoid em-dashes`, () => {
		for (const toy of toys) {
			const summary = toy.summary as string;
			expect(summary.length, String(toy.slug)).toBeLessThanOrEqual(summaryMax);
			expect(summary, String(toy.slug)).not.toContain('\u2014');
		}
	});

	it(`straplines are fragments of at most ${straplineMax} characters`, () => {
		for (const toy of toys) {
			const strapline = toy.strapline as string;
			expect(strapline.length, String(toy.slug)).toBeLessThanOrEqual(straplineMax);
			expect(strapline, String(toy.slug)).not.toMatch(/\.$/);
			expect(strapline, String(toy.slug)).not.toContain('\u2014');
			expect(strapline.toLowerCase()).not.toBe((toy.title as string).toLowerCase());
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

	it('every toy has one or more periods from the list, oldest first', () => {
		for (const toy of toys) {
			const slug = String(toy.slug);
			const when = toy.when as string[];
			expect(Array.isArray(when), slug).toBe(true);
			expect(when.length, slug).toBeGreaterThanOrEqual(whenRule.minItems);
			for (const value of when) expect(TOY_WHENS, slug).toContain(value);
			// In the list's order, which also rules out repeats.
			expect(when, slug).toEqual(TOY_WHENS.filter((value) => when.includes(value)));
			// "None" cannot sit beside an answer.
			if (when.includes(NO_DATE)) expect(when, slug).toEqual([NO_DATE]);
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
		const headings = TOY_SUBJECTS.map(({ label }) => label);
		const stickers = [BANGER_LABEL, ONE_SHOT_LABEL, STINKER_LABEL, REWORKED_LABEL, FINE_LABEL];
		const lists = [TOY_GENRES, TOY_THEMES, TOY_WHENS, headings, stickers];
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

describe('prompt versions', () => {
	const promptRule = toyboxSchema.$defs.Prompt;

	it('count up from 1 with no gaps, in date order', () => {
		expect(TOY_PROMPTS.map(({ version }) => version)).toEqual(TOY_PROMPTS.map((_, i) => i + 1));
		TOY_PROMPTS.forEach(({ date }, i) => {
			expect(date).toMatch(new RegExp(promptRule.properties.date.pattern));
			if (i > 0) expect(isOnOrAfter(date, TOY_PROMPTS[i - 1].date), date).toBe(true);
		});
	});

	it('carry a short precis and nothing else', () => {
		for (const prompt of TOY_PROMPTS) {
			expect(Object.keys(promptRule.properties)).toEqual(
				expect.arrayContaining(Object.keys(prompt))
			);
			if (prompt.title !== undefined) {
				expect(prompt.title.length).toBeLessThanOrEqual(promptRule.properties.title.maxLength);
			}
			expect(prompt.changes.trim(), `v${prompt.version}`).not.toBe('');
			expect(prompt.changes.length, `v${prompt.version}`).toBeLessThanOrEqual(
				promptRule.properties.changes.maxLength
			);
			expect(prompt.changes, `v${prompt.version}`).not.toContain('\u2014');
		}
	});

	it('every toy names a logged version that was live by the time it was published', () => {
		for (const toy of toyboxManifest.toys) {
			const prompt = TOY_PROMPTS.find(({ version }) => version === toy.prompt);
			expect(prompt, `${toy.slug} needs a logged prompt version`).toBeDefined();
			expect(isOnOrAfter(toy.date, prompt!.date), `${toy.slug} predates v${toy.prompt}`).toBe(true);
		}
	});

	it('never go backwards from one toy to the next', () => {
		const versions = toyboxManifest.toys.map(({ prompt }) => prompt);
		expect(versions).toEqual([...versions].sort((a, b) => a - b));
	});

	it('names a version by number until it has a title', () => {
		expect(promptLabel({ version: 6, title: 'Still Fun' })).toBe('v6: Still Fun');
		expect(promptLabel({ version: 8 })).toBe('v8');
	});

	it('names the toys either side of a version', () => {
		const titles = (version: number): (string | undefined)[] => {
			const { inResponseTo, first } = promptToys(version);
			return [inResponseTo?.title, first?.title];
		};
		expect(titles(1)).toEqual([undefined, toyboxManifest.toys[0].title]);
		expect(titles(7)[0]).toBe('Retrograde');
		expect(titles(0)).toEqual([undefined, undefined]);
	});

	it('keeps the full text of every version so far, and none for an unknown one', async () => {
		for (const { version } of TOY_PROMPTS.slice(0, 7)) {
			const text = await promptTextLoader(version)?.();
			expect(text?.length, `v${version}`).toBeGreaterThan(1000);
		}
		expect(promptTextLoader(0)).toBeUndefined();
	});

	it('looks up what a version changed', () => {
		expect(promptChanges(1)).toBe(TOY_PROMPTS[0].changes);
		expect(promptChanges(0)).toBeUndefined();
	});

	it('finds the version live at a given moment', () => {
		const log = [
			{ version: 1, date: '2026-12-09', changes: 'a' },
			{ version: 2, date: '2026-12-11T22:52:02Z', changes: 'b' }
		];
		expect(promptVersionAt('2026-12-08T12:00:00Z', log)).toBeUndefined();
		expect(promptVersionAt('2026-12-09T00:00:01Z', log)).toBe(1);
		expect(promptVersionAt('2026-12-11T22:52:01Z', log)).toBe(1);
		expect(promptVersionAt('2026-12-11T22:52:02Z', log)).toBe(2);
	});
});

describe('describeWhen', () => {
	const when = (...ranges: string[]): string | undefined => describeWhen(ranges);

	it('says nothing for a toy with no date', () => {
		expect(when(NO_DATE)).toBeUndefined();
	});

	it('joins neighbouring ranges and keeps separate ones apart', () => {
		expect(when('600 to 800 CE', '800 to 1050 CE')).toBe('600 to 1050 CE');
		expect(when('3300 to 1250 BCE', '1250 to 1150 BCE', '1150 to 500 BCE')).toBe('3300 to 500 BCE');
		expect(when('1150 to 500 BCE', '500 to 1 BCE', '1 to 400 CE', '400 to 600 CE')).toBe(
			'1150 BCE to 600 CE'
		);
		expect(when('500 to 1 BCE', '1 to 400 CE')).toBe('500 BCE to 400 CE');
		expect(when('800 to 1050 CE', '1050 to 1200')).toBe('800 CE to 1200');
		expect(when('1050 to 1200', '1914 to 1945')).toBe('1050 to 1200, 1914 to 1945');
		expect(when('Before 3300 BCE', '3300 to 1250 BCE')).toBe('Before 1250 BCE');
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

	it('can ignore the stickers and go purely by date', () => {
		const ordered = getToysNewestFirst([
			toy('old', '2026-12-08', 'banger'),
			toy('mid', '2026-12-09'),
			toy('new', '2026-12-10', 'stinker')
		]);
		expect(ordered.map((t) => t.slug)).toEqual(['new', 'mid', 'old']);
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
