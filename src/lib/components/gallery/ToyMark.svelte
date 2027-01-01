<script lang="ts">
	/**
	 * One toy on the evolution chart, as the sticker it wears. Shape says it as
	 * well as colour: disc, burst, wonky square or small oblong label, with a strip
	 * of tape behind a Director's Cut. Drawn inside an <svg>, centred on x, y.
	 */
	import type { Toy } from '$lib/data/toybox.js';

	interface Props {
		toy: Pick<Toy, 'banger' | 'oneShot' | 'stinker' | 'reworked'>;
		x: number;
		y: number;
		size?: number;
		/** Leave the verdict off, to show the tape by itself. */
		tapeOnly?: boolean;
	}

	let { toy, x, y, size = 1, tapeOnly = false }: Props = $props();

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
	{#if tapeOnly}
		<!-- The tape is the whole mark. -->
	{:else if toy.oneShot}
		<polygon points={burst} class="mark__siren" />
	{:else if toy.banger}
		<circle r="5.5" class="mark__blaze" />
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
		<rect x="-5.5" y="-3.2" width="11" height="6.4" rx="1" class="mark__sun" />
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

	.mark__blaze {
		fill: var(--gallery-blaze);
	}

	.mark__siren {
		fill: var(--gallery-siren);
	}

	.mark__bog {
		fill: var(--gallery-bog);
	}

	.mark__tape {
		fill: var(--gallery-tape);
		stroke-width: 1;
	}
</style>
