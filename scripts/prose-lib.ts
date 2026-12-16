/**
 * prose-lib.ts: find the hand-written prose in a site's source, and put edited
 * prose back where it came from.
 *
 * Used by `prose-extract.ts` (builds the inventory the prose editor artefact
 * shows) and `prose-apply.ts` (turns the edits Jason submits into file changes
 * a PR can carry). Both run across jason-warren, explainers and goblin-mode.
 *
 * Every entry records the exact source span it came from (`raw`, `start`,
 * `end`), so applying an edit is a span replacement guarded by a check that the
 * span still holds `raw`. If the file has moved on since extraction, the edit is
 * refused rather than guessed at.
 */

import { createHash } from 'node:crypto';
import { parse as parseSvelte } from 'svelte/compiler';
import ts from 'typescript';

/** How an entry's text is encoded in its source, which decides how an edit is written back. */
export type ProseKind =
	/** A run of Svelte markup: text with any inline tags and `{expressions}` left in place. */
	| 'markup'
	/** A static Svelte attribute or component prop value, between quotes. */
	| 'attribute'
	/** A quoted JS/TS string literal ('…' or "…"). */
	| 'string'
	/** A template literal with no substitutions. */
	| 'template'
	/** A template literal with `${…}` substitutions, edited as source. */
	| 'template-source'
	/** A JSON string value. */
	| 'json';

export interface ProseEntry {
	/**
	 * Repo, file and a hash of the entry's context and text (see `stableIds`), so
	 * it survives the file growing or shrinking around it and changes only when
	 * the entry's own text does.
	 */
	id: string;
	repo: string;
	/** Path relative to the repo root. */
	file: string;
	line: number;
	kind: ProseKind;
	/** Where it sits: an element name, an attribute, or a property path. */
	context: string;
	/** The text as Jason edits it (decoded for literals, source for markup). */
	text: string;
	/** The exact source span the text came from. */
	raw: string;
	start: number;
	end: number;
	/** The quote character a string literal used, so edits keep it. */
	quote?: string;
	/** Up to 24 characters either side of the span, so an edit only lands where the text is unchanged. */
	before: string;
	after: string;
}

/** Property and prop names whose string values are prose even when short. */
export const PROSE_KEYS = new Set([
	'title',
	'subtitle',
	'label',
	'heading',
	'subheading',
	'tagline',
	'strapline',
	'blurb',
	'plainBlurb',
	'summary',
	'description',
	'desc',
	'intro',
	'lede',
	'caption',
	'alt',
	'imageAlt',
	'text',
	'body',
	'copy',
	'note',
	'notes',
	'postscript',
	'arc',
	'hint',
	'placeholder',
	'cta',
	'question',
	'answer',
	'prompt',
	'message',
	'quote',
	'eyebrow',
	'kicker',
	'contributionNote',
	'deficiency',
	'remedy',
	'goblin',
	'persona',
	'explanation',
	'aside',
	'verdict',
	'reason',
	'why',
	'what',
	'how',
	'empty',
	'emptyText',
	'aria-label',
	'aria-description',
	'content'
]);

/** Attributes on Svelte elements whose static values are prose. */
const PROSE_ATTRIBUTES = new Set([
	'alt',
	'title',
	'aria-label',
	'aria-description',
	'aria-roledescription',
	'placeholder',
	'label'
]);

/** Elements whose content is never prose. */
const SKIP_ELEMENTS = new Set(['script', 'style', 'svg', 'pre', 'textarea', 'math']);

/** Elements that sit inside a sentence rather than around one. */
const INLINE_ELEMENTS = new Set([
	'a',
	'abbr',
	'b',
	'bdi',
	'bdo',
	'br',
	'cite',
	'code',
	'data',
	'del',
	'dfn',
	'em',
	'i',
	'ins',
	'kbd',
	'mark',
	'q',
	's',
	'samp',
	'small',
	'span',
	'strong',
	'sub',
	'sup',
	'time',
	'u',
	'var',
	'wbr'
]);

const STOPWORDS = new Set(
	'the a an of to and or is are was were be been in on at for it its with you your i my me we our us that this these those not no as by from but if so than then there their they them he she his her what when where who why how all any each into out up do does did can will would should could has have had just only also more most very about over'.split(
		' '
	)
);

