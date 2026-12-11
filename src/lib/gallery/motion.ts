/**
 * Slide duration for gallery cards, in milliseconds, read off the --dur-base
 * token so it follows the scale and drops to 0 under reduced motion
 * (--motion-scale does that). Registered <time> properties serialise in
 * seconds ("0.24s"), so the unit is converted explicitly; see
 * ExpandableCard.svelte for the full story of why this needs @property.
 */
export function slideDuration(): number {
	if (typeof window === 'undefined') return 0;
	const raw = getComputedStyle(document.documentElement).getPropertyValue('--dur-base').trim();
	const value = parseFloat(raw) || 0;
	return raw.endsWith('ms') ? value : value * 1000;
}
