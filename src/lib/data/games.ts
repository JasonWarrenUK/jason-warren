/**
 * Playable games and gaming tools, for the Gallery's games page.
 *
 * Most of these are also portfolio projects. For those, the name and the
 * plain-English pitch come from the project record, so the two pages cannot
 * drift apart; only the link is owned here, because the portfolio
 * deliberately records a liveUrl for very few projects. A project that does
 * carry a liveUrl wins over the one written here.
 *
 * Games with no portfolio record (`project: null`) carry their own copy, and
 * their own repo. Every game links to its GitHub repo from its open card.
 *
 * `collaborators` lists the other people's GitHub logins, from the repo's
 * contributors; it decides the open card's credits and the page's
 * made-alone/made-with-others filter row. Leave it out for solo work.
 */

import { getBySlug } from './queries.js';
import type { ProjectSlug } from './types.js';
import type { Strapline } from '$lib/gallery/strapline.js';

export type GameSectionId = 'released' | 'playable' | 'tools' | 'early' | 'ongoing';

export interface GameSection {
	id: GameSectionId;
	title: string;
	intro: string;
}

/** The sections and their headings. Display order comes from their games' dates. */
export const gameSections: GameSection[] = [
	{
		id: 'released',
		title: 'Released',
		intro: 'Finished, submitted and out in the world. A jam deadline counts as finished.'
	},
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
	},
	{
		id: 'ongoing',
		title: 'Big ongoing projects',
		intro:
			'The long haul. Nothing to play yet, but the thinking is public and you can watch it take shape.'
	}
];

/**
 * Games that share a setting. Each card names the others in its world, so the
 * connection is stated once here and shown on both.
 */
export type GameWorldId = 'department';

/**
 * Every game says whether it is played alone, together, or either.
 * "single-player", not "solo": on this site "solo" means made alone (the
 * portfolio's role chip, the Made row), and the two rows sat together
 * reading as one question asked twice (Jason, 12 Dec 2026).
 */
export type PlayerMode = 'single-player' | 'multiplayer';

/** Where each game's screenshot lives, relative to the site base. */
export function gameImagePath(slug: string): string {
	return `/gallery/games/${slug}.webp`;
}

/** Every screenshot is a 1280x800 (16:10) capture; the page reserves this box. */
export const GAME_IMAGE_WIDTH = 1280;
export const GAME_IMAGE_HEIGHT = 800;

/**
 * Where the link goes. `live` is a running copy (a project's liveUrl, or the
 * url given); `source` is the repository, for things not deployed anywhere yet.
 */
type GameLink = { to: 'live'; url?: string } | { to: 'source' } | { to: 'notes'; url: string };

/** What every entry carries, portfolio-backed or not. */
interface GameEntryCommon {
	section: GameSectionId;
	/** Image file name under static/gallery/games/, without extension. */
	image: string;
	/** What the screenshot shows, for anyone not seeing it. */
	imageAlt: string;
	/**
	 * One line for the closed card, saying what the game is to someone who
	 * has never heard of it. Jason's wording, 11 Dec 2026: kept short, but
	 * his lines win over any length rule (Top Girls runs long and ends in a
	 * full stop on purpose). Owned here, not by the portfolio record, since
	 * only the gallery card needs it.
	 */
	strapline: Strapline;
	/** One to four lowercase genre or subject tags. */
	tags: string[];
	/** How many can play: a filter row of its own, not shown on the cards. */
	players: PlayerMode[];
	world?: GameWorldId;
	/**
	 * ISO date of the repo's latest significant commit: not a merge, bot,
	 * docs, chore, CI, style, test or dependency commit, and not one that
	 * only touches docs, CI config or lockfiles. Kept by hand and refreshed
	 * with `bun run games:dates`, which prints any that have moved.
	 */
	lastWorkedOn: string;
	/**
	 * Why lastWorkedOn doesn't come from git, where the history misleads (a
	 * repo re-uploaded long after the work). games:dates leaves these alone.
	 */
	datedByHand?: string;
	/** GitHub logins of the other people who built it; omit for solo work. */
	collaborators?: string[];
}

interface PortfolioGameEntry extends GameEntryCommon {
	project: ProjectSlug;
	link: GameLink;
}

