/**
 * Repeatable randomness for the gallery's hand-stuck bits: one FNV-1a hash of
 * the seed, read a byte at a time as a number from 0 to 1. The same card gets
 * the same sloppiness on every build, so hydration matches the server.
 */
export function seededPick(seed: string): (shift: number) => number {
	let hash = 2166136261;
	for (let index = 0; index < seed.length; index++) {
		hash ^= seed.charCodeAt(index);
		hash = Math.imul(hash, 16777619);
	}
	return (shift) => ((hash >>> shift) & 0xff) / 255;
}
