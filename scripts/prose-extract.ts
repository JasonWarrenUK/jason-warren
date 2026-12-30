#!/usr/bin/env bun
/**
 * prose-extract.ts: list every piece of hand-written prose across the three
 * site repos, for the prose editor artefact.
 *
 *   bun run prose:extract [--out prose-inventory.json]
 *
 * Expects explainers and goblin-mode checked out beside this repo
 * (../explainers, ../goblin-mode); override with PROSE_REPOS_ROOT.
 *
 * Drift's own data is left out: everything the Drift Engine writes (sources,
 * overrides, excluded, in-progress, topology). The prose authored in its
 * overlay shape is in (project write-ups, themes, tech lineage notes); the
 * drift CLI splices only the fields its verbs name, so edits here are safe.
 * Tags, tech labels and relationship targets are identities, not prose, and
 * are skipped.
 */

import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
	PROSE_KEYS,
	extractFromJson,
	extractFromScript,
	extractFromSvelte,
	stableIds,
	type ProseEntry
} from './prose-lib.ts';
import { ruleGoblinMode, ruleJasonWarren, type RuledEntry } from './prose-rule-map.ts';
import type { RuleRefs } from './prose-rules.ts';

const HERE = resolve(fileURLToPath(new URL('..', import.meta.url)));
const SIBLINGS = resolve(process.env.PROSE_REPOS_ROOT ?? join(HERE, '..'));

interface RepoScope {
	repo: string;
	root: string;
	/** Directories (relative to root) to walk. */
	include: string[];
	/** Paths (relative to root) or patterns never read. */
	exclude: RegExp[];
	/** Where on the site a file's words appear, for grouping in the editor. */
	areaFor: (file: string) => string;
	/** Contexts that look like prose but are identities (tag labels, link targets). */
	skipContext?: RegExp;
	/** Extra property names whose values are prose in one file, such as a theme's `name`. */
	extraProseKeys?: Record<string, string[]>;
	/** Attaches the copy rules this repo's tests enforce. */
	attachRules?: (root: string, entries: RuledEntry[]) => void;
}

function routeArea(file: string, routes: string, prefix = ''): string | null {
	if (!file.startsWith(routes)) return null;
	const path = file
		.slice(routes.length)
		.replace(/\/\+(page|layout|error)\.(svelte|ts)$/, '')
		.replace(/\/\+(page|layout|error)\.(svelte|ts)$/, '');
	return `${prefix}${path || '/'}`.replace(/\/\+(layout|error)$/, '') || '/';
}

const kebab = (name: string): string =>
	name
		.replace(/([a-z0-9])([A-Z])/g, '$1-$2')
		.replace(/([A-Z])([A-Z][a-z])/g, '$1-$2')
		.toLowerCase();

const EXPLAINER_ALIASES: Record<string, string> = {
	'four-englishes': '4-englishes',
	'cost-of-looking-fine': 'the-cost-of-looking-fine',
	apparatus: 'the-apparatus'
};

/** Explainer titles by id, read from the explainers index so the editor groups by name. */
function explainerTitles(root: string): Record<string, string> {
	try {
		const source = readFileSync(join(root, 'src/lib/data/explainers.ts'), 'utf8');
		const titles: Record<string, string> = {};
		for (const match of source.matchAll(/id: '([^']+)',\s*title: '([^']+)'/g))
			titles[match[1]] = match[2];
		return titles;
	} catch {
		return {};
	}
}
const EXPLAINER_TITLES = explainerTitles(join(SIBLINGS, 'explainers'));

