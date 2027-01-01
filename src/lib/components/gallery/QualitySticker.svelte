<script lang="ts">
	/**
	 * The toybox's verdict on a toy, as a sticker on its card's picture (Jason,
	 * 1 Jan 2027). Five of them, each its own colour and its own shape, so
	 * nobody has to tell green from red: a blue burst, a stitched green seal, a
	 * yellow price label, an orange splat running down the picture and a lumpy
	 * red thing with fumes coming off it.
	 *
	 * Each one goes on as if by someone in a hurry: the angle and the offset
	 * come from the card's id, so a card always looks the same. It ignores the
	 * pointer, so the corner still opens the card, and its words are real text.
	 * On a phone's compact row it is a small pill in the same colour.
	 */
	import { seededPick } from '$lib/gallery/seeded-pick.js';
	import type { ToyQuality } from '$lib/data/toybox.js';

	interface Props {
		quality: ToyQuality;
		/** What decides how crookedly it went on: the card's id. */
		seed: string;
	}

	let { quality, seed }: Props = $props();

	const looks = {
		'Certified Banger': 'burst',
		Respectable: 'seal',
		'Not Bad For Slop': 'label',
		'Damp Squib': 'splat',
		'Proper Stinker': 'lump'
	} as const satisfies Record<ToyQuality, string>;
	const look = $derived(looks[quality]);

	const placing = $derived.by(() => {
		const pick = seededPick(seed);
		const turn = Math.round(-20 + pick(0) * 32);
		const top = (0.35 + pick(8) * 1.1).toFixed(2);
		const right = (0.35 + pick(16) * 1.3).toFixed(2);
		return `--turn: ${turn}deg; --top: ${top}rem; --right: ${right}rem;`;
	});

	/** The burst's jagged outline, as points in a 100 by 100 box. */
	const BURST_SPIKES = 18;
	const burstPoints = Array.from({ length: BURST_SPIKES * 2 }, (_, index) => {
		const radius = index % 2 === 0 ? 49 : 43;
		const angle = (Math.PI * index) / BURST_SPIKES;
		return `${(50 + radius * Math.cos(angle)).toFixed(1)},${(50 + radius * Math.sin(angle)).toFixed(1)}`;
	}).join(' ');
</script>

<p class="quality" data-look={look} style={placing}>
	{#if look !== 'label'}
		<svg class="quality__shape" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
			{#if look === 'burst'}
				<polygon points={burstPoints} />
			{:else if look === 'seal'}
				<circle cx="50" cy="50" r="46" />
				<circle class="quality__stitching" cx="50" cy="50" r="42" />
			{:else if look === 'splat'}
				<path
					d="M50 5C76 5 95 22 95 46c0 13-4 20-7 26-2 5 0 12-5 12s-4-8-8-8-3 20-9 20-5-14-10-14-5 6-9 6-3-6-8-7C18 77 5 66 5 46 5 22 24 5 50 5Z"
				/>
			{:else}
				<path
					d="M51 5c17-2 30 6 38 19 9 14 7 28 3 43-5 18-19 28-38 29-18 1-33-5-42-20C3 61 3 46 9 31 16 14 32 6 51 5Z"
				/>
			{/if}
		</svg>
	{/if}
	{#if look === 'lump'}
		<svg class="quality__fumes" viewBox="0 0 36 24" aria-hidden="true" focusable="false">
			<path
				d="M6 22c-3-3 3-5 0-8s3-5 0-8M18 22c-3-3 3-5 0-8s3-5 0-8s3-4 1-6M30 22c-3-3 3-5 0-8s3-5 0-8"
			/>
		</svg>
	{/if}
	{quality}
</p>

<style>
	.quality {
		position: absolute;
		top: var(--top);
		right: var(--right);
		/* Over the picture's creases, under a wrapped card's film. */
		z-index: 2;
		display: grid;
		place-items: center;
		align-content: center;
		gap: 0.1rem;
		isolation: isolate;
		width: 6.1rem;
		aspect-ratio: 1;
		margin: 0;
		padding: var(--space-2);
		transform: rotate(var(--turn));
		pointer-events: none;
		text-align: center;
		font-family: var(--font-display);
		font-size: var(--text-xs);
		font-weight: 800;
		line-height: 1.05;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: var(--on-sticker);
		filter: drop-shadow(0 3px 0 rgb(0 0 0 / 0.45));
	}

	.quality__shape {
		position: absolute;
		inset: 0;
		z-index: -1;
		width: 100%;
		height: 100%;
		overflow: visible;
		fill: var(--sticker-fill);
		stroke: var(--gallery-ink);
		stroke-width: 3;
		stroke-linejoin: round;
	}

	.quality__stitching {
		fill: none;
		stroke: var(--on-sticker);
		stroke-width: 1.5;
		stroke-dasharray: 3 3;
	}

	.quality__fumes {
		width: 1.6rem;
		height: auto;
		fill: none;
		stroke: currentColor;
		stroke-width: 2.2;
		stroke-linecap: round;
		opacity: 0.8;
	}

	[data-look='burst'] {
		--sticker-fill: var(--gallery-sky);
		--on-sticker: var(--gallery-on-sky);
		width: 6.7rem;
	}

	/* One long word, so it runs smaller to clear the stitching. */
	[data-look='seal'] {
		--sticker-fill: var(--gallery-leaf);
		--on-sticker: var(--gallery-on-leaf);
		width: 6.6rem;
		font-size: 0.6875rem;
		letter-spacing: -0.01em;
	}

	/* The supermarket's reduced sticker. */
	[data-look='label'] {
		--sticker-fill: var(--gallery-sun);
		--on-sticker: var(--gallery-on-sun);
		width: 6.2rem;
		aspect-ratio: auto;
		padding: 0.45rem 0.5rem;
		font-size: var(--text-sm);
		letter-spacing: 0.01em;
		text-transform: none;
		background-color: var(--sticker-fill);
		border: 3px solid var(--gallery-ink);
		border-radius: 0.3rem;
	}

	/* The words sit above the drips. */
	[data-look='splat'] {
		--sticker-fill: var(--gallery-blaze);
		--on-sticker: var(--gallery-on-blaze);
		padding-bottom: 1rem;
	}

	[data-look='lump'] {
		--sticker-fill: var(--gallery-siren);
		--on-sticker: var(--gallery-on-siren);
	}

	@media (max-width: 46.49rem) {
		:global(.gcard--row) .quality {
			position: static;
			order: 1;
			display: block;
			width: auto;
			aspect-ratio: auto;
			padding: 1px 0.375rem;
			white-space: nowrap;
			transform: none;
			filter: none;
			background-color: var(--sticker-fill);
			border: 1.5px solid var(--color-border-strong);
			border-radius: var(--radius-full);
			font-size: 0.6875rem;
			line-height: 1.4;
			letter-spacing: 0;
			text-transform: none;
		}

		:global(.gcard--row) :is(.quality__shape, .quality__fumes) {
			display: none;
		}
	}
</style>
