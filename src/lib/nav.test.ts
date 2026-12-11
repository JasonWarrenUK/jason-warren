import { describe, it, expect } from 'vitest';
import { activeHubPath, hubLinks, navLinks, navLinksForHub } from './nav.js';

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
