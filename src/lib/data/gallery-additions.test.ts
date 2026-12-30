import { describe, it, expect } from 'vitest';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
	getLatestAdditions,
	LATEST_COUNT,
	loggedAdditions,
	resolveLogged,
	type LoggedAddition
} from './gallery-additions.js';
import { getExperimentsOldestFirst } from './experiments.js';
import { getToysNewestFirst } from './toybox.js';
import { straplineText } from '$lib/gallery/strapline.js';
import { liveryFor } from '$lib/livery.js';

const staticDir = fileURLToPath(new URL('../../../static', import.meta.url));
const toys = getToysNewestFirst();

const upgrade = (date: string, title: string): LoggedAddition => ({
	kind: 'upgrade',
	date,
	title,
	change: 'Something new',
	path: '/gallery/toybox',
	image: '/gallery/rooms/explainers.webp'
});

describe('the additions log', () => {
	it('is newest first, with real dates', () => {
		const dates = loggedAdditions.map(({ date }) => date);
		for (const date of dates) {
			expect(date).toMatch(/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:\d{2}Z)?$/);
			expect(Number.isNaN(Date.parse(date)), date).toBe(false);
		}
		expect([...dates].sort().reverse()).toEqual(dates);
	});

	it('gives every entry a picture, a home and a short line with no full stop', () => {
		for (const addition of loggedAdditions.map(resolveLogged)) {
			const line = straplineText(addition.line);
			expect(liveryFor(addition.path), addition.title).not.toBeNull();
			expect(line.endsWith('.'), addition.title).toBe(false);
			// Games keep Jason's own straplines, some of them long on purpose.
			if (addition.kind !== 'game') expect(line.length, addition.title).toBeLessThanOrEqual(60);
			if (addition.image) {
				expect(existsSync(staticDir + addition.image), addition.image).toBe(true);
			} else {
				expect(addition.coverSlug, addition.title).toBeDefined();
			}
		}
	});
});

describe('getLatestAdditions', () => {
	it('fills every place from the real data, newest first', () => {
		const days = getLatestAdditions().map(({ date }) => date.slice(0, 10));
		expect(days).toHaveLength(LATEST_COUNT);
		expect([...days].sort().reverse()).toEqual(days);
	});

	it('gives toys one place at most, and it is the newest toy', () => {
		const old = ['2020-01-03', '2020-01-02', '2020-01-01'].map((date) => upgrade(date, date));
		const latest = getLatestAdditions(old, toys);
		expect(latest.map(({ title }) => title)).toEqual([toys[0].title, '2020-01-03', '2020-01-02']);
	});

	it('leaves toys out when three newer things have landed', () => {
		const newer = ['2999-01-03', '2999-01-02', '2999-01-01'].map((date) => upgrade(date, date));
		expect(getLatestAdditions(newer, toys).some(({ kind }) => kind === 'toy')).toBe(false);
	});

	it('orders one day by time', () => {
		const latest = getLatestAdditions(
			[upgrade('2999-01-01T09:00:00Z', 'morning'), upgrade('2999-01-01T21:00:00Z', 'evening')],
			[]
		);
		expect(latest.map(({ title }) => title)).toEqual(['evening', 'morning']);
	});
});

describe('resolveLogged', () => {
	it('sends an explainer to its own page', () => {
		const addition = resolveLogged({
			kind: 'explainer',
			date: '2026-12-11',
			id: 'reach',
			title: 'Reach',
			strapline: 'How far you could get from Sorrento in the first century',
			image: '/gallery/rooms/explainers.webp'
		});
		expect(addition.path).toBe('/gallery/explainers/explainer/reach');
		expect(liveryFor(addition.path)).toBe('explainers');
	});

	it('says what changed for a game update, and what the game is for a new one', () => {
		const update = resolveLogged({
			kind: 'game-update',
			date: '2026-12-18',
			id: 'the-department',
			change: 'A new case'
		});
		const game = resolveLogged({ kind: 'game', date: '2026-12-18', id: 'the-department' });
		expect(update.line).toBe('A new case');
		expect(game.line).not.toBe('A new case');
		expect(update.path).toBe('/gallery/games#the-department');
	});

	it('uses the drawn cover for an experiment with no screenshot', () => {
		const undrawn = getExperimentsOldestFirst().find(({ imageAlt }) => !imageAlt);
		if (!undrawn) return;
		const addition = resolveLogged({ kind: 'experiment', date: '2026-12-18', slug: undrawn.slug });
		expect(addition.image).toBeUndefined();
		expect(addition.coverSlug).toBe(undrawn.slug);
	});

	it('refuses an entry that names nothing real', () => {
		expect(() => resolveLogged({ kind: 'game', date: '2026-12-18', id: 'nope' })).toThrow('nope');
		expect(() => resolveLogged({ kind: 'experiment', date: '2026-12-18', slug: 'nope' })).toThrow(
			'nope'
		);
	});
});
