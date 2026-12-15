import { describe, expect, it } from 'vitest';
import { compareBuilds, readEdits } from './prose-build.ts';

const entry = (id: string, text: string) => ({ id, text }) as never;
const build = (page: string, entries: Array<[string, string]>) => ({
	page,
	inventory: {
		refs: { experiments: [], projects: [] },
		entries: entries.map(([id, text]) => entry(id, text))
	}
});

describe('compareBuilds', () => {
	const live = build('<p>page</p>', [
		['site:a.json:aaa', 'Kept as it was'],
		['site:a.json:bbb', 'About to be reworded']
	]);

	it('calls an identical build unchanged', () => {
		const report = compareBuilds(
			live,
			build('<p>page</p>', [
				['site:a.json:aaa', 'Kept as it was'],
				['site:a.json:bbb', 'About to be reworded']
			])
		);
		expect(report.changed).toBe(false);
		expect(report.orphans).toEqual([]);
	});

	it('counts reworded entries and flags the unapplied edits they strand', () => {
		const next = build('<p>page</p>', [
			['site:a.json:aaa', 'Kept as it was'],
			['site:a.json:ccc', 'Reworded in the source']
		]);
		const report = compareBuilds(live, next, [
			{ entryId: 'site:a.json:aaa', state: 'draft' },
			{ entryId: 'site:a.json:bbb', state: 'submitted', batch: '20261215-0530' },
			{ entryId: 'site:a.json:bbb', state: 'applied' }
		]);
		expect(report.changed).toBe(true);
		expect(report.entries).toEqual({ before: 2, after: 2, added: 1, removed: 1 });
		expect(report.orphans).toEqual([
			{
				entryId: 'site:a.json:bbb',
				state: 'submitted',
				batch: '20261215-0530',
				original: undefined
			}
		]);
	});

	it('notices a page-only change', () => {
		const report = compareBuilds(live, { ...live, page: '<p>new rules</p>' });
		expect(report).toMatchObject({ changed: true, pageChanged: true });
	});
});

describe('readEdits', () => {
	it('reads arrays and JSON lines, bare or wrapped in data', () => {
		expect(readEdits('[{"data":{"entryId":"x","state":"draft"}}]')).toEqual([
			{ entryId: 'x', state: 'draft' }
		]);
		expect(readEdits('{"entryId":"y"}\n{"id":"batches/1","data":{"state":"applied"}}\n')).toEqual([
			{ entryId: 'y' }
		]);
		expect(readEdits('  ')).toEqual([]);
	});
});
