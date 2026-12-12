/**
 * Gallery experiments: one-off builds, each read as a point on the curve of
 * how Jason learned. experiments.json is oldest first, since the arc copy
 * leans on what came before. The page shows newest first by default (Jason's
 * call, 11 Dec 2026: few visitors read 24 in order, and the most striking
 * work is recent); a reader can flip it to oldest first to follow the arc.
 */
import experimentsManifest from './experiments.json';

/** Where a card's link goes, which decides what its button says. */
export type ExperimentLinkKind = 'play' | 'site' | 'source';

export interface ExperimentLink {
	kind: ExperimentLinkKind;
	url: string;
}

export interface Experiment {
	slug: string;
	title: string;
	/** A very short fragment: the only prose on the collapsed card. */
	strapline: string;
	/** YYYY-MM when the work happened. */
	month: string;
	link: ExperimentLink;
	/** The repository, when `link` is a deployment or a playable build. */
	repo?: string;
	/**
	 * What it is, for someone who has never seen it. Summary, arc and
	 * postscript may carry links: see $lib/gallery/prose-links.
	 */
	summary: string;
	/** Where Jason was when he made it: what was new, and what it led to. */
	arc: string;
	/** What happened to it after it was built; absent when nothing did. */
	postscript?: string;
	/** Chips from the closed list in experiments.schema.json, one to four. */
	tags: string[];
	/** GitHub logins of the other people who built it; absent for solo work. */
	collaborators?: string[];
	/** Alt text for the in-use screenshot; present exactly when the screenshot exists. */
	imageAlt?: string;
}

/** Every experiment screenshot is a 1280x800 in-use capture, so the card can reserve its space. */
export const EXPERIMENT_IMAGE_WIDTH = 1280;
export const EXPERIMENT_IMAGE_HEIGHT = 800;

/** Base-relative path of an experiment's screenshot under static/. */
export function experimentImagePath(slug: string): string {
	return `/gallery/experiments/${slug}.webp`;
}

const LINK_LABELS: Record<ExperimentLinkKind, string> = {
	play: 'Play',
	site: 'Open',
	source: 'See it on GitHub'
};

/** What the card's button says for a given kind of link. */
export function experimentLinkLabel(kind: ExperimentLinkKind): string {
	return LINK_LABELS[kind];
}

const experiments = experimentsManifest.experiments as Experiment[];

/** Every experiment, oldest first. */
export function getExperimentsOldestFirst(): Experiment[] {
	return [...experiments];
}

/**
 * The two orders the page offers. Oldest first is the default: read in
 * order, the room is a map of how Jason learned (his call, 12 Dec 2026,
 * so the intro's "read oldest first" and the page agree).
 */
export type ExperimentOrder = 'oldest' | 'newest';

/** Reads ?sort=; anything but "newest" means the default, oldest first. */
export function parseExperimentOrder(raw: string | null): ExperimentOrder {
	return raw === 'newest' ? 'newest' : 'oldest';
}

/**
 * Experiments in the given order. Newest first is the file reversed, so
 * entries sharing a month swap places too and the flip is a true mirror.
 */
export function orderExperiments<T>(oldestFirst: T[], order: ExperimentOrder): T[] {
	return order === 'oldest' ? oldestFirst : [...oldestFirst].reverse();
}
