/**
 * Add one toy to the toybox: append its entry to src/lib/data/toybox.json and,
 * if there is one, turn its title-screen screenshot into the card's WebP.
 *
 *   bun run toybox:add --entry toy.json [--shot shot.png] [--page index.html]
 *     [--artifact-version 1797076284-7fcd]
 *
 * Written for the nightly toybox job, which builds a toy, publishes it as a
 * claude.ai artifact and then opens a PR with this script's output. The rules
 * an entry must meet are owned by toybox.test.ts (which mirrors
 * toybox.schema.json); this script runs that suite after writing and puts both
 * files back if it fails, so a bad entry never reaches a commit.
 *
 * The entry file holds the fields of one Toy (see src/lib/data/toybox.ts). Three
 * conveniences: a title still wearing the artifact's "Toybox · " prefix is
 * trimmed, and a missing date or prompt version is filled in. The date wanted is the toy's
 * first publish time, which claude.ai only exposes as the leading epoch
 * seconds of the artifact's version id; pass that id as --artifact-version
 * (get_artifact's `version`) straight after publishing and the date becomes
 * that moment. Without either, the date is now, to the second, in UTC.
 *
 * The version of the nightly job's prompt is filled in too: the newest one in
 * toybox.json's `prompts` that was live at that date. Log a changed prompt
 * there before adding the first toy built from it, or give `prompt` in the
 * entry where the date misleads (a toy finished just after an edit).
 *
 * What the build could look up about the toy before it, and what it repeated, go
 * in toybox-awareness.json (see toybox-awareness.ts). That reads main's history,
 * so the clone needs a couple of weeks of origin/main.
 *
 * Its stickers are filled in as well, at the middle verdict and One Shot, until
 * Jason judges the toy by editing toybox.json.
 *
 * Pass the toy's saved HTML as --page and its `toybox:steered` meta tag, if it
 * has one, becomes `steered`. The steerable prompt asks for that tag when Jason
 * describes an idea or picks the genres, themes or periods himself; most toys
 * have none. A value he
 * typed that deserves a place on a list goes into toybox.schema.json first, so
 * the pick and the toy's own tag are both spelled as the list has it.
 *
 * A theme that fits but would only repeat another theme's toys goes in the
 * entry's `latentThemes`. The site shows it by itself once it stands apart.
 *
 * The shot must be a 1280x800 PNG of the toy's title screen (Jason's call,
 * 12 Dec 2026, now that every toy opens on one). It is re-encoded to WebP in
 * Chromium, so no image library is needed. Set CHROMIUM_PATH to use a
 * Chromium other than Playwright's own.
 */

import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import toyboxSchema from '../src/lib/data/toybox.schema.json';
import { settleThemes } from '../src/lib/data/latent-themes.ts';
import {
	TOY_IMAGE_HEIGHT,
	TOY_IMAGE_WIDTH,
	TOY_THEMES,
	UNJUDGED,
	promptVersionAt,
	toyImagePath,
	spellPicks,
	unlistedPicks,
	type Toy,
	type ToySteer
} from '../src/lib/data/toybox.ts';
import { awarenessPath, updateAwareness } from './toybox-awareness.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
const manifestPath = `${root}src/lib/data/toybox.json`;
const titlePrefix = /^Toybox\s*·\s*/;
const schemaKeys = Object.keys(toyboxSchema.$defs.Toy.properties);

interface Manifest {
	toys: Toy[];
	[key: string]: unknown;
}

function fail(message: string): never {
	console.error(`toybox:add: ${message}`);
	process.exit(1);
}

/** Width and height from a PNG's IHDR chunk, or null if the file is not a PNG. */
export function pngSize(bytes: Uint8Array): { width: number; height: number } | null {
	const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
	if (bytes.length < 24 || signature.some((byte, i) => bytes[i] !== byte)) return null;
	const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
	return { width: view.getUint32(16), height: view.getUint32(20) };
}