interface StandaloneGameEntry extends GameEntryCommon {
	project: null;
	name: string;
	pitch: string;
	/** The GitHub repo. */
	repo: string;
	/** A running or playable copy; without one the card links to the repo. */
	liveUrl?: string;
}

type GameEntry = PortfolioGameEntry | StandaloneGameEntry;

/** Another game in the same world, with the anchor of its card on the games page. */
export interface Worldmate {
	name: string;
	id: string;
}

export interface Game {
	/** Card anchor on the games page; the same slug names the screenshot. */
	id: string;
	name: string;
	pitch: string;
	/** The closed card's one-liner (see GameEntryCommon). */
	strapline: Strapline;
	section: GameSectionId;
	url: string;
	/** What the link button says. */
	action: 'Play' | 'Open' | 'See it on GitHub' | 'Read the notes';
	/** The GitHub repo, shown beside the main link unless that already is it. */
	repoUrl: string;
	/** GitHub logins of the other people who built it; empty for solo work. */
	collaborators: string[];
	/** ISO date of the latest significant commit (see GameEntryCommon). */
	lastWorkedOn: string;
	/** Set when lastWorkedOn was not taken from git, saying why. */
	datedByHand: string | null;
	imageSrc: string;
	imageAlt: string;
	tags: string[];
	players: PlayerMode[];
	/** The other games set in the same world, if any. */
	sharesWorldWith: Worldmate[];
	/** Portfolio case study, for anyone curious how it was made. */
	projectSlug: ProjectSlug | null;
}

