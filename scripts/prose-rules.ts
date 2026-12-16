/**
 * prose-rules.ts: the copy rules the three repos' tests enforce, checked in the
 * prose editor as Jason types, so a broken rule shows up there rather than in a
 * failing PR.
 *
 * Pure and dependency-free on purpose: prose-build.ts inlines this file's
 * compiled JavaScript into the editor page, and prose-rules.test.ts runs the
 * same code against the real data. Each rule names the test it mirrors.
 *
 * Two levels:
 * - `fail`: a test in the repo fails on this text. The PR would go red.
 * - `style`: house style or a likely mistake that no test catches.
 */

export type RuleLevel = 'fail' | 'style';

export type Rule =
	| { id: 'non-empty'; level: RuleLevel; test: string }
	| { id: 'no-em-dash'; level: RuleLevel; test?: string }
	| { id: 'max-chars'; level: RuleLevel; n: number; test: string }
	| { id: 'max-visible'; level: RuleLevel; n: number; test: string }
	| { id: 'min-words'; level: RuleLevel; n: number; test: string }
	| { id: 'no-final-stop'; level: RuleLevel; test: string }
	| { id: 'not-contains'; level: RuleLevel; text: string; test: string }
	| {
			id: 'differs-from';
			level: RuleLevel;
			other: string;
			label: string;
			fold: 'case' | 'trim';
			test: string;
	  }
	| {
			id: 'shorter-than';
			level: RuleLevel;
			other: string;
			label: string;
			trim: boolean;
			test: string;
	  }
	| {
			id: 'longer-than';
			level: RuleLevel;
			other: string;
			label: string;
			trim: boolean;
			test: string;
	  }
	| { id: 'prose-links'; level: RuleLevel; self: string; test: string }
	| { id: 'linked-mentions'; level: RuleLevel; self: string; siblings: string[]; test: string }
	| { id: 'known-placeholders'; level: RuleLevel; names: string[]; test: string }
	| { id: 'no-old-names'; level: RuleLevel; words: string[]; test: string }
	| { id: 'frozen'; level: RuleLevel; why: string; test: string };

export interface RuleRefs {
	/** Gallery experiments, for card links and mentions. */
	experiments: Array<{ slug: string; title: string }>;
	/** Every portfolio project, for /portfolio/projects/ links and mentions. */
	projects: Array<{ slug: string; name: string }>;
}

export interface Finding {
	level: RuleLevel;
	message: string;
	/** The test that would fail, for a `fail` finding. */
	test?: string;
}

/** Reads the current text of an entry: the edit if there is one, otherwise the original. */
export type ValueOf = (entryId: string) => string | undefined;

type Segment =
	| { kind: 'text'; text: string }
	| { kind: 'card' | 'portfolio'; text: string; slug: string };

