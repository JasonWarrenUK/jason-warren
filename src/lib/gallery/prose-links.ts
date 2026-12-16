/**
 * Links inside gallery card prose.
 *
 * Card copy lives in JSON, so a link is written Markdown-style inside the
 * sentence: `[Beacons](#beacons)` for another card in the same room, and
 * `[WorkWise](/portfolio/projects/workwise)` for a project that only the
 * portfolio has. Nothing else is accepted: a link to anywhere else, or a
 * half-written one (`[Sakura](#sakura`, `[]()`), throws, so a typo fails the
 * build instead of shipping a dead end or raw brackets.
 *
 * Struck-through words take Markdown's `~~janky~~`, for copy that says the
 * quiet part and then crosses it out. A lone `~~` throws for the same reason
 * a half-written link does.
 */

export type ProseSegment =
	| { kind: 'text'; text: string }
	/** Another card on the same page, by its anchor id. */
	| { kind: 'card'; text: string; slug: string }
	/** A project page in the portfolio hub. */
	| { kind: 'portfolio'; text: string; slug: string }
	/** Words shown crossed out. */
	| { kind: 'struck'; text: string };

const LINK = /\[([^\]]+)\]\(([^)\s]+)\)/g;
/** Link syntax left over after parsing: a half-written or empty link. */
const STRAY = /\[|\]\(|~~/;
const STRUCK = /~~([^~]+)~~/g;
const CARD_HREF = /^#([a-z0-9]+(?:-[a-z0-9]+)*)$/;
const PORTFOLIO_HREF = /^\/portfolio\/projects\/([a-z0-9]+(?:-[a-z0-9]+)*)$/;

/** Splits prose into plain runs and links, in reading order. */
export function parseProse(source: string): ProseSegment[] {
	const segments: ProseSegment[] = [];
	let cursor = 0;
	for (const match of source.matchAll(LINK)) {
		const [whole, text, href] = match;
		const start = match.index;
		if (start > cursor) segments.push(...splitStruck(source.slice(cursor, start)));
		const card = CARD_HREF.exec(href);
		const project = PORTFOLIO_HREF.exec(href);
		if (card) segments.push({ kind: 'card', text, slug: card[1] });
		else if (project) segments.push({ kind: 'portfolio', text, slug: project[1] });
		else throw new Error(`Unsupported link target "${href}" in: ${source}`);
		cursor = start + whole.length;
	}
	if (cursor < source.length) segments.push(...splitStruck(source.slice(cursor)));
	for (const segment of segments) {
		if (segment.kind === 'text' && STRAY.test(segment.text)) {
			throw new Error(`Malformed link or strike in: ${source}`);
		}
	}
	return segments;
}

/** Splits a plain run into text and struck-through words. */
function splitStruck(run: string): ProseSegment[] {
	const parts: ProseSegment[] = [];
	let cursor = 0;
	for (const match of run.matchAll(STRUCK)) {
		if (match.index > cursor) parts.push({ kind: 'text', text: run.slice(cursor, match.index) });
		parts.push({ kind: 'struck', text: match[1] });
		cursor = match.index + match[0].length;
	}
	if (cursor < run.length) parts.push({ kind: 'text', text: run.slice(cursor) });
	return parts;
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
