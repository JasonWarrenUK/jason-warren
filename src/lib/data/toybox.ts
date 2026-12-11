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
	title: string;
	url: string;
	/** ISO date (UTC) the toy was published. */
	date: string;
	summary: string;
	/** How it plays: one or two of TOY_GENRES. */
	genres: string[];
	/** What it is about: two or three of TOY_THEMES. */
	themes: string[];
	/** Alt text for the in-play screenshot; present exactly when the screenshot exists. */
	imageAlt?: string;
}

/** Every toy screenshot is a 1280x800 in-play capture, so the card can reserve its space. */
export const TOY_IMAGE_WIDTH = 1280;
export const TOY_IMAGE_HEIGHT = 800;

/** Base-relative path of a toy's screenshot under static/. */
export function toyImagePath(slug: string): string {
	return `/gallery/toybox/${slug}.webp`;
}

const toys: Toy[] = toyboxManifest.toys;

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
