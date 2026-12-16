/**
 * Draws the raster favicons from static/favicon.svg, the one source.
 *
 *   bun run favicon:build [dir ...]
 *
 * Writes favicon.ico (16, 32 and 48px) and apple-touch-icon.png (180px) next
 * to the SVG, then copies all three files into each extra directory given, so
 * Goblin Mode and explainers can carry the same set:
 *
 *   bun run favicon:build ../goblin-mode/site/static ../explainers/static
 *
 * corridor:contract checks those copies stay byte-identical to these.
 *
 * Rasters cannot read the browser's colour scheme, so they wear the light
 * look; the yellow carries the sticker on a dark tab bar without help. The
 * touch icon shows the SVG's .ground and shrinks the sticker onto it,
 * because iOS cuts its own corners and would clip the shadow.
 */

import { copyFile, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium, type Browser } from 'playwright';

const staticDir = join(import.meta.dirname, '..', 'static');
const svg = await readFile(join(staticDir, 'favicon.svg'), 'utf8');

async function rasterise(
	browser: Browser,
	size: number,
	overrides: string
): Promise<Buffer<ArrayBuffer>> {
	const page = await browser.newPage({
		viewport: { width: size, height: size },
		deviceScaleFactor: 1,
		colorScheme: 'light'
	});
	// Inline, so page CSS can reach into the SVG (an <img> would wall it off).
	const sized = svg.replace('<svg ', `<svg width="${size}" height="${size}" `);
	await page.setContent(
		`<style>html,body{margin:0;background:transparent}svg{display:block}${overrides}</style>${sized}`
	);
	const png = await page.screenshot({ omitBackground: true });
	await page.close();
	return png;
}

/** An ICO is a directory of images; modern ones may hold PNGs whole. */
function ico(images: { size: number; png: Buffer }[]): Buffer {
	const header = Buffer.alloc(6);
	header.writeUInt16LE(0, 0); // reserved
	header.writeUInt16LE(1, 2); // type: icon
	header.writeUInt16LE(images.length, 4);

	const entries: Buffer[] = [];
	let offset = 6 + 16 * images.length;
	for (const { size, png } of images) {
		const entry = Buffer.alloc(16);
		entry.writeUInt8(size >= 256 ? 0 : size, 0); // width (0 means 256)
		entry.writeUInt8(size >= 256 ? 0 : size, 1); // height
		entry.writeUInt8(0, 2); // palette size: none
		entry.writeUInt8(0, 3); // reserved
		entry.writeUInt16LE(1, 4); // colour planes
		entry.writeUInt16LE(32, 6); // bits per pixel
		entry.writeUInt32LE(png.length, 8);
		entry.writeUInt32LE(offset, 12);
		entries.push(entry);
		offset += png.length;
	}
	return Buffer.concat([header, ...entries, ...images.map((image) => image.png)]);
}

const browser = await chromium.launch(
	process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}
);
try {
	const tabSizes = [16, 32, 48];
	const tabImages = [];
	for (const size of tabSizes) {
		tabImages.push({ size, png: await rasterise(browser, size, '') });
	}
	await writeFile(join(staticDir, 'favicon.ico'), ico(tabImages));
	await writeFile(
		join(staticDir, 'apple-touch-icon.png'),
		await rasterise(
			browser,
			180,
			'svg .ground{display:inline} svg .sticker{transform:translate(4px,4px) scale(0.75)}'
		)
	);
} finally {
	await browser.close();
}

const files = ['favicon.svg', 'favicon.ico', 'apple-touch-icon.png'];
for (const dir of process.argv.slice(2)) {
	for (const file of files) await copyFile(join(staticDir, file), join(dir, file));
	console.log(`copied ${files.join(', ')} to ${dir}`);
}
console.log(`wrote ${files.slice(1).join(', ')} from favicon.svg`);
