/**
 * Site navigation links. Single source of truth for both the desktop row
 * and the mobile hamburger panel in +layout.svelte.
 *
 * Paths are base-relative (e.g. '/portfolio/projects'); the layout prefixes `base`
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
	{ path: '/portfolio/projects', label: 'Projects' },
	{ path: '/portfolio/map', label: 'Map' },
	{ path: '/portfolio/timeline', label: 'Timeline' },
	{ path: '/portfolio/toolkit', label: 'Toolkit' },
	{ path: '/portfolio/about', label: 'About' },
	{ path: '/portfolio/hire', label: 'Hire' },
	{ path: '/portfolio/drift-engine', label: 'Drift Engine' }
];

/**
 * The site's three front doors, shown on the entry page at / and in the hub
 * bar above every page's nav.
 *
 * `served: 'proxied'` marks a path this SvelteKit app does not render: the
 * proxy routes forward it to another deployment (see $lib/server/proxy.ts).
 * Links to it carry rel="external" so the client router and the prerender
 * crawler both leave it alone and the browser does a full page load.
 */
export interface HubLink {
	path: string;
	label: string;
	/** One line for the entry page, saying who the door is for. */
	pitch: string;
	served: 'here' | 'proxied';
}

export const hubLinks: HubLink[] = [
	{
		path: '/portfolio',
		label: 'Portfolio',
		pitch: 'For people hiring or collaborating: the projects, the stack and how it all connects.',
		served: 'here'
	},
	{
		path: '/gallery',
		label: 'Gallery',
		pitch: 'For people who want to play: games, interactive explainers and small experiments.',
		served: 'here'
	},
	{
		path: '/goblin-mode/',
		label: 'Goblin Mode',
		pitch: 'For Claude Code users: a marketplace of mods to make your config more arcane.',
		served: 'proxied'
	}
];

/**
 * Which hub a pathname belongs to, or null for pages outside all three (the
 * entry page itself, an error page). Matches whole path segments only.
 */
export function activeHubPath(pathname: string): string | null {
	const match = hubLinks.find((hub) => {
		const prefix = hub.path.replace(/\/$/, '');
		return pathname === prefix || pathname.startsWith(`${prefix}/`);
	});
	return match?.path ?? null;
}

/** The nav row for a hub: the portfolio's pages, the Gallery's rooms, or nothing. */
export function navLinksForHub(hubPath: string | null): NavLink[] {
	if (hubPath === '/gallery') {
		return galleryRooms.map(({ path, label, served }) => ({ path, label, served }));
	}
	if (hubPath === '/portfolio') return navLinks;
	return [];
}
