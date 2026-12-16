import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { wcagContrast } from 'culori';
import { CORRIDOR_PALETTE, corridorStyle } from './palette.js';

const require = createRequire(import.meta.url);
const reasonable = readFileSync(require.resolve('reasonable-colors/reasonable-colors.css'), 'utf8');

function swatchHex(name: string): string | undefined {
	return reasonable.match(new RegExp(`--color-${name}:\\s*(#[0-9a-f]{6})`, 'i'))?.[1].toLowerCase();
}

describe('corridor palette', () => {
	it('uses only Reasonable Colors swatches, named correctly', () => {
		for (const { light, dark } of Object.values(CORRIDOR_PALETTE)) {
			for (const swatch of [light, dark]) {
				expect(swatchHex(swatch.name), swatch.name).toBe(swatch.hex);
			}
		}
	});

	it.each(['light', 'dark'] as const)('keeps both inks at 4.5:1 on the paper in %s', (scheme) => {
		const paper = CORRIDOR_PALETTE.paper[scheme].hex;
		for (const role of ['ink', 'ink-soft'] as const) {
			const ink = CORRIDOR_PALETTE[role][scheme].hex;
			expect(wcagContrast(ink, paper), `${role} on paper`).toBeGreaterThanOrEqual(4.5);
		}
	});

	it('emits one light-dark() custom property per role', () => {
		const style = corridorStyle();
		expect(style).toContain('--corridor-paper: light-dark(#f6f6f6, #222222)');
		expect(style.split(';')).toHaveLength(Object.keys(CORRIDOR_PALETTE).length);
	});
});
