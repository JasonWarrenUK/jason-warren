// Everything under this prefix is the explainers, on their own Vercel project. See $lib/server/proxy.ts.

import { createProxyHandler } from '$lib/server/proxy.js';
import { corridorTransform } from '$lib/server/corridor-inject.js';
import { EXPLAINERS_ORIGIN } from '$lib/config.js';

export const prerender = false;
// The upstream owns its own URL shape (Goblin Mode ends every page in a slash),
// so this route neither adds nor strips one.
export const trailingSlash = 'ignore';

const proxy = createProxyHandler({
	origin: EXPLAINERS_ORIGIN,
	// The corridor goes on every page, with this hub marked as the current one.
	transformHtml: corridorTransform('/gallery')
});

export const GET = proxy;
export const HEAD = proxy;
