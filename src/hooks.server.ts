import { redirect, type Handle } from '@sveltejs/kit';
import { legacyPortfolioRedirect } from '$lib/legacy-redirects.js';

/**
 * The portfolio moved from the site root to /portfolio when / became the
 * entry page for the three hubs. Old links (/projects/iris, /hire and so on)
 * reach this hook because no prerendered file matches them any more, and are
 * sent on permanently, query string intact.
 */
export const handle: Handle = async ({ event, resolve }) => {
	const target = legacyPortfolioRedirect(event.url);
	if (target) redirect(308, target);
	return resolve(event);
};
