/**
 * prose-rule-map.ts: decides which copy rules (prose-rules.ts) apply to which
 * inventory entries, reading limits from the same schemas the tests read.
 *
 * Every mapping below names the test it mirrors. A test that checks prose and
 * is not mirrored here is listed in docs/prose-editor.md under "Not checked".
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ProseEntry } from './prose-lib.ts';
import type { Rule } from './prose-rules.ts';

export type RuledEntry = ProseEntry & { area: string; rules?: Rule[] };

const F = 'fail' as const;

interface Siblings {
	/** Entry id for a field of the same record, if that field was extracted. */
	field: (name: string) => string | undefined;
}

function groupBy(
	entries: RuledEntry[],
	key: (entry: RuledEntry) => string | null
): Map<string, RuledEntry[]> {
	const groups = new Map<string, RuledEntry[]>();
	for (const entry of entries) {
		const group = key(entry);
		if (group === null) continue;
		groups.set(group, [...(groups.get(group) ?? []), entry]);
	}
	return groups;
}

const siblingsOf = (group: RuledEntry[], field: (entry: RuledEntry) => string): Siblings => ({
	field: (name) => group.find((entry) => field(entry) === name)?.id
});

const add = (entry: RuledEntry, ...rules: Rule[]): void => {
	entry.rules = [...(entry.rules ?? []), ...rules];
};

