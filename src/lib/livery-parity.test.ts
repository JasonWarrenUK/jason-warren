import { describe, it, expect } from 'vitest';
import {
	compareLivery,
	parseDeclarations,
	sameValue,
	schemeValues,
	tablesFromClodTheme,
	tablesFromCssBlock,
	type TokenFile
} from './livery-parity.js';

const goblinFile: TokenFile & { repo: string } = {
	repo: 'example/goblin',
	path: 'theme.json',
	format: 'clod-theme',
	roles: { paper: '--surface', 'font-display': '--font-display', 'card-shadow': '--shadow' }
};

const goblinTheme = {
	html: {
		tokens: { light: { '--surface': '#E7E9CF' }, dark: { '--surface': '#22261A' } },
		type: { '--font-display': "'Cabin Sketch', 'Arial Black', sans-serif" },
		shape: { '--shadow': '2px 3px 0 rgba(0, 0, 0, 0.3)' }
	}
};

const ours = parseDeclarations(`
	--goblin-mode-paper: light-dark(#e7e9cf, #22261a);
	--goblin-mode-font-display: 'Cabin Sketch', Impact, sans-serif;
	--goblin-mode-card-shadow: 2px 3px 0 rgba(0,0,0,0.3);
`);

describe('compareLivery', () => {
	it('passes when every mapped role matches in both schemes', () => {
		expect(
			compareLivery('goblin-mode', goblinFile, ours, tablesFromClodTheme(goblinTheme))
		).toEqual([]);
	});

	it('fails when the destination changes a colour', () => {
		const drifted = structuredClone(goblinTheme);
		drifted.html.tokens.dark['--surface'] = '#30341f';
		const problems = compareLivery('goblin-mode', goblinFile, ours, tablesFromClodTheme(drifted));
		expect(problems.map((p) => `${p.role}/${p.scheme}`)).toEqual(['paper/dark']);
	});

	it('fails when the destination renames a token', () => {
		const renamed = structuredClone(goblinTheme) as unknown as {
			html: { type: Record<string, string> };
		};
		renamed.html.type = { '--font-heading': "'Cabin Sketch'" };
		const problems = compareLivery('goblin-mode', goblinFile, ours, tablesFromClodTheme(renamed));
		expect(problems.some((p) => p.role === 'font-display' && /gone/.test(p.reason))).toBe(true);
	});

	it('fails when this side forgets to declare a role', () => {
		const partial = parseDeclarations('--goblin-mode-paper: light-dark(#e7e9cf, #22261a);');
		const problems = compareLivery(
			'goblin-mode',
			goblinFile,
			partial,
			tablesFromClodTheme(goblinTheme)
		);
		expect(problems.map((p) => p.role).sort()).toEqual(['card-shadow', 'font-display']);
	});

	it('refuses a dark variant the destination does not have', () => {
		const file: TokenFile & { repo: string } = {
			repo: 'example/explainers',
			path: 'x.css',
			format: 'css-block',
			selector: '.sheet',
			roles: { paper: '--paper' }
		};
		const theirs = tablesFromCssBlock('.sheet { --paper: #f7f4ed; }', '.sheet');
		const lightOnly = parseDeclarations('--explainers-paper: #f7f4ed;');
		const invented = parseDeclarations('--explainers-paper: light-dark(#f7f4ed, #182124);');
		expect(compareLivery('explainers', file, lightOnly, theirs)).toEqual([]);
		const problems = compareLivery('explainers', file, invented, theirs);
		expect(problems).toHaveLength(1);
		expect(problems[0].reason).toMatch(/no dark scheme/);
	});
});

describe('sameValue', () => {
	it('compares colours by value, not spelling', () => {
		expect(sameValue('paper', '#E7E9CF', 'rgb(231, 233, 207)')).toBe(true);
		expect(sameValue('tape', 'rgba(214,203,150,.9)', 'rgba(214, 203, 150, 0.9)')).toBe(true);
		expect(sameValue('paper', '#e7e9cf', '#e7e9d0')).toBe(false);
	});

	it('compares font stacks by first family, ignoring the Fontsource Variable suffix', () => {
		expect(sameValue('font-display', "'Fraunces Variable', 'Fraunces', serif", "'Fraunces'")).toBe(
			true
		);
		expect(sameValue('font-display', "'Fraunces', serif", "'Newsreader', serif")).toBe(false);
	});

	it('compares shapes as normalised text', () => {
		expect(sameValue('card-radius', '255px 18px / 16px 225px', '255px  18px /\n16px 225px')).toBe(
			true
		);
	});
});

describe('schemeValues', () => {
	it('splits light-dark() at its top-level comma', () => {
		expect(schemeValues('light-dark(rgba(1, 2, 3, 0.5), #fff)')).toEqual({
			light: 'rgba(1, 2, 3, 0.5)',
			dark: '#fff'
		});
	});

	it('uses one value for both schemes when there is no light-dark()', () => {
		expect(schemeValues('#f7f4ed')).toEqual({ light: '#f7f4ed', dark: '#f7f4ed' });
	});
});
