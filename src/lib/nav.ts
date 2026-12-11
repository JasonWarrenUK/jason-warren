/**
 * Site navigation links. Single source of truth for both the desktop row
 * and the mobile hamburger panel in +layout.svelte.
 *
 * Paths are base-relative (e.g. '/projects'); the layout prefixes `base`
 * from `$app/paths` at render time so a non-root deployment base still works.
 */

import { galleryRooms } from './gallery.js';

export interface NavLink {
	path: string;
	label: string;
	/** 'proxied' paths are served by another deployment; see HubLink. */
	served?: 'here' | 'proxied';
}

export const navLinks: NavLink[] = [
	{ path: '/projects', label: 'Projects' },
	{ path: '/map', label: 'Map' },
	{ path: '/timeline', label: 'Timeline' },
	{ path: '/toolkit', label: 'Toolkit' },
	{ path: '/about', label: 'About' },
	{ path: '/hire', label: 'Hire' },
	{ path: '/drift-engine', label: 'Drift Engine' }
];

/**
 * The site's three front doors. The portfolio (everything above) is one; the
 * Gallery is the casual entrance to the things you can play with; Goblin Mode
 * is a separate site served under this domain.
 *
 * `served: 'proxied'` marks a path this SvelteKit app does not render: Vercel
 * rewrites it to another deployment (see vercel.json). Links to it carry
 * rel="external" so the client router and the prerender crawler both leave it
 * alone and the browser does a full page load.
 */
export interface HubLink {
	path: string;
	label: string;
	served: 'here' | 'proxied';
}

export const hubLinks: HubLink[] = [
	{ path: '/', label: 'Portfolio', served: 'here' },
	{ path: '/gallery', label: 'Gallery', served: 'here' },
	{ path: '/goblin-mode/', label: 'Goblin Mode', served: 'proxied' }
];

/**
 * Which hub a pathname belongs to. Anything not under another hub is the
 * portfolio, so a new portfolio route needs no registration here.
 */
export function activeHubPath(pathname: string): string {
	const match = hubLinks.find((hub) => {
		if (hub.path === '/') return false;
		const prefix = hub.path.replace(/\/$/, '');
		return pathname === prefix || pathname.startsWith(`${prefix}/`);
	});
	return match?.path ?? '/';
}

/** The nav row for a hub: the portfolio's pages, or the Gallery's rooms. */
export function navLinksForHub(hubPath: string): NavLink[] {
	if (hubPath === '/gallery') {
		return galleryRooms.map(({ path, label, served }) => ({ path, label, served }));
	}
	return navLinks;
}
