import { describe, expect, it } from 'vitest';
import { brokenClauses, corridorContract } from './contract.js';

const clausesFor = (path: string) => corridorContract.filter((clause) => clause.path === path);

/** The icon links every subsite's app.html carries. */
const iconHead = [
	'<link rel="icon" href="%sveltekit.assets%/favicon.ico" sizes="32x32" />',
	'<link rel="icon" href="%sveltekit.assets%/favicon.svg" type="image/svg+xml" />',
	'<link rel="apple-touch-icon" href="%sveltekit.assets%/apple-touch-icon.png" />'
].join('\n');

describe('corridor contract', () => {
	it('passes the files the subsites ship', () => {
		expect(
			brokenClauses(clausesFor('site/src/lib/theme-choice.ts'), "export const THEME_KEY = 'theme';")
		).toEqual([]);
		expect(
			brokenClauses(
				clausesFor('site/src/app.html'),
				`${iconHead} let choice = localStorage.getItem('theme');`
			)
		).toEqual([]);
		expect(
			brokenClauses(
				clausesFor('src/routes/explainer/[id]/+layout.svelte'),
				`<meta name="corridor-theme" content="off" /> localStorage.getItem('theme')`
			)
		).toEqual([]);
	});

	it('fails a renamed key, a missing hook or a missing file', () => {
		expect(
			brokenClauses(clausesFor('site/src/lib/theme-choice.ts'), "THEME_KEY = 'goblin-theme'")
		).toHaveLength(1);
		expect(
			brokenClauses(clausesFor('site/src/lib/styles/global.css'), '.corridor { margin: 0 }')
		).toHaveLength(1);
		expect(
			brokenClauses(clausesFor('src/routes/explainer/[id]/+layout.svelte'), null)
		).toHaveLength(2);
	});

	it('asks each subsite to link the shared icon set', () => {
		const iconClauses = (path: string) =>
			clausesFor(path).filter((clause) => clause.promise.includes('icon'));

		for (const path of ['src/app.html', 'site/src/app.html']) {
			expect(iconClauses(path)).toHaveLength(2);
			expect(brokenClauses(iconClauses(path), iconHead)).toEqual([]);
			expect(brokenClauses(iconClauses(path), '<link rel="icon" href="data:," />')).toHaveLength(2);
		}
	});
});
