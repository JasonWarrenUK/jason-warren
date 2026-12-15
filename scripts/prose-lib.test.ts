import { describe, expect, it } from 'vitest';
import {
	applyEdits,
	extractFromJson,
	extractFromScript,
	extractFromSvelte,
	looksLikeProse,
	stableIds,
	structureWarnings,
	type ProseEdit,
	type ProseEntry
} from './prose-lib.ts';

const toEdit = (entry: ProseEntry, proposed: string): ProseEdit => ({ ...entry, proposed });

describe('looksLikeProse', () => {
	it('accepts sentences and short values under prose keys', () => {
		expect(looksLikeProse('I make software, games and the occasional goblin.')).toBe(true);
		expect(looksLikeProse('Gallery', 'title')).toBe(true);
	});

	it('rejects code-shaped strings', () => {
		for (const value of [
			'card card--open',
			'/gallery/toybox',
			'mood-time',
			"'PT Serif', Georgia, serif",
			'1.1b',
			'https://example.com/a b c'
		]) {
			expect(looksLikeProse(value), value).toBe(false);
		}
	});
});

describe('extractFromSvelte', () => {
	const source = `<script lang="ts">
	const intro = 'Things I made for the fun of it.';
	let mode: 'open' | 'shut' = 'open';
	import Seo from './Seo.svelte';
</script>

<Seo title="Toybox | Jason Warren" />
<p class="lede">
	See the <a href="/portfolio/map" title="The project map">map</a> for {count} more &mdash; it's worth it.
</p>
<div class="tags"><span class="tag">Middle English</span><br /><span class="dates">c. 1150</span></div>
<button>{open ? 'Hide the details' : 'Show the details'}</button>
<pre>code that says the words of a sentence</pre>
<img src="/a.webp" alt="Title screen of Seven Ships" />`;
	const entries = extractFromSvelte('repo', 'Page.svelte', source);
	const texts = entries.map((entry) => entry.text);

	it('keeps a sentence whole, inline tags and expressions included', () => {
		expect(texts).toContain(
			'See the <a href="/portfolio/map" title="The project map">map</a> for {count} more &mdash; it\'s worth it.'
		);
		expect(texts).not.toContain('The project map');
	});

	it('finds script strings, props, alt text and expression strings', () => {
		expect(texts).toEqual(
			expect.arrayContaining([
				'Things I made for the fun of it.',
				'Toybox | Jason Warren',
				'Title screen of Seven Ships',
				'Hide the details',
				'Show the details',
				'Middle English'
			])
		);
	});

	it('leaves code, type literals and imports alone', () => {
		expect(texts.some((text) => text.includes('code that says'))).toBe(false);
		expect(texts).not.toContain('open');
		expect(texts).not.toContain('./Seo.svelte');
	});

	it('records spans that hold the raw source', () => {
		for (const entry of entries) expect(source.slice(entry.start, entry.end)).toBe(entry.raw);
	});

	it('never yields overlapping spans', () => {
		const sorted = [...entries].sort((a, b) => a.start - b.start);
		for (let index = 1; index < sorted.length; index++)
			expect(sorted[index].start).toBeGreaterThanOrEqual(sorted[index - 1].end);
	});
});

describe('stableIds', () => {
	const json = (extra: string): string =>
		`{\n${extra}\t"intro": "The first card on the shelf, and the dustiest.",\n\t"outro": "The last card, and the one nobody reads."\n}\n`;
	const idsOf = (source: string): string[] =>
		stableIds(extractFromJson('site', 'cards.json', source)).map((entry) => entry.id);

	it('keeps an id when the file grows above the entry', () => {
		const grown = idsOf(json('\t"added": "A brand new card arrived overnight, unannounced.",\n'));
		for (const id of idsOf(json(''))) expect(grown).toContain(id);
	});

	it('changes an id only for the entry whose text changed', () => {
		const before = idsOf(json(''));
		const after = idsOf(json('').replace('the dustiest', 'the least dusty'));
		expect(after[1]).toBe(before[1]);
		expect(after[0]).not.toBe(before[0]);
	});

	it('numbers identical text in the same context in source order', () => {
		const source =
			'<p>Same sentence, said twice over.</p>\n<p>Same sentence, said twice over.</p>\n';
		const ids = stableIds(extractFromSvelte('site', 'Twice.svelte', source)).map(
			(entry) => entry.id
		);
		expect(ids).toHaveLength(2);
		expect(ids[1]).toBe(`${ids[0]}~2`);
	});
});

