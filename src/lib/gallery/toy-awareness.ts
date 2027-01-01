/**
 * What each build could look up about the toy before it, and what it repeated.
 * Kept in toybox-awareness.json, which `bun run toybox:add` extends. That script
 * runs under plain Bun, so nothing here may need Vite.
 */
import awareness from '../data/toybox-awareness.json';
import type { Toy } from '../data/toybox.ts';

/**
 * What a build could find of the toy before it: its entry in toybox.json, genres
 * and all; only the artifact, so a title and a blurb; or nothing.
 */
export type LastToy = 'listed' | 'artifact' | 'unseen';
export type Trait = 'genre' | 'theme' | 'period';
export const TRAITS: readonly Trait[] = ['genre', 'theme', 'period'];

export interface Awareness {
	lastToy: LastToy;
	/** What it shares with the toy before it, by today's labels. */
	repeats: Record<Trait, string[]>;
	/** Whether it repeated that toy by the labels in use at the time, since changed. */
	repeatedThen: { genre: boolean; theme: boolean };
}

/** How long before publishing a build is taken to have started. */
const BUILD_MINUTES = 90;

const awarenessBySlug = awareness.toys as Record<string, Awareness | undefined>;

export function awarenessOf(toy: Toy): Awareness | undefined {
	return awarenessBySlug[toy.slug];
}

function labelsOf(toy: Toy, trait: Trait): readonly string[] {
	if (trait === 'genre') return toy.genres;
	if (trait === 'theme') return toy.themes;
	return toy.when.filter((range) => range !== 'No Date');
}

export function sharedLabels(toy: Toy, other: Toy, trait: Trait): string[] {
	const theirs = labelsOf(other, trait);
	return labelsOf(toy, trait).filter((label) => theirs.includes(label));
}

export function repeatsOf(toy: Toy, before: Toy): Awareness['repeats'] {
	return {
		genre: sharedLabels(toy, before, 'genre'),
		theme: sharedLabels(toy, before, 'theme'),
		period: sharedLabels(toy, before, 'period')
	};
}

/** How often two toys picked at random share something: what shuffling them would give. */
export function repeatChance(toys: readonly Toy[], trait: Trait): number {
	let pairs = 0;
	let shared = 0;
	toys.forEach((toy, at) => {
		for (const other of toys.slice(at + 1)) {
			pairs += 1;
			if (sharedLabels(toy, other, trait).length > 0) shared += 1;
		}
	});
	return pairs === 0 ? 0 : shared / pairs;
}

/** The record for a toy just built. `listedAt` gives the slugs on main at a moment. */
export function awarenessFor(
	toy: Toy,
	before: Toy,
	listedAt: (moment: Date) => ReadonlySet<string>
): Awareness {
	const started = new Date(Date.parse(toy.date) - BUILD_MINUTES * 60_000);
	const names = [before.slug, ...(before.formerSlugs ?? [])];
	const listed = listedAt(started);
	const lastToy: LastToy = names.some((slug) => listed.has(slug))
		? 'listed'
		: Date.parse(before.date) <= started.getTime()
			? 'artifact'
			: 'unseen';
	const repeats = repeatsOf(toy, before);
	return {
		lastToy,
		repeats,
		repeatedThen: {
			genre: toy.genres[0] === before.genres[0],
			theme: repeats.theme.length > 0
		}
	};
}
