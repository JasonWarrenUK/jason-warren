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
 */

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildInventory } from './prose-extract.ts';

const HERE = new URL('.', import.meta.url).pathname;

/** prose-rules.ts as one browser script that defines a global RULES. */
export function compileRules(): string {
	const source = readFileSync(join(HERE, 'prose-rules.ts'), 'utf8');
	const javascript = new Bun.Transpiler({ loader: 'ts' })
		.transformSync(source)
		.replace(/^export /gm, '');
	return `const RULES = (() => {\n${javascript}\nreturn { evaluate, dependencies };\n})();`;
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
}
