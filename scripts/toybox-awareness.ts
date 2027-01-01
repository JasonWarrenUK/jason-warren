/**
 * Keep src/lib/data/toybox-awareness.json in step with toybox.json.
 *
 *   bun run toybox:awareness
 *
 * Adds a record for any toy without one, working out from main's history which
 * toys were listed when its build started, and refreshes what each toy repeats
 * from the one before it. `bun run toybox:add` does this for every new toy; run
 * it by hand after retagging one.
 */

import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { applyLiveThemes, settleThemes } from '../src/lib/data/latent-themes.ts';
import { TOY_THEMES, type Toy } from '../src/lib/data/toybox.ts';
import { awarenessFor, repeatsOf, type Awareness } from '../src/lib/gallery/toy-awareness.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
const listPath = 'src/lib/data/toybox.json';
export const awarenessPath = `${root}src/lib/data/toybox-awareness.json`;

function git(...args: string[]): string {
	const { status, stdout, stderr } = spawnSync('git', args, {
		cwd: root,
		encoding: 'utf8',
		maxBuffer: 64 * 1024 * 1024
	});
	if (status !== 0) throw new Error(`git ${args[0]} failed: ${stderr.trim()}`);
	return stdout;
}

/** The slugs in toybox.json on main at a moment. */
export function listedOnMain(moment: Date): ReadonlySet<string> {
	const before = `--before=${moment.toISOString()}`;
	const commit = git('log', '-1', '--first-parent', '--format=%H', before, 'origin/main').trim();
	if (!commit) throw new Error(`origin/main has no history before ${moment.toISOString()}`);
	const { toys } = JSON.parse(git('show', `${commit}:${listPath}`)) as { toys: Toy[] };
	return new Set(toys.flatMap(({ slug, formerSlugs }) => [slug, ...(formerSlugs ?? [])]));
}

/** Every record, with missing ones added and repeats brought up to date. */
export function refreshed(
	toys: readonly Toy[],
	records: Readonly<Record<string, Awareness>>,
	listedAt: (moment: Date) => ReadonlySet<string>
): Record<string, Awareness> {
	const judged = toys.flatMap((toy, at) =>
		// v1 had no list to look anything up in.
		at > 0 && toy.prompt >= 2 ? [{ toy, before: toys[at - 1] }] : []
	);
	return Object.fromEntries(
		judged.map(({ toy, before }) => {
			const known = records[toy.slug];
			return [
				toy.slug,
				known ? { ...known, repeats: repeatsOf(toy, before) } : awarenessFor(toy, before, listedAt)
			];
		})
	);
}

export function updateAwareness(): void {
	const { toys } = JSON.parse(readFileSync(root + listPath, 'utf8')) as { toys: Toy[] };
	// By the themes the site shows, so a latent theme never counts as a repeat.
	const asShown = applyLiveThemes(toys, settleThemes(toys, TOY_THEMES).live);
	const file = JSON.parse(readFileSync(awarenessPath, 'utf8')) as {
		toys: Record<string, Awareness>;
	};
	const updated = { ...file, toys: refreshed(asShown, file.toys, listedOnMain) };
	writeFileSync(awarenessPath, `${JSON.stringify(updated, null, '\t')}\n`);
	const { status } = spawnSync('bunx', ['prettier', '--write', awarenessPath], {
		cwd: root,
		stdio: 'inherit'
	});
	if (status !== 0) throw new Error('prettier could not format toybox-awareness.json');
}

if (import.meta.main) updateAwareness();
