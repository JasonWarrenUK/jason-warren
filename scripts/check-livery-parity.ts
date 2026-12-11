/**
 * Livery parity check: fails when a borrowed livery in tokens.css stops
 * matching the token source on its destination repo's main branch.
 *
 *   bun run liveries:parity
 *
 * Reads the destinations over the network (raw.githubusercontent.com), so it
 * runs as its own CI step and on a daily schedule rather than inside the
 * offline unit tests: a change on the destination's side fails here without
 * anyone pushing to this repo. The comparison logic lives in
 * src/lib/livery-parity.ts and is unit-tested there.
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
	compareLivery,
	extractBlock,
	liverySources,
	parseDeclarations,
	tablesFromClodTheme,
	tablesFromCssBlock,
	type ParityProblem,
	type SchemeTables,
	type TokenFile
} from '../src/lib/livery-parity.ts';
import { optionalRoles, requiredRoles } from '../src/lib/livery.ts';

const tokensPath = fileURLToPath(new URL('../src/lib/styles/tokens.css', import.meta.url));
const ourTokens = parseDeclarations(extractBlock(readFileSync(tokensPath, 'utf8'), ':root'));

async function fetchFile(repo: string, path: string): Promise<string | null> {
	const url = `https://raw.githubusercontent.com/${repo}/main/${path}`;
	const response = await fetch(url);
	if (response.status === 404) return null;
	if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
	return response.text();
}

function readTables(file: TokenFile, text: string): SchemeTables {
	if (file.format === 'clod-theme') return tablesFromClodTheme(JSON.parse(text));
	if (!file.selector) throw new Error(`${file.path}: css-block needs a selector`);
	return tablesFromCssBlock(text, file.selector);
}

const problems: ParityProblem[] = [];
let failedToRead = false;

for (const source of liverySources) {
	let used: { file: TokenFile; tables: SchemeTables } | null = null;
	for (const file of source.files) {
		const text = await fetchFile(source.repo, file.path);
		if (text === null) {
			console.log(`  ${source.livery}: ${file.path} not on main, trying the next source`);
			continue;
		}
		used = { file, tables: readTables(file, text) };
		break;
	}
	if (!used) {
		console.error(`✗ ${source.livery}: none of its token sources exist on ${source.repo} main`);
		failedToRead = true;
		continue;
	}

	const found = compareLivery(
		source.livery,
		{ ...used.file, repo: source.repo },
		ourTokens,
		used.tables
	);
	problems.push(...found);

	const checked = Object.keys(used.file.roles);
	const unchecked = [...requiredRoles, ...optionalRoles].filter(
		(role) => ourTokens.has(`--${source.livery}-${role}`) && !checked.includes(role)
	);
	const mark = found.length === 0 ? '✓' : '✗';
	console.log(
		`${mark} ${source.livery} against ${source.repo}:${used.file.path}` +
			` (${checked.length} roles checked${used.tables.dark ? ', light and dark' : ', light only'})`
	);
	if (unchecked.length > 0) {
		console.log(`  unchecked, no source to compare with: ${unchecked.join(', ')}`);
	}
}

for (const problem of problems) {
	console.error(
		`✗ ${problem.livery} ${problem.role} (${problem.scheme}): ${problem.reason}\n` +
			`    ours:   ${problem.ours ?? '(missing)'}\n    theirs: ${problem.theirs ?? '(missing)'}`
	);
}

if (problems.length > 0 || failedToRead) process.exit(1);
