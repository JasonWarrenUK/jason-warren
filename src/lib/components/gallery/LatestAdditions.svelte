<script lang="ts">
	/**
	 * The newest things in the gallery, opening /gallery. Each card is one link
	 * to the thing itself, dressed as where it goes (see $lib/livery). What
	 * counts as an addition is decided in $lib/data/gallery-additions.
	 */
	import { base } from '$app/paths';
	import ExperimentCover from '$lib/components/gallery/ExperimentCover.svelte';
	import { ADDITION_LABELS, type Addition } from '$lib/data/gallery-additions.js';
	import { formatDayMonthYear } from '$lib/format-date.js';
	import { straplineText } from '$lib/gallery/strapline.js';
	import { liveryFor } from '$lib/livery.js';

	let { additions }: { additions: Addition[] } = $props();
</script>

<section class="latest" aria-labelledby="latest-additions">
	<h2 class="latest__heading" id="latest-additions">Latest additions</h2>
	<ul class="latest__list" role="list">
		{#each additions as addition (addition.path)}
			{@const livery = liveryFor(addition.path)}
			{@const day = addition.date.slice(0, 10)}
			<li>
				<a
					href="{base}{addition.path}"
					class="addition"
					data-livery={livery}
					rel={livery === 'explainers' ? 'external' : undefined}
				>
					<div class="addition__picture">
						{#if addition.image}
							<img
								class="addition__shot"
								src="{base}{addition.image}"
								alt=""
								width="1280"
								height="800"
								decoding="async"
							/>
						{:else if addition.coverSlug}
							<ExperimentCover slug={addition.coverSlug} />
						{/if}
					</div>
					<div class="addition__text">
						<p class="addition__kind">{ADDITION_LABELS[addition.kind]}</p>
						<h3 class="addition__title">{addition.title}</h3>
						<p class="addition__line">{straplineText(addition.line)}</p>
						<time class="addition__date" datetime={day}>{formatDayMonthYear(day)}</time>
					</div>
				</a>
			</li>
		{/each}
	</ul>
</section>

<style>
	.latest {
		display: flex;
		flex-direction: column;
		gap: var(--space-5);
	}

	.latest__heading {
		margin: 0;
		font-size: var(--text-2xl);
	}

	.latest__list {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: var(--space-8);
	}

	.addition {
		display: flex;
		flex-direction: column;
		height: 100%;
		overflow: hidden;
		background-color: var(--livery-paper);
		color: var(--livery-ink);
		font-family: var(--livery-font-body);
		border: var(--livery-card-border);
		border-radius: var(--livery-card-radius);
		box-shadow: var(--livery-card-shadow);
		text-decoration: none;
		transition:
			border-color var(--dur-micro) var(--ease-standard),
			transform var(--dur-micro) var(--ease-standard);
	}

	.addition:hover {
		border-color: var(--livery-accent);
		transform: translateY(-2px);
	}

	.addition:focus-visible {
		outline: 2px solid var(--color-primary-text);
		outline-offset: 2px;
	}

	/* The explainers site's own card has a marked left edge. */
	.addition[data-livery='explainers'] {
		border-left: 3px solid var(--livery-accent);
	}

	.addition__picture {
		position: relative;
		flex: none;
		overflow: hidden;
		aspect-ratio: 16 / 10;
		border-bottom: var(--livery-card-border);
	}

	.addition__shot {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: cover;
		object-position: top left;
	}

	.addition__text {
		display: flex;
		flex-direction: column;
		flex: 1;
		gap: var(--space-2);
		min-width: 0;
		padding: var(--space-5);
	}

	.addition__kind {
		margin: 0;
		font-size: var(--text-sm);
		font-weight: 700;
		color: var(--livery-accent);
	}

	.addition__title {
		margin: 0;
		font-family: var(--livery-font-display);
		font-size: var(--text-xl);
		font-weight: 700;
		line-height: 1.2;
		color: var(--livery-ink);
	}

	.addition__line {
		margin: 0;
		font-size: var(--text-base);
		line-height: 1.45;
		color: var(--livery-ink-soft);
	}

	.addition__date {
		margin-top: auto;
		padding-top: var(--space-2);
		font-size: var(--text-sm);
		color: var(--livery-ink-soft);
	}

	/* Rows on a phone, so all three and the first rooms sit near the top. */
	@media (max-width: 46.49rem) {
		.latest {
			gap: var(--space-3);
		}

		.latest__heading {
			font-size: var(--text-xl);
		}

		.latest__list {
			grid-template-columns: minmax(0, 1fr);
			gap: var(--space-4);
		}

		.addition {
			flex-direction: row;
		}

		.addition__picture {
			width: 36%;
			aspect-ratio: auto;
			border-right: var(--livery-card-border);
			border-bottom: 0;
		}

		/* Out of flow, so the words set the row's height and the picture fills it. */
		.addition__shot {
			position: absolute;
			inset: 0;
			object-position: top;
		}

		.addition__text {
			gap: var(--space-1);
			padding: var(--space-3);
		}

		.addition__kind,
		.addition__date {
			font-size: var(--text-xs);
		}

		.addition__date {
			padding-top: 0;
		}

		.addition__title {
			font-size: var(--text-lg);
		}

		.addition__line {
			font-size: var(--text-sm);
			line-height: 1.35;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.addition:hover {
			transform: none;
		}
	}
</style>
