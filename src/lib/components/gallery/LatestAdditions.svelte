<script lang="ts">
	/**
	 * What's new in the gallery, opening /gallery: one panel with a line per
	 * addition, so it reads as a notice rather than as more rooms, and stays
	 * short on a phone, straplines included (Jason, 30 Dec 2026). Its lines are list items, not
	 * cards, so they keep the gallery's look wherever they lead.
	 * $lib/data/gallery-additions decides what counts as an addition.
	 */
	import { base } from '$app/paths';
	import ExperimentCover from '$lib/components/gallery/ExperimentCover.svelte';
	import { ADDITION_LABELS, type Addition } from '$lib/data/gallery-additions.js';
	import { formatDayMonth } from '$lib/format-date.js';
	import { straplineText } from '$lib/gallery/strapline.js';

	let { additions }: { additions: Addition[] } = $props();
</script>

<section class="latest" aria-labelledby="latest-additions">
	<h2 class="latest__heading" id="latest-additions">Latest additions</h2>
	<ul class="latest__list" role="list">
		{#each additions as addition (addition.path)}
			{@const day = addition.date.slice(0, 10)}
			<li class="latest__item">
				<a
					href="{base}{addition.path}"
					class="addition"
					rel={addition.kind === 'explainer' ? 'external' : undefined}
				>
					<span class="addition__picture">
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
					</span>
					<span class="addition__text">
						<span class="addition__title">{addition.title}</span>
						<span class="addition__kind">{ADDITION_LABELS[addition.kind]}</span>
						<span class="addition__line">{straplineText(addition.line)}</span>
						<time class="addition__date" datetime={day}>{formatDayMonth(day)}</time>
					</span>
				</a>
			</li>
		{/each}
	</ul>
</section>

<style>
	.latest {
		overflow: hidden;
		background-color: var(--gallery-paper);
		border: var(--gallery-card-border);
		border-radius: var(--gallery-card-radius);
		box-shadow: var(--gallery-card-shadow);
	}

	.latest__heading {
		margin: 0;
		padding: var(--space-2) var(--space-5);
		font-size: var(--text-lg);
		line-height: 1.3;
		color: var(--gallery-on-sun);
		background-color: var(--gallery-sun);
		border-bottom: var(--gallery-card-border);
	}

	/* Three across: the toys on one line, everything else on the next. */
	.latest__list {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
	}

	.latest__item:nth-child(n + 4) {
		border-top: 1px solid var(--gallery-rule);
	}

	.addition {
		display: flex;
		align-items: flex-start;
		gap: var(--space-3);
		height: 100%;
		padding: var(--space-4) var(--space-5);
		color: var(--gallery-ink);
		text-decoration: none;
	}

	.addition:hover .addition__title {
		text-decoration: underline;
		text-decoration-color: var(--gallery-sticker);
		text-decoration-thickness: 2px;
		text-underline-offset: 3px;
	}

	/* Inside the edge, since the panel clips anything outside it. */
	.addition:focus-visible {
		outline: 3px solid var(--color-primary-text);
		outline-offset: -5px;
		border-radius: var(--radius-md);
	}

	.addition__picture {
		position: relative;
		flex: none;
		width: 6rem;
		aspect-ratio: 16 / 10;
		overflow: hidden;
		border: 2px solid var(--gallery-ink);
		border-radius: var(--radius-md);
	}

	.addition__shot {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}

	/* Title, then description, then kind and date side by side. */
	.addition__text {
		display: grid;
		grid-template:
			'title title' auto
			'line line' auto
			'kind date' auto / auto 1fr;
		gap: var(--space-1) var(--space-2);
		flex: 1;
		min-width: 0;
	}

	.addition__title {
		grid-area: title;
		font-weight: 700;
		line-height: 1.25;
	}

	.addition__line {
		grid-area: line;
		font-size: var(--text-sm);
		line-height: 1.35;
		color: var(--gallery-ink-soft);
	}

	.addition__kind,
	.addition__date {
		font-size: var(--text-xs);
		line-height: 1.35;
	}

	.addition__kind {
		grid-area: kind;
		font-weight: 700;
		color: var(--gallery-accent);
	}

	.addition__date {
		grid-area: date;
		color: var(--gallery-ink-soft);
	}

	@media (max-width: 63.99rem) {
		.latest__list {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}

		.latest__item:nth-child(n + 3) {
			border-top: 1px solid var(--gallery-rule);
		}
	}

	/* One list on a phone, everything a size down to keep it short. */
	@media (max-width: 46.49rem) {
		.latest__heading {
			padding: var(--space-1) var(--space-4);
			font-size: var(--text-base);
		}

		.latest__list {
			grid-template-columns: minmax(0, 1fr);
		}

		.latest__item:nth-child(n + 2) {
			border-top: 1px solid var(--gallery-rule);
		}

		.addition {
			padding: var(--space-2) var(--space-4);
		}

		.addition__picture {
			width: 3.5rem;
		}

		/* The date moves up beside the title and the kind runs into the
		   description, which saves a line on every row. */
		.addition__text {
			display: block;
			position: relative;
			font-size: var(--text-xs);
			line-height: 1.35;
		}

		.addition__title {
			display: block;
			padding-right: 3rem;
			font-size: var(--text-sm);
		}

		.addition__date {
			position: absolute;
			top: 0.1rem;
			right: 0;
		}

		.addition__kind {
			margin-right: var(--space-1);
		}

		.addition__line {
			font-size: var(--text-xs);
			line-height: 1.35;
		}
	}
</style>
