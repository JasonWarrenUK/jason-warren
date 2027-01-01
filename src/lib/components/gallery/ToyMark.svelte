<script lang="ts">
	/**
	 * One toy on the evolution charts, as its sticker or as how worn its card is.
	 * Shape says it as well as colour, in miniature: the burst, seal, price label,
	 * dripping splat and lump from QualitySticker, or a card that is wrapped, torn
	 * open, creased or taped back together. Drawn inside an <svg>, centred on x, y.
	 */
	import type { ToyIterations, ToyQuality } from '$lib/data/toybox.js';

	interface Props {
		x: number;
		y: number;
		quality?: ToyQuality;
		/** Draws the card instead, when there is no sticker to draw. */
		iterations?: ToyIterations;
	}

	let { x, y, quality, iterations }: Props = $props();

	const burst = Array.from({ length: 18 }, (_, index) => {
		const radius = index % 2 === 0 ? 8.2 : 5.6;
		const angle = (index / 18) * Math.PI * 2;
		return `${(Math.sin(angle) * radius).toFixed(2)},${(-Math.cos(angle) * radius).toFixed(2)}`;
	}).join(' ');
</script>

<g transform="translate({x} {y})" class="mark">
	{#if quality === 'Certified Banger'}
		<polygon points={burst} class="sky" />
	{:else if quality === 'Respectable'}
		<circle r="6.2" class="leaf" />
		<circle r="3.6" class="stitching" />
	{:else if quality === 'Not Bad For Slop'}
		<rect x="-7" y="-4.2" width="14" height="8.4" rx="1" class="sun" />
	{:else if quality === 'Damp Squib'}
		<path
			d="M0-7c4 0 6.5 2.5 6.5 6 0 2-.8 3-1.2 4.5-.3 1.2-1.8 1.2-2.1 0C2.8 5 2 7.5.5 7.5S-1.5 5-2 4.5C-3.5 5-6.5 3-6.5-1-6.5-4.5-4-7 0-7Z"
			class="blaze"
		/>
	{:else if quality === 'Proper Stinker'}
		<rect x="-5" y="-5" width="10" height="10" rx="1.5" transform="rotate(14)" class="siren" />
	{:else if iterations === 'One Shot'}
		<rect x="-7.5" y="-8.5" width="15" height="17" rx="2" class="wrap" />
		<rect x="-4.5" y="-5.5" width="9" height="11" class="card" />
	{:else if iterations === 'Minor Tweaks'}
		<path d="M-7.5 8.5v-9l3-2 2 3 3-3 2.5 3 4.5-2v10Z" class="wrap" />
		<rect x="-4.5" y="-7.5" width="9" height="13" class="card" />
	{:else if iterations === 'Moderate Meddling'}
		<rect x="-5.5" y="-7.5" width="11" height="15" rx="1" class="card" />
		<path d="M-5.5-2 0 0 5.5-4M0 0-2 7.5" class="crease" />
	{:else if iterations === "Director's Cut"}
		<path d="M-5.5-7.5h8l-1 3 4-1v13l-3-1.5-2 1.5-3-2-3 2Z" class="card" />
		<rect x="-9" y="-2.5" width="18" height="5" transform="rotate(-32)" class="tape" />
	{/if}
</g>

<style>
	.mark > * {
		stroke: var(--gallery-on-sun);
		stroke-width: 1.5;
		stroke-linejoin: round;
	}

	.sky {
		fill: var(--gallery-sky);
	}

	.leaf {
		fill: var(--gallery-leaf);
	}

	.mark > .stitching {
		fill: none;
		stroke: var(--gallery-on-leaf);
		stroke-width: 1;
		stroke-dasharray: 2 1.5;
	}

	.sun {
		fill: var(--gallery-sun);
	}

	.blaze {
		fill: var(--gallery-blaze);
	}

	.siren {
		fill: var(--gallery-siren);
	}

	.card {
		fill: var(--gallery-print);
	}

	.wrap {
		fill: color-mix(in oklab, var(--gallery-sky) 45%, var(--gallery-print));
	}

	.mark > .crease {
		fill: none;
		stroke-width: 1.2;
	}

	.tape {
		fill: var(--gallery-sun);
	}
</style>