/** A UTC timestamp to the second, the form toybox.json stores: 2026-12-12T03:41:07Z. */
export function utcTimestamp(moment: Date): string {
	return `${moment.toISOString().slice(0, 19)}Z`;
}

/**
 * The publish time a claude.ai artifact version id records: its digits before
 * the hyphen are epoch seconds ("1797076284-7fcd" is 2026-12-12T11:51:24Z).
 * Null for anything not shaped like a version id.
 */
export function publishTimeFromVersion(version: string): string | null {
	const match = /^(\d{10})-[0-9a-f]+$/.exec(version);
	return match ? utcTimestamp(new Date(Number(match[1]) * 1000)) : null;
}

/**
 * Jason's picks from a page's `toybox:steered` meta tag, or undefined when it has
 * none. The content is JSON, and its quotes may have been escaped on the way in.
 * Throws on a tag it can't read, so a steered toy never passes as a free one.
 */
export function steerFromPage(html: string): ToySteer | undefined {
	const tag = /<meta\b[^>]*\bname\s*=\s*["']?toybox:steered\b[^>]*>/i.exec(html)?.[0];
	if (!tag) return undefined;
	const content = /\bcontent\s*=\s*(?:'([^']*)'|"([^"]*)")/i.exec(tag);
	const json = (content?.[1] ?? content?.[2] ?? '')
		.replace(/&quot;|&#34;/g, '"')
		.replace(/&#39;|&apos;/g, "'")
		.replace(/&amp;/g, '&');
	return spellPicks(JSON.parse(json) as ToySteer);
}

/** The entry as it should be stored: prefix trimmed, date, prompt version and stickers defaulted. */
export function normaliseEntry(raw: Record<string, unknown>, now: string): Toy {
	const given: Record<string, unknown> = { ...UNJUDGED, ...raw };
	if (typeof given.title === 'string') given.title = given.title.replace(titlePrefix, '').trim();
	if (given.date === undefined) given.date = now;
	if (given.prompt === undefined) given.prompt = promptVersionAt(String(given.date));
	// Keys in the schema's order, so the diff reads like a hand edit and a
	// change to the schema's fields needs no change here. Keys the schema does
	// not know follow, and the schema test rejects them.
	const entry: Record<string, unknown> = {};
	for (const key of [...schemaKeys, ...Object.keys(given)]) {
		if (given[key] !== undefined && !(key in entry)) entry[key] = given[key];
	}
	return entry as unknown as Toy;
}

async function pngToWebp(png: Uint8Array): Promise<Buffer> {
	const browser = await chromium.launch(
		process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}
	);
	try {
		const page = await browser.newPage();
		const dataUrl = await page.evaluate(
			async ({ base64, width, height }) => {
				const image = new Image();
				image.src = `data:image/png;base64,${base64}`;
				await image.decode();
				const canvas = document.createElement('canvas');
				canvas.width = width;
				canvas.height = height;
				canvas.getContext('2d')!.drawImage(image, 0, 0, width, height);
				return canvas.toDataURL('image/webp', 0.86);
			},
			{
				base64: Buffer.from(png).toString('base64'),
				width: TOY_IMAGE_WIDTH,
				height: TOY_IMAGE_HEIGHT
			}
		);
		if (!dataUrl.startsWith('data:image/webp')) fail('Chromium could not encode WebP');
		return Buffer.from(dataUrl.split(',')[1], 'base64');
	} finally {
		await browser.close();
	}
}

async function main(): Promise<void> {
	const { values } = parseArgs({
		options: {
			entry: { type: 'string' },
			shot: { type: 'string' },
			page: { type: 'string' },
			'artifact-version': { type: 'string' }
		}
	});
	if (!values.entry) {
		fail(
			'usage: bun run toybox:add --entry toy.json [--shot shot.png] [--page index.html] [--artifact-version <version id>]'
		);
	}

	const raw = JSON.parse(readFileSync(values.entry, 'utf8')) as Record<string, unknown>;
	const version = values['artifact-version'];
	let now = utcTimestamp(new Date());
	if (version !== undefined) {
		if (raw.date !== undefined) fail('give the date or --artifact-version, not both');
		const published = publishTimeFromVersion(version);
		if (!published) fail(`${version} is not an artifact version id (like 1797076284-7fcd)`);
		now = published;
	}
	for (const field of ['quality', 'iterations']) {
		if (raw[field] !== undefined) {
			fail(`${field} is for Jason to judge by hand once the toy is in, never on the way in`);
		}
	}
	if (values.page) {
		try {
			raw.steered = steerFromPage(readFileSync(values.page, 'utf8')) ?? raw.steered;
		} catch (error) {
			fail(`could not read the toybox:steered tag in ${values.page}: ${String(error)}`);
		}
	}
	const entry = normaliseEntry(raw, now);
	if (typeof entry.slug !== 'string') fail('the entry needs a slug');
	if (!entry.strapline) {
		fail(
			'the entry needs a strapline: what you do in the toy, at most 60 characters, no full stop (see toybox.schema.json)'
		);
	}

	if (values.shot && entry.imageAlt === undefined) fail('a screenshot needs imageAlt');
	if (!values.shot && entry.imageAlt !== undefined) fail('imageAlt needs a screenshot (--shot)');

	const manifestBefore = readFileSync(manifestPath, 'utf8');
	const awarenessBefore = readFileSync(awarenessPath, 'utf8');
	const manifest = JSON.parse(manifestBefore) as Manifest;
	if (manifest.toys.some((toy) => toy.slug === entry.slug)) fail(`${entry.slug} is already in`);

	const imagePath = `${root}static${toyImagePath(entry.slug)}`;
	if (existsSync(imagePath)) fail(`${imagePath} already exists`);

	let webp: Buffer | undefined;
	if (values.shot) {
		const png = new Uint8Array(readFileSync(values.shot));
		const size = pngSize(png);
		if (!size) fail(`${values.shot} is not a PNG`);
		if (size.width !== TOY_IMAGE_WIDTH || size.height !== TOY_IMAGE_HEIGHT) {
			fail(
				`the shot is ${size.width}x${size.height}; take it at a ${TOY_IMAGE_WIDTH}x${TOY_IMAGE_HEIGHT} viewport`
			);
		}
		webp = await pngToWebp(png);
	}

	manifest.toys.push(entry);
	writeFileSync(manifestPath, `${JSON.stringify(manifest, null, '\t')}\n`);
	if (webp) writeFileSync(imagePath, webp);

	const restore = (): void => {
		writeFileSync(manifestPath, manifestBefore);
		writeFileSync(awarenessPath, awarenessBefore);
		if (webp) rmSync(imagePath, { force: true });
	};

	const run = (command: string[]): boolean =>
		spawnSync(command[0], command.slice(1), { cwd: root, stdio: 'inherit' }).status === 0;

	if (!run(['bunx', 'prettier', '--write', manifestPath])) {
		restore();
		fail('prettier could not format toybox.json');
	}
	if (!run(['bunx', 'vitest', 'run', 'src/lib/data/toybox.test.ts'])) {
		restore();
		fail('the toybox tests failed, so nothing was changed; fix the entry and run again');
	}

	try {
		updateAwareness();
	} catch (error) {
		restore();
		fail(
			`could not record what this build could look up (${error instanceof Error ? error.message : error}); fetch origin/main with its history and run again`
		);
	}

	console.log(
		`toybox:add: added ${entry.slug}${webp ? ' with its screenshot' : ''}, built from prompt v${entry.prompt}${entry.steered ? ', steered' : ''}`
	);
	for (const [row, picks] of Object.entries(unlistedPicks(entry))) {
		console.log(`toybox:add: picks not on the ${row} list: ${picks.join('; ')}`);
	}
	for (const { theme, blockedBy } of settleThemes(manifest.toys, TOY_THEMES).latent) {
		if (!entry.latentThemes?.includes(theme)) continue;
		console.log(`toybox:add: ${theme} stays latent, too close to ${blockedBy.join(' and ')}`);
	}
}

if (import.meta.main) await main();