/** jason-warren: toybox, experiments, games and the authored project overlays. */
export function ruleJasonWarren(root: string, entries: RuledEntry[]): void {
	const readJson = (path: string): Record<string, any> =>
		JSON.parse(readFileSync(join(root, path), 'utf8'));

	// toybox.test.ts
	const toySchema = readJson('src/lib/data/toybox.schema.json');
	const toyProps = (toySchema.$defs?.Toy ?? toySchema.properties?.toys?.items ?? toySchema.items)
		.properties;
	const toyRequired: string[] =
		(toySchema.$defs?.Toy ?? toySchema.properties?.toys?.items ?? toySchema.items).required ?? [];
	for (const entry of entries.filter(
		(candidate) => candidate.file === 'src/lib/data/toybox.json'
	)) {
		const field = entry.context.split('.').at(-1) ?? '';
		const test = 'toybox.test.ts';
		if (toyRequired.includes(field) || field === 'imageAlt')
			add(entry, { id: 'non-empty', level: F, test });
		if (field === 'strapline') {
			add(
				entry,
				{ id: 'max-chars', level: F, n: toyProps.strapline.maxLength, test },
				{ id: 'no-final-stop', level: F, test },
				{ id: 'no-em-dash', level: F, test }
			);
		}
		if (field === 'summary') {
			add(
				entry,
				{ id: 'max-chars', level: F, n: toyProps.summary.maxLength, test },
				{ id: 'no-em-dash', level: F, test }
			);
		}
		if (field === 'changes') {
			add(
				entry,
				{ id: 'non-empty', level: F, test },
				{
					id: 'max-chars',
					level: F,
					n: toySchema.$defs.Prompt.properties.changes.maxLength,
					test
				},
				{ id: 'no-em-dash', level: F, test }
			);
		}
	}

	// experiments.test.ts
	const experimentSchema = readJson('src/lib/data/experiments.schema.json').$defs.Experiment
		.properties;
	const experiments = groupBy(
		entries.filter((entry) => entry.file === 'src/lib/data/experiments.json'),
		(entry) => entry.context.split('.').at(-2) ?? null
	);
	for (const [slug, group] of experiments) {
		const siblings = siblingsOf(group, (entry) => entry.context.split('.').at(-1) ?? '');
		const proseIds = ['summary', 'arc', 'postscript']
			.map(siblings.field)
			.filter((id): id is string => !!id);
		for (const entry of group) {
			const field = entry.context.split('.').at(-1) ?? '';
			const test = 'experiments.test.ts';
			if (['title', 'strapline', 'summary', 'arc', 'imageAlt'].includes(field))
				add(entry, { id: 'non-empty', level: F, test });
			if (field === 'strapline') {
				add(
					entry,
					{ id: 'max-chars', level: F, n: experimentSchema.strapline.maxLength, test },
					{ id: 'no-final-stop', level: F, test },
					{ id: 'no-em-dash', level: F, test }
				);
				const title = siblings.field('title');
				if (title)
					add(entry, {
						id: 'differs-from',
						level: F,
						other: title,
						label: 'title',
						fold: 'case',
						test
					});
			}
			if (['summary', 'arc', 'postscript'].includes(field)) {
				add(
					entry,
					{ id: 'max-visible', level: F, n: experimentSchema[field].visibleMaxLength, test },
					{ id: 'no-em-dash', level: F, test },
					{ id: 'prose-links', level: F, self: slug, test },
					{ id: 'linked-mentions', level: F, self: slug, siblings: proseIds, test }
				);
			}
			if (field === 'title') {
				const strapline = siblings.field('strapline');
				if (strapline)
					add(entry, {
						id: 'differs-from',
						level: F,
						other: strapline,
						label: 'strapline',
						fold: 'case',
						test
					});
			}
		}
	}

	// games.test.ts ("every game has a line for its closed card"): plain-string straplines only.
	for (const entry of entries.filter((candidate) => candidate.file === 'src/lib/data/games.ts')) {
		const test = 'games.test.ts';
		if (entry.context === 'gameEntries.[].strapline') {
			add(
				entry,
				{ id: 'non-empty', level: F, test },
				{ id: 'max-chars', level: F, n: 80, test },
				{ id: 'no-em-dash', level: F, test }
			);
		}
		if (entry.context === 'gameEntries.[].pitch' || entry.context === 'gameEntries.[].imageAlt') {
			add(entry, { id: 'non-empty', level: F, test });
		}
	}

	// data.test.ts: every file in projects/ is an authored overlay.
	const overlays = groupBy(
		entries.filter((entry) => /^src\/lib\/data\/projects\//.test(entry.file)),
		(entry) => entry.file
	);
	for (const group of overlays.values()) {
		const fieldOf = (entry: RuledEntry): string => entry.context.split('.').slice(1).join('.');
		const siblings = siblingsOf(group, fieldOf);
		const tagline = siblings.field('tagline');
		const blurb = siblings.field('blurb');
		const description = siblings.field('description');
		const test = 'data.test.ts';
		for (const entry of group) {
			const field = fieldOf(entry);
			if (field === 'tagline') {
				add(entry, { id: 'no-em-dash', level: F, test });
				if (blurb)
					add(entry, {
						id: 'longer-than',
						level: F,
						other: blurb,
						label: 'blurb',
						trim: false,
						test
					});
			}
			if (field === 'blurb') {
				add(entry, { id: 'non-empty', level: F, test }, { id: 'no-em-dash', level: F, test });
				if (tagline) {
					add(
						entry,
						{ id: 'differs-from', level: F, other: tagline, label: 'tagline', fold: 'trim', test },
						{ id: 'shorter-than', level: F, other: tagline, label: 'tagline', trim: false, test }
					);
				}
				if (description)
					add(entry, {
						id: 'shorter-than',
						level: F,
						other: description,
						label: 'description',
						trim: true,
						test
					});
			}
			if (field === 'plainBlurb') add(entry, { id: 'non-empty', level: F, test });
			if (field === 'description') {
				add(
					entry,
					{ id: 'no-em-dash', level: F, test },
					{ id: 'not-contains', level: F, text: '[Placeholder]', test },
					{ id: 'min-words', level: F, n: 25, test }
				);
				if (blurb)
					add(entry, {
						id: 'longer-than',
						level: F,
						other: blurb,
						label: 'blurb',
						trim: true,
						test
					});
			}
			if (field === 'highlights.[]') add(entry, { id: 'no-em-dash', level: F, test });
			if (field === 'contribution.contributionNote')
				add(entry, { id: 'non-empty', level: F, test });
		}
	}
}

/** goblin-mode: mod copy (content.test.ts) and the metadata stage (metadata.test.ts). */
export function ruleGoblinMode(root: string, entries: RuledEntry[]): void {
	const fill = readFileSync(join(root, 'site/src/lib/content/fill.ts'), 'utf8');
	const countsBlock = fill.match(/const COUNTS[\s\S]*?\(\{([\s\S]*?)\}\);/)?.[1] ?? '';
	const names = [...countsBlock.matchAll(/^\s*(\w+):/gm)].map((match) => match[1]);
	const modNames = readFileSync(join(root, 'site/src/lib/mod-names.ts'), 'utf8');
	const oldNames: Record<string, string[]> = {};
	for (const match of modNames.matchAll(/^\s*(\w+): \[([^\]]+)\]/gm)) {
		oldNames[match[1]] = [...match[2].matchAll(/'([^']+)'/g)].map((name) => name[1]).slice(1);
	}

	for (const entry of entries) {
		const modCopy = entry.context.match(/^MOD_FILES\.(\w+)\.(situations|roster|howTo)\./);
		if (entry.file === 'site/src/lib/content/mod-files.ts' && modCopy) {
			const test = 'content.test.ts';
			add(
				entry,
				{ id: 'no-em-dash', level: F, test },
				{ id: 'known-placeholders', level: F, names, test }
			);
			if (oldNames[modCopy[1]]?.length)
				add(entry, { id: 'no-old-names', level: F, words: oldNames[modCopy[1]], test });
		}
		if (entry.file === 'site/src/lib/content/metadata.ts') {
			const test = 'metadata.test.ts';
			if (/\.files\.|\.output\.text$/.test(entry.context)) {
				add(entry, {
					id: 'frozen',
					level: 'style',
					why: 'this is a file or output shown on the stage, not prose: the metadata tests compare parts of it with the real specimen, so change it only if the specimen changed too',
					test
				});
			} else if (
				/^METADATA\.(intro|steps\.\[\]\.(prose\.\[\]|callouts\.\[\]\.html)|realThing\.(intro|callouts\.\[\]\.html)|exercise\.prompt\.\[\])$/.test(
					entry.context
				)
			) {
				add(entry, { id: 'known-placeholders', level: F, names, test });
			}
		}
		if (
			entry.file === 'site/src/lib/content/tutorial.ts' &&
			/\.files\.|\.removed\.|\.output\.text$|\.answer\.\[\]\.code$|\.callouts\.\[\]\.file$/.test(
				entry.context
			)
		) {
			add(entry, {
				id: 'frozen',
				level: 'style',
				why: 'this is a file on the tutorial stage, not prose: callouts point at its lines by number, so adding or removing a line can move them',
				test: 'tutorial.test.ts'
			});
		}
	}
}
