/**
 * The Gallery: the casual front door, for people who want to play with things
 * rather than read about how they were built. One list feeds both the Gallery
 * hub page and the Gallery's own nav row, so they cannot disagree.
 */

import type { Livery } from './livery.js';

export interface GalleryRoom {
	path: string;
	label: string;
	/** One line for the hub page card, written for someone who is not a developer. */
	pitch: string;
	/** 'proxied' paths are forwarded to another deployment by $lib/server/proxy.ts. */
	served: 'here' | 'proxied';
	/** The destination's look, worn by the room card that leads there; see $lib/livery. */
	livery?: Livery;
}

/**
 * The toybox page is built separately; it joins the Gallery the moment its
 * route exists, with no edit here. The glob is resolved at build time.
 */
const toyboxRoute = import.meta.glob('/src/routes/gallery/toybox/+page.svelte');
export const hasToybox = Object.keys(toyboxRoute).length > 0;

const rooms: GalleryRoom[] = [
	{
		path: '/gallery/games',
		label: 'Games',
		pitch: 'Games you can play in a browser tab, plus helpers for the ones played round a table.',
		served: 'here'
	},
	{
		path: '/gallery/explainers/',
		label: 'Explainers',
		pitch: 'Interactive essays: poke the ideas and watch them push back.',
		served: 'proxied',
		livery: 'explainers'
	},
	{
		path: '/gallery/toybox',
		label: 'Toybox',
		pitch: 'Small experiments, made overnight, one at a time.',
		served: 'here'
	},
	{
		path: '/gallery/experiments',
		label: 'Experiments',
		pitch: 'Odd one-off builds since 2020, dated, each saying what I was learning at the time.',
		served: 'here'
	}
];

export const galleryRooms: GalleryRoom[] = rooms.filter(
	(room) => room.path !== '/gallery/toybox' || hasToybox
);
