import { describe, it, expect } from 'vitest';
import { gameEntries, getGames } from './games.js';
import { getBySlug } from './queries.js';

describe('games', () => {
	it('resolves every entry to a name, a pitch and an https play URL', () => {
		for (const game of getGames()) {
			expect(game.name).not.toBe('');
			expect(game.pitch).not.toBe('');
			expect(game.playUrl).toMatch(/^https:\/\//);
		}
	});

	it('only names portfolio projects that exist and are games', () => {
		for (const entry of gameEntries) {
			if (entry.project === null) continue;
			expect(getBySlug(entry.project)?.kind).toBe('game');
		}
	});

	it("lets a project's own liveUrl win over the one written in games.ts", () => {
		const tongue = getGames().find((game) => game.projectSlug === 'the-tongue');
		expect(tongue?.playUrl).toBe(getBySlug('the-tongue')?.liveUrl);
	});

	it('lists each game once', () => {
		const names = getGames().map((game) => game.name);
		expect(new Set(names).size).toBe(names.length);
	});
});
