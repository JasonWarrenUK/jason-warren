<script lang="ts">
	import { base } from '$app/paths';
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { page } from '$app/stores';
	import Seo from '$lib/components/seo/Seo.svelte';
	import GroupBySwitch from '$lib/components/gallery/GroupBySwitch.svelte';
	import ToyEvolution from '$lib/components/gallery/ToyEvolution.svelte';
	import ToyFeature from '$lib/components/gallery/ToyFeature.svelte';
	import ToyGroupTile from '$lib/components/gallery/ToyGroupTile.svelte';
	import ToyTimeline from '$lib/components/gallery/ToyTimeline.svelte';
	import {
		DEFAULT_GROUPING,
		groupToys,
		parseGrouping,
		tileCovers,
		toyFilterParams
	} from '$lib/gallery/toy-groups.js';
	import { getToysInBuildOrder, getToysNewestFirst } from '$lib/data/toybox.js';
	import type { PageData } from './$types';

	interface Props {
		data: PageData;
	}

	let { data }: Props = $props();

	// The server has no query string, so it renders the default grouping;
	// ?by= applies once hydrated (see the list page for why it must wait).
	let hydrated = $state(false);
	onMount(() => {
		// This page was the full list until 22 Dec 2026. A link to one toy
		// (#slug) or to a filtered list still has to land on its toys.
		const { searchParams, hash } = new URL(window.location.href);
		if (hash.length > 1 || toyFilterParams.some((param) => searchParams.has(param))) {
			searchParams.delete('by');
			const query = searchParams.size > 0 ? `?${searchParams}` : '';
			void goto(`${base}/gallery/toybox/all${query}${hash}`, { replaceState: true });
			return;
		}
		hydrated = true;
	});

	const by = $derived(
		hydrated ? parseGrouping($page.url.searchParams.get('by')) : DEFAULT_GROUPING
	);
	const newest = $derived(getToysNewestFirst(data.toys)[0]);
	// On a phone the second paragraph waits behind this; wider, it always shows.
	let whyOpen = $state(false);
	const groups = $derived(groupToys(data.toys, by));
	const covers = $derived(tileCovers(groups));
</script>

<Seo
	title="Toybox | Jason Warren"
	description="Small browser toys built overnight by a scheduled Claude job: word games, calendar puzzles and narrative history."
/>

<div class="page">
	<header class="page__header">
		<p class="page__eyebrow"><a href="{base}/gallery" class="link">Gallery</a></p>
		<h1>Toybox</h1>
		<p class="page__intro">
			I wrote a scheduled Claude job that builds a small browser toy overnight and publishes it
			online.
			<button
				type="button"
				class="why"
				aria-expanded={whyOpen}
				aria-controls="toybox-why"
				onclick={() => (whyOpen = !whyOpen)}>Why?</button
			>
		</p>
		<p class="page__intro" class:page__intro--folded={!whyOpen} id="toybox-why">
			This is mostly just an ongoing experiment for me to see how far I can encode my taste within a
			model, and to what extent I can push an unattended run towards a holistic interpretation of
			intent.
		</p>
	</header>

	<ToyEvolution toys={getToysInBuildOrder()} />

	<div class="newest"><ToyFeature toy={newest} /></div>

	<GroupBySwitch current={by} total={data.toys.length} />

	<!-- Keyed, so switching never leaves one group's pictures on another's tile. -->
	{#key by}
		{#if by === 'when'}
			<p class="by-note">
				Sorted by when the action happens. The 1950s codebreaker who cracks Linear B is under 1945
				to 1970, however old the tablets are.
			</p>
		{/if}
		<!-- Periods are a timeline on a phone and tiles anywhere wider. -->
		{#if by === 'when'}
			<div class="timeline"><ToyTimeline {groups} /></div>
		{/if}
		<ul
			class="groups"
			class:groups--wide={by === 'when'}
			class:groups--pairs={groups.length === 4}
			role="list"
		>
			{#each groups as group (group.label)}
				<ToyGroupTile {group} covers={covers.get(group)} />
			{/each}
		</ul>
	{/key}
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

	.page__intro {
		font-size: var(--text-lg);
		color: var(--color-text-subtle);
		line-height: 1.7;
		max-width: var(--measure-lead);
		margin: 0;
	}

	.page__eyebrow {
		font-family: var(--font-mono);
		font-size: var(--text-sm);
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

	.groups {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 20rem), 1fr));
		gap: var(--space-8);
		/* An opened subject takes a whole row; later tiles fill what it left. */
		grid-auto-flow: dense;
	}

	.why {
		display: none;
		padding: 0 var(--space-1);
		font: inherit;
		font-weight: 600;
		color: var(--color-primary-text);
		background: none;
		border: 0;
		text-decoration: underline double var(--gallery-sticker) 3px;
		text-underline-offset: 4px;
		cursor: pointer;
	}

	.why:focus-visible {
		outline: 2px solid var(--color-primary-text);
		outline-offset: 2px;
	}

	.by-note {
		margin: 0;
		max-width: var(--measure-lead);
		font-size: var(--text-base);
		line-height: 1.5;
		color: var(--color-text-subtle);
	}

	.timeline {
		display: none;
	}

	@media (max-width: 46.49rem) {
		.page {
			gap: var(--space-5);
			padding-top: var(--space-8);
		}

		.page__header {
			padding-bottom: 0;
			border-bottom: 0;
		}

		.page__intro {
			font-size: var(--text-base);
			line-height: 1.5;
		}

		.page__intro--folded {
			display: none;
		}

		.why {
			display: inline;
		}

		.timeline {
			display: block;
		}

		.groups {
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: var(--space-5) var(--space-4);
		}

		/* An odd one out takes the whole row rather than half of it. */
		.groups > :global(:last-child:nth-child(odd)) {
			grid-column: 1 / -1;
		}

		.groups--wide {
			display: none;
		}
	}

	/* Two by two: four tiles never leave one alone on a row. */
	@media (min-width: 44rem) {
		.groups--pairs {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
</style>
