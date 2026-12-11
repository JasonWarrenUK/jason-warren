/**
 * Nightly toybox artefacts: small browser toys a scheduled Claude job builds
 * and publishes as claude.ai artifacts. toybox.json is append-only and oldest
 * first, so the job only ever adds to the end; ordering for display happens
 * here, not in the data.
 */
import toyboxManifest from './toybox.json';

export interface Toy {
	slug: string;
	title: string;
	url: string;
	/** ISO date (UTC) the toy was published. */
	date: string;
	summary: string;
	/** Lowercase genre and subject chips, one to four. */
	tags: string[];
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
