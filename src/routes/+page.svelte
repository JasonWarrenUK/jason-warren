<script lang="ts">
	import { base } from '$app/paths';
	import Seo from '$lib/components/seo/Seo.svelte';
	import { hubLinks } from '$lib/nav.js';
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
					rel={hub.served === 'proxied' ? 'external' : undefined}
				>
					<span class="door__number" aria-hidden="true">0{index + 1}</span>
					<h2 class="door__label">{hub.label}</h2>
					<p class="door__pitch">{hub.pitch}</p>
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
		min-height: 16rem;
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

	.door__pitch {
		flex-grow: 1;
		font-size: var(--text-base);
		line-height: 1.6;
		color: var(--color-text-subtle);
		margin: 0;
	}

	.door__go {
		font-size: var(--text-sm);
		font-weight: 600;
		color: var(--color-primary-text);
	}

	@media (prefers-reduced-motion: reduce) {
		.door:hover {
			transform: none;
		}
	}
</style>
