import { describe, it, expect } from 'vitest';
import { straplineText } from './strapline.js';

describe('straplineText', () => {
	it('passes plain lines through', () => {
		expect(straplineText('A plain line')).toBe('A plain line');
	});

	it('reads a correction as its insertion', () => {
		expect(
			straplineText(['Viking ', { struck: 'Battle', inserted: 'insult poetry' }, ' Simulator'])
		).toBe('Viking insult poetry Simulator');
	});
});
