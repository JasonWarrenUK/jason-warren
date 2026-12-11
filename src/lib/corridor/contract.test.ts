import { describe, expect, it } from 'vitest';
import { brokenClauses, corridorContract } from './contract.js';

const clausesFor = (path: string) => corridorContract.filter((clause) => clause.path === path);

describe('corridor contract', () => {
	it('passes the files the subsites ship', () => {
		expect(
			brokenClauses(clausesFor('site/src/lib/theme-choice.ts'), "export const THEME_KEY = 'theme';")
		).toEqual([]);
		expect(
			brokenClauses(clausesFor('site/src/app.html'), "let choice = localStorage.getItem('theme');")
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
});
