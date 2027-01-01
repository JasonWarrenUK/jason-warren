/**
 * WCAG contrast assertions for the Atlas warm-neutral palette.
 *
 * tokens.css defines every colour token once, with light-dark() carrying
 * both themes, and derives neutrals via `color-mix(in oklab, ...)` over
 * Reasonable Colors variables (see the --warmth knob and its comment
 * there). Because the mix ratio is asserted rather than eyeballed, this
 * test resolves the actual CSS — parsing tokens.css's custom-property
 * declarations and the Reasonable Colors palette, then reproducing the
 * light-dark() selection and oklab color-mix maths in code — so a future
 * change to --warmth, a shade, or a token wiring is caught here rather
 * than shipped as an invisible contrast regression.
 *
 * Mirrors the pattern in data.test.ts: collect every failing pair into an
 * array and assert its length, so one run reports every offender at once.
 */

import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { converter, wcagContrast, formatHex, type Oklab } from 'culori';

const TOKENS_PATH = fileURLToPath(new URL('./tokens.css', import.meta.url));
const RC_PATH = fileURLToPath(
	new URL('../../../node_modules/reasonable-colors/reasonable-colors.css', import.meta.url)
);

const toOklab = converter('oklab');
const toOklch = converter('oklch');

/** Parses `--name: value;` declarations out of one `{ ... }` block's body. */
function parseDeclarations(blockBody: string): Map<string, string> {
	const decls = new Map<string, string>();
	// Declarations can themselves contain parens (color-mix(...)) so match up
	// to the *matching* top-level semicolon by tracking paren depth.
	const re = /--([a-zA-Z0-9-]+)\s*:\s*/g;
	let match: RegExpExecArray | null;
	while ((match = re.exec(blockBody))) {
		const name = `--${match[1]}`;
		let i = re.lastIndex;
		let depth = 0;
		let value = '';
		for (; i < blockBody.length; i++) {
			const ch = blockBody[i];
			if (ch === '(') depth++;
			else if (ch === ')') depth--;
			else if (ch === ';' && depth === 0) break;
			value += ch;
		}
		decls.set(name, value.trim());
		re.lastIndex = i;
	}
	return decls;
}

/** Extracts the first top-level `{ ... }` block body following `selector`. */
function extractBlock(css: string, selectorPattern: RegExp): string {
	const m = selectorPattern.exec(css);
	if (!m) throw new Error(`Selector not found: ${selectorPattern}`);
	const start = m.index + m[0].length;
	let depth = 1;
	let i = start;
	for (; i < css.length && depth > 0; i++) {
		if (css[i] === '{') depth++;
		else if (css[i] === '}') depth--;
	}
	return css.slice(start, i - 1);
}

