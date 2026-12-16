/**
 * The corridor's colours. The bar runs on pages built by three codebases
 * (injected into the subsites by the proxy), so it cannot lean on this
 * site's tokens.css: it carries its own values, on its own element.
 *
 * Every value is a Reasonable Colors swatch, named beside it; palette.test.ts
 * checks each hex against the package and each text pair against 4.5:1.
 * Neutral greys on purpose: the corridor wears no hub's livery.
 */

export interface Swatch {
	name: string;
	hex: string;
}

export interface CorridorRole {
	light: Swatch;
	dark: Swatch;
}

export const CORRIDOR_PALETTE = {
	paper: { light: { name: 'gray-1', hex: '#f6f6f6' }, dark: { name: 'gray-6', hex: '#222222' } },
	ink: { light: { name: 'gray-6', hex: '#222222' }, dark: { name: 'gray-1', hex: '#f6f6f6' } },
	'ink-soft': {
		light: { name: 'gray-4', hex: '#6f6f6f' },
		dark: { name: 'gray-3', hex: '#8b8b8b' }
	},
	rule: { light: { name: 'gray-2', hex: '#e2e2e2' }, dark: { name: 'gray-5', hex: '#3e3e3e' } }
} as const satisfies Record<string, CorridorRole>;

/** Inline custom properties for the corridor's root element: --corridor-{role}. */
export function corridorStyle(): string {
	return Object.entries(CORRIDOR_PALETTE)
		.map(([role, { light, dark }]) => `--corridor-${role}: light-dark(${light.hex}, ${dark.hex})`)
		.join('; ');
}
