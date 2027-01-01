import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import toyboxSchema from '../src/lib/data/toybox.schema.json';
import {
	normaliseEntry,
	pngSize,
	publishTimeFromVersion,
	steerFromPage,
	utcTimestamp
} from './toybox-add.ts';

describe('steerFromPage', () => {
	const picks = { genres: ['Cat & Mouse'], when: ['1650 to 1760'] };

	it('reads the picks however the tag was quoted or escaped', () => {
		const json = JSON.stringify(picks);
		const escaped = json.replaceAll('&', '&amp;').replaceAll('"', '&quot;');
		for (const tag of [
			`<meta name="toybox:steered" content='${json}'>`,
			`<meta name="toybox:steered" content="${escaped}" />`,
			`<meta content='${json}' name='toybox:steered'>`,
			`<meta\n\tname = "toybox:steered"\n\tcontent = '${json}'\n>`,
			`<meta name=toybox:steered content='${json}'>`
		]) {
			expect(steerFromPage(`<head><title>Grue</title>${tag}</head>`)).toEqual(picks);
		}
	});

	it('keeps a long idea exactly as it was typed', () => {
		const brief = 'How the Sith’s "rules" change:\nTraya & Sidious > <others>, it\'s odd';
		const json = JSON.stringify({ brief, themes: ['law'] })
			.replaceAll('&', '&amp;')
			.replaceAll("'", '&#39;')
			.replaceAll('<', '\\u003c')
			.replaceAll('>', '\\u003e');
		expect(steerFromPage(`<meta name="toybox:steered" content='${json}'>`)).toEqual({
			brief,
			themes: ['Law']
		});
	});

	it('finds nothing on a toy the job chose freely', () => {
		expect(steerFromPage('<meta name="claude:search" content="A game">')).toBeUndefined();
	});

	it('refuses a tag it cannot read rather than passing the toy as free', () => {
		expect(() => steerFromPage('<meta name="toybox:steered" content="Law">')).toThrow();
	});
});

describe('normaliseEntry', () => {
	it("trims the artifact's Toybox prefix from the title", () => {
		expect(normaliseEntry({ title: 'Toybox · Grue' }, '2026-12-12').title).toBe('Grue');
	});

	it('defaults a missing date to the moment given and keeps a given one', () => {
		expect(normaliseEntry({}, '2026-12-12T03:41:07Z').date).toBe('2026-12-12T03:41:07Z');
		expect(normaliseEntry({ date: '2026-12-11' }, '2026-12-12T03:41:07Z').date).toBe('2026-12-11');
	});

	it('fills in the prompt version live at the date and keeps a given one', () => {
		expect(normaliseEntry({}, '2026-12-10T03:41:07Z').prompt).toBe(1);
		expect(normaliseEntry({ date: '2026-12-22T03:51:41Z' }, '2026-12-27').prompt).toBe(6);
		expect(normaliseEntry({ prompt: 5 }, '2026-12-22T03:51:41Z').prompt).toBe(5);
	});
});

describe('stickers on a new toy', () => {
	it('start at the middle verdict and One Shot, for Jason to change', () => {
		expect(normaliseEntry({}, '2027-01-02')).toMatchObject({
			quality: 'Not Bad For Slop',
			iterations: 'One Shot'
		});
	});
});

describe('publish times', () => {
	it('stores timestamps to the second, in UTC', () => {
		expect(utcTimestamp(new Date('2026-12-12T03:41:07.912Z'))).toBe('2026-12-12T03:41:07Z');
	});

	it("reads the epoch seconds at the front of an artifact's version id", () => {
		expect(publishTimeFromVersion('1797076284-7fcd')).toBe('2026-12-12T11:51:24Z');
	});

	it('refuses anything not shaped like a version id', () => {
		expect(publishTimeFromVersion('7fcd')).toBeNull();
		expect(publishTimeFromVersion('2026-12-12')).toBeNull();
	});
});

describe('pngSize', () => {
	it('reads width and height from the IHDR chunk', () => {
		const bytes = new Uint8Array(24);
		bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
		const view = new DataView(bytes.buffer);
		view.setUint32(16, 1280);
		view.setUint32(20, 800);
		expect(pngSize(bytes)).toEqual({ width: 1280, height: 800 });
	});

	it('refuses anything that is not a PNG', () => {
		expect(pngSize(new Uint8Array(24))).toBeNull();
	});
});

describe('normaliseEntry key order', () => {
	it('stores keys in the order the schema lists them', () => {
		const entry = normaliseEntry(
			{
				imageAlt: 'a',
				when: ['w'],
				latentThemes: ['v'],
				themes: ['x', 'y'],
				genres: ['z'],
				summary: 's',
				steered: { themes: ['Law'] },
				strapline: 'l',
				url: 'u',
				title: 't',
				formerSlugs: ['y'],
				slug: 'z'
			},
			'2026-12-12'
		);
		const schemaOrder = Object.keys(toyboxSchema.$defs.Toy.properties);
		expect(Object.keys(entry)).toEqual(schemaOrder);
	});

	it('puts keys the schema does not know at the end, for the tests to reject', () => {
		const entry = normaliseEntry({ tags: ['x'], slug: 'z' }, '2026-12-12');
		expect(Object.keys(entry)).toEqual(['slug', 'date', 'prompt', 'quality', 'iterations', 'tags']);
	});
});

describe('the command', () => {
	// Vitest runs this file under Vite, so only a real Bun process shows whether
	// the script's imports load outside it.
	it('starts under Bun and asks for an entry', () => {
		const script = fileURLToPath(new URL('./toybox-add.ts', import.meta.url));
		const { status, stderr } = spawnSync('bun', [script], { encoding: 'utf8' });
		expect(stderr).toContain('toybox:add: usage:');
		expect(status).toBe(1);
	});
});
