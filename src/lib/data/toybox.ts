/**
 * Nightly toybox artefacts: small browser toys a scheduled Claude job builds
 * and publishes as claude.ai artifacts. toybox.json is append-only and oldest
 * first, so the job only ever adds to the end; ordering for display happens
 * here, not in the data.
 */
import { applyLiveThemes, settleThemes, type LatentTheme } from './latent-themes.js';
import toyboxManifest from './toybox.json';
import toyboxSchema from './toybox.schema.json';

/**
 * The closed genre, theme and period vocabularies. toybox.schema.json owns them; these
 * are read from it so the page, the tests and the nightly job share one list.
 */
export const TOY_GENRES: readonly string[] = toyboxSchema.$defs.Genre.enum;
export const TOY_THEMES: readonly string[] = toyboxSchema.$defs.Theme.enum;
/** Year ranges, oldest first. */
export const TOY_WHENS: readonly string[] = toyboxSchema.$defs.When.enum;
/** Jason's verdicts, best first. The schema's list, repeated so the type can name them; a test keeps them equal. */
export const TOY_QUALITIES = [
	'Certified Banger',
	'Respectable',
	'Not Bad For Slop',
	'Damp Squib',
	'Proper Stinker'
] as const;
export type ToyQuality = (typeof TOY_QUALITIES)[number];
/** How much work a toy took, least first. Kept equal to the schema's list like the verdicts. */
export const TOY_ITERATIONS = [
	'One Shot',
	'Minor Tweaks',
	'Moderate Meddling',
	"Director's Cut"
] as const;
export type ToyIterations = (typeof TOY_ITERATIONS)[number];
/** What a toy wears until Jason has judged it (toybox:add fills these in). */
export const UNJUDGED = {
	quality: 'Not Bad For Slop',
	iterations: 'One Shot'
} as const satisfies Pick<Toy, 'quality' | 'iterations'>;
/** For a toy tied to no time at all: a filter value, left off the card. */
export const NO_DATE = 'No Date';

/** One version of the nightly job's prompt, as a precis. Its text is in toybox-prompts/. */
export interface ToyPrompt {
	/** Counts up from 1 with no gaps. */
	version: number;
	/** When it went live, UTC, or a bare date (its first toy's day) where the time is lost. */
	date: string;
	/** Its name, once Jason has approved one. */
	title?: string;
	/** What it changed, in a sentence or three. */
	changes: string;
}

/**
 * What Jason picked before a run he steered himself. Each row he left alone is
 * absent. Picks can be his own words, which the closed lists don't have.
 */
export interface ToySteer {
	/** An idea he described for the whole toy, as he typed it. */
	brief?: string;
	genres?: string[];
	themes?: string[];
	when?: string[];
}

export interface Toy {
	slug: string;
	/** Slugs from before a rename; links to them are sent on to `slug`. */
	formerSlugs?: string[];
	title: string;
	url: string;
	/**
	 * When the toy was first published, UTC: a full timestamp
	 * (2026-12-12T03:41:07Z) where known, a bare date where only the day is.
	 */
	date: string;
	/** The version of the nightly job's prompt it was first built from: one of TOY_PROMPTS. */
	prompt: number;
	/**
	 * Jason's picks, for a toy he steered rather than one the job chose freely.
	 * They can be more than the toy uses. Skip toys with this when measuring
	 * what the job chooses by itself.
	 */
	steered?: ToySteer;
	/** What you do in it, in at most 60 characters: the closed card's only prose. */
	strapline: string;
	summary: string;
	/** How it plays: one or two of TOY_GENRES. */
	genres: string[];
	/** What it is about: one to three of TOY_THEMES, plus any latent ones that have gone live. */
	themes: string[];
	/** Themes it also has that the site doesn't show yet; see latent-themes.ts. */
	latentThemes?: string[];
	/** When it belongs, whatever it is about: one or more of TOY_WHENS, oldest first. */
	when: string[];
	/** Alt text for the title-screen screenshot; present exactly when the screenshot exists. */
	imageAlt?: string;
	/** How good it is, in Jason's judgement: its sticker, and its place in the sort. */
	quality: ToyQuality;
	/** How much work it took to get there: how worn its card looks. */
	iterations: ToyIterations;
}

/** Every toy screenshot is a 1280x800 title-screen capture, so the card can reserve its space. */
export const TOY_IMAGE_WIDTH = 1280;
export const TOY_IMAGE_HEIGHT = 800;

