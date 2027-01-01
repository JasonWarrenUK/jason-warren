<script lang="ts">
	/** One prompt version: what it asked for, the toys it made and what came of them. */
	import ToyMark from './ToyMark.svelte';
	import type { Toy } from '$lib/data/toybox.js';
	import { VERDICTS, type VersionBand } from '$lib/gallery/toy-evolution.js';

	interface Props {
		band: VersionBand;
		/** Every toy, oldest first. */
		toys: Toy[];
	}

	let { band, toys }: Props = $props();

	const made = $derived(toys.slice(band.start, band.start + band.count));
	const width = $derived(made.length * 22);
</script>

<div class="prompt">
	<p>{band.changes}.</p>
	<svg
		viewBox="0 0 {width} 42"
		{width}
		height="42"
		role="img"
		aria-label={made
			.map(({ title, quality, iterations }) => `${title}: ${quality}, ${iterations}`)
			.join('. ')}
	>
		{#each made as toy, index (toy.slug)}
			<ToyMark quality={toy.quality} x={index * 22 + 11} y={10} />
			<ToyMark iterations={toy.iterations} x={index * 22 + 11} y={31} />
		{/each}
	</svg>
	{#if VERDICTS[band.version]}<p class="verdict">{VERDICTS[band.version]}</p>{/if}
</div>

<style>
	.prompt {
		display: grid;
		gap: var(--space-1);
		max-width: var(--measure-lead);
		padding-bottom: var(--space-4);
		line-height: 1.45;
	}

	p {
		margin: 0;
	}

	svg {
		max-width: 100%;
		height: auto;
	}

	.verdict {
		font-weight: 700;
	}
</style>
