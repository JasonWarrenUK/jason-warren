<script lang="ts">
	/**
	 * One toy on the evolution chart, as the sticker it wears. Shape says it as
	 * well as colour: disc, burst, wonky square or plain dot, with a strip of
	 * tape behind a Director's Cut. Drawn inside an <svg>, centred on x, y.
	 */
	import type { Toy } from '$lib/data/toybox.js';

	interface Props {
		toy: Pick<Toy, 'banger' | 'oneShot' | 'stinker' | 'reworked'>;
		x: number;
		y: number;
		size?: number;
	}

	let { toy, x, y, size = 1 }: Props = $props();

	const burst = Array.from({ length: 18 }, (_, index) => {
		const radius = index % 2 === 0 ? 8 : 5.2;
		const angle = (index / 18) * Math.PI * 2;
		return `${(Math.sin(angle) * radius).toFixed(2)},${(-Math.cos(angle) * radius).toFixed(2)}`;
	}).join(' ');
</script>

<g transform="translate({x} {y}) scale({size})" class="mark">
	{#if toy.reworked}
		<rect x="-8.5" y="-3.5" width="17" height="7" transform="rotate(-32)" class="mark__tape" />
	{/if}
	{#if toy.oneShot}
		<polygon points={burst} class="mark__sun" />
	{:else if toy.banger}
		<circle r="5.5" class="mark__sun" />
	{:else if toy.stinker}
		<rect
			x="-4.8"
			y="-4.8"
			width="9.6"
			height="9.6"
			rx="1.5"
			transform="rotate(14)"
			class="mark__bog"
		/>
	{:else}
		<circle r="3.4" class="mark__plain" class:mark__plain--taped={toy.reworked} />
	{/if}
</g>

<style>
	.mark > * {
		stroke: var(--gallery-on-sun);
		stroke-width: 1.5;
	}

	.mark__sun {
		fill: var(--gallery-sun);
	}

	.mark__bog {
		fill: var(--gallery-bog);
	}

	.mark__tape {
		fill: var(--gallery-tape);
		stroke-width: 1;
	}

	.mark .mark__plain {
		fill: var(--gallery-ink);
		stroke: none;
	}

	/* The tape is pale in both themes, so the dot on it stays dark. */
	.mark .mark__plain--taped {
		fill: var(--gallery-on-tape);
	}
</style>