const ALWAYS_EXCLUDE = [/\.test\.ts$/, /\.spec\.ts$/, /\.d\.ts$/, /\/generated\//, /node_modules/];

export const SCOPES: RepoScope[] = [
	{
		repo: 'jason-warren',
		root: HERE,
		include: ['src/routes', 'src/lib'],
		exclude: [
			// Drift's engine-written data, and the data plumbing around it. Authored
			// overlays (projects/*.ts, themes.ts, tech-relationships.ts) stay in.
			/^src\/lib\/data\/(?!experiments\.json$|toybox\.json$|games\.ts$|gallery-additions\.ts$|themes\.ts$|tech-relationships\.ts$|projects\/)/,
			// Plumbing with no reader-facing words.
			/^src\/lib\/server\//,
			/^src\/routes\/.*\+server\.ts$/,
			/^src\/lib\/(code|styles)\//,
			/^src\/lib\/(livery|livery-parity|selection|url-state|url-write|format-date|legacy-redirects|index)\.ts$/,
			/^src\/lib\/corridor\/(contract|palette|theme)\.ts$/,
			/^src\/lib\/gallery\/(tag-filter|facets|motion|card-action|prose-links|authorship|strapline)\.ts$/,
			/^src\/lib\/components\/(graph|toolkit)\/[\w-]+\.ts$/
		],
		skipContext:
			/\.tags\.|\.relationships\.\[\]\.(?!note$)|\.collaboration\.team|^techRelationships\.\[\]\.(source|target)$/,
		extraProseKeys: {
			'src/lib/data/themes.ts': ['name'],
			'src/lib/data/toybox.json': ['changes']
		},
		attachRules: ruleJasonWarren,
		areaFor: (file) => {
			if (file.endsWith('+layout.svelte') || file.endsWith('+error.svelte')) return 'Site-wide';
			const route = routeArea(file, 'src/routes');
			if (route) return route;
			const project = file.match(/^src\/lib\/data\/projects\/([\w-]+)\.ts$/);
			if (project) return `Project: ${project[1]}`;
			const data: Record<string, string> = {
				'src/lib/data/themes.ts': 'Themes',
				'src/lib/data/tech-relationships.ts': 'Tech lineage notes',
				'src/lib/data/experiments.json': '/gallery/experiments',
				'src/lib/data/toybox.json': '/gallery/toybox/all',
				'src/lib/gallery/toy-groups.ts': '/gallery/toybox',
				'src/lib/data/games.ts': '/gallery/games',
				'src/lib/data/gallery-additions.ts': '/gallery'
			};
			if (data[file]) return data[file];
			if (file.startsWith('src/lib/components/')) return 'Shared components';
			return 'Site-wide';
		}
	},
	{
		repo: 'explainers',
		root: join(SIBLINGS, 'explainers'),
		include: ['src'],
		exclude: [
			/^src\/lib\/(navigation|theme)\//,
			/^src\/lib\/data\/tag-filter\.ts$/,
			/\/hash-state\.ts$/,
			/\/reduced-motion\.svelte\.ts$/
		],
		areaFor: (file) => {
			const match = file.match(/^src\/lib\/components\/explainers\/([^/]+)/);
			if (match) {
				if (match[1] === 'unhurried') return 'Unhurried editions (shared)';
				const stem = kebab(match[1].replace(/\.(svelte|ts)$/, '')).replace(
					/-(data|generator)$/,
					''
				);
				const id = EXPLAINER_ALIASES[stem] ?? stem;
				if (id === 'livery' || id === 'registry') return 'Shared components';
				return EXPLAINER_TITLES[id] ?? id;
			}
			if (file === 'src/lib/data/collections.ts' || file.startsWith('src/routes/collection/'))
				return 'Collections';
			if (file.startsWith('src/routes/tag/')) return 'Tags';
			if (file.startsWith('src/routes/explainer/')) return 'Explainer frame';
			// The index's own copy, the card blurbs it lists and the site chrome (+layout, +error).
			if (file.startsWith('src/lib/data/') || file.startsWith('src/routes/')) return 'Index';
			return 'Shared components';
		}
	},
	{
		repo: 'goblin-mode',
		root: join(SIBLINGS, 'goblin-mode'),
		include: ['site/src'],
		exclude: [
			/^site\/src\/lib\/(paths|theme-choice|line-breaks|core-site|facts)\.ts$/,
			/\.types\.ts$/
		],
		attachRules: ruleGoblinMode,
		areaFor: (file) => {
			if (/tutorial/.test(file)) return '/skills/tutorial';
			if (/metadata/.test(file)) return '/skills/metadata';
			if (/routes\/skills\/\+page/.test(file)) return '/skills';
			if (/(mods|mod-files|mod-names)\.ts$|routes\/mods\//.test(file))
				return 'Front page and mod pages';
			if (/routes\/\+page\.svelte$/.test(file)) return 'Front page and mod pages';
			return 'Site-wide';
		}
	}
];

function walk(directory: string): string[] {
	const files: string[] = [];
	for (const name of readdirSync(directory)) {
		const path = join(directory, name);
		if (statSync(path).isDirectory()) files.push(...walk(path));
		else files.push(path);
	}
	return files;
}

function headCommit(root: string): string | null {
	try {
		return execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
	} catch {
		return null;
	}
}

export function extractRepo(scope: RepoScope): RuledEntry[] {
	const entries: RuledEntry[] = [];
	for (const directory of scope.include) {
		for (const path of walk(join(scope.root, directory))) {
			const file = relative(scope.root, path);
			if (ALWAYS_EXCLUDE.some((pattern) => pattern.test(file))) continue;
			if (scope.exclude.some((pattern) => pattern.test(file))) continue;
			const source = readFileSync(path, 'utf8');
			const extraKeys = new Set(scope.extraProseKeys?.[file] ?? []);
			const extracted = file.endsWith('.svelte')
				? extractFromSvelte(scope.repo, file, source)
				: /\.(ts|js)$/.test(file)
					? extractFromScript(scope.repo, file, source, {
							fileName: file,
							extraKeys
						})
					: file.endsWith('.json') && !file.endsWith('.schema.json')
						? extractFromJson(
								scope.repo,
								file,
								source,
								(key) => PROSE_KEYS.has(key) || extraKeys.has(key)
							)
						: [];
			const found = stableIds(extracted);
			const area = scope.areaFor(file);
			const kept = scope.skipContext
				? found.filter((entry) => !scope.skipContext!.test(entry.context))
				: found;
			entries.push(...kept.map((entry) => ({ ...entry, area })));
		}
	}
	scope.attachRules?.(scope.root, entries);
	return entries;
}

/**
 * What the link and mention rules check against: the experiments, and every
 * portfolio project as the site's own registry builds it (through Vite, since
 * the registry uses import.meta.glob).
 */
export async function ruleRefs(): Promise<RuleRefs> {
	const experiments = JSON.parse(
		readFileSync(join(HERE, 'src/lib/data/experiments.json'), 'utf8')
	) as {
		experiments?: Array<{ slug: string; title: string }>;
	} & Array<{ slug: string; title: string }>;
	const list = Array.isArray(experiments) ? experiments : (experiments.experiments ?? []);
	const { createServer } = await import('vite');
	const server = await createServer({
		root: HERE,
		server: { middlewareMode: true, hmr: false },
		appType: 'custom',
		logLevel: 'error',
		optimizeDeps: { noDiscovery: true }
	});
	try {
		const queries = await server.ssrLoadModule('/src/lib/data/queries.ts');
		const projects = (queries.getAllProjects() as Array<{ slug: string; name: string }>).map(
			({ slug, name }) => ({ slug, name })
		);
		return { experiments: list.map(({ slug, title }) => ({ slug, title })), projects };
	} finally {
		await server.close();
	}
}

export interface Inventory {
	generatedAt: string;
	refs: RuleRefs;
	repos: Array<{ repo: string; commit: string | null; count: number }>;
	entries: RuledEntry[];
}

export async function buildInventory(): Promise<Inventory> {
	const repos = SCOPES.map((scope) => ({
		repo: scope.repo,
		commit: headCommit(scope.root),
		entries: extractRepo(scope)
	}));
	return {
		generatedAt: new Date().toISOString(),
		refs: await ruleRefs(),
		repos: repos.map(({ repo, commit, entries }) => ({ repo, commit, count: entries.length })),
		entries: repos.flatMap((repo) => repo.entries)
	};
}

if (import.meta.main) {
	const outIndex = process.argv.indexOf('--out');
	const out = outIndex > -1 ? process.argv[outIndex + 1] : 'prose-inventory.json';
	const inventory = await buildInventory();
	writeFileSync(out, JSON.stringify(inventory) + '\n');
	for (const repo of inventory.repos)
		console.log(`${repo.repo}: ${repo.count} entries at ${repo.commit?.slice(0, 7)}`);
	console.log(`Wrote ${out}`);
}
