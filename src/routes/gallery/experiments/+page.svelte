<script lang="ts">
	import { base } from '$app/paths';
	import { onMount } from 'svelte';
	import { page } from '$app/stores';
	import Seo from '$lib/components/seo/Seo.svelte';
	import TagChip from '$lib/components/gallery/TagChip.svelte';
	import FilterPanel from '$lib/components/gallery/FilterPanel.svelte';
	import GalleryCard from '$lib/components/gallery/GalleryCard.svelte';
	import ExperimentCover from '$lib/components/gallery/ExperimentCover.svelte';
	import CardActions from '$lib/components/gallery/CardActions.svelte';
	import LinkedProse from '$lib/components/gallery/LinkedProse.svelte';
	import type { CardAction } from '$lib/gallery/card-action.js';
	import { applyFacets, type Facet } from '$lib/gallery/facets.js';
	import { authorshipFacet } from '$lib/gallery/authorship.js';
	import { decodeTagSet } from '$lib/url-state.js';
	import { writeParam, writeParams } from '$lib/url-write.js';
	import {
		experimentImagePath,
		experimentLinkLabel,
		orderExperiments,
		parseExperimentOrder,
		EXPERIMENT_IMAGE_WIDTH,
		EXPERIMENT_IMAGE_HEIGHT,
		type Experiment,
		type ExperimentOrder
	} from '$lib/data/experiments.js';
	import { formatMonthYear } from '$lib/format-date.js';
	import type { PageData } from './$types';

	interface Props {
		data: PageData;
	}

	let { data }: Props = $props();

	// Tags (?tags=) and, once the page holds both solo and collaborative
	// work, Made (?made=). Order is ?sort=newest or the default, oldest
	// first. All in the URL so a view can be linked; prerender has no query
	// string, so the server renders everything, oldest first.
	// Filters apply only once hydrated. Hydration has to see exactly what the
	// server rendered (everything), or Svelte reuses a server-rendered card
	// for a different item and keeps its old screenshot: it does not repair
	// a mismatched src while hydrating.
	let hydrated = $state(false);
	onMount(() => {
		hydrated = true;
	});
	const readParam = (name: string): Set<string> =>
		hydrated ? decodeTagSet($page.url.searchParams.get(name)) : new Set<string>();
	const order: ExperimentOrder = $derived(
		hydrated ? parseExperimentOrder($page.url.searchParams.get('sort')) : 'oldest'
	);
	const facets: Facet<Experiment>[] = $derived([
		{ param: 'tags', label: 'Tags', values: (experiment) => experiment.tags },
		...[authorshipFacet(data.experiments)].filter((facet) => facet !== null)
	]);
	const filtered = $derived(applyFacets(data.experiments, facets, readParam));
	const visibleExperiments = $derived(orderExperiments(filtered.visible, order));

	const yearOf = ({ month }: Experiment): string => month.slice(0, 4);

	function setOrder(next: ExperimentOrder): void {
		writeParam('sort', next === 'oldest' ? null : next);
	}

	/**
	 * The card's links: the deployment or playable build first (it also sits
	 * on the closed face), then the repository when the first link isn't it.
	 */
	function actionsFor(experiment: Experiment): CardAction[] {
		const actions: CardAction[] = [
			{
				href: experiment.link.url,
				label: experimentLinkLabel(experiment.link.kind),
				shortLabel: experiment.link.kind === 'source' ? 'GitHub' : undefined,
				subject: experiment.title,
				external: true
			}
		];
		if (experiment.repo) {
			actions.push({
				href: experiment.repo,
				label: 'See it on GitHub',
				subject: experiment.title,
				external: true
			});
		}
		return actions;
	}

	/**
	 * A cross-link to a card the filters are hiding: clear the filters (the
	 * order stays), then go to the card, which opens itself on arrival.
	 */
	async function showHiddenCard(slug: string): Promise<void> {
		await writeParams(Object.fromEntries(facets.map((facet) => [facet.param, null])));
		if (window.location.hash === `#${slug}`) {
			document.getElementById(slug)?.scrollIntoView({ block: 'start' });
		} else {
			window.location.hash = slug;
		}
	}
</script>

<Seo
	title="Experiments | Jason Warren"
	description="One-off builds by Jason Warren, from ink stories in 2020 to agents and teaching tools."
/>

