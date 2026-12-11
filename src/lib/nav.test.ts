import { describe, it, expect } from 'vitest';
import { activeHubPath, hubLinks } from './nav.js';

describe('activeHubPath', () => {
	it('puts the home page and every portfolio route in the portfolio hub', () => {
		expect(activeHubPath('/')).toBe('/');
		expect(activeHubPath('/projects/iris')).toBe('/');
		expect(activeHubPath('/hire')).toBe('/');
	});

	it('recognises the gallery and everything under it', () => {
		expect(activeHubPath('/gallery')).toBe('/gallery');
		expect(activeHubPath('/gallery/games')).toBe('/gallery');
		expect(activeHubPath('/gallery/explainers/tag/history')).toBe('/gallery');
	});

	it('matches whole path segments only', () => {
		expect(activeHubPath('/gallery-old')).toBe('/');
		expect(activeHubPath('/goblin-modern')).toBe('/');
	});

	it('recognises Goblin Mode with or without its trailing slash', () => {
		expect(activeHubPath('/goblin-mode')).toBe('/goblin-mode/');
		expect(activeHubPath('/goblin-mode/mods/goblin-scout/')).toBe('/goblin-mode/');
	});
});

describe('hubLinks', () => {
	it('marks every path this app does not render as proxied', () => {
		const proxied = hubLinks.filter((hub) => hub.served === 'proxied').map((hub) => hub.path);
		expect(proxied).toEqual(['/goblin-mode/']);
	});
});
