import { describe, expect, it } from 'vitest';
import { corridorParts, corridorTransform, injectCorridor, mainId } from './corridor-inject.js';
import { THEME_KEY } from '$lib/corridor/theme.js';

const PAGE =
	'<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><title>Goblins</title></head><body data-sveltekit-preload-data="hover"><div style="display: contents"><main>desk</main></div></body></html>';

describe('corridorParts', () => {
	const parts = corridorParts('/goblin-mode/');

	it('marks the given hub as current and no other', () => {
		const current = parts.body.match(/aria-current="true"[^>]*>([^<]+)</g) ?? [];
		expect(current).toHaveLength(1);
		expect(current[0]).toContain('Goblin Mode');
	});

	it('makes every link a full page load, since the subsite does not own these routes', () => {
		const links = parts.body.match(/<a\b[^>]*>/g) ?? [];
		// Home and the three hubs; no skip link without a target.
		expect(links).toHaveLength(4);
		for (const link of links) expect(link).toContain('data-sveltekit-reload');
	});

	it('carries the three theme choices, the styles and both scripts', () => {
		for (const choice of ['light', 'system', 'dark']) {
			expect(parts.body).toContain(`data-corridor-theme="${choice}"`);
		}
		expect(parts.head).toMatch(/<style[^>]*>[^<]*\.corridor/);
		expect(parts.head).toContain(`localStorage`);
		expect(parts.body).toContain(`(document, "${THEME_KEY}")`);
	});

	it('inlines scripts that parse on their own', () => {
		for (const script of [...parts.head.matchAll(/<script>([\s\S]*?)<\/script>/g)].concat([
			...parts.body.matchAll(/<script>([\s\S]*?)<\/script>/g)
		])) {
			expect(() => new Function(script[1])).not.toThrow();
		}
	});
});

describe('injectCorridor', () => {
	const parts = { head: '<!--HEAD-->', body: '<!--BAR-->' };

	it('puts the head parts last in <head> and the bar first in <body>', () => {
		const out = injectCorridor(PAGE, parts);
		expect(out).toContain('<title>Goblins</title><!--HEAD--></head>');
		expect(out).toContain('<body data-sveltekit-preload-data="hover"><!--BAR--><div');
	});

	it('leaves a page it cannot place the bar in untouched', () => {
		expect(injectCorridor('<p>fragment</p>', parts)).toBe('<p>fragment</p>');
		expect(injectCorridor('<head></head>no body tag', parts)).toBe('<head></head>no body tag');
	});

	it('is what corridorTransform applies', () => {
		expect(corridorTransform('/gallery')(PAGE)).toContain('class="corridor');
	});
});

describe('the skip link', () => {
	it("opens the corridor when the page's <main> has an id, and targets it", () => {
		const page = PAGE.replace('<main>', '<main id="main" class="desk">');
		expect(mainId(page)).toBe('main');
		const { body } = corridorParts('/goblin-mode/', mainId(page));
		const firstLink = body.match(/<a\b[^>]*>/)?.[0];
		expect(firstLink).toContain('class="corridor__skip');
		expect(firstLink).toContain('href="#main"');
	});

	it('is left out when there is nothing to skip to', () => {
		expect(mainId(PAGE)).toBeNull();
		expect(corridorParts('/goblin-mode/', mainId(PAGE)).body).not.toContain('corridor__skip');
	});
});
