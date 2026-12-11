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
