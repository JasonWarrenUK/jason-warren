/**
 * A gallery card's one-liner. Usually plain text; a line can also carry a
 * visible correction, a word struck through with its replacement written
 * in above a caret, as Jason wrote Flyt's ("Viking ~~Battle~~ <^insult
 * poetry> Simulator"). Screen readers get the corrected line only.
 */
export interface StraplineCorrection {
	struck: string;
	inserted: string;
}

export type StraplinePart = string | StraplineCorrection;

export type Strapline = string | StraplinePart[];

/** The line as read aloud: struck words dropped, insertions kept. */
export function straplineText(strapline: Strapline): string {
	if (typeof strapline === 'string') return strapline;
	return strapline
		.map((part) => (typeof part === 'string' ? part : part.inserted))
		.join('')
		.replace(/\s+/g, ' ')
		.trim();
}
