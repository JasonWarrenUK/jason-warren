<script lang="ts">
	import { base } from '$app/paths';
	import { browser } from '$app/environment';
	import { page } from '$app/stores';
	import Seo from '$lib/components/seo/Seo.svelte';
	import TagChip from '$lib/components/gallery/TagChip.svelte';
	import TagFilter from '$lib/components/gallery/TagFilter.svelte';
	import { countTags, filterByTags } from '$lib/gallery/tag-filter.js';
	import { encodeTagSet, decodeTagSet } from '$lib/url-state.js';
	import { writeParam } from '$lib/url-write.js';
	import {
		experimentImagePath,
		experimentLinkLabel,
		EXPERIMENT_IMAGE_WIDTH,
		EXPERIMENT_IMAGE_HEIGHT
	} from '$lib/data/experiments.js';
	import { formatMonthYear } from '$lib/format-date.js';
	import type { PageData } from './$types';

	interface Props {
		data: PageData;
	}

	let { data }: Props = $props();

	// Same any-tag filter as the toybox, kept in ?tags= so a filtered view can
	// be linked. Prerender has no query string, so the server renders all.
	const activeTags = $derived(
		browser ? decodeTagSet($page.url.searchParams.get('tags')) : new Set<string>()
	);
	const tagCounts = $derived(countTags(data.experiments));
	const visibleExperiments = $derived(filterByTags(data.experiments, activeTags));

	function toggleTag(tag: string): void {
		const next = new Set(activeTags);
		if (next.has(tag)) next.delete(tag);
		else next.add(tag);
		writeParam('tags', encodeTagSet(next));
	}
</script>

<Seo
	title="Experiments | Jason Warren"
	description="One-off builds by Jason Warren, from ink stories in 2020 to agents and teaching tools, each dated and placed in how he learned."
/>

