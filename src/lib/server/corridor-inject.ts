/**
 * Puts the corridor into pages the core site proxies (Goblin Mode, the
 * explainers), so those sites carry no copy of it and cannot drift from it.
 *
 * The bar is the core layout's own Corridor component rendered to HTML; its
 * styles come with it (css="injected"), its pre-paint script goes at the end
 * of <head> and its theme wiring right after the bar. What a subsite still
 * owes is the contract in $lib/corridor/theme.ts: read the shared key, style
 * from data-theme on <html>, and hide its own toggle and back link when
 * `body:has(> .corridor)`.
 */

import { render } from 'svelte/server';
import Corridor from '$lib/corridor/Corridor.svelte';
import { PREPAINT_SCRIPT, THEME_KEY, wireThemeControl } from '$lib/corridor/theme.js';

export interface CorridorParts {
	head: string;
	body: string;
}

/** The corridor's markup and head for a page in one hub, skipping to its <main> if that has an id. */
export function corridorParts(activeHub: string, skipTo: string | null = null): CorridorParts {
	const rendered = render(Corridor, { props: { activeHub, host: 'subsite', skipTo } });
	const wire = `(${wireThemeControl.toString()})(document, ${JSON.stringify(THEME_KEY)});`;
	return {
		head: `${rendered.head}<script>${PREPAINT_SCRIPT}</script>`,
		body: `${rendered.body}<script>${wire}</script>`
	};
}

const HEAD_END = /<\/head\s*>/i;
const MAIN_ID = /<main\b[^>]*\bid="([^"]+)"/i;
const BODY_START = /<body\b[^>]*>/i;

/**
 * Inserts the parts into a page: the head before </head>, the bar as the
 * first thing in <body>. A page without both tags is returned untouched
 * (it still works, just without the corridor) rather than guessed at.
 */
export function injectCorridor(html: string, parts: CorridorParts): string {
	const headEnd = HEAD_END.exec(html);
	const bodyStart = BODY_START.exec(html);
	if (!headEnd || !bodyStart || bodyStart.index < headEnd.index) return html;

	const afterBody = bodyStart.index + bodyStart[0].length;
	return (
		html.slice(0, headEnd.index) +
		parts.head +
		html.slice(headEnd.index, afterBody) +
		parts.body +
		html.slice(afterBody)
	);
}

/** The id of a page's <main>, which the corridor's skip link targets. */
export function mainId(html: string): string | null {
	return MAIN_ID.exec(html)?.[1] ?? null;
}

/** A transformHtml for createProxyHandler: every page of the hub gets the corridor. */
export function corridorTransform(activeHub: string): (html: string) => string {
	return (html) => injectCorridor(html, corridorParts(activeHub, mainId(html)));
}