/** Base-relative path of a toy's screenshot under static/. */
export function toyImagePath(slug: string): string {
	return `/gallery/toybox/${slug}.webp`;
}

const settledThemes = settleThemes(toyboxManifest.toys as Toy[], TOY_THEMES);

/** The themes the site shows, in list order: TOY_THEMES without the latent ones. */
export const LIVE_THEMES: readonly string[] = settledThemes.live;

/** The themes toys carry that aren't on show yet, and the live themes in their way. */
export const LATENT_THEMES: readonly LatentTheme[] = settledThemes.latent;

const toys = applyLiveThemes(toyboxManifest.toys as Toy[], LIVE_THEMES);

/** Every logged version of the nightly job's prompt, oldest first. */
export const TOY_PROMPTS: readonly ToyPrompt[] = toyboxManifest.prompts;

/** A version's name: "v6: Replayability", or "v6" before it has a title. */
export function promptLabel({ version, title }: Pick<ToyPrompt, 'version' | 'title'>): string {
	return title ? `v${version}: ${title}` : `v${version}`;
}

/** The toys either side of a version going live, both absent for a version nobody logged. */
export interface PromptToys {
	/** The previous version's last toy: the one this version was written in response to. */
	inResponseTo?: Toy;
	/** The first toy built from it. */
	first?: Toy;
}

/** The toys either side of a version. `all` is oldest first, as in toybox.json. */
export function promptToys(version: number, all: readonly Toy[] = toys): PromptToys {
	return {
		inResponseTo: all.findLast((toy) => toy.prompt === version - 1),
		first: all.find((toy) => toy.prompt === version)
	};
}

/** What Jason asked for in a steered run ("Deduction, Law and 1650 to 1760"), or undefined for any other toy. */
export function describeSteer({ steered }: Pick<Toy, 'steered'>): string | undefined {
	if (!steered) return undefined;
	const picks = [
		...(steered.brief ? ['an idea of my own'] : []),
		...(steered.genres ?? []),
		...(steered.themes ?? []),
		...(steered.when ?? []).map((range) => (range === NO_DATE ? 'no date' : range))
	];
	return picks.length > 1 ? `${picks.slice(0, -1).join(', ')} and ${picks.at(-1)}` : picks[0];
}

const steerLists = { genres: TOY_GENRES, themes: TOY_THEMES, when: TOY_WHENS };

/** The list's own spelling of a pick ("food and drink" is "Food & Drink"), or undefined when it isn't there. */
function listedPick(list: readonly string[], pick: string): string | undefined {
	const fold = (value: string): string => value.toLowerCase().replace(/\band\b/g, '&');
	return list.find((name) => fold(name) === fold(pick));
}

/** A steered toy's picks, spelled as the lists spell them wherever they have the value. */
export function spellPicks(steered: ToySteer): ToySteer {
	const spelled: ToySteer = { ...steered };
	for (const row of ['genres', 'themes', 'when'] as const) {
		const picks = steered[row]?.map((pick) => listedPick(steerLists[row], pick) ?? pick);
		if (picks) spelled[row] = [...new Set(picks)];
	}
	return spelled;
}

/** Jason's own words among a steered toy's picks: values the closed lists don't have. */
export function unlistedPicks({ steered }: Pick<Toy, 'steered'>): ToySteer {
	const unlisted: ToySteer = {};
	for (const row of ['genres', 'themes', 'when'] as const) {
		const own = steered?.[row]?.filter((pick) => !listedPick(steerLists[row], pick)) ?? [];
		if (own.length > 0) unlisted[row] = own;
	}
	return unlisted;
}

/** What a version of the prompt changed, or undefined for a version nobody logged. */
export function promptChanges(version: number): string | undefined {
	return TOY_PROMPTS.find((prompt) => prompt.version === version)?.changes;
}

/**
 * Whether `later` is no earlier than `earlier`, at the precision both share:
 * a bare date says nothing about the hour.
 */
export function isOnOrAfter(later: string, earlier: string): boolean {
	const shared = Math.min(later.length, earlier.length);
	return later.slice(0, shared) >= earlier.slice(0, shared);
}

/** The version of the prompt that was live when a toy was published, or undefined before the first. */
export function promptVersionAt(
	date: string,
	prompts: readonly ToyPrompt[] = TOY_PROMPTS
): number | undefined {
	return prompts.findLast((prompt) => isOnOrAfter(date, prompt.date))?.version;
}

