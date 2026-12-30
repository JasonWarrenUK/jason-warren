<script lang="ts">
	/**
	 * The newest toy, given the top of the toybox's front page, so there is
	 * something to play on the first screen (Jason, 29 Dec 2026 for phones, 30 Dec
	 * for everywhere). With room, the picture sits beside the words.
	 *
	 * Play goes straight to the toy. Anywhere else on the card goes to the
	 * toy's own card in the full list, opened, for the longer description.
	 *
	 * It says "Last night's toy" only on the day the toy came out. The page is
	 * prerendered, so the server can't know the day and says "Newest toy".
	 */
	import { onMount } from 'svelte';
	import { base } from '$app/paths';
	import CardActions from '$lib/components/gallery/CardActions.svelte';
	import {
		TOY_IMAGE_HEIGHT,
		TOY_IMAGE_WIDTH,
		toyDay,
		toyImagePath,
		type Toy
	} from '$lib/data/toybox.js';

	interface Props {
		toy: Toy;
	}

	let { toy }: Props = $props();

	let isFresh = $state(false);
	onMount(() => {
		isFresh = toyDay(toy.date) === toyDay(new Date().toISOString());
	});
</script>

<section class="feature" aria-labelledby="newest-toy">
	<h2 class="feature__heading" id="newest-toy">{isFresh ? 'Last night’s toy' : 'Newest toy'}</h2>
	<div class="feature__card sticker">
		{#if toy.imageAlt}
			<img
				class="feature__shot sticker__shot"
				src="{base}{toyImagePath(toy.slug)}"
				alt={toy.imageAlt}
				width={TOY_IMAGE_WIDTH}
				height={TOY_IMAGE_HEIGHT}
				decoding="async"
			/>
		{/if}
		<div class="feature__body">
			<div class="feature__text">
				<h3 class="feature__title">
					<a href="{base}/gallery/toybox/all#{toy.slug}" class="feature__link">{toy.title}</a>
				</h3>
				<p class="feature__line">{toy.strapline}</p>
				<p class="feature__genres">{toy.genres.join(' · ')}</p>
			</div>
			<div class="feature__play">
				<CardActions
					actions={[{ href: toy.url, label: 'Play', subject: toy.title, external: true }]}
				/>
			</div>
		</div>
	</div>
</section>

<style>
	.feature {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
	}

	.feature__heading {
		margin: 0;
		font-size: var(--text-base);
	}

	.feature__card {
		position: relative;
		overflow: hidden;
		background-color: var(--color-surface-raised);
	}

	.feature__shot {
		display: block;
		width: 100%;
		height: auto;
		aspect-ratio: 16 / 9;
		object-fit: cover;
		object-position: top;
	}

	.feature__body {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		padding: var(--space-3) var(--space-4);
	}

	.feature__text {
		flex: 1;
		min-width: 0;
	}

	.feature__title {
		margin: 0;
		font-size: var(--text-lg);
		line-height: 1.2;
	}

	.feature__link {
		color: var(--color-text);
		text-decoration: none;
	}

	/* The whole card is the hit area, with Play lifted above it. */
	.feature__link::after {
		content: '';
		position: absolute;
		inset: 0;
	}

	.feature__link:focus-visible {
		outline: none;
	}

	.feature__card:has(.feature__link:focus-visible) {
		outline: 3px solid var(--color-primary-text);
		outline-offset: 3px;
	}

	.feature__line,
	.feature__genres {
		margin: var(--space-1) 0 0;
		font-size: var(--text-sm);
		line-height: 1.35;
		color: var(--color-text-subtle);
	}

	.feature__genres {
		font-size: var(--text-xs);
	}

	.feature__play {
		position: relative;
		z-index: 1;
	}

	.feature__play :global(.card-actions) {
		margin: 0;
	}

	.feature__play :global(.card-actions__main) {
		min-height: 2.75rem;
	}

	@media (min-width: 46.5rem) {
		.feature {
			gap: var(--space-4);
		}

		.feature__heading {
			font-size: var(--text-xl);
		}

		/* Across the full width the usual tilt lifts a corner into the heading. */
		.feature__card {
			--gallery-card-tilt: 0.3deg;
			display: grid;
			grid-template-columns: minmax(0, 5fr) minmax(0, 6fr);
		}

		.feature__shot.sticker__shot {
			height: 100%;
			aspect-ratio: 16 / 10;
			border-right: var(--gallery-card-border);
			border-bottom: 0;
		}

		.feature__body {
			flex-direction: column;
			align-items: flex-start;
			justify-content: center;
			gap: var(--space-5);
			padding: var(--space-6) var(--space-8);
		}

		.feature__text {
			flex: none;
		}

		.feature__title {
			font-size: var(--text-3xl);
		}

		.feature__line {
			font-size: var(--text-lg);
		}

		.feature__genres {
			font-size: var(--text-sm);
		}
	}
</style>
