import { describe, it, expect } from 'vitest';
import { doorLines } from './entry-doors.js';
import { hubLinks } from './nav.js';

describe('entry door lines', () => {
	it('every hub door has a line', () => {
		for (const hub of hubLinks) expect(doorLines[hub.path], hub.path).toBeTruthy();
	});

	it('every line is three to five words, with no full stop', () => {
		for (const [path, line] of Object.entries(doorLines)) {
			const words = line.split(/\s+/).length;
			expect(words, path).toBeGreaterThanOrEqual(3);
			expect(words, path).toBeLessThanOrEqual(5);
			expect(line, path).not.toMatch(/\.$/);
		}
	});

	it('names no door that is not a hub', () => {
		const paths = new Set(hubLinks.map((hub) => hub.path));
		for (const path of Object.keys(doorLines)) expect(paths.has(path), path).toBe(true);
	});
});
