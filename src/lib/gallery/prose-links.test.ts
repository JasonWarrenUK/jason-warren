import { describe, it, expect } from 'vitest';
import { parseProse, plainProse, portfolioProjectPath } from './prose-links.js';

describe('parseProse', () => {
	it('leaves prose without links as one run', () => {
		expect(parseProse('Just words.')).toEqual([{ kind: 'text', text: 'Just words.' }]);
	});

	it('splits card and portfolio links out in reading order', () => {
		expect(
			parseProse(
				'Back from [Memory Bot](#memory-bot); later [WorkWise](/portfolio/projects/workwise).'
			)
		).toEqual([
			{ kind: 'text', text: 'Back from ' },
			{ kind: 'card', text: 'Memory Bot', slug: 'memory-bot' },
			{ kind: 'text', text: '; later ' },
			{ kind: 'portfolio', text: 'WorkWise', slug: 'workwise' },
			{ kind: 'text', text: '.' }
		]);
	});

	it('refuses a link to anywhere else', () => {
		expect(() => parseProse('[Elsewhere](https://example.com)')).toThrow(/Unsupported link/);
		expect(() => parseProse('[Up](/gallery/games)')).toThrow(/Unsupported link/);
	});

	it('refuses half-written and empty links instead of showing raw brackets', () => {
		expect(() => parseProse('After [Sakura](#sakura, then')).toThrow(/Malformed link/);
		expect(() => parseProse('After [Sakura] (#sakura)')).toThrow(/Malformed link/);
		expect(() => parseProse('Nothing [](#sakura) here')).toThrow(/Malformed link/);
		expect(() => parseProse('Nothing [here]() at all')).toThrow(/Malformed link/);
		expect(() => parseProse('Spaced [out](#sa kura)')).toThrow(/Malformed link/);
	});

	it('crosses out words between double tildes', () => {
		expect(parseProse('A ~~janky~~ dark mode, after [Sakura](#sakura).')).toEqual([
			{ kind: 'text', text: 'A ' },
			{ kind: 'struck', text: 'janky' },
			{ kind: 'text', text: ' dark mode, after ' },
			{ kind: 'card', text: 'Sakura', slug: 'sakura' },
			{ kind: 'text', text: '.' }
		]);
	});

	it('refuses an unclosed strike instead of showing raw tildes', () => {
		expect(() => parseProse('A ~~janky dark mode')).toThrow(/Malformed link/);
		expect(() => parseProse('A ~~~~ dark mode')).toThrow(/Malformed link/);
	});
});

describe('plainProse', () => {
	it('keeps the words a reader sees and drops the markup', () => {
		expect(
			plainProse('Six months after [Sakura](#sakura), in [CHIRPdb](/portfolio/projects/chirpdb).')
		).toBe('Six months after Sakura, in CHIRPdb.');
		expect(plainProse('A ~~janky~~ dark mode')).toBe('A janky dark mode');
	});
});

describe('portfolioProjectPath', () => {
	it('is the project page under the portfolio hub', () => {
		expect(portfolioProjectPath('wyrd-tui')).toBe('/portfolio/projects/wyrd-tui');
	});
});
