/**
 * Nightly toybox artefacts: small browser toys a scheduled Claude job builds
 * and publishes as claude.ai artifacts. toybox.json is append-only and oldest
 * first, so the job only ever adds to the end; ordering for display happens
 * here, not in the data.
 */
import toyboxManifest from './toybox.json';
import toyboxSchema from './toybox.schema.json';

/**
 * The closed genre, theme and setting vocabularies. toybox.schema.json owns them; these
 * are read from it so the page, the tests and the nightly job share one list.
 */
export const TOY_GENRES: readonly string[] = toyboxSchema.$defs.Genre.enum;
export const TOY_THEMES: readonly string[] = toyboxSchema.$defs.Theme.enum;
/** Year ranges, oldest first. */
export const TOY_WHENS: readonly string[] = toyboxSchema.$defs.When.enum;
export const TOY_WHERES: readonly string[] = toyboxSchema.$defs.Where.enum;
/** The settings that mean "it doesn't say": filter values, left off the card. */
export const NO_DATE = 'no date';
export const NO_PLACE = 'no particular place';

/** When and where a toy takes place, whatever it is about. */
export interface ToySetting {
	/** One to three of TOY_WHENS. */
	when: string[];
	/** One to three of TOY_WHERES. */
	where: string[];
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
	summary: string;
	/** How it plays: one or two of TOY_GENRES. */
	genres: string[];
	/** What it is about: two or three of TOY_THEMES. */
	themes: string[];
	setting: ToySetting;
	/** Alt text for the title-screen screenshot; present exactly when the screenshot exists. */
	imageAlt?: string;
	/** Jason's Certified Banger mark. The schema allows only true; absent otherwise. */
	banger?: boolean;
	/** Jason's Proper Stinker mark, for a toy that doesn't work great. Never alongside `banger`. */
	stinker?: boolean;
	/**
	 * Jason's Director's Cut mark, for a toy he has reworked a lot himself.
	 * Worn alongside a banger or stinker, never instead of one, and ignored
	 * by the sort.
	 */
	reworked?: boolean;
}

/** Every toy screenshot is a 1280x800 title-screen capture, so the card can reserve its space. */
export const TOY_IMAGE_WIDTH = 1280;
export const TOY_IMAGE_HEIGHT = 800;

/** Base-relative path of a toy's screenshot under static/. */
export function toyImagePath(slug: string): string {
	return `/gallery/toybox/${slug}.webp`;
}

const toys: Toy[] = toyboxManifest.toys;

/** The chip, sticker and filter value for a flagged toy. */
export const BANGER_LABEL = 'certified banger';
export const STINKER_LABEL = 'proper stinker';
export const REWORKED_LABEL = "director's cut";
/** The filter value for a toy wearing none of them. */
export const UNSTICKERED_LABEL = 'no sticker';

/**
 * Which of Jason's verdict stickers a toy wears, if any. The Director's Cut
 * is not a verdict, so it is not one of these: read `toy.reworked` for it.
 */
export function toySticker(toy: Toy): 'banger' | 'stinker' | undefined {
	if (toy.banger) return 'banger';
	if (toy.stinker) return 'stinker';
	return undefined;
}

/**
 * Every sticker filter value a toy answers to: its verdict, its Director's
 * Cut, both, or "no sticker" when it wears neither.
 */
export function toyStickers(toy: Toy): string[] {
	const stickers = [
		...(toy.banger ? [BANGER_LABEL] : []),
		...(toy.stinker ? [STINKER_LABEL] : []),
		...(toy.reworked ? [REWORKED_LABEL] : [])
	];
	return stickers.length > 0 ? stickers : [UNSTICKERED_LABEL];
}

/** Bangers lead, stinkers trail, everything else sits between. */
function stickerRank(toy: Toy): number {
	if (toy.banger) return 0;
	if (toy.stinker) return 2;
	return 1;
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
 * Every toy in the order the toybox shows them: Certified Bangers first, then
 * the unmarked toys, then Proper Stinkers, each group newest first.
 */
export function getToysInDisplayOrder(list: Toy[] = toys): Toy[] {
	return list
		.map((toy, index) => ({ toy, index }))
		.sort((a, b) => stickerRank(a.toy) - stickerRank(b.toy) || newestFirst(a, b))
		.map(({ toy }) => toy);
}

/**
 * The setting as a card words it ("1200 to 1300, Wales"), leaving out
 * whichever half the toy never says. Undefined when it says neither.
 */
export function describeSetting({ when, where }: ToySetting): string | undefined {
	const said = [...when, ...where].filter((value) => value !== NO_DATE && value !== NO_PLACE);
	return said.length > 0 ? said.join(', ') : undefined;
}
