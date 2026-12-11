<script lang="ts">
	import { base } from '$app/paths';
	import { browser } from '$app/environment';
	import { page } from '$app/stores';
	import Seo from '$lib/components/seo/Seo.svelte';
	import TagChip from '$lib/components/gallery/TagChip.svelte';
	import TagFilter from '$lib/components/gallery/TagFilter.svelte';
	import FilterDisclosure from '$lib/components/gallery/FilterDisclosure.svelte';
	import { countTags, filterByTags } from '$lib/gallery/tag-filter.js';
	import { encodeTagSet, decodeTagSet } from '$lib/url-state.js';
	import { writeParam, writeParams } from '$lib/url-write.js';
	import { GAME_IMAGE_HEIGHT, GAME_IMAGE_WIDTH, type Game } from '$lib/data/games.js';

	let { data } = $props();

	// Two filters, each the toybox's any-tag filter: who it's for in
	// ?players= and genre in ?tags=, so a filtered view can be linked and
	// prerender (no query string) renders everything. A game has to pass
	// both: "multiplayer" plus "card game" means multiplayer card games.
	const activePlayers = $derived(
		browser ? decodeTagSet($page.url.searchParams.get('players')) : new Set<string>()
	);
	const activeTags = $derived(
		browser ? decodeTagSet($page.url.searchParams.get('tags')) : new Set<string>()
	);
	const allGames = $derived(data.groups.flatMap((group) => group.games));
	const asPlayers = (game: Game): { game: Game; tags: string[] } => ({ game, tags: game.players });
	const playerCounts = $derived(countTags(allGames.map(asPlayers)));
	const tagCounts = $derived(countTags(allGames));
	const visibleGroups = $derived(
		data.groups
			.map((group) => ({
				...group,
				games: filterByTags(
					filterByTags(group.games.map(asPlayers), activePlayers).map(({ game }) => game),
					activeTags
				)
			}))
			.filter((group) => group.games.length > 0)
	);
	const shownCount = $derived(visibleGroups.reduce((sum, group) => sum + group.games.length, 0));
	const filtering = $derived(activePlayers.size > 0 || activeTags.size > 0);

	function toggleIn(param: 'players' | 'tags', current: Set<string>, tag: string): void {
		const next = new Set(current);
		if (next.has(tag)) next.delete(tag);
		else next.add(tag);
		writeParam(param, encodeTagSet(next));
	}

	function clearFilters(): void {
		writeParams({ players: null, tags: null });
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
			All free and all unfinished, which is half the fun: you get to watch them change. Most run
			right in your browser; the one that doesn't yet says so on its button.
		</p>
	</header>

	<div class="filters">
		<FilterDisclosure label="Filter" activeCount={activePlayers.size + activeTags.size}>
			<div class="filters__rows">
				<TagFilter
					label="Players"
					tags={playerCounts}
					active={activePlayers}
					ontoggle={(tag) => toggleIn('players', activePlayers, tag)}
					collapsible={false}
				/>
				<TagFilter
					label="Tags"
					tags={tagCounts}
					active={activeTags}
					ontoggle={(tag) => toggleIn('tags', activeTags, tag)}
					collapsible={false}
				/>
			</div>
		</FilterDisclosure>
		<div class="filters__status">
			<p aria-live="polite">
				{#if filtering}
					{shownCount} of {allGames.length} games
				{:else}
					All {allGames.length} games
				{/if}
			</p>
			{#if filtering}
				<button type="button" class="filters__clear" onclick={clearFilters}>Clear</button>
			{/if}
		</div>
	</div>

	{#each visibleGroups as { section, games } (section.id)}
		<section class="group" aria-labelledby="{section.id}-heading">
			<header class="group__header">
				<h2 id="{section.id}-heading">{section.title}</h2>
				<p class="group__intro">{section.intro}</p>
			</header>

			<ul class="games" role="list">
				{#each games as game (game.name)}
					<li class="game sticker" id={game.id}>
						<img
							class="game__shot sticker__shot"
							src="{base}{game.imageSrc}"
							alt={game.imageAlt}
							width={GAME_IMAGE_WIDTH}
							height={GAME_IMAGE_HEIGHT}
							loading="lazy"
							decoding="async"
						/>
						<div class="game__body">
							<h3 class="game__name">{game.name}</h3>
							{#if game.sharesWorldWith.length > 0}
								<p class="game__world">
									Same world as
									{#each game.sharesWorldWith as mate, index (mate.id)}{#if index > 0}
											and
										{/if}<a href="#{mate.id}" class="game__world-link">{mate.name}</a>{/each}
								</p>
							{/if}
							<p class="game__pitch">{game.pitch}</p>
							<ul class="game__tags game__players" aria-label="Players">
								{#each game.players as mode (mode)}
									<li><TagChip label={mode} /></li>
								{/each}
							</ul>
							<ul class="game__tags" aria-label="Tags">
								{#each game.tags as tag (tag)}
									<li><TagChip label={tag} /></li>
								{/each}
							</ul>
							<div class="game__actions">
								<a
									href={game.url}
									class="game__play"
									target="_blank"
									rel="noopener noreferrer"
									aria-label="{game.action}: {game.name} (opens in a new tab)">{game.action}</a
								>
								{#if game.projectSlug}
									<a href="{base}/portfolio/projects/{game.projectSlug}" class="link game__how"
										>How it was made</a
									>
								{/if}
							</div>
						</div>
					</li>
				{/each}
			</ul>
		</section>
	{/each}
</div>

<style>
	.filters {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
	}

	.filters__rows {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
	}

	.filters__status {
		display: flex;
		align-items: baseline;
		gap: var(--space-3);
		font-size: var(--text-sm);
		color: var(--color-text-muted);
	}

	.filters__status p {
		margin: 0;
	}

	.filters__clear {
		font: inherit;
		color: var(--color-primary-text);
		background: none;
		border: none;
		padding: 0;
		text-decoration: underline;
		text-underline-offset: 3px;
		cursor: pointer;
	}

	.filters__clear:hover {
		color: var(--color-primary);
	}

	.filters__clear:focus-visible {
		outline: 2px solid var(--color-primary);
		outline-offset: 2px;
	}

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
		grid-template-columns: repeat(auto-fill, minmax(20rem, 1fr));
		gap: var(--space-6);
	}

	.game {
		display: flex;
		flex-direction: column;
		overflow: hidden;
		background-color: var(--color-surface-raised);
		border: 1px solid var(--color-border);
		border-radius: var(--radius-md);
	}

	/* 16:10 captures; the ratio and width/height attributes reserve the box so
	   the grid does not jump as they load. Matches the toybox cards. */
	.game__shot {
		display: block;
		width: 100%;
		height: auto;
		aspect-ratio: 16 / 10;
		object-fit: cover;
		object-position: top left;
		border-bottom: 1px solid var(--color-border);
		background-color: var(--color-surface-sunken);
	}

	.game__body {
		flex-grow: 1;
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
		padding: var(--space-5) var(--space-6) var(--space-6);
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

	/* Arriving from a "Same world as" link: clear the sticky header, and say
	   which card the link meant. */
	.game {
		scroll-margin-top: calc(var(--site-header-height) + var(--space-6));
	}

	.game:target {
		border-color: var(--color-accent);
		box-shadow: 0 0 0 2px var(--color-accent);
	}

	.game__tags {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-1);
	}

	.game__name {
		font-size: var(--text-xl);
		font-weight: 700;
		color: var(--color-text);
	}

	.game__pitch {
		flex-grow: 1;
		font-size: var(--text-base);
		line-height: 1.6;
		color: var(--color-text-subtle);
		margin: 0;
	}

	.game__actions {
		display: flex;
		align-items: center;
		gap: var(--space-5);
		margin-top: var(--space-2);
	}

	.game__play {
		display: inline-flex;
		align-items: center;
		padding: var(--space-2) var(--space-5);
		font-weight: 600;
		/* Same ink-on-surface pairing as the JW badge, so it holds in both themes. */
		color: var(--color-surface-raised);
		background-color: var(--color-primary);
		border-radius: var(--radius-md);
		text-decoration: none;
		transition: opacity var(--dur-micro) var(--ease-standard);
	}

	.game__play:hover {
		opacity: 0.88;
	}

	.game__play:focus-visible,
	.link:focus-visible {
		outline: 2px solid var(--color-primary-text);
		outline-offset: 2px;
	}

	.game__play,
	.game__how {
		white-space: nowrap;
	}

	.game__how {
		font-size: var(--text-sm);
	}
</style>