describe('applyEdits round trips', () => {
	it('writes a quoted string back with its quote and escapes', () => {
		const source = `export const nav = [{ label: 'Gallery', blurb: 'Things I made for fun.' }];\n`;
		const [, blurb] = extractFromScript('repo', 'nav.ts', source);
		const { source: next } = applyEdits(source, [toEdit(blurb, "Things I've made for fun")]);
		expect(next).toBe(
			`export const nav = [{ label: 'Gallery', blurb: 'Things I\\'ve made for fun' }];\n`
		);
	});

	it('writes JSON with JSON escaping', () => {
		const source = `[\n\t{ "slug": "a", "summary": "A \\"quoted\\" summary of it" }\n]\n`;
		const [entry] = extractFromJson('repo', 'toys.json', source);
		expect(entry.context).toBe('a.summary');
		const { source: next } = applyEdits(source, [toEdit(entry, 'Now with "more" quotes')]);
		expect(JSON.parse(next)[0].summary).toBe('Now with "more" quotes');
	});

	it('replaces a markup run in place', () => {
		const source = `<p>\n\tHello <em>there</em> you lot.\n</p>\n`;
		const [entry] = extractFromSvelte('repo', 'A.svelte', source);
		const { source: next } = applyEdits(source, [toEdit(entry, 'Hello <em>again</em>, you lot.')]);
		expect(next).toBe(`<p>\n\tHello <em>again</em>, you lot.\n</p>\n`);
	});

	it('follows text that moved, and refuses text that changed', () => {
		const source = `const a = 'This is the first sentence here.';\n`;
		const [entry] = extractFromScript('repo', 'a.ts', source);
		const moved = `// new line\n${source}`;
		expect(applyEdits(moved, [toEdit(entry, 'Changed it.')]).outcomes[0].status).toBe('moved');
		const changed = source.replace('first', 'second');
		const result = applyEdits(changed, [toEdit(entry, 'Changed it.')]);
		expect(result.outcomes[0].status).toBe('stale');
		expect(result.source).toBe(changed);
	});
});

describe('applyEdits guards', () => {
	it('reports an edit that only appended as already applied, instead of appending twice', () => {
		const source = `<p>\n\tHello there, you lot.\n</p>\n`;
		const [entry] = extractFromSvelte('repo', 'A.svelte', source);
		const edit = toEdit(entry, 'Hello there, you lot. And more.');
		const once = applyEdits(source, [edit]).source;
		const twice = applyEdits(once, [edit]);
		expect(twice.outcomes[0].status).toBe('already');
		expect(twice.source).toBe(once);
	});

	it('refuses an edit whose neighbours changed', () => {
		const source = `const a = { title: 'A clear title here', note: 'x' };\n`;
		const [entry] = extractFromScript('repo', 'a.ts', source);
		const changed = source.replace("note: 'x'", "note: 'y'");
		expect(applyEdits(changed, [toEdit(entry, 'New')]).outcomes[0].status).toBe('stale');
	});

	it('applies two neighbouring edits from the same batch', () => {
		const source = `[{ "slug": "a", "title": "One title", "summary": "The first summary" }]`;
		const [title, summary] = extractFromJson('repo', 'a.json', source);
		const result = applyEdits(source, [
			toEdit(title, 'Two title'),
			toEdit(summary, 'The second summary')
		]);
		expect(JSON.parse(result.source)[0]).toMatchObject({
			title: 'Two title',
			summary: 'The second summary'
		});
	});
});

describe('structureWarnings', () => {
	it('flags lost tags and expressions in markup', () => {
		expect(
			structureWarnings('markup', 'See {count} <a href="/x">things</a>', 'See things')
		).toEqual(['removed {count}', 'removed <a href="/x">', 'removed </a>']);
	});
});
