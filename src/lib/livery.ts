/**
 * Liveries: the looks of the places this site's cards lead to.
 *
 * The rule: a card that takes the visitor somewhere is dressed as where it
 * goes, not as the page it sits on. The Goblin Mode door on / is paper and
 * masking tape because Goblin Mode is; the Explainers room on /gallery is
 * printed paper and Fraunces because the explainers are.
 *
 * A card never chooses its livery. It asks `liveryFor(path)`, which reads
 * the destination, so the rule cannot be broken by forgetting a field. Each
 * livery is a set of role tokens in tokens.css (`--{livery}-{role}`); the
 * global liveries.css maps `[data-livery='x']` onto `--livery-{role}`, and
 * cards read only `--livery-*`.
 *
 * What checks it:
 * - livery.test.ts: every destination resolves, every livery declares every
 *   required role, and every card's livery is its destination's.
 * - scripts/check-livery-parity.ts: each borrowed livery's tokens equal the
 *   values in the destination repo's own token source, so drift on either
 *   side fails CI.
 * - scripts/check-livery-render.ts: in a real browser, every card actually
 *   paints with its livery's paper, ink and fonts, and those fonts loaded.
 */

export type Livery = 'portfolio' | 'front' | 'gallery' | 'goblin-mode' | 'explainers';

export const liveries: readonly Livery[] = [
	'portfolio',
	'front',
	'gallery',
	'goblin-mode',
	'explainers'
];

/** Roles every livery must declare as `--{livery}-{role}` in tokens.css. */
export const requiredRoles = [
	'paper',
	'ink',
	'ink-soft',
	'rule',
	'accent',
	'pop',
	'font-display',
	'font-body'
] as const;

/** Shape roles a livery may declare; cards fall back to the site defaults. */
export const optionalRoles = ['card-radius', 'card-border', 'card-shadow', 'card-tilt'] as const;

export type LiveryRole = (typeof requiredRoles)[number] | (typeof optionalRoles)[number];

/**
 * Which look owns each part of the site, longest prefix first. `/` is the
 * letterboard lobby; `/gallery` and its own rooms are the sticker shop
 * (see aesthetics.css); the explainers room is the explainers' own.
 */
const territories: ReadonlyArray<{ prefix: string; livery: Livery; exact?: boolean }> = [
	{ prefix: '/gallery/explainers', livery: 'explainers' },
	{ prefix: '/goblin-mode', livery: 'goblin-mode' },
	{ prefix: '/gallery', livery: 'gallery' },
	{ prefix: '/portfolio', livery: 'portfolio' },
	{ prefix: '/', livery: 'front', exact: true }
];

/**
 * The livery of the place a base-relative path leads to, or null when the
 * path belongs to no known territory (an external URL, a typo).
 */
export function liveryFor(path: string): Livery | null {
	const pathname = path.split(/[?#]/)[0];
	for (const { prefix, livery, exact } of territories) {
		if (exact) {
			if (pathname === prefix) return livery;
			continue;
		}
		if (pathname === prefix || pathname.startsWith(`${prefix}/`)) return livery;
	}
	return null;
}
