<script lang="ts">
	import { base } from '$app/paths';
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { page } from '$app/stores';
	import Seo from '$lib/components/seo/Seo.svelte';
	import GroupBySwitch from '$lib/components/gallery/GroupBySwitch.svelte';
	import ToyGroupTile from '$lib/components/gallery/ToyGroupTile.svelte';
	import {
		DEFAULT_GROUPING,
		groupToys,
		parseGrouping,
		sectionGroups,
		toyFilterParams
	} from '$lib/gallery/toy-groups.js';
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
	const groups = $derived(groupToys(data.toys, by));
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
			I wrote a scheduled Claude job that builds a small browser toy overnight and publishes it as
			an artifact.
		</p>
		<p class="page__intro">
			This is mostly just an ongoing experiment for me to see how far I can encode my taste within a
			model, and to what extent I can push an unattended run towards a holistic interpretation of
			intent.
		</p>
	</header>

	<GroupBySwitch current={by} />

	<!-- Keyed, so switching never leaves one group's pictures on another's tile. -->
	{#key by}
		{#each sectionGroups(groups) as section (section.label)}
			<section class="section">
				{#if section.label}<h2 class="section__label">{section.label}</h2>{/if}
				<ul class="groups" class:groups--pairs={groups.length === 4} role="list">
					{#each section.groups as group (group.label)}
						<ToyGroupTile {group} level={section.label ? 3 : 2} />
					{/each}
				</ul>
			</section>
		{/each}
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

	.section {
		display: flex;
		flex-direction: column;
		gap: var(--space-6);
	}

	.section__label {
		margin: 0;
		font-size: var(--text-2xl);
	}

	.groups {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 20rem), 1fr));
		gap: var(--space-8);
	}

	/* Two by two: four tiles never leave one alone on a row. */
	@media (min-width: 44rem) {
		.groups--pairs {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
</style>