/** Order within each section is display order. */
export const gameEntries: GameEntry[] = [
	{
		project: null,
		section: 'released',
		name: 'Prisms',
		pitch:
			"An ink story that moves between 1991, 1999 and 2019, written as a tribute to my stepfather. It won Elevate StoryJam '20.",
		repo: 'https://github.com/JasonWarrenUK/prisms',
		liveUrl: 'https://neurosocialist.itch.io/prisms',
		image: 'prisms',
		strapline: 'Memories are imperfect',
		imageAlt:
			'Prisms opening in amber on black: These are memories. Memories are imperfect. You lift... with two ways to finish the line, the curved piece of wooden track or your pencil from the paper.',
		tags: ['interactive fiction'],
		players: ['single-player'],
		lastWorkedOn: '2021-02-22',
		datedByHand:
			'The repo was re-uploaded in March 2023; the date is the timestamp inside the last exported build, Prisms 0.3.'
	},
	{
		project: null,
		section: 'playable',
		name: 'Urheimat',
		pitch:
			'A solo strategy game about the drift of culture. Lead a people across the ages, then watch future scholars try, and sometimes fail, to reconstruct what you actually believed.',
		repo: 'https://github.com/JasonWarrenUK/urheimat',
		liveUrl: 'https://urheimat.vercel.app',
		image: 'urheimat',
		strapline: 'Lead a people, vanish from history',
		imageAlt:
			'A tile map of forest, marsh, steppe and mountain, with a prompt asking where your band should settle within two days of the homeland.',
		tags: ['strategy', 'procedural'],
		players: ['single-player'],
		lastWorkedOn: '2026-11-30'
	},
	{
		project: null,
		section: 'playable',
		name: 'The Department',
		pitch:
			'A revolution has failed, and the paperwork it left behind is all you have. Read the documents, catch what does not add up and work out what actually happened.',
		repo: 'https://github.com/JasonWarrenUK/the-department',
		liveUrl: 'https://jasonwarrenuk.github.io/the-department/',
		image: 'the-department',
		strapline: 'A failed revolution told through its paperwork',
		imageAlt:
			'The title screen: THE DEPARTMENT in tall lettering under a hanging lamp in a dim green office of bookshelves, with buttons to open the file or read the terms of employment.',
		tags: ['deduction', 'mystery'],
		players: ['single-player'],
		lastWorkedOn: '2026-12-08',
		world: 'department'
	},
	{
		project: 'the-tongue',
		section: 'playable',
		link: { to: 'live' },
		image: 'the-tongue',
		strapline: 'Watch your language split apart',
		imageAlt:
			"Four generations into a language's life: a family tree, a territory map split by terrain and a list of sound changes waiting to be applied.",
		tags: ['simulation', 'linguistics', 'procedural'],
		players: ['single-player'],
		lastWorkedOn: '2026-09-17'
	},
	{
		project: 'top-girls',
		section: 'playable',
		link: { to: 'live', url: 'https://top-girls.vercel.app' },
		image: 'top-girls',
		strapline: 'Gilmore Girls Top Trumps: an attempt to get my partner interested in my work.',
		imageAlt: "Two character cards face to face: Sookie St. James's Charm of 9 beats Mrs. Kim's 2.",
		tags: ['cards'],
		players: ['single-player', 'multiplayer'],
		lastWorkedOn: '2026-06-16'
	},
	{
		project: 'grumble',
		section: 'tools',
		link: { to: 'live', url: 'https://grumble-azure.vercel.app' },
		image: 'grumble',
		strapline: 'A Gin Rummy scorer that knows your house rules',
		imageAlt:
			'A green-baize scoresheet two hands into a game: Lorelai on 44 after two knocks, Luke still on 0.',
		tags: ['tabletop tool'],
		players: ['multiplayer'],
		lastWorkedOn: '2026-06-14'
	},
	{
		project: 'rimewarden',
		section: 'tools',
		link: { to: 'source' },
		image: 'rimewarden',
		strapline: 'Keeps the books for a Frosthaven campaign',
		imageAlt:
			'A Frosthaven campaign tracker with town statistics and a column of resources: lumber, metal, hide, herbs and gold.',
		tags: ['tabletop tool'],
		players: ['single-player', 'multiplayer'],
		lastWorkedOn: '2026-01-24'
	},
	{
		project: null,
		section: 'tools',
		name: 'Quiz Night',
		pitch:
			'A quiz on one phone, passed round the table. Each player names a topic and a difficulty, Claude writes a round to fit, and you play it out in turns, as a shouting race or alone. Not hosted yet: it runs on your own Anthropic key.',
		repo: 'https://github.com/JasonWarrenUK/quiz',
		image: 'quiz-night',
		strapline: 'Claude writes the rounds; you pass the phone',
		imageAlt:
			'Setting up a three-player round of Quiz Night: Lorelai has picked the Bronze Age collapse on Hard, Luke diners of New England and Sookie French cooking, both on Medium.',
		tags: ['quiz', 'party game'],
		players: ['single-player', 'multiplayer'],
		lastWorkedOn: '2026-09-12'
	},
	{
		project: 'flyt',
		section: 'early',
		link: { to: 'live', url: 'https://flyt-delta.vercel.app' },
		image: 'flyt',
		strapline: ['Viking ', { struck: 'Battle', inserted: 'insult poetry' }, ' Simulator'],
		imageAlt:
			'A mead hall scene in candlelit gold on black, with qualities for wit, courage and reputation tallied down the side.',
		tags: ['interactive fiction', 'cards', 'procedural'],
		players: ['single-player'],
		lastWorkedOn: '2026-10-15'
	},
	{
		project: 'the-work',
		section: 'early',
		link: { to: 'live', url: 'https://jasonwarrenuk.github.io/the-work/' },
		image: 'the-work',
		strapline: 'One night, one bedsit, one nearly-due thesis',
		imageAlt:
			'Pale text on near-black: "Don\'t think about it. You will need..." above a short numbered list of choices.',
		tags: ['interactive fiction'],
		players: ['single-player'],
		lastWorkedOn: '2026-10-15',
		world: 'department'
	},
	{
		project: null,
		section: 'early',
		name: 'Bronze Remembers',
		pitch:
			'A turn-based tactics game set as the Bronze Age falls apart. Heroes come home scarred, grafted and bonded to one another, and the Register remembers every one of them for the next generation to play. No build to play yet.',
		repo: 'https://github.com/JasonWarrenUK/bronze-remembers',
		image: 'bronze-remembers',
		strapline: 'Bronze Age tactics with a touch of weird',
		imageAlt:
			'First round of a pixel-art battle in Bronze Remembers: Hattusili, Muwatti and Alalu7 face outlaw spearmen and a slinger across a grassy field broken by dark rocks, with the turn order and Strike, Wall, Taunt and Stand orders beside it.',
		tags: ['tactics', 'rpg'],
		players: ['single-player'],
		lastWorkedOn: '2026-09-28'
	},
	{
		project: 'psyche',
		section: 'early',
		link: { to: 'source' },
		image: 'psyche',
		strapline: 'A CLI RPG where personality is the only stat',
		imageAlt:
			'A storylet in the Psyche terminal: all six traits at 50 above A Chance Meeting, where a troubled figure in the shadows offers three choices, each listing its effect on Compassion or Discernment.',
		tags: ['rpg', 'interactive fiction'],
		players: ['single-player'],
		lastWorkedOn: '2025-11-24',
		collaborators: ['Jaz-spec']
	},
	{
		project: 'those-who-came-before',
		section: 'ongoing',
		link: {
			to: 'notes',
			url: 'https://jasonwarrenuk.github.io/those-who-came-before/'
		},
		image: 'those-who-came-before',
		strapline: 'An archaeology game about your own assumptions',
		imageAlt:
			'Banner art, not a screenshot: a dusk valley of carved standing stones, with hooded figures sitting among the ruins.',
		tags: ['procedural', 'interpretation'],
		players: ['single-player'],
		lastWorkedOn: '2026-11-18'
	}
];

