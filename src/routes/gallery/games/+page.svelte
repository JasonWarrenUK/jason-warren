<script lang="ts">
	import { base } from '$app/paths';
	import Seo from '$lib/components/seo/Seo.svelte';

	let { data } = $props();
</script>

<Seo
	title="Games | Jason Warren"
	description="Browser games by Jason Warren: narrative games, a language that evolves while you watch and a card game or two. Free, no install."
/>

<div class="page">
	<header class="page__header">
		<p class="page__eyebrow"><a href="{base}/gallery" class="link">Gallery</a></p>
		<h1>Games</h1>
		<p class="page__intro">
			All of these run in your browser and cost nothing. Some are finished, some are still being
			built and all of them would like to be played.
		</p>
	</header>

	<ul class="games" role="list">
		{#each data.games as game (game.name)}
			<li class="game">
				<h2 class="game__name">{game.name}</h2>
				<p class="game__pitch">{game.pitch}</p>
				<div class="game__actions">
					<a
						href={game.playUrl}
						class="game__play"
						target="_blank"
						rel="noopener noreferrer"
						aria-label="Play {game.name} (opens in a new tab)">Play</a
					>
					{#if game.projectSlug}
						<a href="{base}/projects/{game.projectSlug}" class="link game__how">How it was made</a>
					{/if}
				</div>
			</li>
		{/each}
	</ul>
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

	.games {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(20rem, 1fr));
		gap: var(--space-6);
	}

	.game {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
		padding: var(--space-6);
		background-color: var(--color-surface-raised);
		border: 1px solid var(--color-border);
		border-radius: var(--radius-md);
	}

	.game__name {
		font-size: var(--text-2xl);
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

	.game__how {
		font-size: var(--text-sm);
	}
</style>
