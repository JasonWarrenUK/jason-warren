/**
 * Livery render check: in a real browser, in light and dark, does every card
 * on the site's card pages actually wear its destination's livery?
 *
 *   bun run build && bun run liveries:render
 *
 * For each `[data-livery]` card it checks that:
 * - its livery is the one liveryFor() gives its href (the rule itself);
 * - its paper, ink, display face and body face are the computed values of
 *   that livery's own tokens (so a card that forgets to read --livery-*,
 *   or a heading that keeps the site's ink, fails);
 * - its display and body faces actually loaded (so a missing font import
 *   fails instead of falling back to Georgia unnoticed).
 *
 * Together with check-livery-parity.ts (tokens = destination's source) this
 * means card = destination, for the roles both can see. Serves the built
 * site with `vite preview`, so run a build first. Set CHROMIUM_PATH to use a
 * Chromium other than Playwright's own.
 */

import { spawn } from 'node:child_process';
import { chromium, type Page } from 'playwright';
import { liveryFor } from '../src/lib/livery.ts';

/** Pages whose cards cross into other looks. Each must show at least one card. */
const cardPages = ['/', '/gallery'];
const port = 4179;
const origin = `http://localhost:${port}`;

interface CardReport {
	page: string;
	scheme: string;
	href: string;
	livery: string;
	expectedLivery: string | null;
	mismatches: string[];
}

async function waitForServer(url: string, timeoutMs: number): Promise<void> {
	const deadline = Date.now() + timeoutMs;
	while (Date.now() < deadline) {
		try {
			const response = await fetch(url);
			if (response.ok) return;
		} catch {
			// not up yet
		}
		await new Promise((resolve) => setTimeout(resolve, 250));
	}
	throw new Error(`Preview server did not answer at ${url}`);
}

/** Runs in the page: compares each card with its livery's own tokens. */
async function inspectCards(page: Page): Promise<Omit<CardReport, 'page' | 'scheme'>[]> {
	return page.evaluate(async () => {
		await document.fonts.ready;
		const firstFamily = (stack: string): string =>
			(stack.split(',')[0] ?? '').trim().replace(/^['"]|['"]$/g, '');
		const loadedFamilies = new Set(
			[...document.fonts]
				.filter((face) => face.status === 'loaded')
				.map((face) => face.family.replace(/^['"]|['"]$/g, ''))
		);

		/** Computed values of a livery's own tokens, read off a probe at the root. */
		const tokenValues = (livery: string): Record<string, string> => {
			const probe = document.createElement('span');
			probe.style.cssText = [
				`background-color: var(--${livery}-paper)`,
				`color: var(--${livery}-ink)`,
				`font-family: var(--${livery}-font-display)`,
				`position: absolute`,
				`visibility: hidden`
			].join(';');
			const bodyProbe = document.createElement('span');
			bodyProbe.style.cssText = `font-family: var(--${livery}-font-body); position: absolute; visibility: hidden`;
			document.body.append(probe, bodyProbe);
			const style = getComputedStyle(probe);
			const values = {
				paper: style.backgroundColor,
				ink: style.color,
				display: style.fontFamily,
				body: getComputedStyle(bodyProbe).fontFamily
			};
			probe.remove();
			bodyProbe.remove();
			return values;
		};

		return [...document.querySelectorAll<HTMLAnchorElement>('a[data-livery]')].map((card) => {
			const livery = card.dataset.livery ?? '';
			const expected = tokenValues(livery);
			const label = card.querySelector('h1, h2, h3, h4');
			const cardStyle = getComputedStyle(card);
			const mismatches: string[] = [];
			const compare = (what: string, actual: string | undefined, wanted: string): void => {
				if (actual !== wanted) mismatches.push(`${what}: ${actual ?? '(none)'} ≠ ${wanted}`);
			};
			compare('paper', cardStyle.backgroundColor, expected.paper);
			compare('ink', cardStyle.color, expected.ink);
			compare('body face', cardStyle.fontFamily, expected.body);
			if (!label) mismatches.push('no heading to carry the display face');
			else {
				const labelStyle = getComputedStyle(label);
				compare('heading ink', labelStyle.color, expected.ink);
				compare('display face', labelStyle.fontFamily, expected.display);
			}
			for (const [role, stack] of [
				['display', expected.display],
				['body', expected.body]
			]) {
				const family = firstFamily(stack);
				if (!loadedFamilies.has(family)) mismatches.push(`${role} face ${family} never loaded`);
			}
			return {
				href: new URL(card.href).pathname,
				livery,
				expectedLivery: null,
				mismatches
			};
		});
	});
}

const server = spawn('bunx', ['vite', 'preview', '--port', String(port), '--strictPort'], {
	stdio: ['ignore', 'ignore', 'inherit']
});

let failures = 0;
try {
	await waitForServer(origin, 30_000);
	const browser = await chromium.launch(
		process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}
	);
	for (const scheme of ['light', 'dark'] as const) {
		const context = await browser.newContext({ colorScheme: scheme });
		for (const path of cardPages) {
			const page = await context.newPage();
			await page.goto(origin + path, { waitUntil: 'networkidle' });
			const cards = await inspectCards(page);
			if (cards.length === 0) {
				console.error(`✗ ${path} (${scheme}): no [data-livery] cards found`);
				failures++;
			}
			for (const card of cards) {
				const expectedLivery = liveryFor(card.href);
				if (expectedLivery !== card.livery) {
					card.mismatches.unshift(`wears ${card.livery}, but its destination is ${expectedLivery}`);
				}
				const mark = card.mismatches.length === 0 ? '✓' : '✗';
				console.log(`${mark} ${path} (${scheme}) → ${card.href} as ${card.livery}`);
				for (const mismatch of card.mismatches) console.error(`    ${mismatch}`);
				if (card.mismatches.length > 0) failures++;
			}
			await page.close();
		}
		await context.close();
	}
	await browser.close();
} finally {
	server.kill();
}

if (failures > 0) {
	console.error(`\n${failures} card check(s) failed`);
	process.exit(1);
}
