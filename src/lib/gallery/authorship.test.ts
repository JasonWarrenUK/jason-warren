import { describe, it, expect } from 'vitest';
import {
	MADE_ALONE,
	MADE_WITH_OTHERS,
	authorshipCounts,
	authorshipOf,
	filterByAuthorship,
	githubProfileUrl
} from './authorship.js';

const solo: { name: string; collaborators?: string[] } = { name: 'solo' };
const emptyList = { name: 'empty', collaborators: [] };
const team = { name: 'team', collaborators: ['someone'] };

describe('authorshipOf', () => {
	it('treats a missing or empty collaborator list as made alone', () => {
		expect(authorshipOf(solo)).toBe(MADE_ALONE);
		expect(authorshipOf(emptyList)).toBe(MADE_ALONE);
		expect(authorshipOf(team)).toBe(MADE_WITH_OTHERS);
	});

	it('never borrows the Players row’s words', () => {
		for (const label of [MADE_ALONE, MADE_WITH_OTHERS]) {
			expect(label).not.toMatch(/\bsolo\b|multiplayer/);
		}
	});
});

describe('authorshipCounts', () => {
	it('is null until a page holds both kinds', () => {
		expect(authorshipCounts([])).toBeNull();
		expect(authorshipCounts([solo, emptyList])).toBeNull();
		expect(authorshipCounts([team])).toBeNull();
	});

	it('counts each kind once both exist', () => {
		expect(authorshipCounts([solo, team, emptyList])).toEqual([
			{ tag: MADE_ALONE, count: 2 },
			{ tag: MADE_WITH_OTHERS, count: 1 }
		]);
	});
});

describe('filterByAuthorship', () => {
	it('keeps everything with no selection and filters by kind otherwise', () => {
		const items = [solo, team, emptyList];
		expect(filterByAuthorship(items, new Set())).toEqual(items);
		expect(filterByAuthorship(items, new Set([MADE_WITH_OTHERS]))).toEqual([team]);
		expect(filterByAuthorship(items, new Set([MADE_ALONE]))).toEqual([solo, emptyList]);
	});
});

it('links a login to its GitHub profile', () => {
	expect(githubProfileUrl('octocat')).toBe('https://github.com/octocat');
});
