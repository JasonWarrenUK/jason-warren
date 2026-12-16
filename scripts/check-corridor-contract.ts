/**
 * Corridor contract check: fails when a subsite stops keeping the few lines
 * the shared top bar relies on (src/lib/corridor/contract.ts).
 *
 *   bun run corridor:contract
 *
 * Reads the subsites' main branches over the network, so it runs beside
 * liveries:parity in CI and on the same daily schedule.
 */

import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
	brokenClauses,
	corridorContract,
	ICON_FILES,
	iconCopies
} from '../src/lib/corridor/contract.ts';

async function fetchRaw(repo: string, path: string): Promise<Response | null> {
	const url = `https://raw.githubusercontent.com/${repo}/main/${path}`;
	const response = await fetch(url);
	if (response.status === 404) return null;
	if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
	return response;
}

async function fetchFile(repo: string, path: string): Promise<string | null> {
	return (await fetchRaw(repo, path))?.text() ?? null;
}

const files = new Map<string, typeof corridorContract>();
for (const clause of corridorContract) {
	const key = `${clause.repo}/${clause.path}`;
	files.set(key, [...(files.get(key) ?? []), clause]);
}

let broken = 0;
for (const clauses of files.values()) {
	const { repo, path } = clauses[0];
	const text = await fetchFile(repo, path);
	const failures = brokenClauses(clauses, text);
	for (const clause of clauses) {
		const ok = !failures.includes(clause);
		console.log(
			`${ok ? '✓' : '✗'} ${repo} ${path}: ${clause.promise}${text === null ? ' (file not on main)' : ''}`
		);
	}
	broken += failures.length;
}

// The icon copies must match this repo's static/ set byte for byte.
const staticDir = join(import.meta.dirname, '..', 'static');
for (const { repo, dir } of iconCopies) {
	for (const file of ICON_FILES) {
		const ours = await readFile(join(staticDir, file));
		const response = await fetchRaw(repo, `${dir}/${file}`);
		const theirs = response ? Buffer.from(await response.arrayBuffer()) : null;
		const ok = theirs !== null && ours.equals(theirs);
		console.log(
			`${ok ? '✓' : '✗'} ${repo} ${dir}/${file}: same icon as static/${file}${theirs === null ? ' (file not on main)' : ''}`
		);
		if (!ok) broken += 1;
	}
}

if (broken > 0) {
	console.error(
		`\n${broken} clause(s) broken. Fix the subsite (for icons: bun run favicon:build <its static dir>), or change src/lib/corridor/theme.ts and contract.ts with it.`
	);
	process.exit(1);
}
