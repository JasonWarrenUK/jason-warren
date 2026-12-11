<script lang="ts">
	import { base } from '$app/paths';
	import { onMount } from 'svelte';
	import { page } from '$app/stores';
	import Seo from '$lib/components/seo/Seo.svelte';
	import TagChip from '$lib/components/gallery/TagChip.svelte';
	import FilterPanel from '$lib/components/gallery/FilterPanel.svelte';
	import GalleryCard from '$lib/components/gallery/GalleryCard.svelte';
	import CardActions from '$lib/components/gallery/CardActions.svelte';
	import Credits from '$lib/components/gallery/Credits.svelte';
	import { countField, filterByField, type FilterRowSpec } from '$lib/gallery/tag-filter.js';
	import { authorshipCounts, filterByAuthorship } from '$lib/gallery/authorship.js';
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
	const activePlayers = $derived(readParam('players'));
	const activeTags = $derived(readParam('tags'));
	const activeMade = $derived(readParam('made'));
	const playersOf = (game: Game): string[] => game.players;
	const tagsOf = (game: Game): string[] => game.tags;

	const allGames = $derived(data.groups.flatMap((group) => group.games));
	const madeCounts = $derived(authorshipCounts(allGames));
	const rows: FilterRowSpec[] = $derived([
		{
			param: 'players',
			label: 'Players',
			counts: countField(allGames, playersOf),
			active: activePlayers
		},
		{ param: 'tags', label: 'Tags', counts: countField(allGames, tagsOf), active: activeTags },
		...(madeCounts
			? [{ param: 'made', label: 'Made', counts: madeCounts, active: activeMade }]
			: [])
	]);

	function matches(games: Game[]): Game[] {
		const byPlayers = filterByField(games, playersOf, activePlayers);
		const byTags = filterByField(byPlayers, tagsOf, activeTags);
		return madeCounts ? filterByAuthorship(byTags, activeMade) : byTags;
	}

	const visibleGroups = $derived(
		data.groups
			.map((group) => ({ ...group, games: matches(group.games) }))
			.filter((group) => group.games.length > 0)
	);
	const shownCount = $derived(visibleGroups.reduce((sum, group) => sum + group.games.length, 0));

	function actionsFor(game: Game): CardAction[] {
		const actions: CardAction[] = [
			{ href: game.url, label: game.action, subject: game.name, external: true }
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
	description="Browser games and tabletop helpers by Jason Warren, all works in progress. Free, no install."
/>

<div class="page">
	<header class="page__header">
		<p class="page__eyebrow"><a href="{base}/gallery" class="link">Gallery</a></p>
		<h1>Games</h1>
		<p class="page__intro">
			All free and nearly all unfinished, which is half the fun: you get to watch them change. Most
			run right in your browser; the ones that don't yet say so on their buttons.
		</p>
	</header>

	<FilterPanel {rows} shown={shownCount} total={allGames.length} noun="games" />

	{#each visibleGroups as { section, games } (section.id)}
		<section class="group" aria-labelledby="{section.id}-heading">
			<header class="group__header">
				<h2 id="{section.id}-heading">{section.title}</h2>
				<p class="group__intro">{section.intro}</p>
			</header>

			<ul class="games" role="list">
				{#each games as game (game.id)}
					<GalleryCard
						id={game.id}
						title={game.name}
						level={3}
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
							<Credits logins={game.collaborators} />
							<CardActions actions={actionsFor(game)} />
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
		/* An opened card grows on its own; its row-mates keep their height. */
		align-items: start;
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
</style>
