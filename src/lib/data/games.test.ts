import { describe, it, expect } from 'vitest';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gameEntries, gameSections, getGames, getGamesBySection } from './games.js';
import { getBySlug } from './queries.js';
import { straplineText } from '$lib/gallery/strapline.js';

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

	it('groups every game under its section, sections and games newest first', () => {
		const grouped = getGamesBySection();
		expect(grouped.flatMap((group) => group.games)).toHaveLength(getGames().length);
		const sectionIds = new Set(gameSections.map((s) => s.id));
		const newest = grouped.map((group) => group.games[0].lastWorkedOn);
		expect(newest).toEqual([...newest].sort().reverse());
		for (const group of grouped) {
			expect(sectionIds.has(group.section.id)).toBe(true);
			const dates = group.games.map((game) => game.lastWorkedOn);
			expect(dates, group.section.id).toEqual([...dates].sort().reverse());
			for (const game of group.games) expect(game.section).toBe(group.section.id);
		}
	});

	it('dates every game with a real day that is not in the future', () => {
		const today = new Date().toISOString().slice(0, 10);
		for (const game of getGames()) {
			expect(game.lastWorkedOn, game.name).toMatch(/^\d{4}-\d{2}-\d{2}$/);
			const parsed = new Date(`${game.lastWorkedOn}T00:00:00Z`).toISOString().slice(0, 10);
			expect(parsed, game.name).toBe(game.lastWorkedOn);
			expect(game.lastWorkedOn <= today, game.name).toBe(true);
		}
	});
});

describe('games: images, tags and shared worlds', () => {
	const staticDir = join(fileURLToPath(import.meta.url), '../../../../static');

	it('has a screenshot on disk and alt text for every game', () => {
		for (const game of getGames()) {
			expect(existsSync(join(staticDir, game.imageSrc)), game.imageSrc).toBe(true);
			expect(game.imageAlt.length).toBeGreaterThan(20);
		}
	});

	it('gives every game one to four lowercase tags, kept apart from player counts', () => {
		for (const game of getGames()) {
			expect(game.tags.length).toBeGreaterThanOrEqual(1);
			expect(game.tags.length).toBeLessThanOrEqual(4);
			for (const tag of game.tags) expect(tag).toBe(tag.toLowerCase());
			expect(game.tags).not.toContain('single-player');
			expect(game.tags).not.toContain('multiplayer');
		}
	});

	it('says whether every game is single-player, multiplayer or both', () => {
		for (const game of getGames()) {
			expect(game.players.length, game.name).toBeGreaterThan(0);
			expect(new Set(game.players).size).toBe(game.players.length);
		}
	});

	it('names The Work and The Department as sharing a world, each from the other side', () => {
		const byName = new Map(getGames().map((game) => [game.name, game]));
		expect(byName.get('The Department')?.sharesWorldWith).toEqual([
			{ name: 'The Work', id: 'the-work' }
		]);
		expect(byName.get('The Work')?.sharesWorldWith).toEqual([
			{ name: 'The Department', id: 'the-department' }
		]);
		expect(byName.get('The Tongue')?.sharesWorldWith).toEqual([]);
	});

	it('links Those Who Came Before to its notes rather than promising a game', () => {
		const twcb = getGames().find((game) => game.projectSlug === 'those-who-came-before');
		expect(twcb?.section).toBe('ongoing');
		expect(twcb?.action).toBe('Read the notes');
	});
});

describe('games: card anchors', () => {
	it('gives every card a unique id, and every world link points at one', () => {
		const ids = getGames().map((game) => game.id);
		expect(new Set(ids).size).toBe(ids.length);
		for (const game of getGames()) {
			for (const mate of game.sharesWorldWith) expect(ids).toContain(mate.id);
		}
	});
});

describe('games: repos and credits', () => {
	it('gives every game a GitHub repo, and a source-only link goes to that repo', () => {
		for (const game of getGames()) {
			expect(game.repoUrl, game.name).toMatch(/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/);
			if (game.action === 'See it on GitHub') expect(game.url, game.name).toBe(game.repoUrl);
		}
	});

	it('credits collaborators by GitHub login only, never Jason or a bot', () => {
		for (const game of getGames()) {
			expect(new Set(game.collaborators).size, game.name).toBe(game.collaborators.length);
			for (const login of game.collaborators) {
				expect(login, game.name).toMatch(/^[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?$/);
				expect(login.toLowerCase(), game.name).not.toBe('jasonwarrenuk');
				expect(login, game.name).not.toMatch(/\[bot\]$|^dependabot|^claude$/i);
			}
		}
	});

	it('sends a game with no running copy to its repo rather than promising play', () => {
		const quiz = getGames().find((game) => game.name === 'Quiz Night');
		expect(quiz?.action).toBe('See it on GitHub');
		expect(quiz?.url).toBe('https://github.com/JasonWarrenUK/quiz');
	});
});

describe('games: straplines', () => {
	it('every game has a line for its closed card', () => {
		for (const game of getGames()) {
			const line = straplineText(game.strapline);
			expect(line.length, game.id).toBeGreaterThan(0);
			expect(line.length, game.id).toBeLessThanOrEqual(80);
			expect(line, game.id).not.toContain('—');
			expect(line.toLowerCase(), game.id).not.toBe(game.name.toLowerCase());
		}
	});
});
