/**
 * Livery parity: does a borrowed livery in tokens.css still say what its
 * destination's own token source says?
 *
 * Pure functions only, so livery-parity.test.ts can prove on fixtures that
 * drift fails; scripts/check-livery-parity.ts does the fetching. Colours
 * compare by value (culori), so `#E7E9CF` and `#e7e9cf` agree; fonts compare
 * by first family, ignoring Fontsource's " Variable" suffix; everything else
 * compares as whitespace-normalised text.
 */

import { parse } from 'culori';
import type { Livery, LiveryRole } from './livery.js';

/** One scheme's worth of resolved token values, keyed by custom property. */
export type TokenTable = Map<string, string>;

export interface SchemeTables {
	light: TokenTable;
	/** Absent when the destination has no dark scheme. */
	dark?: TokenTable;
}

/** Roles a livery may borrow: the standard ones plus livery-only ornaments. */
export type BorrowedRole = LiveryRole | 'tape';

/** One file that may hold a destination's tokens, and how to read it. */
export interface TokenFile {
	/** File on the destination's main branch. */
	path: string;
	format: 'clod-theme' | 'css-block';
	/** For css-block: the selector whose custom properties hold the tokens. */
	selector?: string;
	/** Our role → the destination's own custom property name in this file. */
	roles: Partial<Record<BorrowedRole, string>>;
}

export interface LiverySource {
	livery: Livery;
	/** GitHub owner/name of the destination's repository. */
	repo: string;
	/**
	 * Files that own the destination's tokens, best first. The check uses
	 * the first that exists and says which, so a destination can move its
	 * tokens without a lockstep change here.
	 */
	files: TokenFile[];
}

/**
 * Where each borrowed livery's truth lives. A role a file does not map is
 * not checked, and the script prints it as unchecked so the gap is visible.
 */
export const liverySources: LiverySource[] = [
	{
		livery: 'goblin-mode',
		repo: 'JasonWarrenUK/goblin-mode',
		files: [
			{
				path: '.claude/themes/goblin-html.json',
				format: 'clod-theme',
				roles: {
					paper: '--surface',
					ink: '--ink',
					'ink-soft': '--ink-muted',
					rule: '--line',
					accent: '--accent',
					pop: '--accent-2',
					'font-display': '--font-display',
					'font-body': '--font-body',
					'card-radius': '--wonk',
					'card-shadow': '--shadow',
					tape: '--tape'
				}
			}
		]
	},
	{
		livery: 'explainers',
		repo: 'JasonWarrenUK/explainers',
		files: [
			{
				path: '.claude/themes/explainers-html.json',
				format: 'clod-theme',
				roles: {
					paper: '--ex-paper',
					ink: '--ex-ink',
					'ink-soft': '--ex-ink-mid',
					rule: '--ex-rule',
					accent: '--ex-mark',
					pop: '--ex-mark',
					'font-display': '--ex-font-display',
					'font-body': '--ex-font-body'
				}
			},
			// Before the explainers theme file reached main, the unhurried
			// layer held the same values. Drop this once that file has landed.
			{
				path: 'src/lib/components/explainers/unhurried/unhurried.css',
				format: 'css-block',
				selector: '.un-shell',
				roles: {
					paper: '--un-paper',
					ink: '--un-ink',
					'ink-soft': '--un-ink-mid',
					rule: '--un-rule',
					accent: '--un-mark',
					pop: '--un-mark'
				}
			}
		]
	}
];

/** Splits on commas that are not inside parentheses. */
export function splitTopLevel(value: string): string[] {
	const parts: string[] = [];
	let depth = 0;
	let current = '';
	for (const ch of value) {
		if (ch === '(') depth++;
		else if (ch === ')') depth--;
		if (ch === ',' && depth === 0) {
			parts.push(current.trim());
			current = '';
			continue;
		}
		current += ch;
	}
	if (current.trim()) parts.push(current.trim());
	return parts;
}