const LINK = /\[([^\]]+)\]\(([^)\s]+)\)/g;
const STRAY = /\[|\]\(/;
const CARD_HREF = /^#([a-z0-9]+(?:-[a-z0-9]+)*)$/;
const PORTFOLIO_HREF = /^\/portfolio\/projects\/([a-z0-9]+(?:-[a-z0-9]+)*)$/;

/** Mirrors parseProse in src/lib/gallery/prose-links.ts; returns an error string instead of throwing. */
export function parseLinks(source: string): { segments: Segment[]; error?: string } {
	const segments: Segment[] = [];
	let cursor = 0;
	for (const match of source.matchAll(LINK)) {
		const [whole, text, href] = match;
		const start = match.index ?? 0;
		if (start > cursor) segments.push({ kind: 'text', text: source.slice(cursor, start) });
		const card = CARD_HREF.exec(href);
		const project = PORTFOLIO_HREF.exec(href);
		if (card) segments.push({ kind: 'card', text, slug: card[1] });
		else if (project) segments.push({ kind: 'portfolio', text, slug: project[1] });
		else
			return {
				segments,
				error: `the link target "${href}" is neither #card-slug nor /portfolio/projects/slug`
			};
		cursor = start + whole.length;
	}
	if (cursor < source.length) segments.push({ kind: 'text', text: source.slice(cursor) });
	for (const segment of segments) {
		if (segment.kind === 'text' && STRAY.test(segment.text))
			return { segments, error: 'a link is not closed properly' };
	}
	return { segments };
}

const visibleText = (source: string): string =>
	parseLinks(source)
		.segments.map((segment) => segment.text)
		.join('');

const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Whole-word, case-sensitive, Unicode-aware: mirrors `mentions` in experiments.test.ts. */
const mentions = (text: string, name: string): boolean =>
	new RegExp(`(^|[^\\p{L}\\p{N}_])${escapeRegExp(name)}(?![\\p{L}\\p{N}_])`, 'u').test(text);

const words = (text: string): number => text.trim().split(/\s+/).filter(Boolean).length;

function check(
	rule: Rule,
	text: string,
	original: string,
	valueOf: ValueOf,
	refs: RuleRefs
): string | null {
	switch (rule.id) {
		case 'non-empty':
			return text.trim() ? null : 'this cannot be empty';
		case 'no-em-dash':
			return text.includes('—') ? 'no em-dashes: use a comma, colon, semicolon or brackets' : null;
		case 'max-chars':
			return text.length > rule.n ? `${text.length} characters; the limit is ${rule.n}` : null;
		case 'max-visible': {
			const length = visibleText(text).length;
			return length > rule.n
				? `${length} characters as read (links count by their words); the limit is ${rule.n}`
				: null;
		}
		case 'min-words': {
			const count = words(text);
			return count < rule.n ? `${count} words; it needs at least ${rule.n}` : null;
		}
		case 'no-final-stop':
			return /\.$/.test(text) ? 'a strapline is a fragment: drop the full stop' : null;
		case 'not-contains':
			return text.includes(rule.text) ? `still says ${rule.text}` : null;
		case 'differs-from': {
			const other = valueOf(rule.other);
			if (other === undefined) return null;
			const same =
				rule.fold === 'case'
					? text.toLowerCase() === other.toLowerCase()
					: text.trim() === other.trim();
			return same ? `must not be the same as the ${rule.label}` : null;
		}
		case 'shorter-than': {
			const other = valueOf(rule.other);
			if (other === undefined || !text.trim()) return null;
			const mine = rule.trim ? text.trim().length : text.length;
			const theirs = rule.trim ? other.trim().length : other.length;
			return mine < theirs
				? null
				: `${mine} characters, so not shorter than the ${rule.label} (${theirs})`;
		}
		case 'longer-than': {
			const other = valueOf(rule.other);
			if (other === undefined || !other.trim()) return null;
			const mine = rule.trim ? text.trim().length : text.length;
			const theirs = rule.trim ? other.trim().length : other.length;
			return mine > theirs
				? null
				: `${mine} characters, so not longer than the ${rule.label} (${theirs})`;
		}
		case 'prose-links': {
			const { segments, error } = parseLinks(text);
			if (error) return error;
			const cards = new Set(refs.experiments.map((experiment) => experiment.slug));
			const projects = new Set(refs.projects.map((project) => project.slug));
			for (const segment of segments) {
				if (segment.kind === 'card') {
					if (!cards.has(segment.slug)) return `#${segment.slug} is not a card on the page`;
					if (segment.slug === rule.self) return 'a card cannot link to itself';
				}
				if (segment.kind === 'portfolio') {
					if (!projects.has(segment.slug)) return `${segment.slug} is not a portfolio project`;
					if (cards.has(segment.slug))
						return `${segment.slug} has a card here, so link #${segment.slug} instead`;
				}
			}
			return null;
		}
		case 'linked-mentions': {
			const own = parseLinks(text);
			if (own.error) return null; // prose-links reports it
			const unlinked = own.segments
				.filter((segment) => segment.kind === 'text')
				.map((segment) => segment.text)
				.join(' ');
			const linked = new Set<string>();
			for (const id of rule.siblings) {
				const value = valueOf(id);
				if (value === undefined) continue;
				for (const segment of parseLinks(value).segments)
					if (segment.kind !== 'text') linked.add(segment.slug);
			}
			const cards = new Set(refs.experiments.map((experiment) => experiment.slug));
			for (const other of refs.experiments) {
				if (other.slug === rule.self || linked.has(other.slug)) continue;
				if (mentions(unlinked, other.title))
					return `mentions ${other.title} without a link: write [${other.title}](#${other.slug})`;
			}
			for (const project of refs.projects) {
				if (cards.has(project.slug) || linked.has(project.slug)) continue;
				if (mentions(unlinked, project.name)) {
					return `mentions ${project.name} without a link: write [${project.name}](/portfolio/projects/${project.slug})`;
				}
			}
			return null;
		}
		case 'known-placeholders': {
			const known = new Set(rule.names.map((name) => name.toLowerCase()));
			const unknown = [...text.matchAll(/\{([a-zA-Z]+)\}/g)]
				.map((match) => match[1])
				.filter((name) => !known.has(name.toLowerCase()));
			return unknown.length
				? `{${unknown[0]}} is not a count the build knows (it knows ${rule.names.map((name) => `{${name}}`).join(', ')})`
				: null;
		}
		case 'no-old-names': {
			const found = rule.words.find((word) => new RegExp(`\\b${escapeRegExp(word)}\\b`).test(text));
			return found ? `uses the old name "${found}"` : null;
		}
		case 'frozen':
			return text === original ? null : rule.why;
	}
}

/** Every finding for one entry's current text. */
export function evaluate(
	rules: readonly Rule[],
	text: string,
	original: string,
	valueOf: ValueOf,
	refs: RuleRefs
): Finding[] {
	const findings: Finding[] = [];
	let emDashChecked = false;
	for (const rule of rules) {
		if (rule.id === 'no-em-dash') emDashChecked = true;
		const message = check(rule, text, original, valueOf, refs);
		if (message)
			findings.push({ level: rule.level, message, test: 'test' in rule ? rule.test : undefined });
	}
	// House style everywhere, even where no test looks.
	if (!emDashChecked && text.includes('—')) {
		findings.push({
			level: 'style',
			message: 'no em-dashes (house style): use a comma, colon, semicolon or brackets'
		});
	}
	if (!rules.some((rule) => rule.id === 'non-empty') && !text.trim() && original.trim()) {
		findings.push({
			level: 'style',
			message: 'this is now empty, so the page will show nothing here'
		});
	}
	return findings;
}

/** Entry ids a rule reads besides its own, so the editor can re-check them when those change. */
export function dependencies(rules: readonly Rule[]): string[] {
	const ids: string[] = [];
	for (const rule of rules) {
		if ('other' in rule) ids.push(rule.other);
		if (rule.id === 'linked-mentions') ids.push(...rule.siblings);
	}
	return ids;
}
