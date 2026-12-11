import { describe, it, expect } from 'vitest';
import { legacyPortfolioRedirect } from './legacy-redirects.js';

const at = (path: string): string | null =>
	legacyPortfolioRedirect(new URL(path, 'https://jason-warren.vercel.app'));

describe('legacyPortfolioRedirect', () => {
	it('sends every old portfolio section under /portfolio', () => {
		expect(at('/projects')).toBe('/portfolio/projects');
		expect(at('/projects/iris')).toBe('/portfolio/projects/iris');
		expect(at('/hire')).toBe('/portfolio/hire');
		expect(at('/drift-engine')).toBe('/portfolio/drift-engine');
	});

	it('keeps the query string, so shared filter links still filter', () => {
		expect(at('/projects?tags=svelte')).toBe('/portfolio/projects?tags=svelte');
		expect(at('/map?mode=technologies&tech=Bun')).toBe('/portfolio/map?mode=technologies&tech=Bun');
	});

	it('leaves everything else alone', () => {
		expect(at('/')).toBeNull();
		expect(at('/portfolio/projects')).toBeNull();
		expect(at('/gallery/games')).toBeNull();
		expect(at('/mapping')).toBeNull();
		expect(at('/hired')).toBeNull();
	});
});
