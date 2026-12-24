<script lang="ts">
	import { base } from '$app/paths';
	import { onMount } from 'svelte';
	import { page } from '$app/stores';
	import Seo from '$lib/components/seo/Seo.svelte';
	import TagChip from '$lib/components/gallery/TagChip.svelte';
	import FilterPanel from '$lib/components/gallery/FilterPanel.svelte';
	import GroupBySwitch from '$lib/components/gallery/GroupBySwitch.svelte';
	import GalleryCard from '$lib/components/gallery/GalleryCard.svelte';
	import { applyFacets, type Facet } from '$lib/gallery/facets.js';
	import { groupForFilters } from '$lib/gallery/toy-groups.js';
	import { decodeTagSet } from '$lib/url-state.js';
	import {
		BANGER_LABEL,
		NO_SETTING,
		REWORKED_LABEL,
		STINKER_LABEL,
		TOY_SETTINGS,
		UNSTICKERED_LABEL,
		currentToySlug,
		toyDay,
		toyImagePath,
		toySticker,
		toyStickers,
		TOY_IMAGE_WIDTH,
		TOY_IMAGE_HEIGHT,
		type Toy
	} from '$lib/data/toybox.js';
	import { formatDayMonthYear } from '$lib/format-date.js';
	import type { PageData } from './$types';

	interface Props {
		data: PageData;
	}

	let { data }: Props = $props();

	// Rows: how it plays (?genres=), what it is about (?themes=), when or
	// where it takes place (?setting=, oldest period first) and Jason's stickers
	// (?banger=, the param it had before stinkers existed, so old
	// links still work). A toy can wear a verdict and a Director's Cut at once,
	// so it can answer to two chips in the row. A sticker gets a chip only once
	// some toy wears it. Any chip within a row, every row with a selection.
	// Prerender has no query string, so the server always renders the full list.
	// Filters apply only once hydrated. Hydration has to see exactly what the
	// server rendered (everything), or Svelte reuses a server-rendered card
	// for a different item and keeps its old screenshot: it does not repair
	// a mismatched src while hydrating.
	let hydrated = $state(false);
	onMount(() => {
		hydrated = true;
		// A link to a renamed toy's old anchor goes on to its new one. replace()
		// adds no history entry, and the hashchange it fires opens the card.
		const formerSlug = decodeURIComponent(window.location.hash.slice(1));
		const slug = formerSlug ? currentToySlug(formerSlug, data.toys) : undefined;
		if (slug) window.location.replace(`#${slug}`);
	});
	const readParam = (name: string): Set<string> =>
		hydrated ? decodeTagSet($page.url.searchParams.get(name)) : new Set<string>();
	const stickerWords = { banger: 'Certified Banger', stinker: 'Proper Stinker' } as const;
	const stickerOrder = $derived(
		[BANGER_LABEL, STINKER_LABEL, REWORKED_LABEL, UNSTICKERED_LABEL].filter((label) =>
			data.toys.some((toy) => toyStickers(toy).includes(label))
		)
	);
	const settingOrder = $derived(
		TOY_SETTINGS.filter((setting) => data.toys.some((toy) => toy.setting.includes(setting)))
	);
	const facets: Facet<Toy>[] = $derived([
		{ param: 'genres', label: 'Genre', values: (toy) => toy.genres },
		{ param: 'themes', label: 'Theme', values: (toy) => toy.themes },
		{ param: 'setting', label: 'Setting', values: (toy) => toy.setting, order: settingOrder },
		{ param: 'banger', label: 'Sticker', values: toyStickers, order: stickerOrder }
	]);
	const filtered = $derived(applyFacets(data.toys, facets, readParam));
	const visibleToys = $derived(filtered.visible);

	// The heading says what is on the page: one of the toybox's groups, the
	// reader's own filters, or everything.
	const group = $derived(hydrated ? groupForFilters($page.url.searchParams) : undefined);
	const isFiltered = $derived(filtered.rows.some((row) => row.active.size > 0));
	const heading = $derived(group?.label ?? (isFiltered ? 'Filtered toys' : 'The whole box'));
</script>

<Seo
	title="Every toy | Toybox | Jason Warren"
	description="Small browser toys built overnight by a scheduled Claude job: word games, calendar puzzles and narrative history."
/>

<div class="page">
	<header class="page__header">
		<p class="page__eyebrow">
			<a href="{base}/gallery" class="link">Gallery</a> /
			<a href="{base}/gallery/toybox{group ? `?by=${group.by}` : ''}" class="link">Toybox</a>
		</p>
		<h1>{heading}</h1>
		{#if group?.pitch}
			<p class="page__intro">{group.pitch}</p>
		{/if}
	</header>

	<GroupBySwitch current={group?.by ?? 'nothing'} />

	<!-- A group's heading already says why the list is short, so its rows stay
	     folded: on a phone they fill a screen before the first toy. -->
	<FilterPanel
		rows={filtered.rows}
		shown={visibleToys.length}
		total={data.toys.length}
		noun="toys"
		openWhenActive={!group}
	/>

	<ol class="toys">
		{#each visibleToys as toy (toy.slug)}
			{@const sticker = toySticker(toy)}
			<GalleryCard
				id={toy.slug}
				title={toy.title}
				action={{ href: toy.url, label: 'Play', subject: toy.title, external: true }}
				cornerSticker={sticker && stickerWords[sticker]}
				cornerStickerTone={sticker === 'stinker' ? 'scorn' : 'praise'}
				tape={toy.reworked ? "Director's Cut" : undefined}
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
					<time datetime={toy.date}>{formatDayMonthYear(toyDay(toy.date))}</time>
					{#if !toy.setting.includes(NO_SETTING)}
						· Setting: {toy.setting.join(', ')}
					{/if}
				{/snippet}
				{#snippet chips()}
					{#each toy.genres as genre (genre)}<TagChip label={genre} />{/each}
					{#each toy.themes as theme (theme)}<TagChip label={theme} />{/each}
				{/snippet}
				{#snippet detail()}
					<p>{toy.summary}</p>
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

	.toys {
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
</style>
