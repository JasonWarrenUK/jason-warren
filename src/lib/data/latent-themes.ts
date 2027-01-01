import type { Toy } from './toybox.js';

/** A theme that toys carry but the site doesn't show yet. */
export interface LatentTheme {
	theme: string;
	/** Slugs of the toys that carry it. */
	toys: string[];
	/** Live themes it can't yet be told apart from: every toy of one is a toy of the other. */
	blockedBy: string[];
}

type ThemedToy = Pick<Toy, 'slug' | 'themes' | 'latentThemes'>;

function contains(outer: ReadonlySet<string>, inner: ReadonlySet<string>): boolean {
	return [...inner].every((slug) => outer.has(slug));
}

/**
 * Sorts the themes that toys carry into live and latent. A theme in any toy's
 * `themes` is live. One found only in `latentThemes` goes live once its toys
 * neither sit inside another live theme's toys nor swallow them, so a filter
 * chip for it always says something new. The biggest are settled first, then
 * in list order, so two latent themes never go live as a subset pair.
 */
export function settleThemes(
	toys: readonly ThemedToy[],
	list: readonly string[]
): { live: string[]; latent: LatentTheme[] } {
	const carriers = new Map(
		list.map((theme) => [
			theme,
			new Set(
				toys
					.filter((toy) => toy.themes.includes(theme) || toy.latentThemes?.includes(theme))
					.map(({ slug }) => slug)
			)
		])
	);
	const carriersOf = (theme: string): Set<string> => carriers.get(theme) ?? new Set();
	const live = new Set(list.filter((theme) => toys.some((toy) => toy.themes.includes(theme))));
	const blockers = (theme: string): string[] =>
		[...live].filter(
			(other) =>
				contains(carriersOf(other), carriersOf(theme)) ||
				contains(carriersOf(theme), carriersOf(other))
		);
	const waiting = list
		.filter((theme) => !live.has(theme) && carriersOf(theme).size > 0)
		.sort((a, b) => carriersOf(b).size - carriersOf(a).size);
	const held = waiting.filter((theme) => {
		if (blockers(theme).length > 0) return true;
		live.add(theme);
		return false;
	});
	return {
		live: list.filter((theme) => live.has(theme)),
		latent: held.map((theme) => ({
			theme,
			toys: [...carriersOf(theme)],
			blockedBy: blockers(theme)
		}))
	};
}

/** Moves each toy's live latent themes into `themes`, after its own, and leaves the rest behind. */
export function applyLiveThemes(toys: readonly Toy[], live: readonly string[]): Toy[] {
	return toys.map((toy) => {
		if (!toy.latentThemes) return toy;
		const { latentThemes, ...rest } = toy;
		const waiting = latentThemes.filter((theme) => !live.includes(theme));
		return {
			...rest,
			themes: [...toy.themes, ...latentThemes.filter((theme) => live.includes(theme))],
			...(waiting.length > 0 && { latentThemes: waiting })
		};
	});
}
