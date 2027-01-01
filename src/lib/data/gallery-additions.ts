/**
 * What's new in the gallery, for the cards that open /gallery.
 *
 * Toys add themselves: they are dated in toybox.json. Everything else is
 * logged by hand in `loggedAdditions`, because nothing else in the data says
 * when it joined the gallery: experiments carry the month the work happened,
 * games the day their repo last moved, and the explainers live in another
 * repo with no dates at all.
 *
 * Log a new explainer, experiment or game, a game update a player would
 * notice, or a gallery change a visitor would notice. Leave out new tags,
 * stickers, copy edits, fixes and anything else small.
 */
import { experimentImagePath, getExperimentsOldestFirst } from './experiments.js';
import { getGames } from './games.js';
import { getToysNewestFirst, toyDay, toyImagePath, type Toy } from './toybox.js';
import type { Strapline } from '$lib/gallery/strapline.js';

interface LoggedCommon {
	/** When it went live, UTC: a day, or a full timestamp to order a busy day. */
	date: string;
}

/** Another repo owns the explainers, so their words are copied from its explainers.ts. */
interface LoggedExplainer extends LoggedCommon {
	kind: 'explainer';
	/** Its id there, which is also its address. */
	id: string;
	title: string;
	strapline: string;
	/** A 1280x800 screenshot under static/, relative to the site base. */
	image: string;
}

interface LoggedExperiment extends LoggedCommon {
	kind: 'experiment';
	/** Its slug in experiments.json, which supplies the words and picture. */
	slug: string;
}

interface LoggedGame extends LoggedCommon {
	kind: 'game';
	/** Its id in games.ts (the image name), which supplies the name and picture. */
	id: string;
}

interface LoggedGameUpdate extends LoggedCommon {
	kind: 'game-update';
	id: string;
	/** What changed for the player, in at most 60 characters. */
	change: string;
}

interface LoggedUpgrade extends LoggedCommon {
	kind: 'upgrade';
	title: string;
	/** What a visitor can do now, in at most 60 characters. */
	change: string;
	/** Where to see it, relative to the site base. */
	path: string;
	image: string;
}

export type LoggedAddition =
	| LoggedExplainer
	| LoggedExperiment
	| LoggedGame
	| LoggedGameUpdate
	| LoggedUpgrade;

/** Newest first. */
export const loggedAdditions: LoggedAddition[] = [
	{
		kind: 'upgrade',
		date: '2027-01-01',
		title: 'How the toys evolve',
		change: 'See what changed each time I rewrote the toybox prompt',
		path: '/gallery/toybox',
		image: '/gallery/latest/how-the-toys-evolve.webp'
	},
	{
		kind: 'explainer',
		date: '2026-12-30',
		id: 'same-spot-different-world',
		title: 'Same Spot, Different World',
		strapline: 'How four places changed between 1485 and 1838',
		image: '/gallery/latest/same-spot-different-world.webp'
	},
	{
		kind: 'upgrade',
		date: '2026-12-29',
		title: 'Toys by period',
		change: 'Toys sorted by when they’re set, from 3300 BCE to now',
		path: '/gallery/toybox?by=when',
		image: '/gallery/latest/toys-by-period.webp'
	},
	{
		kind: 'upgrade',
		date: '2026-12-22',
		title: 'Toys by subject',
		change: 'Pick a toy by what it’s about or how it plays',
		path: '/gallery/toybox?by=subject',
		image: '/gallery/latest/toys-by-subject.webp'
	}
];

export type AdditionKind = 'toy' | LoggedAddition['kind'];

/** What each card says it is. */
export const ADDITION_LABELS: Record<AdditionKind, string> = {
	toy: 'New toy',
	explainer: 'New explainer',
	experiment: 'New experiment',
	game: 'New game',
	'game-update': 'Game update',
	upgrade: 'Gallery upgrade'
};

/** One addition, ready for its card. */
export interface Addition {
	kind: AdditionKind;
	date: string;
	title: string;
	line: Strapline;
	/** Relative to the site base. */
	path: string;
	/** Relative to the site base; absent for an experiment with only a drawn cover. */
	image?: string;
	/** The experiment whose drawn cover stands in for a picture. */
	coverSlug?: string;
}

function resolveToy(toy: Toy): Addition {
	return {
		kind: 'toy',
		date: toy.date,
		title: toy.title,
		line: toy.strapline,
		path: `/gallery/toybox/all#${toy.slug}`,
		image: toy.imageAlt ? toyImagePath(toy.slug) : undefined
	};
}

/** Turns a log entry into a card, throwing (so failing the build) if it names nothing real. */
export function resolveLogged(entry: LoggedAddition): Addition {
	const { kind, date } = entry;
	switch (entry.kind) {
		case 'explainer':
			return {
				kind,
				date,
				title: entry.title,
				line: entry.strapline,
				path: `/gallery/explainers/explainer/${entry.id}`,
				image: entry.image
			};
		case 'experiment': {
			const experiment = getExperimentsOldestFirst().find(({ slug }) => slug === entry.slug);
			if (!experiment) throw new Error(`gallery-additions: no experiment "${entry.slug}"`);
			return {
				kind,
				date,
				title: experiment.title,
				line: experiment.strapline,
				path: `/gallery/experiments#${experiment.slug}`,
				...(experiment.imageAlt
					? { image: experimentImagePath(experiment.slug) }
					: { coverSlug: experiment.slug })
			};
		}
		case 'game':
		case 'game-update': {
			const game = getGames().find(({ id }) => id === entry.id);
			if (!game) throw new Error(`gallery-additions: no game "${entry.id}"`);
			return {
				kind,
				date,
				title: game.name,
				line: entry.kind === 'game' ? game.strapline : entry.change,
				path: `/gallery/games#${game.id}`,
				image: game.imageSrc
			};
		}
		case 'upgrade':
			return {
				kind,
				date,
				title: entry.title,
				line: entry.change,
				path: entry.path,
				image: entry.image
			};
	}
}

/** How many of each the section shows, in the order it shows them (Jason, 30 Dec 2026). */
export const LATEST_TOYS = 3;
export const LATEST_EXPLAINERS = 1;
/** Everything else: experiments, games, game updates and gallery upgrades. */
export const LATEST_OTHERS = 2;

/** Newest day first; within a day by time where both have one, else as listed. */
function newestFirst(a: Addition, b: Addition): number {
	const byDay = toyDay(b.date).localeCompare(toyDay(a.date));
	if (byDay !== 0) return byDay;
	return a.date.length > 10 && b.date.length > 10 ? b.date.localeCompare(a.date) : 0;
}

/** The newest toys, then the newest explainer, then the newest of the rest. */
export function getLatestAdditions(
	logged: LoggedAddition[] = loggedAdditions,
	toys: Toy[] = getToysNewestFirst()
): Addition[] {
	const additions = logged.map(resolveLogged).sort(newestFirst);
	return [
		...getToysNewestFirst(toys).slice(0, LATEST_TOYS).map(resolveToy),
		...additions.filter(({ kind }) => kind === 'explainer').slice(0, LATEST_EXPLAINERS),
		...additions.filter(({ kind }) => kind !== 'explainer').slice(0, LATEST_OTHERS)
	];
}
