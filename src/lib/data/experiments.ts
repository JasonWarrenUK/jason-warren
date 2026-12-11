/**
 * Gallery experiments: one-off builds, each read as a point on the curve of
 * how Jason learned. experiments.json is oldest first and the page keeps that
 * order, since the arc copy leans on what came before.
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
	/** YYYY-MM when the work happened. */
	month: string;
	link: ExperimentLink;
	/** What it is, for someone who has never seen it. */
	summary: string;
	/** Where Jason was when he made it: what was new, and what it led to. */
	arc: string;
	/** Lowercase chips, one to three. */
	tags: string[];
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
