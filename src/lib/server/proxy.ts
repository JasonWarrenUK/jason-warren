/**
 * Reverse proxy for the sites this domain lends its address to (Goblin Mode,
 * the explainers). Each lives in its own repo and deployment, built with a base
 * path equal to the prefix it is served under here, so a request is forwarded
 * with its path unchanged and only the origin swapped.
 *
 * This runs in SvelteKit rather than as vercel.json rewrites: with the Vercel
 * adapter, SvelteKit's catch-all function answered these paths before any
 * rewrite could, so the rewrites never fired.
 */

import type { RequestHandler } from '@sveltejs/kit';

/** Response headers worth passing through from the upstream. */
const FORWARDED_RESPONSE_HEADERS = [
	'content-type',
	'cache-control',
	'etag',
	'last-modified',
	'content-language'
];

/** Request headers worth passing upstream: content negotiation and revalidation only. */
const FORWARDED_REQUEST_HEADERS = [
	'accept',
	'accept-language',
	'if-none-match',
	'if-modified-since',
	'user-agent'
];

/**
 * Cache at Vercel's edge when the upstream says nothing, so most requests
 * never reach the function: five minutes fresh, a day of stale-while-revalidate.
 */
export const DEFAULT_CACHE_CONTROL =
	'public, max-age=0, s-maxage=300, stale-while-revalidate=86400';

export interface ProxyTarget {
	/** Upstream origin, no trailing slash, e.g. 'https://jasonwarrenuk.github.io'. */
	origin: string;
	/**
	 * Rewrites a successful HTML page before it is sent on (the corridor is
	 * injected this way; see $lib/server/corridor-inject.ts). Everything else
	 * (scripts, styles, images, redirects, errors) still streams untouched.
	 */
	transformHtml?: (html: string) => string;
}

/** A page navigation, as opposed to a fetch for a script, image or data file. */
function wantsHtml(request: Request): boolean {
	return request.headers.get('accept')?.includes('text/html') ?? false;
}

/**
 * Build the request handler for one proxied prefix. `fetchImpl` is injectable
 * for tests; at runtime it is the platform fetch.
 */
export function createProxyHandler(
	target: ProxyTarget,
	fetchImpl: typeof fetch = fetch
): RequestHandler {
	return async ({ url, request }) => {
		const upstreamUrl = new URL(url.pathname + url.search, target.origin);

		const transforming = target.transformHtml !== undefined && wantsHtml(request);

		const headers = new Headers();
		for (const name of FORWARDED_REQUEST_HEADERS) {
			const value = request.headers.get(name);
			if (value !== null) headers.set(name, value);
		}
		// A transformed page is not the upstream's bytes, so the upstream's
		// validators can't vouch for it: a 304 would hand back a copy cached
		// before the transform changed. Pages are always fetched whole.
		if (transforming) {
			headers.delete('if-none-match');
			headers.delete('if-modified-since');
		}

		const upstream = await fetchImpl(upstreamUrl, {
			method: request.method,
			headers,
			redirect: 'manual'
		});

		const responseHeaders = new Headers();
		for (const name of FORWARDED_RESPONSE_HEADERS) {
			const value = upstream.headers.get(name);
			if (value !== null) responseHeaders.set(name, value);
		}
		if (!responseHeaders.has('cache-control')) {
			responseHeaders.set('cache-control', DEFAULT_CACHE_CONTROL);
		}

		// An upstream redirect to its own host (GitHub Pages adding a trailing
		// slash, say) is turned back onto this domain, so the visitor never
		// lands on the upstream's address.
		const location = upstream.headers.get('location');
		if (location !== null) {
			const resolved = new URL(location, upstreamUrl);
			const sameUpstream = resolved.origin === new URL(target.origin).origin;
			responseHeaders.set(
				'location',
				sameUpstream ? resolved.pathname + resolved.search + resolved.hash : resolved.href
			);
		}

		const isHtmlPage =
			transforming &&
			// A not-found page gets the corridor too: it is the way out.
			(upstream.status === 200 || upstream.status === 404) &&
			(upstream.headers.get('content-type') ?? '').includes('text/html');

		if (isHtmlPage && target.transformHtml) {
			responseHeaders.delete('etag');
			responseHeaders.delete('last-modified');
			const body = request.method === 'HEAD' ? null : target.transformHtml(await upstream.text());
			return new Response(body, {
				status: upstream.status,
				statusText: upstream.statusText,
				headers: responseHeaders
			});
		}

		return new Response(request.method === 'HEAD' ? null : upstream.body, {
			status: upstream.status,
			statusText: upstream.statusText,
			headers: responseHeaders
		});
	};
}