/** True when a string reads as words for people rather than code. */
export function looksLikeProse(
	value: string,
	key?: string,
	extraKeys?: ReadonlySet<string>
): boolean {
	const text = value.trim();
	if (!/\p{L}{2,}/u.test(text)) return false;
	if (/^(https?:|mailto:|\/|\.\/|\.\.\/|#[\w-]|\.[\w-]|--|\$|@)/.test(text)) return false;
	if (/[{};]\s*$/.test(text) && /:\s*[^ ]/.test(text)) return false; // CSS-ish
	if (/^[\w./-]+\.(svelte|ts|js|json|css|md|png|webp|svg|jpg)$/i.test(text)) return false;
	if (/,\s*(serif|sans-serif|monospace|system-ui|cursive)\s*$/.test(text)) return false; // font stacks
	const proseKey = !!key && (PROSE_KEYS.has(key) || !!extraKeys?.has(key));
	if (/^[a-z0-9_-]+$/.test(text) && !proseKey) return false; // slugs and ids
	if (proseKey) return true;
	const words = text.split(/\s+/).filter(Boolean);
	if (words.length < 3) return false;
	const lower = words.map((word) => word.toLowerCase().replace(/[^\p{L}']/gu, ''));
	if (lower.some((word) => STOPWORDS.has(word))) return true;
	// Capitalised phrases without stopwords ("Playable works in progress") still count.
	return /^\p{Lu}/u.test(text) && words.length >= 3 && !/[=<>{}[\]]/.test(text);
}

const ANCHOR = 24;

/**
 * Give one file's entries ids that outlive the next rebuild. An id made from a
 * source offset breaks the moment anything above it changes, which would cut a
 * saved draft loose from its entry every night. Hashing the context and text
 * instead keeps an edit attached until its own text changes. Identical text in
 * the same context is numbered in source order (`~2`, `~3`).
 */
export function stableIds<T extends ProseEntry>(entries: T[]): T[] {
	const seen = new Map<string, number>();
	const ids = new Map<T, string>();
	for (const entry of [...entries].sort((a, b) => a.start - b.start)) {
		const digest = createHash('sha1')
			.update(`${entry.context}\u0000${entry.text}`)
			.digest('hex')
			.slice(0, 12);
		const base = `${entry.repo}:${entry.file}:${digest}`;
		const count = (seen.get(base) ?? 0) + 1;
		seen.set(base, count);
		ids.set(entry, count === 1 ? base : `${base}~${count}`);
	}
	return entries.map((entry) => ({ ...entry, id: ids.get(entry)! }));
}

function lineAt(source: string, offset: number): number {
	let line = 1;
	for (let index = 0; index < offset && index < source.length; index++) {
		if (source.charCodeAt(index) === 10) line++;
	}
	return line;
}

function makeEntry(
	repo: string,
	file: string,
	source: string,
	fields: Omit<ProseEntry, 'id' | 'repo' | 'file' | 'line' | 'raw' | 'before' | 'after'>
): ProseEntry {
	return {
		id: `${repo}:${file}:${fields.start}`,
		repo,
		file,
		line: lineAt(source, fields.start),
		raw: source.slice(fields.start, fields.end),
		before: source.slice(Math.max(0, fields.start - ANCHOR), fields.start),
		after: source.slice(fields.end, fields.end + ANCHOR),
		...fields
	};
}

// ---------------------------------------------------------------------------
// TypeScript and JavaScript

/** Call targets whose string arguments are for developers, not readers. */
const DEVELOPER_CALLS =
	/^(console\.\w+|Error|TypeError|RangeError|assert\w*|expect|describe|it|test|require|import|querySelector\w*|getElementById|matchMedia|addEventListener|removeEventListener|setAttribute|getAttribute|fetch|new URL|URL)$/;

function propertyName(node: ts.Node): string | undefined {
	if (ts.isIdentifier(node) || ts.isStringLiteral(node) || ts.isPrivateIdentifier(node))
		return node.text;
	return undefined;
}

/** The nearest property or variable name a literal is assigned to, for context and key tests. */
function keyFor(node: ts.Node): { key?: string; path: string[] } {
	const path: string[] = [];
	let key: string | undefined;
	let current: ts.Node = node;
	while (current.parent) {
		const parent = current.parent;
		if (ts.isPropertyAssignment(parent) && parent.initializer === current) {
			const name = propertyName(parent.name);
			if (name) {
				key ??= name;
				path.unshift(name);
			}
		} else if (ts.isVariableDeclaration(parent) && ts.isIdentifier(parent.name)) {
			path.unshift(parent.name.text);
			key ??= parent.name.text;
			break;
		} else if (ts.isArrayLiteralExpression(parent)) {
			path.unshift('[]');
		}
		current = parent;
		if (path.length > 6) break;
	}
	return { key, path };
}

function isDeveloperString(node: ts.Node): boolean {
	let current: ts.Node = node;
	let seenProperty = false;
	for (let depth = 0; current.parent && depth < 6; depth++) {
		const parent = current.parent;
		if (
			ts.isImportDeclaration(parent) ||
			ts.isExportDeclaration(parent) ||
			ts.isImportTypeNode(parent) ||
			ts.isLiteralTypeNode(parent) ||
			ts.isExternalModuleReference(parent) ||
			ts.isThrowStatement(parent) ||
			ts.isElementAccessExpression(parent) ||
			(ts.isBinaryExpression(parent) &&
				/=|<|>/.test(parent.operatorToken.getText()) &&
				parent.operatorToken.kind !== ts.SyntaxKind.PlusToken) ||
			ts.isCaseClause(parent)
		) {
			return true;
		}
		if (ts.isCallExpression(parent) || ts.isNewExpression(parent)) {
			const callee = parent.expression.getText();
			const name = ts.isNewExpression(parent) ? `new ${callee}` : callee;
			const last = callee.split('.').pop() ?? callee;
			if (DEVELOPER_CALLS.test(name) || DEVELOPER_CALLS.test(callee) || DEVELOPER_CALLS.test(last))
				return true;
			return false;
		}
		if (ts.isPropertyAssignment(parent) && !seenProperty) {
			// Only the nearest key decides: a label under `track: { … }` is still a label.
			seenProperty = true;
			const name = propertyName(parent.name) ?? '';
			if (
				/^(class|className|href|src|d|path|id|slug|key|kind|type|track|style|icon|font|repo|url|route|selector|pattern|lang|rel|target|role|variant|tone|colour|color|livery)$/.test(
					name
				)
			) {
				return true;
			}
		}
		current = parent;
	}
	return false;
}

export function extractFromScript(
	repo: string,
	file: string,
	source: string,
	options: {
		offset?: number;
		script?: string;
		fileName?: string;
		extraKeys?: ReadonlySet<string>;
	} = {}
): ProseEntry[] {
	const offset = options.offset ?? 0;
	const script = options.script ?? source;
	const sourceFile = ts.createSourceFile(
		options.fileName ?? 'file.ts',
		script,
		ts.ScriptTarget.Latest,
		true,
		ts.ScriptKind.TS
	);
	const entries: ProseEntry[] = [];

	const visit = (node: ts.Node): void => {
		if (
			ts.isStringLiteral(node) ||
			ts.isNoSubstitutionTemplateLiteral(node) ||
			ts.isTemplateExpression(node)
		) {
			if (!isDeveloperString(node)) {
				const { key, path } = keyFor(node);
				const start = offset + node.getStart(sourceFile);
				const end = offset + node.getEnd();
				const context = path.join('.') || 'string';
				if (ts.isTemplateExpression(node)) {
					const inner = node.getText(sourceFile).slice(1, -1);
					const plain = inner.replace(/\$\{[^}]*\}/g, ' x ');
					if (looksLikeProse(plain, key, options.extraKeys)) {
						entries.push(
							makeEntry(repo, file, source, {
								kind: 'template-source',
								context,
								text: inner,
								start,
								end,
								quote: '`'
							})
						);
					}
				} else if (looksLikeProse(node.text, key, options.extraKeys)) {
					const quote = node.getText(sourceFile)[0];
					entries.push(
						makeEntry(repo, file, source, {
							kind: quote === '`' ? 'template' : 'string',
							context,
							text: node.text,
							start,
							end,
							quote
						})
					);
				}
				return;
			}
		}
		ts.forEachChild(node, visit);
	};
	visit(sourceFile);
	return entries;
}

// ---------------------------------------------------------------------------
// JSON

export function extractFromJson(
	repo: string,
	file: string,
	source: string,
	isProseKey: (key: string) => boolean = (key) => PROSE_KEYS.has(key)
): ProseEntry[] {
	const sourceFile = ts.parseJsonText(file, source);
	const entries: ProseEntry[] = [];
	const visit = (node: ts.Node, path: string[]): void => {
		if (ts.isPropertyAssignment(node)) {
			const name = propertyName(node.name) ?? '';
			const value = node.initializer;
			if (ts.isStringLiteral(value)) {
				if (isProseKey(name) && looksLikeProse(value.text, name)) {
					entries.push(
						makeEntry(repo, file, source, {
							kind: 'json',
							context: [...path, name].join('.'),
							text: value.text,
							start: value.getStart(sourceFile),
							end: value.getEnd(),
							quote: '"'
						})
					);
				}
				return;
			}
			ts.forEachChild(value, (child) => visit(child, [...path, name]));
			return;
		}
		if (ts.isObjectLiteralExpression(node)) {
			// Name each array item by its slug or title, so context reads "experiments.mood-time.summary".
			const label = node.properties.find(
				(property) =>
					ts.isPropertyAssignment(property) &&
					['slug', 'id', 'title'].includes(propertyName(property.name) ?? '') &&
					ts.isStringLiteral(property.initializer)
			) as ts.PropertyAssignment | undefined;
			const next = label
				? [...path.filter((part) => part !== '[]'), (label.initializer as ts.StringLiteral).text]
				: path;
			ts.forEachChild(node, (child) => visit(child, next));
			return;
		}
		if (ts.isArrayLiteralExpression(node)) {
			ts.forEachChild(node, (child) => {
				if (ts.isStringLiteral(child) && looksLikeProse(child.text)) {
					entries.push(
						makeEntry(repo, file, source, {
							kind: 'json',
							context: [...path, '[]'].join('.'),
							text: child.text,
							start: child.getStart(sourceFile),
							end: child.getEnd(),
							quote: '"'
						})
					);
				} else {
					visit(child, [...path, '[]']);
				}
			});
			return;
		}
		ts.forEachChild(node, (child) => visit(child, path));
	};
	visit(sourceFile, []);
	return entries;
}

/** Drop any entry that sits inside another, so no two edits can overlap. */
export function withoutNested(entries: ProseEntry[]): ProseEntry[] {
	const sorted = [...entries].sort((a, b) => a.start - b.start || b.end - a.end);
	const kept: ProseEntry[] = [];
	for (const entry of sorted) {
		const previous = kept.at(-1);
		if (previous && entry.start < previous.end) continue;
		kept.push(entry);
	}
	return kept;
}

// ---------------------------------------------------------------------------
// Svelte

interface SvelteNode {
	type: string;
	start: number;
	end: number;
	name?: string;
	data?: string;
	raw?: string;
	value?: unknown;
	attributes?: SvelteNode[];
	fragment?: { nodes: SvelteNode[] };
	[key: string]: unknown;
}

function textOf(node: SvelteNode): string {
	if (node.type === 'Text') return node.data ?? '';
	if (node.fragment) return node.fragment.nodes.map(textOf).join('');
	return '';
}

function hasWords(node: SvelteNode): boolean {
	return node.type === 'Text' && /\p{L}/u.test(node.data ?? '');
}

/**
 * Inline nodes stay inside the sentence they sit in. A component counts as inline
 * only when it shares its parent with real text, so <ExternalLink> mid-sentence
 * joins the run and a <Section> wrapping paragraphs is walked into instead.
 */
function isInline(node: SvelteNode, siblingsHaveWords: boolean): boolean {
	if (
		node.type === 'Text' ||
		node.type === 'ExpressionTag' ||
		node.type === 'HtmlTag' ||
		node.type === 'Comment'
	)
		return true;
	if (node.type === 'RegularElement' && node.name && INLINE_ELEMENTS.has(node.name)) {
		return (node.fragment?.nodes ?? []).every((child) => isInline(child, true));
	}
	if (node.type === 'Component' || node.type === 'SvelteElement') {
		const children = node.fragment?.nodes ?? [];
		return siblingsHaveWords && children.every((child) => isInline(child, true));
	}
	return false;
}

/** Every fragment a block node owns: {#if} branches, {#each} bodies, snippets, elements. */
function childFragments(node: SvelteNode): SvelteNode[][] {
	const fragments: SvelteNode[][] = [];
	for (const key of [
		'fragment',
		'consequent',
		'alternate',
		'body',
		'fallback',
		'pending',
		'then',
		'catch',
		'children'
	]) {
		const value = node[key] as { nodes?: SvelteNode[] } | undefined;
		if (value && Array.isArray(value.nodes)) fragments.push(value.nodes);
	}
	return fragments;
}

export function extractFromSvelte(repo: string, file: string, source: string): ProseEntry[] {
	const ast = parseSvelte(source, { modern: true }) as unknown as {
		fragment: { nodes: SvelteNode[] };
		instance?: { content: { start: number; end: number }; start: number; end: number };
		module?: { content: { start: number; end: number }; start: number; end: number };
	};
	const entries: ProseEntry[] = [];

	for (const block of [ast.module, ast.instance]) {
		if (!block) continue;
		const { start, end } = block.content;
		entries.push(
			...extractFromScript(repo, file, source, { offset: start, script: source.slice(start, end) })
		);
	}

	const pushRun = (run: SvelteNode[], context: string): void => {
		if (run.length === 0) return;
		let first = 0;
		let last = run.length - 1;
		while (first <= last && run[first].type === 'Text' && !(run[first].data ?? '').trim()) first++;
		while (last >= first && run[last].type === 'Text' && !(run[last].data ?? '').trim()) last--;
		if (first > last) return;
		// With no words of its own between the parts (<span class="tag">chosen</span>,
		// two spans either side of a <br />, a button holding only {expression}),
		// each part is looked at on its own.
		const trimmed = run.slice(first, last + 1);
		if (!trimmed.some(hasWords)) {
			for (const node of trimmed) {
				visitAttributes(node, node.name ? `<${node.name}>` : context);
				visitExpressions(node);
				if (node.fragment?.nodes.length)
					pushRun(node.fragment.nodes, node.name ? `<${node.name}>` : context);
			}
			return;
		}
		let start = run[first].start;
		let end = run[last].end;
		// Trim surrounding whitespace out of the span so edits do not eat indentation.
		while (start < end && /\s/.test(source[start])) start++;
		while (end > start && /\s/.test(source[end - 1])) end--;
		const raw = source.slice(start, end);
		entries.push(
			makeEntry(repo, file, source, {
				kind: 'markup',
				context,
				text: raw.replace(/\s*\n\s*/g, ' '),
				start,
				end
			})
		);
	};

	const visitAttributes = (node: SvelteNode, context: string): void => {
		for (const attribute of node.attributes ?? []) {
			if (attribute.type !== 'Attribute' || !Array.isArray(attribute.value)) continue;
			const parts = attribute.value as SvelteNode[];
			if (parts.length !== 1 || parts[0].type !== 'Text') continue;
			const name = attribute.name ?? '';
			const value = parts[0].data ?? '';
			const isComponent = node.type === 'Component';
			const isMetaContent = node.name === 'meta' && name === 'content';
			const qualifies = isComponent
				? looksLikeProse(value, name) &&
					!/^(class|href|src|id|slug|kind|variant|tone|path|livery)$/.test(name)
				: PROSE_ATTRIBUTES.has(name) || isMetaContent;
			if (qualifies && /\p{L}/u.test(value)) {
				entries.push(
					makeEntry(repo, file, source, {
						kind: 'attribute',
						context: `${context} ${name}=`,
						text: parts[0].raw ?? value,
						start: parts[0].start,
						end: parts[0].end
					})
				);
			}
		}
	};

	/** Template expressions can hold prose too: {open ? 'Hide details' : 'Show details'}. */
	const visitExpressions = (node: SvelteNode): void => {
		const seen = new Set<unknown>();
		const walk = (value: unknown, parentKey?: string, parent?: Record<string, unknown>): void => {
			if (!value || typeof value !== 'object' || seen.has(value)) return;
			seen.add(value);
			if (Array.isArray(value)) {
				for (const item of value) walk(item, parentKey, parent);
				return;
			}
			const object = value as Record<string, unknown>;
			if (
				object.type === 'Literal' &&
				typeof object.value === 'string' &&
				typeof object.start === 'number'
			) {
				const parentType = String(parent?.type ?? '');
				const key =
					parentType === 'Property' && parent?.key && typeof parent.key === 'object'
						? String(
								(parent.key as { name?: string; value?: string }).name ??
									(parent.key as { value?: string }).value
							)
						: undefined;
				if (
					parentType === 'MemberExpression' ||
					parentType === 'ImportDeclaration' ||
					parentType.startsWith('TS')
				)
					return;
				if (parentType === 'BinaryExpression' && parent?.operator !== '+') return;
				if (key && /^(class|href|src|id|slug|kind|type|style|path|key)$/.test(key)) return;
				if (looksLikeProse(object.value, key)) {
					const start = object.start as number;
					const end = object.end as number;
					const raw = source.slice(start, end);
					entries.push(
						makeEntry(repo, file, source, {
							kind: 'string',
							context: key ? `{${key}}` : '{expression}',
							text: object.value,
							start,
							end,
							quote: raw[0]
						})
					);
				}
				return;
			}
			if (object.type === 'CallExpression') {
				const callee = object.callee as
					| { type?: string; name?: string; property?: { name?: string } }
					| undefined;
				const name = callee?.name ?? callee?.property?.name ?? '';
				if (DEVELOPER_CALLS.test(name)) return;
			}
			for (const [childKey, child] of Object.entries(object)) {
				if (childKey === 'parent' || childKey === 'metadata' || childKey === 'loc') continue;
				walk(child, childKey, object);
			}
		};
		for (const key of ['expression', 'test']) walk(node[key]);
		for (const attribute of node.attributes ?? []) {
			if (attribute.type === 'Attribute' && !Array.isArray(attribute.value)) {
				const name = attribute.name ?? '';
				if (!/^(class|href|src|id|style)$/.test(name))
					walk((attribute.value as SvelteNode)?.expression);
			} else if (attribute.type === 'Attribute' && Array.isArray(attribute.value)) {
				for (const part of attribute.value as SvelteNode[]) {
					if (
						part.type === 'ExpressionTag' &&
						!/^(class|href|src|id|style)$/.test(attribute.name ?? '')
					)
						walk(part.expression);
				}
			}
		}
	};

	const visitFragment = (nodes: SvelteNode[], context: string): void => {
		let run: SvelteNode[] = [];
		const flush = (): void => {
			pushRun(run, context);
			run = [];
		};
		const siblingsHaveWords = nodes.some(hasWords);
		for (const node of nodes) {
			if (node.type === 'RegularElement' && node.name && SKIP_ELEMENTS.has(node.name)) {
				flush();
				continue;
			}
			if (isInline(node, siblingsHaveWords)) {
				// Everything inside a run, attributes and expressions included, is edited as part of it.
				run.push(node);
				continue;
			}
			flush();
			if (
				node.type === 'RegularElement' ||
				node.type === 'Component' ||
				node.type === 'SvelteElement' ||
				node.type?.startsWith('Svelte')
			) {
				const label = node.name ? `<${node.name}>` : context;
				visitAttributes(node, label);
				visitExpressions(node);
			} else {
				visitExpressions(node);
			}
			const label = node.name ? `<${node.name}>` : context;
			for (const fragment of childFragments(node)) visitFragment(fragment, label);
		}
		flush();
	};

	visitFragment(ast.fragment.nodes, '(top level)');
	return withoutNested(entries);
}

// ---------------------------------------------------------------------------
// Writing edits back

function escapeFor(kind: ProseKind, text: string, quote = "'"): string {
	switch (kind) {
		case 'json':
			return JSON.stringify(text);
		case 'string': {
			const body = text
				.replace(/\\/g, '\\\\')
				.replace(/\n/g, '\\n')
				.replace(new RegExp(quote, 'g'), `\\${quote}`);
			return `${quote}${body}${quote}`;
		}
		case 'template':
			return `\`${text.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${')}\``;
		case 'template-source':
			return `\`${text}\``;
		case 'attribute':
			return text.replace(/"/g, '&quot;');
		case 'markup':
			return text;
	}
}

export interface ProseEdit {
	id: string;
	repo: string;
	file: string;
	kind: ProseKind;
	start: number;
	end: number;
	raw: string;
	quote?: string;
	/** The source either side of the span at extraction; absent in older records. */
	before?: string;
	after?: string;
	proposed: string;
}

export type ApplyOutcome =
	| { id: string; status: 'applied' }
	| { id: string; status: 'moved'; from: number; to: number }
	| { id: string; status: 'already'; at: number }
	| { id: string; status: 'stale'; reason: string };

/**
 * Apply edits to one file's source. An edit lands only where its original text
 * still sits between the same neighbours it had at extraction: at its recorded
 * offset, or, if the file has shifted, at the one place it now occurs. If the
 * new text is already there it is reported as already applied. Anything else
 * is reported stale and left alone, never guessed at.
 */
export function applyEdits(
	source: string,
	edits: ProseEdit[]
): { source: string; outcomes: ApplyOutcome[] } {
	const outcomes: ApplyOutcome[] = [];
	const placed: Array<{ edit: ProseEdit; start: number; end: number }> = [];
	const anchoredAt = (edit: ProseEdit, text: string, start: number): boolean =>
		source.slice(start, start + text.length) === text &&
		(edit.before === undefined ||
			source.slice(Math.max(0, start - edit.before.length), start) === edit.before) &&
		(edit.after === undefined ||
			source.slice(start + text.length, start + text.length + edit.after.length) === edit.after);
	const occurrences = (edit: ProseEdit, text: string): number[] => {
		const found: number[] = [];
		for (let index = source.indexOf(text); index !== -1; index = source.indexOf(text, index + 1)) {
			if (anchoredAt(edit, text, index)) found.push(index);
		}
		return found;
	};
	for (const edit of edits) {
		if (anchoredAt(edit, edit.raw, edit.start)) {
			placed.push({ edit, start: edit.start, end: edit.end });
			outcomes.push({ id: edit.id, status: 'applied' });
			continue;
		}
		const elsewhere = occurrences(edit, edit.raw);
		if (elsewhere.length === 1) {
			placed.push({ edit, start: elsewhere[0], end: elsewhere[0] + edit.raw.length });
			outcomes.push({ id: edit.id, status: 'moved', from: edit.start, to: elsewhere[0] });
			continue;
		}
		const written = escapeFor(edit.kind, edit.proposed, edit.quote);
		const done = occurrences(edit, written);
		if (done.length > 0) {
			outcomes.push({ id: edit.id, status: 'already', at: done[0] });
			continue;
		}
		outcomes.push({
			id: edit.id,
			status: 'stale',
			reason:
				elsewhere.length > 1
					? 'the original text now appears more than once'
					: 'the original text, or the text around it, has changed since the list was made'
		});
	}
	placed.sort((a, b) => b.start - a.start);
	for (let index = 1; index < placed.length; index++) {
		if (placed[index].end > placed[index - 1].start) {
			throw new Error(`Edits ${placed[index].edit.id} and ${placed[index - 1].edit.id} overlap`);
		}
	}
	let result = source;
	for (const { edit, start, end } of placed) {
		result =
			result.slice(0, start) + escapeFor(edit.kind, edit.proposed, edit.quote) + result.slice(end);
	}
	return { source: result, outcomes };
}

/** The tags and `{expressions}` in a piece of source, in order, for checking an edit kept them. */
export function structureOf(kind: ProseKind, text: string): string[] {
	if (kind === 'markup') return text.match(/<\/?[A-Za-z][^>]*>|\{[^{}]*\}/g) ?? [];
	if (kind === 'template-source') return text.match(/\$\{[^}]*\}/g) ?? [];
	// Slots the page fills ({tail}, {scoutSkills}) in plain strings.
	return text.match(/\{[A-Za-z]+\}/g) ?? [];
}

/** Warnings for an edit that changed the code inside a piece of prose. */
export function structureWarnings(kind: ProseKind, before: string, after: string): string[] {
	const was = structureOf(kind, before);
	const now = structureOf(kind, after);
	const missing = was.filter((part) => !now.includes(part));
	const added = now.filter((part) => !was.includes(part));
	return [...missing.map((part) => `removed ${part}`), ...added.map((part) => `added ${part}`)];
}