<div class="page">
	<header class="page__header">
		<p class="page__eyebrow"><a href="{base}/gallery" class="link">Gallery</a></p>
		<h1>Experiments</h1>
		<p class="page__intro">
			Things I built mostly to find out whether I could. None of them is finished and several are
			rude. Read top to bottom they make a rough map of how I learned to do this, so each one says
			where I was when I made it.
		</p>
		<p class="page__count">Oldest first.</p>
	</header>

	<TagFilter
		tags={tagCounts}
		active={activeTags}
		ontoggle={toggleTag}
		onclear={() => writeParam('tags', null)}
		shown={visibleExperiments.length}
		total={data.experiments.length}
		noun="experiments"
	/>

	<ol class="experiments">
		{#each visibleExperiments as experiment (experiment.slug)}
			<li
				class="experiment sticker"
				class:experiment--no-shot={!experiment.imageAlt}
				id={experiment.slug}
			>
				{#if experiment.imageAlt}
					<img
						class="experiment__shot sticker__shot"
						src="{base}{experimentImagePath(experiment.slug)}"
						alt={experiment.imageAlt}
						width={EXPERIMENT_IMAGE_WIDTH}
						height={EXPERIMENT_IMAGE_HEIGHT}
						loading="lazy"
						decoding="async"
					/>
				{/if}
				<div class="experiment__body">
					<time class="experiment__date" datetime={experiment.month}
						>{formatMonthYear(`${experiment.month}-01`)}</time
					>
					<h2 class="experiment__title">{experiment.title}</h2>
					<p class="experiment__summary">{experiment.summary}</p>
					<div class="experiment__arc">
						<h3 class="experiment__arc-label">Where I was</h3>
						<p>{experiment.arc}</p>
					</div>
					<ul class="experiment__tags" aria-label="Tags">
						{#each experiment.tags as tag (tag)}
							<li><TagChip label={tag} /></li>
						{/each}
					</ul>
					<a
						href={experiment.link.url}
						class="experiment__link"
						target="_blank"
						rel="noopener noreferrer"
						aria-label="{experimentLinkLabel(
							experiment.link.kind
						)}: {experiment.title} (opens in a new tab)"
						>{experimentLinkLabel(experiment.link.kind)}</a
					>
				</div>
			</li>
		{/each}
	</ol>
</div>

<style>
	.page {
		max-width: var(--layout-max-width);
		margin: 0 auto;
		padding: var(--space-12) var(--layout-padding);
		display: flex;
		flex-direction: column;
		gap: var(--space-12);
	}

	.page__header {
		border-bottom: 1px solid var(--color-border);
		padding-bottom: var(--space-6);
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
	}

	.page__eyebrow {
		font-family: var(--font-mono);
		font-size: var(--text-sm);
		margin: 0;
	}

	.page__intro {
		font-size: var(--text-lg);
		color: var(--color-text-subtle);
		line-height: 1.7;
		max-width: var(--measure-lead);
		margin: 0;
	}

	.page__count {
		font-size: var(--text-sm);
		color: var(--color-text-muted);
		margin: 0;
	}

	.link {
		color: var(--color-primary-text);
		text-decoration: underline;
		text-underline-offset: 3px;
	}

	.link:focus-visible {
		outline: 2px solid var(--color-primary-text);
		outline-offset: 2px;
	}

	/* One column: the arc copy is the point, so each card gets the full
	   measure rather than a grid cell. */
	.experiments {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: var(--space-8);
		/* One card per row, so they're wide: a full sticker tilt would drop
		   the far edge by a centimetre. A hint of one is enough. */
		--gallery-card-tilt: 0.25deg;
	}

	.experiment {
		display: grid;
		grid-template-columns: 1fr;
		overflow: hidden;
		background-color: var(--color-surface-raised);
		border: 1px solid var(--color-border);
		border-radius: var(--radius-md);
		scroll-margin-top: calc(var(--site-header-height) + var(--space-6));
	}

	.experiment:target {
		border-color: var(--color-accent);
		box-shadow: 0 0 0 2px var(--color-accent);
	}

	/* 16:10 in-use captures; the ratio and width/height attributes reserve the
	   box so the list does not jump as they load. Matches the toybox cards. */
	.experiment__shot {
		display: block;
		width: 100%;
		height: auto;
		aspect-ratio: 16 / 10;
		object-fit: cover;
		object-position: top left;
		border-bottom: 1px solid var(--color-border);
		background-color: var(--color-surface-sunken);
	}

	/* Side by side on wide screens. The shot keeps its own 16:10 box at the
	   top of its column, framed, rather than stretching to the height of the
	   copy and cropping the very thing it is there to show. */
	@media (min-width: 56rem) {
		.experiment {
			grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
		}

		.experiment--no-shot {
			grid-template-columns: 1fr;
		}

		.experiment__shot {
			align-self: start;
			margin: var(--space-6) 0 var(--space-6) var(--space-6);
			width: calc(100% - var(--space-6));
			/* A small sticker on the big one: the gallery's card outline. */
			border: var(--gallery-card-border);
			border-radius: calc(var(--gallery-card-radius) / 2);
		}
	}

	.experiment__body {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
		padding: var(--space-6);
		min-width: 0;
	}

	.experiment__date {
		font-family: var(--font-mono);
		font-size: var(--text-xs);
		color: var(--color-text-muted);
	}

	.experiment__title {
		font-size: var(--text-xl);
		font-weight: 700;
		color: var(--color-text);
	}

	.experiment__summary {
		font-size: var(--text-base);
		line-height: 1.6;
		color: var(--color-text);
		max-width: var(--measure-lead);
		margin: 0;
	}

	.experiment__arc {
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
		padding-left: var(--space-4);
		border-left: 2px solid var(--color-accent);
		max-width: var(--measure-lead);
	}

	.experiment__arc-label {
		font-family: var(--font-mono);
		font-size: var(--text-xs);
		font-weight: 600;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: var(--color-accent-text);
	}

	.experiment__arc p {
		font-size: var(--text-sm);
		line-height: 1.65;
		color: var(--color-text-subtle);
		margin: 0;
	}

	.experiment__tags {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-1);
	}

	.experiment__link {
		align-self: flex-start;
		display: inline-flex;
		align-items: center;
		margin-top: var(--space-2);
		padding: var(--space-2) var(--space-5);
		font-weight: 600;
		white-space: nowrap;
		/* Same ink-on-surface pairing as the games page's Play button. */
		color: var(--color-surface-raised);
		background-color: var(--color-primary);
		border-radius: var(--radius-md);
		text-decoration: none;
		transition: opacity var(--dur-micro) var(--ease-standard);
	}

	.experiment__link:hover {
		opacity: 0.88;
	}

	.experiment__link:focus-visible {
		outline: 2px solid var(--color-primary-text);
		outline-offset: 2px;
	}
</style>
