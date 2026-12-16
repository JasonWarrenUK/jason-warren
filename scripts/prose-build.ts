#!/usr/bin/env bun
/**
 * prose-build.ts: build the prose editor artefact's files.
 *
 *   bun run prose:build [--out .prose-editor]
 *
 * Writes index.html (scripts/prose-editor/page.html with the copy rules from
 * prose-rules.ts compiled in) and inventory.json (prose-extract's output, with
 * each entry's rules and the link targets they check against). Publish both as
 * the artefact's files; see docs/prose-editor.md.
 *
 *   bun run prose:build --against live/ [--edits edits.json]
 *
 * Also compares the build with the artefact's live files (saved in `live/`) and
 * writes report.json beside the build: whether anything changed, and which
 * unapplied edits no longer match an entry because their text changed in the
 * source. The nightly refresh republishes only when `changed` is true.
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildInventory, type Inventory } from './prose-extract.ts';

const HERE = new URL('.', import.meta.url).pathname;

/** prose-rules.ts as one browser script that defines a global RULES. */
export function compileRules(): string {
	const source = readFileSync(join(HERE, 'prose-rules.ts'), 'utf8');
	const javascript = new Bun.Transpiler({ loader: 'ts' })
		.transformSync(source)
		.replace(/^export /gm, '');
	return `const RULES = (() => {\n${javascript}\nreturn { evaluate, dependencies };\n})();`;
}

/** One record from the artefact's `edits` collection, as far as the comparison needs it. */
export interface EditRecord {
	entryId: string;
	state?: string;
	batch?: string;
	original?: string;
	proposed?: string;
}

export interface BuildReport {
	changed: boolean;
	pageChanged: boolean;
	entries: { before: number; after: number; added: number; removed: number };
	/** Draft or submitted edits whose entry is gone: its text changed, or it left the source. */
	orphans: Array<{ entryId: string; state: string; batch?: string; original?: string }>;
}

/**
 * Compare a fresh build with the live one. Timestamps and commit hashes move on
 * every build, so only the page, the rule targets and the entries count.
 */
export function compareBuilds(
	live: { page: string; inventory: Pick<Inventory, 'refs' | 'entries'> },
	next: { page: string; inventory: Pick<Inventory, 'refs' | 'entries'> },
	edits: EditRecord[] = []
): BuildReport {
	const before = new Set(live.inventory.entries.map((entry) => entry.id));
	const after = new Set(next.inventory.entries.map((entry) => entry.id));
	const pageChanged = live.page !== next.page;
	const contentChanged =
		JSON.stringify([live.inventory.refs, live.inventory.entries]) !==
		JSON.stringify([next.inventory.refs, next.inventory.entries]);
	return {
		changed: pageChanged || contentChanged,
		pageChanged,
		entries: {
			before: before.size,
			after: after.size,
			added: [...after].filter((id) => !before.has(id)).length,
			removed: [...before].filter((id) => !after.has(id)).length
		},
		orphans: edits
			.filter((edit) => (edit.state ?? 'draft') !== 'applied' && !after.has(edit.entryId))
			.map(({ entryId, state, batch, original }) => ({
				entryId,
				state: state ?? 'draft',
				batch,
				original
			}))
	};
}

/** Read an export of the `edits` collection: a JSON array or JSON lines, records bare or under `data`. */
export function readEdits(text: string): EditRecord[] {
	const trimmed = text.trim();
	if (!trimmed) return [];
	const rows: unknown[] = trimmed.startsWith('[')
		? JSON.parse(trimmed)
		: trimmed
				.split('\n')
				.filter(Boolean)
				.map((line) => JSON.parse(line));
	return rows
		.map((row) => {
			const record = row as { data?: EditRecord } & Partial<EditRecord>;
			return record.data ?? (record as EditRecord);
		})
		.filter((record) => typeof record.entryId === 'string');
}

if (import.meta.main) {
	const outIndex = process.argv.indexOf('--out');
	const out = outIndex > -1 ? process.argv[outIndex + 1] : '.prose-editor';
	mkdirSync(out, { recursive: true });
	const page = readFileSync(join(HERE, 'prose-editor/page.html'), 'utf8');
	if (!page.includes('/*PROSE_RULES*/'))
		throw new Error('page.html has lost its /*PROSE_RULES*/ marker');
	writeFileSync(
		join(out, 'index.html'),
		page.replace('/*PROSE_RULES*/', () => compileRules())
	);
	const inventory = await buildInventory();
	writeFileSync(join(out, 'inventory.json'), JSON.stringify(inventory) + '\n');
	for (const repo of inventory.repos)
		console.log(`${repo.repo}: ${repo.count} entries at ${repo.commit?.slice(0, 7)}`);
	console.log(`Wrote ${out}/index.html and ${out}/inventory.json`);

	const againstIndex = process.argv.indexOf('--against');
	if (againstIndex > -1) {
		const live = process.argv[againstIndex + 1];
		const editsIndex = process.argv.indexOf('--edits');
		const editsPath = editsIndex > -1 ? process.argv[editsIndex + 1] : undefined;
		const report = compareBuilds(
			{
				page: readFileSync(join(live, 'index.html'), 'utf8'),
				inventory: JSON.parse(readFileSync(join(live, 'inventory.json'), 'utf8'))
			},
			{ page: readFileSync(join(out, 'index.html'), 'utf8'), inventory },
			editsPath && existsSync(editsPath) ? readEdits(readFileSync(editsPath, 'utf8')) : []
		);
		writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, '\t') + '\n');
		const { before, after, added, removed } = report.entries;
		console.log(
			report.changed
				? `Changed: ${before} -> ${after} entries (${added} new or reworded, ${removed} gone)${report.pageChanged ? ', page updated' : ''}`
				: 'Unchanged since the live build'
		);
		for (const orphan of report.orphans)
			console.log(`Orphaned ${orphan.state} edit ${orphan.entryId}: "${orphan.original ?? ''}"`);
	}
}