function resolveLink(
	entry: PortfolioGameEntry,
	project: NonNullable<ReturnType<typeof getBySlug>>
): { url: string | undefined; action: Game['action'] } {
	switch (entry.link.to) {
		case 'source':
			return { url: project.repoUrl, action: 'See it on GitHub' };
		case 'notes':
			return { url: entry.link.url, action: 'Read the notes' };
		case 'live':
			return {
				url: project.liveUrl ?? entry.link.url,
				action: project.kind === 'tool' ? 'Open' : 'Play'
			};
	}
}

/** Name of an entry, without resolving the rest of it. */
function entryName(entry: GameEntry): string {
	if (entry.project === null) return entry.name;
	const project = getBySlug(entry.project);
	if (!project) throw new Error(`games.ts names an unknown project "${entry.project}"`);
	return project.name;
}

function worldmates(entry: GameEntry): Worldmate[] {
	if (!entry.world) return [];
	return gameEntries
		.filter((other) => other !== entry && other.world === entry.world)
		.map((other) => ({ name: entryName(other), id: other.image }));
}

function resolveGame(entry: GameEntry): Game {
	const shared = {
		id: entry.image,
		collaborators: entry.collaborators ?? [],
		lastWorkedOn: entry.lastWorkedOn,
		datedByHand: entry.datedByHand ?? null,
		section: entry.section,
		imageSrc: gameImagePath(entry.image),
		imageAlt: entry.imageAlt,
		strapline: entry.strapline,
		tags: entry.tags,
		players: entry.players,
		sharesWorldWith: worldmates(entry)
	};

	if (entry.project === null) {
		return {
			...shared,
			name: entry.name,
			pitch: entry.pitch,
			url: entry.liveUrl ?? entry.repo,
			action: entry.liveUrl ? 'Play' : 'See it on GitHub',
			repoUrl: entry.repo,
			projectSlug: null
		};
	}

	const project = getBySlug(entry.project);
	if (!project) throw new Error(`games.ts names an unknown project "${entry.project}"`);

	const { url, action } = resolveLink(entry, project);
	if (!url) throw new Error(`Game "${entry.project}" has no link`);

	return {
		...shared,
		name: project.name,
		pitch: project.plainBlurb,
		url,
		action,
		repoUrl: project.repoUrl,
		projectSlug: project.hide ? null : project.slug
	};
}

export function getGames(): Game[] {
	return gameEntries.map(resolveGame);
}

/**
 * Games grouped under their sections, empty sections dropped. Jason's rule:
 * sections go most recently worked on first, judged by the newest game in
 * each. Within a section games follow the same rule, newest first; a tie
 * keeps the order written in gameEntries.
 */
export function getGamesBySection(): { section: GameSection; games: Game[] }[] {
	const games = getGames();
	const newestFirst = (a: Game, b: Game): number => b.lastWorkedOn.localeCompare(a.lastWorkedOn);
	return gameSections
		.map((section) => ({
			section,
			games: games.filter((game) => game.section === section.id).sort(newestFirst)
		}))
		.filter((group) => group.games.length > 0)
		.sort((a, b) => newestFirst(a.games[0], b.games[0]));
}
