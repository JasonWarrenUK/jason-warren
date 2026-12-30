<script lang="ts">
	import { base } from '$app/paths';
	import { onMount } from 'svelte';
	import { page } from '$app/stores';
	import Seo from '$lib/components/seo/Seo.svelte';
	import TagChip from '$lib/components/gallery/TagChip.svelte';
	import FilterPanel from '$lib/components/gallery/FilterPanel.svelte';
	import GalleryCard from '$lib/components/gallery/GalleryCard.svelte';
	import CardActions from '$lib/components/gallery/CardActions.svelte';
	import { applyFacets, type Facet } from '$lib/gallery/facets.js';
	import { authorshipFacet } from '$lib/gallery/authorship.js';
	import type { CardAction } from '$lib/gallery/card-action.js';
	import { decodeTagSet } from '$lib/url-state.js';
	import { formatMonthYear } from '$lib/format-date.js';
	import { GAME_IMAGE_HEIGHT, GAME_IMAGE_WIDTH, type Game } from '$lib/data/games.js';

	let { data } = $props();

	// Up to three rows, each its own URL param so a filtered view can be
	// linked, and prerender (no query string) renders everything. Any chip
	// within a row; a game has to pass every row with a selection.
	//   Players (?players=): who plays it. Kept off the cards, filter only.
	//   Tags (?tags=): genre and subject.
	//   Made (?made=): who built it. Only shown while the page has both solo
	//   and collaborative games, so it never offers a choice of one.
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
	const allGames = $derived(data.groups.flatMap((group) => group.games));
	const facets: Facet<Game>[] = $derived([
		{ param: 'players', label: 'Players', values: (game) => game.players },
		{ param: 'tags', label: 'Tags', values: (game) => game.tags },
		...[authorshipFacet(allGames)].filter((facet) => facet !== null)
	]);
	const filtered = $derived(applyFacets(allGames, facets, readParam));
	const shownIds = $derived(new Set(filtered.visible.map((game) => game.id)));

	// Sections run newest first, by their most recent game, so each header
	// shows that date: it is what puts Released last (Jason, 12 Dec 2026). It
	// is taken before filtering, so the date stays the section's own.
	const visibleGroups = $derived(
		data.groups
			.map((group) => ({
				...group,
				latest: group.games[0].lastWorkedOn,
				games: group.games.filter((game) => shownIds.has(game.id))
			}))
			.filter((group) => group.games.length > 0)
	);
	const shownCount = $derived(visibleGroups.reduce((sum, group) => sum + group.games.length, 0));

	const shortLabels: Partial<Record<Game['action'], string>> = {
		'See it on GitHub': 'GitHub',
		'Read the notes': 'Notes'
	};

	function actionsFor(game: Game): CardAction[] {
		const actions: CardAction[] = [
			{
				href: game.url,
				label: game.action,
				shortLabel: shortLabels[game.action],
				subject: game.name,
				external: true
			}
		];
		if (game.url !== game.repoUrl) {
			actions.push({ href: game.repoUrl, label: 'GitHub', subject: game.name, external: true });
		}
		if (game.projectSlug) {
			actions.push({
				href: `${base}/portfolio/projects/${game.projectSlug}`,
				label: 'How it was made',
				subject: game.name,
				external: false
			});
		}
		return actions;
	}
</script>

<Seo
	title="Games | Jason Warren"
	description="Browser games and tabletop helpers by Jason Warren, mostly works in progress."
/>

<div class="page">
	<header class="page__header">
		<p class="page__eyebrow"><a href="{base}/gallery" class="link">Gallery</a></p>
		<h1>Games</h1>
		<p class="page__intro">All free, mostly unfinished, all completely commercially DOA.</p>
	</header>

	<FilterPanel rows={filtered.rows} shown={shownCount} total={allGames.length} noun="games" sheet />

	{#each visibleGroups as { section, games, latest } (section.id)}
		<section class="group" aria-labelledby="{section.id}-heading">
			<header class="group__header">
				<h2 id="{section.id}-heading">{section.title}</h2>
				<p class="group__latest">
					Most recent: <time datetime={latest}>{formatMonthYear(latest)}</time>
				</p>
				<p class="group__intro">{section.intro}</p>
			</header>

			<ul class="games" role="list" data-wide-orphan>
				{#each games as game (game.id)}
					<GalleryCard
						id={game.id}
						title={game.name}
						strapline={game.strapline}
						action={actionsFor(game)[0]}
						collaborators={game.collaborators}
						level={3}
						row
						image={{
							src: `${base}${game.imageSrc}`,
							alt: game.imageAlt,
							width: GAME_IMAGE_WIDTH,
							height: GAME_IMAGE_HEIGHT
						}}
					>
						{#snippet meta()}
							Last worked on <time datetime={game.lastWorkedOn}
								>{formatMonthYear(game.lastWorkedOn)}</time
							>
						{/snippet}
						{#snippet chips()}
							{#each game.tags as tag (tag)}<TagChip label={tag} />{/each}
						{/snippet}
						{#snippet detail()}
							{#if game.sharesWorldWith.length > 0}
								<p class="game__world">
									Same world as
									{#each game.sharesWorldWith as mate, index (mate.id)}{#if index > 0}
											and
										{/if}<a href="#{mate.id}" class="game__world-link">{mate.name}</a>{/each}
								</p>
							{/if}
							<p>{game.pitch}</p>
							{#if actionsFor(game).length > 1}
								<CardActions actions={actionsFor(game).slice(1)} />
							{/if}
						{/snippet}
					</GalleryCard>
				{/each}
			</ul>
		</section>
	{/each}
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

	.group {
		display: flex;
		flex-direction: column;
		gap: var(--space-6);
	}

	.group__header {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
	}

	/* Set like the cards' own date line, so the two read as the same scale.
	   It comes after the heading in the source, so the heading is what a
	   screen reader's heading list lands on, and sits above it on screen. */
	.group__latest {
		order: -1;
		margin: 0;
		font-family: var(--font-mono);
		font-size: var(--text-xs);
		color: var(--color-text-muted);
	}

	.group__header h2 {
		font-size: var(--text-2xl);
		font-weight: 700;
		color: var(--color-text);
	}

	.group__intro {
		font-size: var(--text-base);
		color: var(--color-text-subtle);
		max-width: var(--measure-lead);
		margin: 0;
	}

	.games {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 20rem), 1fr));
		gap: var(--space-6);
		align-items: start;
		/* An opened card takes a whole row (see GalleryCard); dense lets the
		   cards after it fill the cells it left, so no hole opens up. */
		grid-auto-flow: dense;
		container: gallery-grid / inline-size;
	}

	.game__world {
		align-self: flex-start;
		margin: 0;
		padding: 2px var(--space-2);
		font-family: var(--font-mono);
		font-size: var(--text-xs);
		color: var(--color-accent-text);
		background-color: var(--color-accent-bg);
		border-radius: var(--radius-sm);
	}

	.game__world-link {
		color: inherit;
		text-decoration: underline;
		text-underline-offset: 2px;
	}

	.game__world-link:focus-visible {
		outline: 2px solid var(--color-primary-text);
		outline-offset: 2px;
	}

	.link:focus-visible {
		outline: 2px solid var(--color-primary-text);
		outline-offset: 2px;
	}
	/* Compact rows on a phone (GalleryCard's `row`), so they sit closer. */
	@media (max-width: 46.49rem) {
		.page {
			gap: var(--space-8);
			padding-top: var(--space-8);
		}

		.games {
			gap: var(--space-3);
		}
	}
</style>
