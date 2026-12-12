/**
 * Links inside gallery card prose.
 *
 * Card copy lives in JSON, so a link is written Markdown-style inside the
 * sentence: `[Beacons](#beacons)` for another card in the same room, and
 * `[WorkWise](/portfolio/projects/workwise)` for a project that only the
 * portfolio has. Nothing else is accepted: a link to anywhere else, or a
 * half-written one (`[Sakura](#sakura`, `[]()`), throws, so a typo fails the
 * build instead of shipping a dead end or raw brackets.
 */

export type ProseSegment =
	| { kind: 'text'; text: string }
	/** Another card on the same page, by its anchor id. */
	| { kind: 'card'; text: string; slug: string }
	/** A project page in the portfolio hub. */
	| { kind: 'portfolio'; text: string; slug: string };

const LINK = /\[([^\]]+)\]\(([^)\s]+)\)/g;
/** Link syntax left over after parsing: a half-written or empty link. */
const STRAY = /\[|\]\(/;
const CARD_HREF = /^#([a-z0-9]+(?:-[a-z0-9]+)*)$/;
const PORTFOLIO_HREF = /^\/portfolio\/projects\/([a-z0-9]+(?:-[a-z0-9]+)*)$/;

/** Splits prose into plain runs and links, in reading order. */
export function parseProse(source: string): ProseSegment[] {
	const segments: ProseSegment[] = [];
	let cursor = 0;
	for (const match of source.matchAll(LINK)) {
		const [whole, text, href] = match;
		const start = match.index;
		if (start > cursor) segments.push({ kind: 'text', text: source.slice(cursor, start) });
		const card = CARD_HREF.exec(href);
		const project = PORTFOLIO_HREF.exec(href);
		if (card) segments.push({ kind: 'card', text, slug: card[1] });
		else if (project) segments.push({ kind: 'portfolio', text, slug: project[1] });
		else throw new Error(`Unsupported link target "${href}" in: ${source}`);
		cursor = start + whole.length;
	}
	if (cursor < source.length) segments.push({ kind: 'text', text: source.slice(cursor) });
	for (const segment of segments) {
		if (segment.kind === 'text' && STRAY.test(segment.text)) {
			throw new Error(`Malformed link in: ${source}`);
		}
	}
	return segments;
}

/** The words a reader sees: link markup removed, link text kept. */
export function plainProse(source: string): string {
	return parseProse(source)
		.map((segment) => segment.text)
		.join('');
}

/** Base-relative path of a portfolio project page. */
export function portfolioProjectPath(slug: string): string {
	return `/portfolio/projects/${slug}`;
}
