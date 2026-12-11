import { describe, it, expect } from 'vitest';
import { activeHubPath, hubLinks, navLinks, navLinksForHub } from './nav.js';
import { galleryRooms } from './gallery.js';

describe('activeHubPath', () => {
	it('puts the entry page in no hub', () => {
		expect(activeHubPath('/')).toBeNull();
	});

	it('puts every portfolio route in the portfolio hub', () => {
		expect(activeHubPath('/portfolio')).toBe('/portfolio');
		expect(activeHubPath('/portfolio/projects/iris')).toBe('/portfolio');
		expect(activeHubPath('/portfolio/hire')).toBe('/portfolio');
	});

	it('recognises the gallery and everything under it', () => {
		expect(activeHubPath('/gallery')).toBe('/gallery');
		expect(activeHubPath('/gallery/games')).toBe('/gallery');
		expect(activeHubPath('/gallery/explainers/tag/history')).toBe('/gallery');
	});

	it('matches whole path segments only', () => {
		expect(activeHubPath('/gallery-old')).toBeNull();
		expect(activeHubPath('/portfolios')).toBeNull();
		expect(activeHubPath('/goblin-modern')).toBeNull();
	});

	it('recognises Goblin Mode with or without its trailing slash', () => {
		expect(activeHubPath('/goblin-mode')).toBe('/goblin-mode/');
		expect(activeHubPath('/goblin-mode/mods/goblin-scout/')).toBe('/goblin-mode/');
	});
});

describe('navLinksForHub', () => {
	it('shows the portfolio pages only inside the portfolio', () => {
		expect(navLinksForHub('/portfolio')).toBe(navLinks);
		expect(navLinksForHub(null)).toEqual([]);
	});

	it('keeps every portfolio nav link under /portfolio', () => {
		for (const link of navLinks) expect(link.path.startsWith('/portfolio/')).toBe(true);
	});
});

describe('hubLinks', () => {
	it('marks every path this app does not render as proxied', () => {
		const proxied = hubLinks.filter((hub) => hub.served === 'proxied').map((hub) => hub.path);
		expect(proxied).toEqual(['/goblin-mode/']);
	});
});

describe('liveries', () => {
	// Every proxied path is another site with its own look, so every card
	// that leads to one must be dressed as its destination (see $lib/livery).
	// A new proxied hub or room that forgets its livery fails here rather
	// than shipping in this site's clothes.
	it('dresses every door into another site as that site', () => {
		const undressed = hubLinks.filter((hub) => hub.served === 'proxied' && !hub.livery);
		expect(undressed).toEqual([]);
	});

	it('dresses every gallery room on another site as that site', () => {
		const undressed = galleryRooms.filter((room) => room.served === 'proxied' && !room.livery);
		expect(undressed).toEqual([]);
	});

	it("leaves the rooms and doors rendered here in this site's own look", () => {
		const dressed = [...hubLinks, ...galleryRooms].filter(
			(link) => link.served === 'here' && link.livery
		);
		expect(dressed).toEqual([]);
	});
});
