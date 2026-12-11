/**
 * The Gallery: the casual front door, for people who want to play with things
 * rather than read about how they were built. One list feeds both the Gallery
 * hub page and the Gallery's own nav row, so they cannot disagree.
 */

export interface GalleryRoom {
	path: string;
	label: string;
	/** One line for the hub page card, written for someone who is not a developer. */
	pitch: string;
	/** 'proxied' paths are forwarded to another deployment by $lib/server/proxy.ts. */
	served: 'here' | 'proxied';
	/**
	 * One 16:10 picture of what is inside, for the hub page card (path
	 * relative to the site base). Decorative there: the card is a link
	 * already named by its label and pitch, and every screenshot keeps its
	 * full description on its own room's card.
	 */
	image: string;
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
		served: 'here',
		image: '/gallery/games/the-department.webp'
	},
	{
		path: '/gallery/explainers/',
		label: 'Explainers',
		pitch: 'Interactive essays: poke the ideas and watch them push back.',
		served: 'proxied',
		image: '/gallery/rooms/explainers.webp'
	},
	{
		path: '/gallery/toybox',
		label: 'Toybox',
		pitch: 'Small toys a Claude job builds overnight, one at a time.',
		served: 'here',
		image: '/gallery/toybox/seven-ships.webp'
	},
	{
		path: '/gallery/experiments',
		label: 'Experiments',
		pitch:
			'Odd one-off builds since 2020, each saying what I was learning at the time. This is the room where the workings show.',
		served: 'here',
		image: '/gallery/experiments/melonhead.webp'
	}
];

export const galleryRooms: GalleryRoom[] = rooms.filter(
	(room) => room.path !== '/gallery/toybox' || hasToybox
);