<div class="page">
	<header class="page__header">
		<p class="page__eyebrow"><a href="{base}/gallery" class="link">Gallery</a></p>
		<h1>Experiments</h1>
		<p class="page__intro">
			Built mostly to find out whether I could. Few of them are finished, several are overtly
			hostile and none of them are going on my CV.
		</p>
	</header>

	<FilterPanel
		rows={filtered.rows}
		shown={visibleExperiments.length}
		total={data.experiments.length}
		noun="experiments"
		sheet
	>
		{#snippet aside()}
			<div class="order" role="group" aria-label="Order">
				<button
					type="button"
					class="order__option"
					aria-pressed={order === 'oldest'}
					onclick={() => setOrder('oldest')}>Oldest first</button
				>
				<button
					type="button"
					class="order__option"
					aria-pressed={order === 'newest'}
					onclick={() => setOrder('newest')}>Newest first</button
				>
			</div>
		{/snippet}
	</FilterPanel>

	<ol class="experiments" reversed={order === 'newest'}>
		{#each visibleExperiments as experiment, index (experiment.slug)}
			{@const year = yearOf(experiment)}
			<!-- A phone's list is a timeline: each year is marked on the line down its
			     left. Wider, the cards are a grid and carry their own dates. -->
			{#if index === 0 || yearOf(visibleExperiments[index - 1]) !== year}
				<li class="year" role="presentation"><p class="year__label">{year}</p></li>
			{/if}
			<GalleryCard
				id={experiment.slug}
				title={experiment.title}
				strapline={experiment.strapline}
				row
				action={actionsFor(experiment)[0]}
				collaborators={experiment.collaborators}
				image={experiment.imageAlt
					? {
							src: `${base}${experimentImagePath(experiment.slug)}`,
							alt: experiment.imageAlt,
							width: EXPERIMENT_IMAGE_WIDTH,
							height: EXPERIMENT_IMAGE_HEIGHT
						}
					: undefined}
			>
				{#snippet cover()}<ExperimentCover slug={experiment.slug} />{/snippet}
				{#snippet meta()}
					<time datetime={experiment.month}>{formatMonthYear(`${experiment.month}-01`)}</time>
				{/snippet}
				{#snippet chips()}
					{#each experiment.tags as tag (tag)}<TagChip label={tag} />{/each}
				{/snippet}
				{#snippet detail()}
					<p class="experiment__summary">
						<LinkedProse text={experiment.summary} onMissingCard={showHiddenCard} />
					</p>
					<div class="experiment__note">
						<h3 class="experiment__note-label">Commentary</h3>
						<p><LinkedProse text={experiment.arc} onMissingCard={showHiddenCard} /></p>
					</div>
					{#if experiment.postscript}
						<div class="experiment__note">
							<h3 class="experiment__note-label">Epilogue</h3>
							<p><LinkedProse text={experiment.postscript} onMissingCard={showHiddenCard} /></p>
						</div>
					{/if}
					{#if actionsFor(experiment).length > 1}
						<CardActions actions={actionsFor(experiment).slice(1)} />
					{/if}
				{/snippet}
			</GalleryCard>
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

	.link {
		color: var(--color-primary-text);
		text-decoration: underline;
		text-underline-offset: 3px;
	}

	.link:focus-visible {
		outline: 2px solid var(--color-primary-text);
		outline-offset: 2px;
	}

	/* A grid like the other rooms now the cards are collapsed: the arc copy
	   only shows on an opened card, so a card no longer needs the full
	   measure to itself. */
	.experiments {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 20rem), 1fr));
		gap: var(--space-6);
		align-items: start;
		/* An opened card takes a whole row (see GalleryCard); dense lets the
		   cards after it fill the cells it left, so no hole opens up. */
		grid-auto-flow: dense;
		container: gallery-grid / inline-size;
	}

	.experiment__summary {
		color: var(--color-text);
	}

	.experiment__note {
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
		padding-left: var(--space-4);
		border-left: 2px solid var(--color-accent);
	}

	.experiment__note-label {
		font-family: var(--font-mono);
		font-size: var(--text-xs);
		font-weight: 600;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: var(--color-accent-text);
	}

	.experiment__note p {
		font-size: var(--text-sm);
		line-height: 1.65;
	}

	/* Two-way order switch: the pressed option reads as the current one. */
	.order {
		display: inline-flex;
		border: 1px solid var(--color-border-strong);
		border-radius: var(--radius-sm);
		overflow: hidden;
	}

	.order__option {
		font: inherit;
		font-size: var(--text-xs);
		font-weight: 600;
		padding: 2px var(--space-3);
		border: 0;
		background: none;
		color: var(--color-text-subtle);
		cursor: pointer;
	}

	.order__option + .order__option {
		border-left: 1px solid var(--color-border-strong);
	}

	.order__option[aria-pressed='true'] {
		background-color: var(--color-primary);
		color: var(--color-surface-raised);
	}

	.order__option:focus-visible {
		outline: 2px solid var(--color-primary-text);
		outline-offset: -2px;
	}
	.year {
		display: none;
	}

	@media (max-width: 46.49rem) {
		.page {
			gap: var(--space-8);
			padding-top: var(--space-8);
		}

		/* The line, as on the toybox's periods. */
		.experiments {
			--line: 0.375rem;
			--gutter: 1.5rem;
			position: relative;
			gap: var(--space-3);
			padding-left: var(--gutter);
		}

		.experiments::before {
			content: '';
			position: absolute;
			inset: 0.75rem auto 0 0.3125rem;
			width: var(--line);
			background-color: var(--gallery-sticker-2);
		}

		.year {
			display: block;
			position: relative;
		}

		.year:not(:first-child) {
			margin-top: var(--space-3);
		}

		.year__label {
			margin: 0;
			font-size: var(--text-xl);
			font-weight: 700;
			line-height: 1.3;
			color: var(--color-text);
		}

		.year::before {
			content: '';
			position: absolute;
			top: 0.35rem;
			left: calc(-1 * var(--gutter));
			width: 1rem;
			aspect-ratio: 1;
			border: 3px solid var(--gallery-ink);
			border-radius: 50%;
			background-color: var(--gallery-sun);
		}
	}
</style>
