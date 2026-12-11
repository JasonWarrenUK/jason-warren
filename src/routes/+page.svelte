<script lang="ts">
	import { base } from '$app/paths';
	import Seo from '$lib/components/seo/Seo.svelte';
	import { hubLinks } from '$lib/nav.js';
	// Only the Goblin Mode door's livery uses it, and only in Latin glyphs.
	import '@fontsource/cabin-sketch/latin-700.css';
</script>

<Seo
	title="Jason Warren • Developer Goblin"
	description="Jason Warren's corner of the web: a developer portfolio, Goblin Mode for Claude Code and a gallery of games and explainers."
/>

<div class="entry">
	<header class="entry__header">
		<h1 class="entry__name">Jason Warren</h1>
		<p class="entry__lede">I make software, games and the occasional goblin. Pick a door.</p>
	</header>

	<ul class="doors" role="list">
		{#each hubLinks as hub, index (hub.path)}
			<li>
				<a
					href="{base}{hub.path}"
					class="door"
					data-livery={hub.livery}
					rel={hub.served === 'proxied' ? 'external' : undefined}
				>
					{#if hub.livery === 'goblin-mode'}
						<span class="door__tape" aria-hidden="true"></span>
						<span class="door__tape door__tape--right" aria-hidden="true"></span>
					{/if}
					<span class="door__number" aria-hidden="true">0{index + 1}</span>
					<h2 class="door__label">{hub.label}</h2>
					<span class="door__go" aria-hidden="true">Go in →</span>
				</a>
			</li>
		{/each}
	</ul>
</div>

<style>
	.entry {
		max-width: var(--layout-max-width);
		margin: 0 auto;
		padding: var(--space-16) var(--layout-padding) var(--space-20);
		display: flex;
		flex-direction: column;
		gap: var(--space-12);
	}

	.entry__header {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
	}

	/* h1 size comes from the global h1 clamp. */

	.entry__lede {
		font-size: var(--text-lg);
		color: var(--color-text-subtle);
		line-height: 1.6;
		max-width: var(--measure-lead);
		margin: 0;
	}

	.doors {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(17rem, 1fr));
		gap: var(--space-6);
	}

	.door {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
		height: 100%;
		min-height: 11rem;
		padding: var(--space-8) var(--space-6) var(--space-6);
		background-color: var(--color-surface-raised);
		border: 1px solid var(--color-border);
		border-top: 4px solid var(--color-accent);
		border-radius: var(--radius-md);
		color: var(--color-text);
		text-decoration: none;
		transition:
			border-color var(--dur-micro) var(--ease-standard),
			transform var(--dur-micro) var(--ease-standard);
	}

	.door:hover {
		border-color: var(--color-accent);
		transform: translateY(-3px);
	}

	.door:focus-visible {
		outline: 2px solid var(--color-primary-text);
		outline-offset: 3px;
	}

	.door__number {
		font-family: var(--font-mono);
		font-size: var(--text-sm);
		color: var(--color-accent-text);
	}

	.door__label {
		font-size: var(--text-3xl);
		font-weight: 700;
	}

	.door__go {
		margin-top: auto;
		font-size: var(--text-sm);
		font-weight: 600;
		color: var(--color-primary-text);
	}

	/* Goblin Mode livery: a sheet off the goblin's desk, wonky edges, hard
	   shadow and two strips of masking tape holding it to the page. Same
	   materials as the site it opens onto (see $lib/livery). */
	.door[data-livery='goblin-mode'] {
		position: relative;
		background-color: var(--color-goblin-paper);
		color: var(--color-goblin-ink);
		border: 2px solid var(--color-goblin-ink);
		border-radius: 255px 18px 225px 16px / 16px 225px 18px 255px;
		box-shadow: 3px 4px 0 var(--color-goblin-shadow);
		transform: rotate(-1.2deg);
	}

	.door[data-livery='goblin-mode']:hover {
		border-color: var(--color-goblin-ink);
		transform: rotate(0deg) translateY(-3px);
	}

	.door[data-livery='goblin-mode'] .door__number,
	.door[data-livery='goblin-mode'] .door__go {
		color: var(--color-goblin-accent);
	}

	.door[data-livery='goblin-mode'] .door__label {
		font-family: 'Cabin Sketch', var(--font-display);
		letter-spacing: 0.01em;
	}

	.door__tape {
		position: absolute;
		top: -0.8rem;
		left: 1.75rem;
		width: 6rem;
		height: 1.6rem;
		background-color: var(--color-goblin-tape);
		opacity: 0.9;
		transform: rotate(-4deg);
	}

	.door__tape--right {
		left: auto;
		right: 2rem;
		width: 4.5rem;
		transform: rotate(5deg);
	}

	@media (prefers-reduced-motion: reduce) {
		.door:hover {
			transform: none;
		}

		/* Keeps its resting tilt; only the lift goes. */
		.door[data-livery='goblin-mode']:hover {
			transform: rotate(-1.2deg);
		}
	}
</style>
