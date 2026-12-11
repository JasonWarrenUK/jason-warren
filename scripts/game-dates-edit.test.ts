import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { setLastWorkedOn } from './game-dates-edit.js';
import { getGames } from '../src/lib/data/games.js';

const sample = `[
	{
		image: 'first',
		imageAlt: 'One.',
		lastWorkedOn: '2026-01-01',
		players: ['solo']
	},
	{
		image: 'second',
		lastWorkedOn: '2026-02-02'
	}
]`;

describe('setLastWorkedOn', () => {
	it('moves only the named entry, leaving everything else byte for byte', () => {
		const edited = setLastWorkedOn(sample, 'first', '2026-12-01');
		expect(edited).toBe(sample.replace("'2026-01-01'", "'2026-12-01'"));
		expect(setLastWorkedOn(sample, 'second', '2026-12-02')).toBe(
			sample.replace("'2026-02-02'", "'2026-12-02'")
		);
	});

	it('refuses an unknown entry, or one whose date would come from the next entry', () => {
		expect(() => setLastWorkedOn(sample, 'missing', '2026-12-01')).toThrow();
		const undated = sample.replace("\t\tlastWorkedOn: '2026-01-01',\n", '');
		expect(() => setLastWorkedOn(undated, 'first', '2026-12-01')).toThrow();
	});

	it('finds every game in the real games.ts', () => {
		const source = readFileSync(
			fileURLToPath(new URL('../src/lib/data/games.ts', import.meta.url)),
			'utf8'
		);
		for (const game of getGames()) {
			const edited = setLastWorkedOn(source, game.id, '2000-01-01');
			expect(edited.length, game.id).toBe(source.length);
			expect(edited, game.id).not.toBe(source);
		}
	});
});
