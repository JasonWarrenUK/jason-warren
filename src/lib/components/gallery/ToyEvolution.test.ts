import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import manifest from '$lib/data/toybox.json';
import type { Toy } from '$lib/data/toybox.js';
import ToyEvolution from './ToyEvolution.svelte';

const toys = manifest.toys as Toy[];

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
