import { getToysInDisplayOrder } from '$lib/data/toybox.js';
import type { Toy } from '$lib/data/toybox.js';

export function load(): { toys: Toy[] } {
	return { toys: getToysInDisplayOrder() };
}
