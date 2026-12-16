/**
 * Corridor contract check: fails when a subsite stops keeping the few lines
 * the shared top bar relies on (src/lib/corridor/contract.ts).
 *
 *   bun run corridor:contract
 *
 * Reads the subsites' main branches over the network, so it runs beside
 * liveries:parity in CI and on the same daily schedule.
 */

import { brokenClauses, corridorContract } from '../src/lib/corridor/contract.ts';

async function fetchFile(repo: string, path: string): Promise<string | null> {
	const url = `https://raw.githubusercontent.com/${repo}/main/${path}`;
	const response = await fetch(url);
	if (response.status === 404) return null;
	if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
	return response.text();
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

if (broken > 0) {
	console.error(
		`\n${broken} clause(s) broken. Fix the subsite, or change src/lib/corridor/theme.ts and contract.ts with it.`
	);
	process.exit(1);
}
