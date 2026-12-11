/**
 * Top-level paths that belonged to the portfolio before it moved under
 * /portfolio. Each one, and everything beneath it, now lives at the same path
 * with /portfolio in front.
 */
export const LEGACY_PORTFOLIO_SECTIONS = [
	'projects',
	'map',
	'timeline',
	'toolkit',
	'about',
	'hire',
	'drift-engine'
] as const;

/**
 * Where an old portfolio URL lives now, as a path plus query string, or null
 * when the URL is not an old portfolio URL. Matches whole path segments, so
 * /mapping or /hired fall through untouched.
 */
export function legacyPortfolioRedirect(url: URL): string | null {
	const [, first] = url.pathname.split('/');
	if (!(LEGACY_PORTFOLIO_SECTIONS as readonly string[]).includes(first)) return null;
	return `/portfolio${url.pathname}${url.search}`;
}
