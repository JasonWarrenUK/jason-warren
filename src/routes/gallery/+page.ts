import type { PageLoad } from './$types';
import { browser } from '$app/environment';
import { EXPLAINERS_ORIGIN } from '$lib/config.js';
import { getLatestAdditions } from '$lib/data/gallery-additions.js';
import { getGames } from '$lib/data/games.js';
import { getToysInDisplayOrder } from '$lib/data/toybox.js';
import { getExperimentsOldestFirst } from '$lib/data/experiments.js';

/** Where the explainers site publishes its own count (explainers repo, src/routes/count.json). */
const EXPLAINERS_COUNT_PATH = '/gallery/explainers/count.json';

/**
 * The explainers live in another repo, so their count is asked of that
 * site rather than typed here, where it would go stale. At build the
 * request goes to the explainers deployment itself; in the browser (a
 * client-side visit to /gallery) to the same path through this site's
 * proxy. If it can't be had, the card simply shows no count.
 */
async function explainersCount(fetcher: typeof fetch): Promise<string | null> {
	try {
		const response = await fetcher(
			browser ? EXPLAINERS_COUNT_PATH : `${EXPLAINERS_ORIGIN}${EXPLAINERS_COUNT_PATH}`
		);
		if (!response.ok) return null;
		const body: unknown = await response.json();
		const count =
			typeof body === 'object' && body !== null && 'explainers' in body ? body.explainers : null;
		return typeof count === 'number' && count > 0 ? `${count} explainers` : null;
	} catch {
		return null;
	}
}

/**
 * How many things each room holds, by room path. Counted from the same data
 * the rooms render, so a new game or toy updates its card on the next build;
 * the explainers' count comes from their own site (above).
 */
export const load: PageLoad = async ({ fetch }) => {
	const counts: Record<string, string> = {
		'/gallery/games': `${getGames().length} games`,
		'/gallery/toybox': `${getToysInDisplayOrder().length} toys`,
		'/gallery/experiments': `${getExperimentsOldestFirst().length} experiments`
	};
	const explainers = await explainersCount(fetch);
	if (explainers) counts['/gallery/explainers/'] = explainers;
	return { counts, latest: getLatestAdditions() };
};
