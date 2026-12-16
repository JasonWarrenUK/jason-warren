#!/usr/bin/env bun
/**
 * prose-apply.ts: write the edits submitted from the prose editor artefact back
 * into jason-warren, explainers and goblin-mode.
 *
 *   bun run prose:apply edits.json [--dry-run]
 *
 * edits.json is an array of ProseEdit records (the artefact's submitted batch).
 * Sibling repos are found as for prose-extract (../explainers, ../goblin-mode,
 * or PROSE_REPOS_ROOT). Each edit is applied only where its original text is
 * still in place; anything stale is listed and skipped. Touched files are then
 * run through Prettier in repos that use it (a .prettierrc at the root).
 *
 * Branching, committing and opening the PRs is left to the caller, one PR per
 * repo that changed.
 */

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { applyEdits, structureWarnings, type ProseEdit } from './prose-lib.ts';
import { SCOPES } from './prose-extract.ts';

const [input] = process.argv.slice(2).filter((argument) => !argument.startsWith('--'));
const dryRun = process.argv.includes('--dry-run');
if (!input) {
	console.error('Usage: bun run prose:apply edits.json [--dry-run]');
	process.exit(1);
}

/**
 * Accepts the artefact's batch export ({ edits: [...] }), a bare array, or the
 * database records themselves (which name the entry `entryId`).
 */
function normalise(record: Record<string, unknown>): ProseEdit {
	return {
		id: String(record.id ?? record.entryId),
		repo: String(record.repo),
		file: String(record.file),
		kind: record.kind as ProseEdit['kind'],
		start: Number(record.start),
		end: Number(record.end),
		raw: String(record.raw),
		quote: typeof record.quote === 'string' ? record.quote : undefined,
		before: typeof record.before === 'string' ? record.before : undefined,
		after: typeof record.after === 'string' ? record.after : undefined,
		proposed: String(record.proposed)
	};
}

const parsed = JSON.parse(readFileSync(input, 'utf8')) as unknown;
const records = (Array.isArray(parsed) ? parsed : (parsed as { edits: unknown[] }).edits) as Record<
	string,
	unknown
>[];
const edits = records.map((record) =>
	normalise((record.data as Record<string, unknown>) ?? record)
);
const byFile = new Map<string, ProseEdit[]>();
for (const edit of edits) {
	const key = `${edit.repo}\u0000${edit.file}`;
	byFile.set(key, [...(byFile.get(key) ?? []), edit]);
}

let applied = 0;
let stale = 0;
const touched = new Map<string, string[]>();

for (const [key, fileEdits] of byFile) {
	const [repo, file] = key.split('\u0000');
	const scope = SCOPES.find((candidate) => candidate.repo === repo);
	if (!scope) {
		console.log(`✗ ${repo}/${file}: unknown repo, ${fileEdits.length} edit(s) skipped`);
		stale += fileEdits.length;
		continue;
	}
	const path = join(scope.root, file);
	if (!existsSync(path)) {
		console.log(`✗ ${repo}/${file}: file no longer exists, ${fileEdits.length} edit(s) skipped`);
		stale += fileEdits.length;
		continue;
	}
	const before = readFileSync(path, 'utf8');
	const { source, outcomes } = applyEdits(before, fileEdits);
	for (const outcome of outcomes) {
		const edit = fileEdits.find((candidate) => candidate.id === outcome.id);
		if (outcome.status === 'already') {
			console.log(`= ${repo}/${file}: already says this; nothing to do`);
			continue;
		}
		if (outcome.status === 'stale') {
			stale++;
			console.log(`✗ ${repo}/${file}: ${outcome.reason}\n    was: ${edit?.raw.slice(0, 100)}`);
			continue;
		}
		applied++;
		const warnings = edit ? structureWarnings(edit.kind, edit.raw, edit.proposed) : [];
		const moved = outcome.status === 'moved' ? ' (text had moved; matched by content)' : '';
		console.log(`✓ ${repo}/${file}${moved}`);
		for (const warning of warnings) console.log(`    ⚠ ${warning}`);
	}
	if (source !== before && !dryRun) {
		writeFileSync(path, source);
		touched.set(scope.root, [...(touched.get(scope.root) ?? []), file]);
	}
}

// Only repos that already use Prettier get it run: the others keep their own formatting.
for (const [root, files] of touched) {
	const binary = join(root, 'node_modules/.bin/prettier');
	if (!existsSync(join(root, '.prettierrc')) || !existsSync(binary)) continue;
	try {
		execFileSync(binary, ['--write', ...files], { cwd: root, stdio: 'ignore' });
	} catch {
		console.log(`(Prettier failed in ${root}; check the touched files by hand)`);
	}
}

console.log(`\n${applied} applied, ${stale} skipped${dryRun ? ' (dry run: nothing written)' : ''}`);
process.exit(stale > 0 ? 2 : 0);
