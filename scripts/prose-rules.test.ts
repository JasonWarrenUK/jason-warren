import { describe, expect, it } from 'vitest';
import experimentsData from '../src/lib/data/experiments.json';
import { getAllProjects } from '../src/lib/data/queries.ts';
import { SCOPES, extractRepo } from './prose-extract.ts';
import {
	dependencies,
	evaluate,
	parseLinks,
	type Rule,
	type RuleRefs,
	type ValueOf
} from './prose-rules.ts';

const refs: RuleRefs = {
	experiments: [
		{ slug: 'mood-time', title: 'Mood Time' },
		{ slug: 'melonhead', title: 'Melonhead' }
	],
	projects: [
		{ slug: 'mood-time', name: 'Mood Time' },
		{ slug: 'rhea', name: 'Rhea' }
	]
};

const none: ValueOf = () => undefined;
const values =
	(map: Record<string, string>): ValueOf =>
	(id) =>
		map[id];
const run = (rule: Rule, text: string, valueOf: ValueOf = none, original = text): string[] =>
	evaluate([rule], text, original, valueOf, refs)
		.filter((finding) => finding.level === rule.level)
		.map((finding) => finding.message);

describe('evaluate', () => {
	it('non-empty fails on whitespace only', () => {
		const rule: Rule = { id: 'non-empty', level: 'fail', test: 't' };
		expect(run(rule, '  ')).toHaveLength(1);
		expect(run(rule, 'words')).toHaveLength(0);
	});

	it('no-em-dash fails on an em-dash, and adds house style where no rule asks', () => {
		expect(run({ id: 'no-em-dash', level: 'fail' }, 'this — that')).toHaveLength(1);
		const findings = evaluate([], 'this — that', 'this — that', none, refs);
		expect(findings).toEqual([expect.objectContaining({ level: 'style' })]);
	});

	it('max-chars counts raw characters; max-visible counts link words only', () => {
		expect(run({ id: 'max-chars', level: 'fail', n: 5, test: 't' }, '123456')).toHaveLength(1);
		const visible: Rule = { id: 'max-visible', level: 'fail', n: 9, test: 't' };
		expect(run(visible, '[Mood Time](#mood-time)')).toHaveLength(0);
		expect(run(visible, '[Mood Time!](#mood-time)')).toHaveLength(1);
	});

	it('min-words and no-final-stop', () => {
		expect(run({ id: 'min-words', level: 'fail', n: 3, test: 't' }, 'two words')).toHaveLength(1);
		expect(
			run({ id: 'min-words', level: 'fail', n: 3, test: 't' }, 'three whole words')
		).toHaveLength(0);
		expect(run({ id: 'no-final-stop', level: 'fail', test: 't' }, 'A fragment.')).toHaveLength(1);
	});

	it('differs-from folds case or trims, as the tests do', () => {
		const byCase: Rule = {
			id: 'differs-from',
			level: 'fail',
			other: 'title',
			label: 'title',
			fold: 'case',
			test: 't'
		};
		expect(run(byCase, 'mood time', values({ title: 'Mood Time' }))).toHaveLength(1);
		const byTrim: Rule = {
			id: 'differs-from',
			level: 'fail',
			other: 'tag',
			label: 'tagline',
			fold: 'trim',
			test: 't'
		};
		expect(run(byTrim, ' Same ', values({ tag: 'Same' }))).toHaveLength(1);
		expect(run(byTrim, 'same', values({ tag: 'Same' }))).toHaveLength(0);
	});

	it('shorter-than and longer-than read the other entry, trimmed or not', () => {
		const shorter: Rule = {
			id: 'shorter-than',
			level: 'fail',
			other: 'o',
			label: 'tagline',
			trim: false,
			test: 't'
		};
		expect(run(shorter, 'abcd', values({ o: 'abc' }))).toHaveLength(1);
		expect(run(shorter, 'ab', values({ o: 'abc' }))).toHaveLength(0);
		const longer: Rule = {
			id: 'longer-than',
			level: 'fail',
			other: 'o',
			label: 'blurb',
			trim: true,
			test: 't'
		};
		expect(run(longer, ' ab ', values({ o: 'abc' }))).toHaveLength(1);
		expect(run(longer, 'abcd', values({ o: 'abc' }))).toHaveLength(0);
	});

	it('prose-links rejects unknown targets, self links and portfolio links to carded projects', () => {
		const rule: Rule = { id: 'prose-links', level: 'fail', self: 'melonhead', test: 't' };
		expect(run(rule, 'see [x](#nope)')[0]).toMatch(/not a card/);
		expect(run(rule, 'see [x](#melonhead)')[0]).toMatch(/itself/);
		expect(run(rule, 'see [x](/portfolio/projects/mood-time)')[0]).toMatch(/link #mood-time/);
		expect(run(rule, 'see [x](https://example.com)')[0]).toMatch(/neither/);
		expect(run(rule, 'see [x](/portfolio/projects/rhea) and [y](#mood-time)')).toHaveLength(0);
	});

	it('linked-mentions wants a link somewhere in the card for every named title', () => {
		const rule: Rule = {
			id: 'linked-mentions',
			level: 'fail',
			self: 'melonhead',
			siblings: ['arc'],
			test: 't'
		};
		expect(run(rule, 'Built after Mood Time.')[0]).toMatch(/\[Mood Time\]\(#mood-time\)/);
		expect(
			run(rule, 'Built after Mood Time.', values({ arc: 'see [it](#mood-time)' }))
		).toHaveLength(0);
		expect(run(rule, 'Melonhead again.')).toHaveLength(0);
		expect(run(rule, 'Used Rhea.')[0]).toMatch(/portfolio\/projects\/rhea/);
	});

	it('known-placeholders, no-old-names and frozen', () => {
		expect(
			run(
				{ id: 'known-placeholders', level: 'fail', names: ['mods'], test: 't' },
				'{Mods} and {goblins}'
			)[0]
		).toMatch(/\{goblins\}/);
		expect(
			run({ id: 'no-old-names', level: 'fail', words: ['gremlin'], test: 't' }, 'a gremlin')
		).toHaveLength(1);
		const frozen: Rule = { id: 'frozen', level: 'style', why: 'tutorial checks it', test: 't' };
		expect(run(frozen, 'changed', none, 'original')).toEqual(['tutorial checks it']);
		expect(run(frozen, 'original', none, 'original')).toHaveLength(0);
	});

	it('flags emptying an entry that has no non-empty rule, as style', () => {
		expect(evaluate([], '', 'was here', none, refs)).toEqual([
			expect.objectContaining({ level: 'style' })
		]);
	});
});

describe('dependencies', () => {
	it('lists every other entry a rule reads', () => {
		expect(
			dependencies([
				{ id: 'shorter-than', level: 'fail', other: 'a', label: 'x', trim: true, test: 't' },
				{ id: 'linked-mentions', level: 'fail', self: 's', siblings: ['b', 'c'], test: 't' }
			])
		).toEqual(['a', 'b', 'c']);
	});
});

describe('parseLinks', () => {
	it('flags a half-written link', () => {
		expect(parseLinks('see [this').error).toBeDefined();
		expect(parseLinks('see [this](#mood-time)').error).toBeUndefined();
	});
});

describe('the real copy', () => {
	// If a rule here disagrees with the tests that already pass on main, the
	// editor would warn about text that is fine. This catches that drift.
	it('raises no would-fail finding on any current jason-warren entry', () => {
		const realRefs: RuleRefs = {
			experiments: (
				experimentsData as { experiments: Array<{ slug: string; title: string }> }
			).experiments.map(({ slug, title }) => ({ slug, title })),
			projects: getAllProjects().map(({ slug, name }) => ({ slug, name }))
		};
		const scope = SCOPES.find((candidate) => candidate.repo === 'jason-warren')!;
		const entries = extractRepo(scope);
		const byId = new Map(entries.map((entry) => [entry.id, entry.text]));
		const valueOf: ValueOf = (id) => byId.get(id);
		const failures = entries.flatMap((entry) =>
			evaluate(entry.rules ?? [], entry.text, entry.text, valueOf, realRefs)
				.filter((finding) => finding.level === 'fail')
				.map((finding) => `${entry.id}: ${finding.message}`)
		);
		expect(entries.filter((entry) => entry.rules?.length).length).toBeGreaterThan(100);
		expect(failures).toEqual([]);
	});
});
