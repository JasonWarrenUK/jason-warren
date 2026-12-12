import type { PageLoad } from './$types';
import { getGames } from '$lib/data/games.js';
import { getToysInDisplayOrder } from '$lib/data/toybox.js';
import { getExperimentsOldestFirst } from '$lib/data/experiments.js';

/**
 * How many things each room holds, by room path. Counted from the same data
 * the rooms render, so a new game or toy updates its card on the next build.
 * Explainers live in another repo, so their room has no count here rather
 * than a number typed by hand that would go stale.
 */
export const load: PageLoad = () => ({
	counts: {
		'/gallery/games': `${getGames().length} games`,
		'/gallery/toybox': `${getToysInDisplayOrder().length} toys`,
		'/gallery/experiments': `${getExperimentsOldestFirst().length} experiments`
	} as Record<string, string>
});
