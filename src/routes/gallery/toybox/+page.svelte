<script lang="ts">
	import { base } from '$app/paths';
	import { onMount } from 'svelte';
	import { page } from '$app/stores';
	import Seo from '$lib/components/seo/Seo.svelte';
	import TagChip from '$lib/components/gallery/TagChip.svelte';
	import FilterPanel from '$lib/components/gallery/FilterPanel.svelte';
	import GalleryCard from '$lib/components/gallery/GalleryCard.svelte';
	import CardActions from '$lib/components/gallery/CardActions.svelte';
	import { countField, filterByField, type FilterRowSpec } from '$lib/gallery/tag-filter.js';
	import { decodeTagSet } from '$lib/url-state.js';
	import { toyImagePath, TOY_IMAGE_WIDTH, TOY_IMAGE_HEIGHT, type Toy } from '$lib/data/toybox.js';
	import { formatDayMonthYear } from '$lib/format-date.js';
	import type { PageData } from './$types';

	interface Props {
		data: PageData;
	}

	let { data }: Props = $props();

	// Two rows: how it plays (?genres=) and what it is about (?themes=). Any
	// chip within a row, every row with a selection. Prerender has no query
	// string, so the server always renders the full list.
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
	const activeGenres = $derived(readParam('genres'));
	const activeThemes = $derived(readParam('themes'));
	const genresOf = (toy: Toy): string[] => toy.genres;
	const themesOf = (toy: Toy): string[] => toy.themes;

	const rows: FilterRowSpec[] = $derived([
		{
			param: 'genres',
			label: 'Genre',
			counts: countField(data.toys, genresOf),
			active: activeGenres
		},
		{
			param: 'themes',
			label: 'Theme',
			counts: countField(data.toys, themesOf),
			active: activeThemes
		}
	]);
	const visibleToys = $derived(
		filterByField(filterByField(data.toys, genresOf, activeGenres), themesOf, activeThemes)
	);
</script>

<Seo
	title="Toybox | Jason Warren"
	description="Small browser toys built overnight by a scheduled Claude job: word games, calendar puzzles and history strategy, one at a time."
/>

<div class="page">
	<header class="page__header">
		<h1>Toybox</h1>
		<p class="page__intro">
			A scheduled Claude job builds a small browser toy overnight and publishes it as an artifact. I
			wrote the job; Claude writes every line of every toy. They tend towards dead languages, old
			calendars and gods with too many names.
		</p>
		<p class="page__count">
			Newest first. Open a card for what it is; Play opens it on claude.ai in a new tab.
		</p>
	</header>

	<FilterPanel {rows} shown={visibleToys.length} total={data.toys.length} noun="toys" />

	<ol class="toys">
		{#each visibleToys as toy (toy.slug)}
			<GalleryCard
				id={toy.slug}
				title={toy.title}
				image={toy.imageAlt
					? {
							src: `${base}${toyImagePath(toy.slug)}`,
							alt: toy.imageAlt,
							width: TOY_IMAGE_WIDTH,
							height: TOY_IMAGE_HEIGHT
						}
					: undefined}
			>
				{#snippet meta()}
					<time datetime={toy.date}>{formatDayMonthYear(toy.date)}</time>
				{/snippet}
				{#snippet chips()}
					{#each toy.genres as genre (genre)}<TagChip label={genre} />{/each}
					{#each toy.themes as theme (theme)}<TagChip label={theme} />{/each}
				{/snippet}
				{#snippet detail()}
					<p>{toy.summary}</p>
					<CardActions
						actions={[{ href: toy.url, label: 'Play', subject: toy.title, external: true }]}
					/>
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

	/* h1 size/weight/line-height come from the global h1 clamp. */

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

	.toys {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 20rem), 1fr));
		gap: var(--space-6);
		/* An opened card grows on its own; its row-mates keep their height. */
		align-items: start;
	}
</style>
