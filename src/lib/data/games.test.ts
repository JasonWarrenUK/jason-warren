import { describe, it, expect } from 'vitest';
import { gameEntries, gameSections, getGames, getGamesBySection } from './games.js';
import { getBySlug } from './queries.js';

describe('games', () => {
	it('resolves every entry to a name, a pitch and an https link', () => {
		for (const game of getGames()) {
			expect(game.name).not.toBe('');
			expect(game.pitch).not.toBe('');
			expect(game.url).toMatch(/^https:\/\//);
		}
	});

	it('only names portfolio projects that exist and are games or tools', () => {
		for (const entry of gameEntries) {
			if (entry.project === null) continue;
			expect(['game', 'tool']).toContain(getBySlug(entry.project)?.kind);
		}
	});

	it("lets a project's own liveUrl win over the one written in games.ts", () => {
		const tongue = getGames().find((game) => game.projectSlug === 'the-tongue');
		expect(tongue?.url).toBe(getBySlug('the-tongue')?.liveUrl);
	});

	it('labels a source-only link as such rather than promising a game', () => {
		const rimewarden = getGames().find((game) => game.projectSlug === 'rimewarden');
		expect(rimewarden?.action).toBe('See it on GitHub');
		expect(rimewarden?.url).toBe(getBySlug('rimewarden')?.repoUrl);
	});

	it('lists each game once', () => {
		const names = getGames().map((game) => game.name);
		expect(new Set(names).size).toBe(names.length);
	});

	it('groups games under their sections in display order, every game accounted for', () => {
		const grouped = getGamesBySection();
		expect(grouped.map((group) => group.section.id)).toEqual(gameSections.map((s) => s.id));
		expect(grouped.flatMap((group) => group.games)).toHaveLength(getGames().length);
	});
});
