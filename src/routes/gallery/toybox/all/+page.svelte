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
	import {
		TOY_SUBJECTS,
		filterHeading,
		groupForFilters,
		readToyFilter,
		toyValues
	} from '$lib/gallery/toy-groups.js';
	import { writeParam } from '$lib/url-write.js';
	import {
		BANGER_LABEL,
		FINE_LABEL,
		NO_DATE,
		ONE_SHOT_LABEL,
		REWORKED_LABEL,
		STINKER_LABEL,
		TOY_WHENS,
		currentToySlug,
		describeWhen,
		getToysNewestFirst,
		parseToyOrder,
		TOY_PROMPTS,
		promptChanges,
		promptLabel,
		toyDay,
		toyImagePath,
		toySticker,
		toyStickers,
		TOY_IMAGE_WIDTH,
		TOY_IMAGE_HEIGHT,
		type Toy,
		type ToyOrder
	} from '$lib/data/toybox.js';
	import { formatDayMonthYear } from '$lib/format-date.js';
	import type { PageData } from './$types';

	interface Props {
		data: PageData;
	}

	let { data }: Props = $props();

	// Rows: how it plays (?genres=), broadly and exactly what it is about
	// (?subjects=, ?themes=), the period it belongs to (?when=), the version
	// of the nightly prompt that built it (?prompt=) and
	// Jason's stickers (?banger=, the param it had before stinkers existed, so
	// old links still work). Every toy wears one verdict and can have a
	// Director's Cut as well, so it can answer to two chips in the row. In the rows with a fixed
	// order, a value gets a chip only once some toy carries it. A toy has to
	// match every chip picked, in whichever row.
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
		hydrated ? readToyFilter($page.url.searchParams, name) : new Set<string>();
	const stickerWords = {
		banger: BANGER_LABEL,
		// The label breaks after "Fine", never between "I" and "Guess".
		fine: FINE_LABEL.replace('I ', 'I\u00a0'),
		stinker: STINKER_LABEL
	} as const;
	const stickerTones = { banger: 'praise', fine: 'shrug', stinker: 'scorn' } as const;
	type Q = 'banger' | 'respectable' | 'slop' | 'squib' | 'stinker';
	type W = 'wrapped' | 'handled' | 'tattered';
	const words = {
		banger: 'Certified Banger',
		respectable: 'Respectable',
		slop: 'Not Bad For Slop',
		squib: 'Damp Squib',
		stinker: 'Proper Stinker'
	};
	const demos: Record<string, [Q, W]> = {
		'an-arch-never-sleeps': ['banger', 'wrapped'],
		'wheel-thrown': ['banger', 'handled'],
		'cover-story': ['banger', 'tattered'],
		'gone-to-seed': ['respectable', 'wrapped'],
		strandline: ['slop', 'handled'],
		'the-lie-of-the-land': ['respectable', 'tattered'],
		'desperate-great': ['squib', 'wrapped'],
		retrograde: ['stinker', 'handled'],
		'distance-number': ['stinker', 'tattered']
	};
	const demo = (toy: Toy): [Q, W] => demos[toy.slug] ?? ['slop', 'handled'];
	const inUse = (order: readonly string[], values: (toy: Toy) => string[]): string[] =>
		order.filter((value) => data.toys.some((toy) => values(toy).includes(value)));
	const facets: Facet<Toy>[] = $derived(
		[
			{
				param: 'banger',
				label: 'Sticker',
				values: toyStickers,
				order: [BANGER_LABEL, ONE_SHOT_LABEL, FINE_LABEL, STINKER_LABEL, REWORKED_LABEL]
			},
			{ param: 'genres', label: 'Genre', values: (toy: Toy) => toy.genres },
			{
				param: 'subjects',
				label: 'Subject',
				values: (toy: Toy) => toyValues(toy, 'subject'),
				order: TOY_SUBJECTS.map(({ label }) => label)
			},
			{
				param: 'themes',
				label: 'Theme',
				values: (toy: Toy) => toy.themes,
				within: 'subjects',
				sections: TOY_SUBJECTS.map(({ label, themes }) => ({ label, tags: themes }))
			},
			{ param: 'when', label: 'Set In', values: (toy: Toy) => toy.when, order: TOY_WHENS },
			{
				param: 'prompt',
				label: 'Prompt',
				values: (toy: Toy) => toyValues(toy, 'prompt'),
				order: TOY_PROMPTS.map(({ version }) => `v${version}`)
			}
		].map(({ order, ...facet }) => ({ ...facet, order: order && inUse(order, facet.values) }))
	);
	const filtered = $derived(applyFacets(data.toys, facets, readParam));

	// ?sort=newest, or the default: bangers first, stinkers last.
	const order: ToyOrder = $derived(
		hydrated ? parseToyOrder($page.url.searchParams.get('sort')) : 'best'
	);
	const visibleToys = $derived(
		order === 'newest'
			? getToysNewestFirst().filter(({ slug }) => filtered.visible.some((toy) => toy.slug === slug))
			: filtered.visible
	);

	// The heading says what is on the page: one of the toybox's groups, the
	// reader's own filters, or everything.
	const group = $derived(hydrated ? groupForFilters($page.url.searchParams) : undefined);
	const isFiltered = $derived(filtered.rows.some((row) => row.active.size > 0));
	const heading = $derived(
		group?.label ?? filterHeading(filtered.rows) ?? (isFiltered ? 'Filtered Toys' : 'The Whole Box')
	);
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
		{#if group?.by === 'when'}
			<p class="page__intro">
				{group.label === NO_DATE
					? 'The action could be happening at any time.'
					: 'The action happens in these years, however old its subject is.'}
			</p>
		{:else if group?.pitch}
			<p class="page__intro">{group.pitch}</p>
		{/if}
	</header>

	<GroupBySwitch current={group?.by ?? 'all'} total={data.toys.length} />

	<!-- A group's heading already says why the list is short, so its rows stay
	     folded: on a phone they fill a screen before the first toy. -->
	<FilterPanel
		rows={filtered.rows}
		shown={visibleToys.length}
		total={data.toys.length}
		noun="toys"
		openWhenActive={!group}
		sheet
	>
		{#snippet aside()}
			<div class="order" role="group" aria-label="Order">
				<button
					type="button"
					class="order__option"
					aria-pressed={order === 'best'}
					onclick={() => writeParam('sort', null)}>Best</button
				>
				<button
					type="button"
					class="order__option"
					aria-pressed={order === 'newest'}
					onclick={() => writeParam('sort', 'newest')}>Newest</button
				>
			</div>
		{/snippet}
	</FilterPanel>

	<ol class="toys">
		{#each visibleToys as toy (toy.slug)}
			{@const sticker = toySticker(toy)}
			{@const when = describeWhen(toy.when)}
			<GalleryCard
				id={toy.slug}
				title={toy.title}
				strapline={toy.strapline}
				row
				action={{ href: toy.url, label: 'Play', subject: toy.title, external: true }}
				quality={demo(toy)[0]}
				wear={demo(toy)[1]}
				cornerSticker={words[demo(toy)[0]]}
				tape={demo(toy)[1] === 'tattered' ? "Director's Cut" : undefined}
				image={toy.imageAlt
					? {
							src: `${base}${toyImagePath(toy.slug)}`,
							alt: toy.imageAlt,
							width: TOY_IMAGE_WIDTH,
							height: TOY_IMAGE_HEIGHT
						}
					: undefined}
			>
				{#snippet chips()}
					{#each toy.genres as genre (genre)}<TagChip label={genre} strong />{/each}
					<!-- Left off a phone's compact row, which has no room for them. -->
					<span class="toy__themes"
						>{#each toy.themes as theme (theme)}<TagChip label={theme} />{/each}</span
					>
				{/snippet}
				{#snippet detail()}
					<p>{toy.summary}</p>
					<p class="toy__facts">
						Built <time datetime={toy.date}>{formatDayMonthYear(toyDay(toy.date))}</time
						>{#if when}<br />Set in {when}{/if}
					</p>
					<div class="toy__prompt">
						<h3 class="toy__prompt-label">
							Prompt {promptLabel(
								TOY_PROMPTS.find(({ version }) => version === toy.prompt) ?? { version: toy.prompt }
							)}
						</h3>
						<p>{promptChanges(toy.prompt)}</p>
					</div>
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

	.toy__facts {
		font-family: var(--font-mono);
		font-size: var(--text-xs);
	}

	.toy__themes {
		display: contents;
	}

	/* Two-way order switch: the pressed option reads as the current one. */
	.order {
		display: inline-flex;
		border: 2px solid var(--color-border-strong);
		border-radius: var(--radius-sm);
		overflow: hidden;
	}

	.order__option {
		min-height: 2rem;
		padding: 0 var(--space-3);
		font: inherit;
		font-size: var(--text-sm);
		font-weight: 600;
		border: 0;
		background: none;
		color: var(--color-text-subtle);
		cursor: pointer;
	}

	.order__option[aria-pressed='true'] {
		background-color: var(--color-primary);
		color: var(--color-surface-raised);
	}

	.order__option:focus-visible {
		outline: 2px solid var(--color-accent-text);
		outline-offset: -4px;
	}

	/* Marked off the way the experiments' commentary is. */
	.toy__prompt {
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
		padding-left: var(--space-4);
		border-left: 2px solid var(--color-accent);
	}

	.toy__prompt-label {
		font-family: var(--font-mono);
		font-size: var(--text-xs);
		font-weight: 600;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: var(--color-accent-text);
	}

	.toy__prompt p {
		font-size: var(--text-sm);
		line-height: 1.65;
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

	/* Phones: less air above the first toy, and closer rows. */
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
			line-height: 1.5;
		}

		.toys {
			gap: var(--space-3);
		}

		.toys :global(.gcard--row .toy__themes) {
			display: none;
		}

		.order__option {
			min-height: 2.5rem;
			padding-inline: 0.625rem;
		}
	}
</style>
