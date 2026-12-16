import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { liveries, liveryFor, optionalRoles, requiredRoles } from './livery.js';
import { extractBlock, parseDeclarations } from './livery-parity.js';
import { hubLinks } from './nav.js';
import { galleryRooms } from './gallery.js';

const read = (relative: string): string =>
	readFileSync(fileURLToPath(new URL(relative, import.meta.url)), 'utf8');

const rootTokens = parseDeclarations(extractBlock(read('./styles/tokens.css'), ':root'));
const liveriesCss = read('./styles/liveries.css');

describe('liveryFor', () => {
	it('gives each part of the site its owner', () => {
		expect(liveryFor('/goblin-mode/')).toBe('goblin-mode');
		expect(liveryFor('/goblin-mode/mods/goblin-scout/')).toBe('goblin-mode');
		expect(liveryFor('/gallery/explainers/')).toBe('explainers');
		expect(liveryFor('/gallery/explainers/tag/history')).toBe('explainers');
		expect(liveryFor('/portfolio/projects/iris')).toBe('portfolio');
	});

	it('matches whole path segments only', () => {
		expect(liveryFor('/goblin-modern')).toBeNull();
		expect(liveryFor('/gallery/explainers-old')).not.toBe('explainers');
	});

	it('ignores query strings and fragments', () => {
		expect(liveryFor('/gallery/explainers/?tag=maps#top')).toBe('explainers');
	});

	it('knows nothing about places off this site', () => {
		expect(liveryFor('https://example.com/')).toBeNull();
	});
});

describe('every card has somewhere to dress as', () => {
	it('resolves every hub door and gallery room to a livery', () => {
		const homeless = [...hubLinks, ...galleryRooms]
			.map((link) => link.path)
			.filter((path) => liveryFor(path) === null);
		expect(homeless).toEqual([]);
	});

	it('dresses every proxied destination in a borrowed livery, not this site’s', () => {
		const proxied = [...hubLinks, ...galleryRooms].filter((link) => link.served === 'proxied');
		expect(proxied.length).toBeGreaterThan(0);
		for (const link of proxied) expect(liveryFor(link.path)).not.toBe('portfolio');
	});
});

describe('every livery is complete', () => {
	it.each(liveries)('%s declares every required role in tokens.css', (livery) => {
		const missing = requiredRoles.filter((role) => !rootTokens.has(`--${livery}-${role}`));
		expect(missing).toEqual([]);
	});

	it.each(liveries)('%s maps every role onto --livery-* in liveries.css', (livery) => {
		const block = parseDeclarations(extractBlock(liveriesCss, `[data-livery='${livery}']`));
		const missing = [...requiredRoles, ...optionalRoles].filter(
			(role) => !block.get(`--livery-${role}`)?.startsWith(`var(--${livery}-${role}`)
		);
		expect(missing).toEqual([]);
	});

	it('has no block in liveries.css for a livery that does not exist', () => {
		const declared = [...liveriesCss.matchAll(/\[data-livery='([^']+)'\]/g)].map((m) => m[1]);
		expect(declared.filter((name) => !(liveries as readonly string[]).includes(name))).toEqual([]);
	});
});

describe('cards choose their livery from their destination', () => {
	// A card that hard-codes data-livery="goblin-mode" would wear it whatever
	// its href says. Every data-livery in a component must come from a value
	// computed by liveryFor; the render check confirms the result in a browser.
	const srcDir = fileURLToPath(new URL('..', import.meta.url));
	const svelteFiles = (dir: string): string[] =>
		readdirSync(dir).flatMap((name) => {
			const path = join(dir, name);
			if (statSync(path).isDirectory()) return svelteFiles(path);
			return path.endsWith('.svelte') ? [path] : [];
		});

	it('never hard-codes a livery in markup', () => {
		const offenders = svelteFiles(srcDir).filter((file) => {
			const text = readFileSync(file, 'utf8');
			// Attribute in markup, not a [data-livery='x'] selector in a style block.
			return /(?<!\[)data-livery\s*=\s*["'][a-z]/.test(text);
		});
		expect(offenders).toEqual([]);
	});

	it('derives every data-livery from liveryFor', () => {
		const offenders = svelteFiles(srcDir).filter((file) => {
			const text = readFileSync(file, 'utf8');
			return /data-livery=\{/.test(text) && !/liveryFor\(/.test(text);
		});
		expect(offenders).toEqual([]);
	});
});