/**
 * The current slug for a slug a toy used to have, or undefined when no toy
 * ever had it. Lets an old #anchor land on the renamed card.
 */
export function currentToySlug(formerSlug: string, list: Toy[] = toys): string | undefined {
	return list.find((toy) => toy.formerSlugs?.includes(formerSlug))?.slug;
}

/** The UTC day a toy was published, whether its date carries a time or not. */
export function toyDay(date: string): string {
	return date.slice(0, 10);
}

/**
 * Newest first by publish time. Days compare first; within a day, two toys
 * that both carry a time compare by it. Where either lacks one (the toys
 * seeded before times were recorded), the later-appended toy counts as newer.
 */
function newestFirst(a: { toy: Toy; index: number }, b: { toy: Toy; index: number }): number {
	const byDay = toyDay(b.toy.date).localeCompare(toyDay(a.toy.date));
	if (byDay !== 0) return byDay;
	const bothTimed = a.toy.date.length > 10 && b.toy.date.length > 10;
	return (bothTimed && b.toy.date.localeCompare(a.toy.date)) || b.index - a.index;
}

/**
 * Every toy in the order the toybox shows them: best sticker first, and newest
 * first within each. How much work a toy took makes no difference.
 */
export function getToysInDisplayOrder(list: Toy[] = toys): Toy[] {
	return list
		.map((toy, index) => ({ toy, index }))
		.sort(
			(a, b) =>
				TOY_QUALITIES.indexOf(a.toy.quality) - TOY_QUALITIES.indexOf(b.toy.quality) ||
				newestFirst(a, b)
		)
		.map(({ toy }) => toy);
}

/** How the list page can be ordered: Jason's verdicts first, or purely by date. */
export type ToyOrder = 'best' | 'newest';

/** A `?sort=` value as an order; anything but "newest" is the default. */
export function parseToyOrder(raw: string | null): ToyOrder {
	return raw === 'newest' ? 'newest' : 'best';
}

/** Every toy in the order it was built, as toybox.json has them but with live latent themes counted. */
export function getToysInBuildOrder(): Toy[] {
	return [...toys];
}

/** Every toy newest first, whatever sticker it wears. */
export function getToysNewestFirst(list: Toy[] = toys): Toy[] {
	return list
		.map((toy, index) => ({ toy, index }))
		.sort(newestFirst)
		.map(({ toy }) => toy);
}

/** A year range's two ends, each with its era ("3300 to 1250 BCE" starts in "3300 BCE"). */
function rangeEnds(range: string): { start?: string; end: string } {
	if (range.startsWith('Before ')) return { end: range.slice('Before '.length) };
	const [start, end] = range.split(' to ');
	const era = / (BCE|CE)$/;
	return { start: era.test(start) ? start : start + (era.exec(end)?.[0] ?? ''), end };
}

/**
 * Whether one range's end is the next one's start. From 1050 the list drops
 * the CE, so "1050 CE" and "1050" are one year; and there is no year 0, so
 * 1 BCE runs straight into 1 CE.
 */
function sameYear(end: string, start: string): boolean {
	if (end === '1 BCE' && start === '1 CE') return true;
	return end.replace(/ CE$/, '') === start.replace(/ CE$/, '');
}

/** Runs of neighbouring ranges joined into one: 600 to 800 CE and 800 to 1050 CE make 600 to 1050 CE. */
function joinRanges(ranges: string[]): string[] {
	const runs: { start?: string; end: string }[] = [];
	for (const range of ranges) {
		const ends = rangeEnds(range);
		const last = runs.at(-1);
		if (last && ends.start !== undefined && sameYear(last.end, ends.start)) last.end = ends.end;
		else runs.push(ends);
	}
	return runs.map(({ start, end }) => {
		if (start === undefined) return `Before ${end}`;
		const [year, era] = start.split(' ');
		return `${era && end.endsWith(` ${era}`) ? year : start} to ${end}`;
	});
}

/** The toy's period as a card words it ("500 CE to 1914"), or undefined when it has none. */
export function describeWhen(when: string[]): string | undefined {
	const ranges = joinRanges(when.filter((value) => value !== NO_DATE));
	return ranges.length > 0 ? ranges.join(', ') : undefined;
}
