import { describe, it, expect } from 'vitest';
import { applyLiveThemes, settleThemes } from './latent-themes.js';
import type { Toy } from './toybox.js';

const list = ['Law', 'Maths', 'Nature', 'Food', 'Rhythm'];

function toy(slug: string, themes: string[], latentThemes?: string[]): Toy {
	return { slug, themes, ...(latentThemes && { latentThemes }) } as Toy;
}

describe('settleThemes', () => {
	it('keeps a theme on one toy latent, and names what it sits inside', () => {
		const toys = [toy('a', ['Law'], ['Food']), toy('b', ['Law'])];
		expect(settleThemes(toys, list)).toEqual({
			live: ['Law'],
			latent: [{ theme: 'Food', toys: ['a'], blockedBy: ['Law'] }]
		});
	});

	it('puts a theme live once no other theme holds all its toys', () => {
		const toys = [
			toy('a', ['Law'], ['Food']),
			toy('b', ['Law']),
			toy('c', ['Nature'], ['Food']),
			toy('d', ['Nature'])
		];
		expect(settleThemes(toys, list)).toEqual({ live: ['Law', 'Nature', 'Food'], latent: [] });
	});

	it('keeps a theme latent when it would swallow a live one', () => {
		const toys = [
			toy('a', ['Law'], ['Food']),
			toy('b', ['Nature'], ['Food']),
			toy('c', ['Nature'])
		];
		expect(settleThemes(toys, list).latent).toEqual([
			{ theme: 'Food', toys: ['a', 'b'], blockedBy: ['Law'] }
		]);
	});

	it('never puts two latent themes live when one sits inside the other', () => {
		const shared = ['Food', 'Rhythm'];
		const toys = [
			toy('a', ['Law'], shared),
			toy('b', ['Law']),
			toy('c', ['Nature'], shared),
			toy('d', ['Nature']),
			toy('e', ['Maths'], ['Rhythm']),
			toy('f', ['Maths'])
		];
		const { live, latent } = settleThemes(toys, list);
		expect(live).toContain('Rhythm');
		expect(latent).toEqual([{ theme: 'Food', toys: ['a', 'c'], blockedBy: ['Rhythm'] }]);
	});

	it('treats a theme as live everywhere once any toy has it in themes', () => {
		const toys = [toy('a', ['Law'], ['Food']), toy('b', ['Food']), toy('c', ['Law'])];
		expect(settleThemes(toys, list)).toEqual({ live: ['Law', 'Food'], latent: [] });
	});

	it('leaves out a listed theme no toy carries', () => {
		expect(settleThemes([toy('a', ['Law'])], list)).toEqual({ live: ['Law'], latent: [] });
	});
});

describe('applyLiveThemes', () => {
	it('adds live latent themes after the toy’s own, past the limit of three, and leaves the rest', () => {
		const before = toy('a', ['Law', 'Maths', 'Nature'], ['Food', 'Rhythm']);
		expect(applyLiveThemes([before], ['Law', 'Maths', 'Nature', 'Food'])).toEqual([
			toy('a', ['Law', 'Maths', 'Nature', 'Food'], ['Rhythm'])
		]);
		expect(before.themes).toHaveLength(3);
	});

	it('drops latentThemes once all of them are live', () => {
		const [after] = applyLiveThemes([toy('a', ['Law'], ['Food'])], ['Law', 'Food']);
		expect(after).toEqual(toy('a', ['Law', 'Food']));
	});
});
