/**
 * Playable games, for the Gallery's games page.
 *
 * Most of these are also portfolio projects. For those, the name and the
 * plain-English pitch come from the project record, so the two pages cannot
 * drift apart; only the play URL is owned here, because the portfolio
 * deliberately records a liveUrl for very few projects. A project that does
 * carry a liveUrl wins over the one written here.
 *
 * Games with no portfolio record (`project: null`) carry their own copy.
 */

import { getBySlug } from './queries.js';
import type { ProjectSlug } from './types.js';

interface PortfolioGameEntry {
	project: ProjectSlug;
	/** Where to play it. Optional only when the project has its own liveUrl. */
	playUrl?: string;
}

interface StandaloneGameEntry {
	project: null;
	name: string;
	pitch: string;
	playUrl: string;
}

type GameEntry = PortfolioGameEntry | StandaloneGameEntry;

export interface Game {
	name: string;
	pitch: string;
	playUrl: string;
	/** Portfolio case study, for anyone curious how it was made. */
	projectSlug: ProjectSlug | null;
}

/** Display order: newest first, roughly. */
export const gameEntries: GameEntry[] = [
	{
		project: null,
		name: 'The Department',
		pitch:
			'A revolution has failed, and the paperwork it left behind is all you have. Read the documents, catch what does not add up and work out what actually happened.',
		playUrl: 'https://jasonwarrenuk.github.io/the-department/'
	},
	{
		project: 'those-who-came-before',
		playUrl: 'https://jasonwarrenuk.github.io/those-who-came-before/'
	},
	{ project: 'the-work', playUrl: 'https://jasonwarrenuk.github.io/the-work/' },
	{ project: 'flyt', playUrl: 'https://flyt-delta.vercel.app' },
	{ project: 'the-tongue' },
	{ project: 'top-girls', playUrl: 'https://top-girls.vercel.app' }
];

function resolveGame(entry: GameEntry): Game {
	if (entry.project === null) {
		return { name: entry.name, pitch: entry.pitch, playUrl: entry.playUrl, projectSlug: null };
	}

	const project = getBySlug(entry.project);
	if (!project) throw new Error(`games.ts names an unknown project "${entry.project}"`);

	const playUrl = project.liveUrl ?? entry.playUrl;
	if (!playUrl) throw new Error(`Game "${entry.project}" has no play URL`);

	return {
		name: project.name,
		pitch: project.plainBlurb,
		playUrl,
		projectSlug: project.hide ? null : project.slug
	};
}

export function getGames(): Game[] {
	return gameEntries.map(resolveGame);
}
