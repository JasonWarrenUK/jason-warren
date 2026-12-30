import { describe, it, expect } from 'vitest';
import { formatDayMonth, formatDayMonthYear, formatMonthYear } from './format-date.js';

describe('formatMonthYear', () => {
	it('formats a mid-year date', () => {
		expect(formatMonthYear('2020-06-15')).toBe('June 2020');
	});

	it('handles the year boundaries', () => {
		expect(formatMonthYear('2024-01-01')).toBe('January 2024');
		expect(formatMonthYear('2024-12-31')).toBe('December 2024');
	});

	it('throws on malformed input', () => {
		expect(() => formatMonthYear('2024-13-01')).toThrow(/invalid ISO date/);
		expect(() => formatMonthYear('2024-00-01')).toThrow(/invalid ISO date/);
		expect(() => formatMonthYear('June 2024')).toThrow(/invalid ISO date/);
		expect(() => formatMonthYear('')).toThrow(/invalid ISO date/);
	});
});

describe('formatDayMonthYear', () => {
	it('drops the leading zero on the day', () => {
		expect(formatDayMonthYear('2026-12-09')).toBe('9 December 2026');
		expect(formatDayMonthYear('2026-01-31')).toBe('31 January 2026');
	});

	it('throws on malformed input', () => {
		expect(() => formatDayMonthYear('2026-12-00')).toThrow(/invalid ISO date/);
		expect(() => formatDayMonthYear('2026-12-32')).toThrow(/invalid ISO date/);
		expect(() => formatDayMonthYear('2026-13-01')).toThrow(/invalid ISO date/);
		expect(() => formatDayMonthYear('9 December 2026')).toThrow(/invalid ISO date/);
	});
});

describe('formatDayMonth', () => {
	it('gives the day and a three-letter month', () => {
		expect(formatDayMonth('2026-12-09')).toBe('9 Dec');
		expect(formatDayMonth('2027-05-31')).toBe('31 May');
	});

	it('throws on malformed input', () => {
		expect(() => formatDayMonth('2026-13-01')).toThrow(/invalid ISO date/);
	});
});
