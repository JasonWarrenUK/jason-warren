/**
 * Playable games and gaming tools, for the Gallery's games page.
 *
 * Most of these are also portfolio projects. For those, the name and the
 * plain-English pitch come from the project record, so the two pages cannot
 * drift apart; only the link is owned here, because the portfolio
 * deliberately records a liveUrl for very few projects. A project that does
 * carry a liveUrl wins over the one written here.
 *
 * Games with no portfolio record (`project: null`) carry their own copy.
 */

import { getBySlug } from './queries.js';
import type { ProjectSlug } from './types.js';

export type GameSectionId = 'playable' | 'tools' | 'early';

export interface GameSection {
	id: GameSectionId;
	title: string;
	intro: string;
}

/** Display order of the sections, and their headings. */
export const gameSections: GameSection[] = [
	{
		id: 'playable',
		title: 'Playable works in progress',
		intro: 'Unfinished, but there is a real game in each of these and it will let you play it.'
	},
	{
		id: 'tools',
		title: 'Tools for games',
		intro:
			"For the games you already play round a table: they do the bookkeeping so you don't have to."
	},
	{
		id: 'early',
		title: 'Early works in progress',
		intro: 'Rough edges and missing pieces. Worth a look if you like seeing how things start.'
	}
];

/**
 * Where the link goes. `live` is a running copy (a project's liveUrl, or the
 * url given); `source` is the repository, for things not deployed anywhere yet.
 */
type GameLink = { to: 'live'; url?: string } | { to: 'source' };

interface PortfolioGameEntry {
	project: ProjectSlug;
	section: GameSectionId;
	link: GameLink;
}

interface StandaloneGameEntry {
	project: null;
	section: GameSectionId;
	name: string;
	pitch: string;
	url: string;
}

type GameEntry = PortfolioGameEntry | StandaloneGameEntry;

export interface Game {
	name: string;
	pitch: string;
	section: GameSectionId;
	url: string;
	/** What the link button says. */
	action: 'Play' | 'Open' | 'See it on GitHub';
	/** Portfolio case study, for anyone curious how it was made. */
	projectSlug: ProjectSlug | null;
}

/** Order within each section is display order. */
export const gameEntries: GameEntry[] = [
	{
		project: null,
		section: 'playable',
		name: 'Urheimat',
		pitch:
			'A solo strategy game about the drift of culture. Lead a people across the ages, then watch future scholars try, and sometimes fail, to reconstruct what you actually believed.',
		url: 'https://urheimat.vercel.app'
	},
	{
		project: null,
		section: 'playable',
		name: 'The Department',
		pitch:
			'A revolution has failed, and the paperwork it left behind is all you have. Read the documents, catch what does not add up and work out what actually happened.',
		url: 'https://jasonwarrenuk.github.io/the-department/'
	},
	{ project: 'the-tongue', section: 'playable', link: { to: 'live' } },
	{
		project: 'top-girls',
		section: 'playable',
		link: { to: 'live', url: 'https://top-girls.vercel.app' }
	},
	{
		project: 'grumble',
		section: 'tools',
		link: { to: 'live', url: 'https://grumble-azure.vercel.app' }
	},
	{ project: 'rimewarden', section: 'tools', link: { to: 'source' } },
	{ project: 'flyt', section: 'early', link: { to: 'live', url: 'https://flyt-delta.vercel.app' } },
	{
		project: 'the-work',
		section: 'early',
		link: { to: 'live', url: 'https://jasonwarrenuk.github.io/the-work/' }
	}
];

function resolveGame(entry: GameEntry): Game {
	if (entry.project === null) {
		return {
			name: entry.name,
			pitch: entry.pitch,
			section: entry.section,
			url: entry.url,
			action: 'Play',
			projectSlug: null
		};
	}

	const project = getBySlug(entry.project);
	if (!project) throw new Error(`games.ts names an unknown project "${entry.project}"`);

	let url: string | undefined;
	let action: Game['action'];
	if (entry.link.to === 'source') {
		url = project.repoUrl;
		action = 'See it on GitHub';
	} else {
		url = project.liveUrl ?? entry.link.url;
		action = project.kind === 'tool' ? 'Open' : 'Play';
	}
	if (!url) throw new Error(`Game "${entry.project}" has no link`);

	return {
		name: project.name,
		pitch: project.plainBlurb,
		section: entry.section,
		url,
		action,
		projectSlug: project.hide ? null : project.slug
	};
}

export function getGames(): Game[] {
	return gameEntries.map(resolveGame);
}

/** Games grouped under their sections, in display order; empty sections dropped. */
export function getGamesBySection(): { section: GameSection; games: Game[] }[] {
	const games = getGames();
	return gameSections
		.map((section) => ({ section, games: games.filter((game) => game.section === section.id) }))
		.filter((group) => group.games.length > 0);
}