/** Reads every `--name: value;` declaration in a block body, paren-aware. */
export function parseDeclarations(body: string): TokenTable {
	const table: TokenTable = new Map();
	const withoutComments = body.replace(/\/\*[\s\S]*?\*\//g, '');
	const re = /(--[a-zA-Z0-9-]+)\s*:\s*/g;
	let match: RegExpExecArray | null;
	while ((match = re.exec(withoutComments))) {
		let i = re.lastIndex;
		let depth = 0;
		let value = '';
		for (; i < withoutComments.length; i++) {
			const ch = withoutComments[i];
			if (ch === '(') depth++;
			else if (ch === ')') depth--;
			else if ((ch === ';' || ch === '}') && depth === 0) break;
			value += ch;
		}
		table.set(match[1], value.trim().replace(/\s+/g, ' '));
		re.lastIndex = i;
	}
	return table;
}

/** The body of the first block whose selector list is exactly `selector`. */
export function extractBlock(css: string, selector: string): string {
	const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
	const match = new RegExp(`(^|[}\\s])${escaped}\\s*\\{`, 'm').exec(css);
	if (!match) throw new Error(`No block for ${selector}`);
	const start = match.index + match[0].length;
	let depth = 1;
	let i = start;
	for (; i < css.length && depth > 0; i++) {
		if (css[i] === '{') depth++;
		else if (css[i] === '}') depth--;
	}
	return css.slice(start, i - 1);
}

/** Our side: a livery token's light and dark values (equal if unsplit). */
export function schemeValues(value: string): { light: string; dark: string } {
	const lightDark = /^light-dark\((.*)\)$/s.exec(value.trim());
	if (!lightDark) return { light: value.trim(), dark: value.trim() };
	const [light, dark] = splitTopLevel(lightDark[1]);
	return { light, dark };
}

/** Their side, from a clod-theme html target (goblin-mode's format). */
export function tablesFromClodTheme(json: unknown): SchemeTables {
	const html = (json as { html?: Record<string, unknown> }).html;
	if (!html) throw new Error('Not a clod-theme html target: no html block');
	const tokens = html.tokens as { light?: Record<string, string>; dark?: Record<string, string> };
	const shared = {
		...((html.type as Record<string, string>) ?? {}),
		...((html.shape as Record<string, string>) ?? {})
	};
	const toTable = (scheme: Record<string, string>): TokenTable =>
		new Map(Object.entries({ ...shared, ...scheme }));
	return {
		light: toTable(tokens.light ?? {}),
		dark: tokens.dark ? toTable(tokens.dark) : undefined
	};
}

/** Their side, from a plain CSS block of custom properties (light only). */
export function tablesFromCssBlock(css: string, selector: string): SchemeTables {
	return { light: parseDeclarations(extractBlock(css, selector)) };
}

function firstFamily(stack: string): string {
	const [first] = splitTopLevel(stack);
	return (first ?? '')
		.replace(/^['"]|['"]$/g, '')
		.replace(/ Variable$/, '')
		.toLowerCase();
}

function normaliseText(value: string): string {
	return value
		.toLowerCase()
		.replace(/\s+/g, ' ')
		.replace(/\s*,\s*/g, ',')
		.trim();
}

/** culori throws on some non-colour input (a slash-separated radius). */
function parseColour(value: string): ReturnType<typeof parse> {
	try {
		return parse(value);
	} catch {
		return undefined;
	}
}

/** True when two values say the same thing for the given role. */
export function sameValue(role: BorrowedRole, ours: string, theirs: string): boolean {
	if (role.startsWith('font-')) return firstFamily(ours) === firstFamily(theirs);
	const a = parseColour(ours);
	const b = parseColour(theirs);
	if (a && b) {
		const channels = ['r', 'g', 'b'] as const;
		const rgbA = a.mode === 'rgb' ? a : null;
		const rgbB = b.mode === 'rgb' ? b : null;
		if (rgbA && rgbB) {
			const close = (x = 0, y = 0): boolean => Math.abs(x - y) < 0.5 / 255;
			return (
				channels.every((c) => close(rgbA[c], rgbB[c])) &&
				Math.abs((rgbA.alpha ?? 1) - (rgbB.alpha ?? 1)) < 0.005
			);
		}
	}
	return normaliseText(ours) === normaliseText(theirs);
}

export interface ParityProblem {
	livery: Livery;
	role: BorrowedRole;
	scheme: 'light' | 'dark';
	ours: string | undefined;
	theirs: string | undefined;
	reason: string;
}

/**
 * Every disagreement between our livery tokens and the destination's own.
 * A destination with no dark scheme requires our livery to have none either:
 * the card does not invent a dark look the destination doesn't have.
 */
export function compareLivery(
	livery: Livery,
	file: TokenFile & { repo: string },
	ourTokens: TokenTable,
	theirs: SchemeTables
): ParityProblem[] {
	const problems: ParityProblem[] = [];
	const source = { livery, repo: file.repo, path: file.path };
	for (const [role, theirName] of Object.entries(file.roles) as [BorrowedRole, string][]) {
		const ourName = `--${livery}-${role}`;
		const ourRaw = ourTokens.get(ourName);
		const base = { livery: source.livery, role };
		if (ourRaw === undefined) {
			problems.push({
				...base,
				scheme: 'light',
				ours: undefined,
				theirs: theirs.light.get(theirName),
				reason: `${ourName} is not declared in tokens.css`
			});
			continue;
		}
		const ours = schemeValues(ourRaw);
		for (const scheme of ['light', 'dark'] as const) {
			const table = scheme === 'dark' ? (theirs.dark ?? theirs.light) : theirs.light;
			const theirValue = table.get(theirName);
			if (theirValue === undefined) {
				problems.push({
					...base,
					scheme,
					ours: ours[scheme],
					theirs: undefined,
					reason: `${theirName} is gone from ${source.repo}:${source.path}`
				});
				continue;
			}
			if (!sameValue(role, ours[scheme], theirValue)) {
				const lightOnly = scheme === 'dark' && !theirs.dark;
				problems.push({
					...base,
					scheme,
					ours: ours[scheme],
					theirs: theirValue,
					reason: lightOnly
						? `${source.repo} has no dark scheme, so ${ourName} must not have one either`
						: `${ourName} differs from ${theirName}`
				});
			}
		}
	}
	return problems;
}
