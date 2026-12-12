/**
 * Nightly toybox artefacts: small browser toys a scheduled Claude job builds
 * and publishes as claude.ai artifacts. toybox.json is append-only and oldest
 * first, so the job only ever adds to the end; ordering for display happens
 * here, not in the data.
 */
import toyboxManifest from './toybox.json';
import toyboxSchema from './toybox.schema.json';

/**
 * The closed genre and theme vocabularies. toybox.schema.json owns them; these
 * are read from it so the page, the tests and the nightly job share one list.
 */
export const TOY_GENRES: readonly string[] = toyboxSchema.$defs.Genre.enum;
export const TOY_THEMES: readonly string[] = toyboxSchema.$defs.Theme.enum;

export interface Toy {
	slug: string;
	/** Slugs from before a rename; links to them are sent on to `slug`. */
	formerSlugs?: string[];
	title: string;
	url: string;
	/** ISO date (UTC) the toy was published. */
	date: string;
	summary: string;
	/** How it plays: one or two of TOY_GENRES. */
	genres: string[];
	/** What it is about: two or three of TOY_THEMES. */
	themes: string[];
	/** Alt text for the title-screen screenshot; present exactly when the screenshot exists. */
	imageAlt?: string;
	/** Jason's Certified Banger mark. The schema allows only true; absent otherwise. */
	banger?: boolean;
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

/**
 * The current slug for a slug a toy used to have, or undefined when no toy
 * ever had it. Lets an old /gallery/toybox#anchor land on the renamed card.
 */
export function currentToySlug(formerSlug: string, list: Toy[] = toys): string | undefined {
	return list.find((toy) => toy.formerSlugs?.includes(formerSlug))?.slug;
}

/**
 * Every toy, newest first. Same-day toys keep their reverse file order, so the
 * last one appended still reads as the latest.
 */
export function getToysNewestFirst(): Toy[] {
	return toys
		.map((toy, index) => ({ toy, index }))
		.sort((a, b) => b.toy.date.localeCompare(a.toy.date) || b.index - a.index)
		.map(({ toy }) => toy);
}
