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
	import { toyImagePath, TOY_IMAGE_WIDTH, TOY_IMAGE_HEIGHT } from '$lib/data/toybox.js';
	import { formatDayMonthYear } from '$lib/format-date.js';
	import type { PageData } from './$types';

	interface Props {
		data: PageData;
	}

	let { data }: Props = $props();

	// Active tags live in ?tags= so a filtered view can be linked. Prerender
	// has no query string, so the server always renders the full list.
	const activeTags = $derived(
		browser ? decodeTagSet($page.url.searchParams.get('tags')) : new Set<string>()
	);
	const tagCounts = $derived(countTags(data.toys));
	const visibleToys = $derived(filterByTags(data.toys, activeTags));

	function toggleTag(tag: string): void {
		const next = new Set(activeTags);
		if (next.has(tag)) next.delete(tag);
		else next.add(tag);
		writeParam('tags', encodeTagSet(next));
	}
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
		<p class="page__count">Newest first. Each opens on claude.ai in a new tab.</p>
	</header>

	<TagFilter
		tags={tagCounts}
		active={activeTags}
		ontoggle={toggleTag}
		onclear={() => writeParam('tags', null)}
		shown={visibleToys.length}
		total={data.toys.length}
		noun="toys"
	/>

	<ol class="toys">
		{#each visibleToys as toy (toy.slug)}
			<li class="toy sticker" id={toy.slug}>
				{#if toy.imageAlt}
					<img
						class="toy__shot sticker__shot"
						src="{base}{toyImagePath(toy.slug)}"
						alt={toy.imageAlt}
						width={TOY_IMAGE_WIDTH}
						height={TOY_IMAGE_HEIGHT}
						loading="lazy"
						decoding="async"
					/>
				{/if}
				<div class="toy__body">
					<time class="toy__date" datetime={toy.date}>{formatDayMonthYear(toy.date)}</time>
					<h2 class="toy__title">
						<a
							href={toy.url}
							class="toy__link"
							target="_blank"
							rel="noopener noreferrer"
							aria-label="{toy.title} (opens in new tab)">{toy.title}</a
						>
					</h2>
					<p class="toy__summary">{toy.summary}</p>
					<ul class="toy__tags" aria-label="Tags">
						{#each toy.tags as tag (tag)}
							<li><TagChip label={tag} /></li>
						{/each}
					</ul>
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
	}

	/* The whole card is the hit area: the title link's ::after stretches over
	   it, so the summary stays selectable text and there is one link per toy
	   for screen readers rather than a wrapped block of prose. */
	.toy {
		position: relative;
		display: flex;
		flex-direction: column;
		overflow: hidden;
		background-color: var(--color-surface-raised);
		border: 1px solid var(--color-border);
		border-radius: var(--radius-md);
		transition: border-color var(--dur-micro) var(--ease-standard);
	}

	.toy:hover,
	.toy:focus-within {
		border-color: var(--color-primary);
	}

	/* Screenshots are 16:10 in-play captures; the ratio and the width/height
	   attributes reserve the space so the grid does not jump as they load. */
	.toy__shot {
		display: block;
		width: 100%;
		height: auto;
		aspect-ratio: 16 / 10;
		object-fit: cover;
		object-position: top left;
		border-bottom: 1px solid var(--color-border);
		background-color: var(--color-surface-sunken);
	}

	.toy__body {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
		padding: var(--space-5);
		flex: 1;
	}

	.toy__tags {
		list-style: none;
		margin: auto 0 0;
		padding: var(--space-2) 0 0;
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-1);
	}

	.toy__date {
		font-family: var(--font-mono);
		font-size: var(--text-xs);
		color: var(--color-text-muted);
	}

	.toy__title {
		font-size: var(--text-xl);
		font-weight: 700;
		color: var(--color-text);
	}

	.toy__link {
		color: inherit;
		text-decoration: none;
	}

	.toy__link::after {
		content: '';
		position: absolute;
		inset: 0;
		border-radius: inherit;
	}

	.toy__link:focus-visible {
		outline: none;
	}

	.toy:focus-within {
		outline: 2px solid var(--color-primary);
		outline-offset: 2px;
	}

	.toy:hover .toy__link {
		color: var(--color-primary-text);
	}

	.toy__summary {
		font-size: var(--text-base);
		line-height: 1.6;
		color: var(--color-text-subtle);
		margin: 0;
	}
</style>
