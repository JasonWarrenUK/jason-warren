import { getExperimentsOldestFirst } from '$lib/data/experiments.js';
import type { Experiment } from '$lib/data/experiments.js';

export function load(): { experiments: Experiment[] } {
	return { experiments: getExperimentsOldestFirst() };
}
