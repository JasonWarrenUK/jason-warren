import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import { getToysInBuildOrder, type Toy } from '$lib/data/toybox.js';
import ToyEvolution from './ToyEvolution.svelte';

const toys = getToysInBuildOrder();

// Jason's standing rule: every heading at every level starts collapsed.
describe('the evolution panel as it loads', () => {
	const { body } = render(ToyEvolution, { props: { toys } });

	it('has every fold shut', () => {
		const folds = body.match(/<details\b[^>]*>/g) ?? [];
		expect(folds.length).toBeGreaterThan(30);
		expect(folds.filter((tag) => /\sopen\b/.test(tag))).toEqual([]);
		expect(body).not.toContain('aria-expanded="true"');
	});

	it('makes every heading the handle of its own fold', () => {
		const outsideSummaries = body.replace(/<summary\b[\s\S]*?<\/summary>/g, '');
		expect(outsideSummaries.match(/<h[1-6]\b[\s\S]*?<\/h[1-6]>/g) ?? []).toEqual([]);
	});
});

describe('the themes in waiting', () => {
	it('says so when there are none', () => {
		const { body } = render(ToyEvolution, { props: { toys, latent: [] } });
		expect(body).toContain('Nothing’s waiting at the moment.');
	});

	it('names each one, its toys and what it is too close to', () => {
		const [first, second] = toys;
		const latent = [
			{ theme: 'Food', toys: [first.slug, second.slug], blockedBy: ['Law', 'Nature'] }
		];
		const { body } = render(ToyEvolution, { props: { toys, latent } });
		const section = body.slice(body.indexOf('Themes in Waiting'));
		for (const words of ['<b>Food</b>, too close to Law and Nature', first.title, second.title]) {
			expect(section).toContain(words);
		}
		expect(section).not.toContain('Nothing’s waiting');
	});
});