/** Parses Reasonable Colors' `--color-{hue}-{shade}: #hex;` declarations from its stylesheet. */
function parseRcPalette(): Map<string, string> {
	const css = readFileSync(RC_PATH, 'utf8');
	const palette = new Map<string, string>();
	const re = /--(color-[a-z]+-[1-6]):\s*(#[0-9a-fA-F]{6})/g;
	let m: RegExpExecArray | null;
	while ((m = re.exec(css))) palette.set(`--${m[1]}`, m[2]);
	return palette;
}

type ThemeName = 'light' | 'dark';

/** Splits a function's argument list at its single top-level comma. */
function splitAtTopLevelComma(inner: string): [string, string] {
	let depth = 0;
	for (let i = 0; i < inner.length; i++) {
		if (inner[i] === '(') depth++;
		else if (inner[i] === ')') depth--;
		else if (inner[i] === ',' && depth === 0) {
			return [inner.slice(0, i).trim(), inner.slice(i + 1).trim()];
		}
	}
	throw new Error(`No top-level comma in: ${inner}`);
}

/**
 * Resolves a token value to a concrete hex colour for one theme, given a
 * lookup scope (the single :root block's declarations, falling back to the
 * RC palette). light-dark() picks its first argument for the light theme
 * and its second for dark; everything else resolves theme-independently.
 */
function resolveColour(value: string, scopes: Map<string, string>[], theme: ThemeName): string {
	const trimmed = value.trim();

	if (trimmed.startsWith('#')) return trimmed;
	if (trimmed === 'white') return '#ffffff';
	if (trimmed === 'black') return '#000000';

	const ldMatch = /^light-dark\(\s*([\s\S]+)\)$/.exec(trimmed);
	if (ldMatch) {
		const [lightArg, darkArg] = splitAtTopLevelComma(ldMatch[1]);
		return resolveColour(theme === 'dark' ? darkArg : lightArg, scopes, theme);
	}

	const varMatch = /^var\((--[a-zA-Z0-9-]+)\)$/.exec(trimmed);
	if (varMatch) {
		const name = varMatch[1];
		for (const scope of scopes) {
			if (scope.has(name)) return resolveColour(scope.get(name) as string, scopes, theme);
		}
		throw new Error(`Unresolved token: ${name}`);
	}

	const mixMatch = /^color-mix\(\s*in oklab\s*,\s*([\s\S]+)\)$/.exec(trimmed);
	if (mixMatch) {
		// Split the two "colour [percentage]" arguments on the top-level comma.
		const [aArg, bArg] = splitAtTopLevelComma(mixMatch[1]);
		const [aRaw, aPctRaw] = splitColourAndPercent(aArg);
		const [bRaw, bPctRaw] = splitColourAndPercent(bArg);

		const colourA = resolveColour(aRaw, scopes, theme);
		const colourB = resolveColour(bRaw, scopes, theme);
		const pctA = aPctRaw !== null ? resolvePercent(aPctRaw, scopes) : null;
		const pctB = bPctRaw !== null ? resolvePercent(bPctRaw, scopes) : null;
		// CSS color-mix: if only one percentage given, the other is its complement.
		const ratioA = pctA ?? (pctB !== null ? 100 - pctB : 50);

		return mixOklab(colourA, colourB, ratioA);
	}

	throw new Error(`Unresolvable colour expression: ${trimmed}`);
}

/** Splits a `color-mix` argument like `var(--x) calc(100% - var(--warmth))` into [colourExpr, percentExpr | null]. */
function splitColourAndPercent(arg: string): [string, string | null] {
	// The percentage/calc trails the colour expression, separated by whitespace
	// at depth 0 (the colour itself may be `var(--x)`, which has balanced parens).
	let depth = 0;
	for (let i = 0; i < arg.length; i++) {
		const ch = arg[i];
		if (ch === '(') depth++;
		else if (ch === ')') depth--;
		else if (ch === ' ' && depth === 0) {
			const rest = arg.slice(i + 1).trim();
			if (rest.length > 0) return [arg.slice(0, i).trim(), rest];
		}
	}
	return [arg, null];
}

/** Resolves a percentage expression: a literal `12%`, a `var(--token)` holding one, or `calc(100% - var(--warmth))`. */
function resolvePercent(expr: string, scopes: Map<string, string>[]): number {
	const literal = /^([\d.]+)%$/.exec(expr);
	if (literal) return Number(literal[1]);

	const varRef = /^var\((--[a-zA-Z0-9-]+)\)$/.exec(expr);
	if (varRef) {
		for (const scope of scopes) {
			if (scope.has(varRef[1])) return resolvePercent(scope.get(varRef[1]) as string, scopes);
		}
	}

	const calcMatch = /^calc\(\s*100%\s*-\s*(.+)\)$/.exec(expr);
	if (calcMatch) {
		const subExpr = calcMatch[1].trim();
		const varMatch = /^var\((--[a-zA-Z0-9-]+)\)$/.exec(subExpr);
		if (varMatch) {
			for (const scope of scopes) {
				if (scope.has(varMatch[1]))
					return 100 - resolvePercent(scope.get(varMatch[1]) as string, scopes);
			}
		}
		const litSub = /^([\d.]+)%$/.exec(subExpr);
		if (litSub) return 100 - Number(litSub[1]);
	}
	throw new Error(`Unresolvable percentage: ${expr}`);
}

/** Reproduces CSS `color-mix(in oklab, a ratioA%, b)`: a weighted average in the oklab component space. */
function mixOklab(hexA: string, hexB: string, ratioAPercent: number): string {
	const a = toOklab(hexA) as Oklab;
	const b = toOklab(hexB) as Oklab;
	const t = ratioAPercent / 100;
	const mixed: Oklab = {
		mode: 'oklab',
		l: a.l * t + b.l * (1 - t),
		a: (a.a ?? 0) * t + (b.a ?? 0) * (1 - t),
		b: (a.b ?? 0) * t + (b.b ?? 0) * (1 - t)
	};
	return formatHex(mixed);
}

interface ThemeTokens {
	label: string;
	resolve: (name: string) => string;
}

let themes: ThemeTokens[];

beforeAll(() => {
	const css = readFileSync(TOKENS_PATH, 'utf8');
	const rcPalette = parseRcPalette();

	const rootBody = extractBlock(css, /:root\s*\{/);
	const rootDecls = parseDeclarations(rootBody);

	// Both themes read the same single :root block; light-dark() inside each
	// token value is what differs, selected per theme inside resolveColour.
	themes = [
		{
			label: 'light',
			resolve: (name: string) => resolveColour(`var(${name})`, [rootDecls, rcPalette], 'light')
		},
		{
			label: 'dark',
			resolve: (name: string) => resolveColour(`var(${name})`, [rootDecls, rcPalette], 'dark')
		}
	];
});

/**
 * Text/surface pairs to check, in [textToken, surfaceToken, minRatio] form.
 * Ratios follow how each token is actually used: --color-text is body copy
 * (AAA, 7:1), --color-text-subtle is body-adjacent prose/taglines (AA body,
 * 4.5:1), and --color-text-muted, though never body text, is set at 10-12px
 * for legends, card kinds and the footer, which is small text by any reading
 * of WCAG, so it is held to the same AA 4.5:1 floor on every ground it sits on.
 */
const BODY_PAIRS: [string, string, number][] = [
	['--color-text', '--color-surface', 7],
	['--color-text', '--color-surface-raised', 7],
	['--color-text', '--color-surface-sunken', 7],
	['--color-text-subtle', '--color-surface', 4.5],
	['--color-text-subtle', '--color-surface-raised', 4.5],
	['--color-text-subtle', '--color-surface-sunken', 4.5],
	['--color-text-muted', '--color-surface', 4.5],
	['--color-text-muted', '--color-surface-raised', 4.5],
	['--color-text-muted', '--color-surface-sunken', 4.5],
	// Syntax inks on the sunken code ground (the Drift Engine excerpts).
	['--code-token-comment', '--code-background', 4.5],
	['--code-token-punctuation', '--code-background', 4.5],
	['--code-token-keyword', '--code-background', 4.5],
	['--code-token-string', '--code-background', 4.5],
	['--code-token-constant', '--code-background', 4.5],
	['--code-token-function', '--code-background', 4.5],
	['--code-token-parameter', '--code-background', 4.5],
	['--color-primary-text', '--color-primary-bg', 4.5],
	['--color-accent-text', '--color-accent-bg', 4.5],
	['--progress-in-progress-text', '--progress-in-progress-bg', 4.5],
	['--progress-dormant-text', '--progress-dormant-bg', 4.5],
	['--progress-released-text', '--progress-released-bg', 4.5],
	['--portfolio-ink', '--portfolio-paper', 7],
	['--portfolio-ink-soft', '--portfolio-paper', 4.5],
	['--portfolio-accent', '--portfolio-paper', 4.5],
	['--portfolio-pop', '--portfolio-paper', 4.5],
	['--goblin-mode-ink', '--goblin-mode-paper', 7],
	['--goblin-mode-ink-soft', '--goblin-mode-paper', 4.5],
	['--goblin-mode-accent', '--goblin-mode-paper', 4.5],
	['--goblin-mode-pop', '--goblin-mode-paper', 4.5],
	['--explainers-ink', '--explainers-paper', 7],
	['--explainers-ink-soft', '--explainers-paper', 4.5],
	['--explainers-accent', '--explainers-paper', 4.5],
	['--explainers-pop', '--explainers-paper', 4.5],
	// Front page (letterboard): letters on felt and on the wall.
	['--front-ink', '--front-paper', 7],
	['--front-ink-soft', '--front-paper', 4.5],
	['--front-accent', '--front-paper', 4.5],
	['--front-pop', '--front-paper', 4.5],
	['--front-ink', '--front-ground', 7],
	['--front-ink-soft', '--front-ground', 4.5],
	// Gallery (sticker shop): cards, the dotted ground and highlighter yellow.
	['--gallery-ink', '--gallery-paper', 7],
	['--gallery-ink-soft', '--gallery-paper', 4.5],
	['--gallery-accent', '--gallery-paper', 4.5],
	['--gallery-pop', '--gallery-paper', 4.5],
	['--gallery-ink', '--gallery-ground', 7],
	['--gallery-ink-soft', '--gallery-ground', 4.5],
	['--gallery-accent', '--gallery-accent-bg', 4.5],
	['--gallery-on-sun', '--gallery-sun', 7],
	['--gallery-on-sky', '--gallery-sky', 4.5],
	['--gallery-on-leaf', '--gallery-leaf', 4.5],
	['--gallery-on-blaze', '--gallery-blaze', 4.5],
	['--gallery-on-siren', '--gallery-siren', 4.5],
	['--gallery-on-tape', '--gallery-tape', 7],
	['--gallery-ink', '--gallery-highlight', 4.5],
	['--gallery-ink', '--gallery-rule', 4.5]
];

/**
 * Graphics-contrast floor for the chromatic inks against the survey sheet
 * they draw on. WCAG 1.4.11 asks 3:1 for meaningful graphics; Reasonable's
 * shade arithmetic delivers it (shade 4 on shade-2 paper ≈ diff 2), and this
 * pins that so an ink or surface retune cannot silently sink a mark.
 */
const INK_PAIRS: [string, string, number][] = [
	// Graphic, not text: the sticker shadows and the letterboard frame must
	// separate from what they sit on (WCAG 1.4.11, 3:1).
	['--gallery-sticker', '--gallery-ground', 3],
	['--gallery-sticker-2', '--gallery-ground', 3],
	['--gallery-sticker-3', '--gallery-ground', 3],
	['--front-frame', '--front-ground', 3],
	['--ink', '--color-surface-sunken', 3],
	['--ink-oxide', '--color-surface-sunken', 3],
	['--ink-succession-fwd', '--color-surface-sunken', 3],
	['--ink-succession-back', '--color-surface-sunken', 3],
	['--ink-progress-1', '--color-surface-sunken', 3],
	['--ink-progress-2', '--color-surface-sunken', 3],
	['--ink-progress-3', '--color-surface-sunken', 3]
];

/**
 * The end-of-life fade must stay inside a corridor: findable against the
 * sheet (one review round made retired marks literally invisible in light
 * mode). Each row is [token, reference, minRatio].
 */
const FADE_PAIRS: [string, string, number][] = [
	['--progress-in-progress-retired', '--color-surface-sunken', 2.2],
	['--progress-dormant-retired', '--color-surface-sunken', 2.2],
	['--progress-released-retired', '--color-surface-sunken', 2.2],
	['--tech-mark-historic', '--color-surface-sunken', 2.2]
];

/**
 * Distinctness is a CHROMA property, not a luminance one — a faded mark at
 * similar lightness to its active ink is fully legible yet reads as a
 * different kind of thing only when its colourfulness has visibly drained
 * (the review lesson: a luminance-ratio pin let an indistinct fade through).
 * Each row is [activeToken, fadedToken, maxChromaShare]: the faded ink's
 * oklch chroma must not exceed that share of the active ink's.
 */
const FADE_CHROMA_PAIRS: [string, string, number][] = [
	['--progress-in-progress', '--progress-in-progress-retired', 0.55],
	['--progress-dormant', '--progress-dormant-retired', 0.55],
	['--progress-released', '--progress-released-retired', 0.55],
	['--tech-mark', '--tech-mark-historic', 0.55]
];

describe('Atlas palette contrast', () => {
	it('resolves the warm-neutral tokens to plausible hex colours', () => {
		// Sanity check on the resolver itself, independent of the ratio
		// assertions below: every pair must resolve to a 6-digit hex.
		for (const theme of themes) {
			for (const [textToken, surfaceToken] of BODY_PAIRS) {
				const text = theme.resolve(textToken);
				const surface = theme.resolve(surfaceToken);
				expect(text, `${theme.label} ${textToken}`).toMatch(/^#[0-9a-f]{6}$/i);
				expect(surface, `${theme.label} ${surfaceToken}`).toMatch(/^#[0-9a-f]{6}$/i);
			}
		}
	});

	it('meets its WCAG contrast floor for every text/surface pair, in both themes', () => {
		const failures: string[] = [];
		for (const theme of themes) {
			for (const [textToken, surfaceToken, minRatio] of BODY_PAIRS) {
				const text = theme.resolve(textToken);
				const surface = theme.resolve(surfaceToken);
				const ratio = wcagContrast(text, surface);
				if (ratio < minRatio) {
					failures.push(
						`${theme.label}: ${textToken} (${text}) on ${surfaceToken} (${surface}) = ` +
							`${ratio.toFixed(2)}:1, needs ${minRatio}:1`
					);
				}
			}
		}
		expect(failures, failures.join('\n')).toHaveLength(0);
	});

	it('holds every chromatic ink to the graphics floor on the survey sheet, in both themes', () => {
		const failures: string[] = [];
		for (const theme of themes) {
			for (const [inkToken, surfaceToken, minRatio] of INK_PAIRS) {
				const ink = theme.resolve(inkToken);
				const surface = theme.resolve(surfaceToken);
				const ratio = wcagContrast(ink, surface);
				if (ratio < minRatio) {
					failures.push(
						`${theme.label}: ${inkToken} (${ink}) on ${surfaceToken} (${surface}) = ` +
							`${ratio.toFixed(2)}:1, needs ${minRatio}:1`
					);
				}
			}
		}
		expect(failures, failures.join('\n')).toHaveLength(0);
	});

	it('keeps the end-of-life fade findable against the sheet, in both themes', () => {
		const failures: string[] = [];
		for (const theme of themes) {
			for (const [token, reference, minRatio] of FADE_PAIRS) {
				const a = theme.resolve(token);
				const b = theme.resolve(reference);
				const ratio = wcagContrast(a, b);
				if (ratio < minRatio) {
					failures.push(
						`${theme.label}: ${token} (${a}) vs ${reference} (${b}) = ` +
							`${ratio.toFixed(2)}:1, needs ${minRatio}:1`
					);
				}
			}
		}
		expect(failures, failures.join('\n')).toHaveLength(0);
	});

	it('drains enough chroma from the fade that it reads as distinct from its active ink, in both themes', () => {
		const failures: string[] = [];
		for (const theme of themes) {
			for (const [activeToken, fadedToken, maxShare] of FADE_CHROMA_PAIRS) {
				const active = toOklch(theme.resolve(activeToken));
				const faded = toOklch(theme.resolve(fadedToken));
				const activeChroma = active?.c ?? 0;
				const fadedChroma = faded?.c ?? 0;
				if (activeChroma === 0) {
					failures.push(`${theme.label}: ${activeToken} resolved with zero chroma`);
					continue;
				}
				const share = fadedChroma / activeChroma;
				if (share > maxShare) {
					failures.push(
						`${theme.label}: ${fadedToken} keeps ${(share * 100).toFixed(0)}% of ` +
							`${activeToken}'s chroma, max ${maxShare * 100}%`
					);
				}
			}
		}
		expect(failures, failures.join('\n')).toHaveLength(0);
	});
});
