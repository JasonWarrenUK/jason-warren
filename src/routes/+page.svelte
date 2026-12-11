<script lang="ts">
	import { base } from '$app/paths';
	import Seo from '$lib/components/seo/Seo.svelte';
	import { liveryFor } from '$lib/livery.js';
	import { hubLinks } from '$lib/nav.js';
	import { doorLines } from '$lib/entry-doors.js';
	// The Goblin Mode door's livery faces, Latin glyphs only. The render
	// check fails if a door's display or body face never loads.
	import '@fontsource/cabin-sketch/latin-700.css';
	import '@fontsource/special-elite/latin-400.css';
	// The letterboard's plastic letters (the front page's own face).
	import '@fontsource/oswald/latin-400.css';
	import '@fontsource/oswald/latin-600.css';
	// The Gallery door wears the gallery's face.
	import '@fontsource-variable/bricolage-grotesque/opsz.css';
</script>

<Seo
	title="Jason Warren | Developer Goblin"
	description="Jason Warren's corner of the web: a developer portfolio, Goblin Mode for Claude Code and a gallery of games and explainers."
/>

<div class="entry" data-aesthetic="front">
	<!-- A felt letter board in a wooden frame: the lobby's one sign. -->
	<header class="board">
		<div class="board__felt">
			<h1 class="board__name">Jason Warren</h1>
			<p class="board__line">I make software, games and the occasional goblin.</p>
			<p class="board__line board__line--red">
				<span aria-hidden="true">↓</span> Pick a door <span aria-hidden="true">↓</span>
			</p>
		</div>
	</header>

	<ul class="doors" role="list">
		{#each hubLinks as hub, index (hub.path)}
			{@const livery = liveryFor(hub.path)}
			<li>
				<a
					href="{base}{hub.path}"
					class="door"
					data-livery={livery}
					rel={hub.served === 'proxied' ? 'external' : undefined}
				>
					{#if livery === 'goblin-mode'}
						<span class="door__tape" aria-hidden="true"></span>
						<span class="door__tape door__tape--right" aria-hidden="true"></span>
					{/if}
					<span class="door__number" aria-hidden="true">0{index + 1}</span>
					<h2 class="door__label">{hub.label}</h2>
					{#if doorLines[hub.path]}
						<p class="door__line">{doorLines[hub.path]}</p>
					{/if}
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

	/* ── The letterboard ── */

	.board {
		align-self: center;
		width: min(100%, 48rem);
		padding: var(--space-4);
		background-color: var(--front-frame);
		border-radius: var(--front-card-radius);
		box-shadow: var(--front-card-shadow);
	}

	.board__felt {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: var(--space-3);
		padding: var(--space-8) var(--space-6);
		text-align: center;
		text-transform: uppercase;
		font-family: var(--front-font-display);
		color: var(--front-ink);
		/* Ribbed felt: a groove every 11px. */
		background: var(--front-paper)
			repeating-linear-gradient(0deg, transparent 0 9px, var(--front-groove) 9px 11px);
		box-shadow: inset 0 2px 6px rgb(0 0 0 / 0.25);
	}

	/* h1 size comes from the global h1 clamp; the letter board sets it wide. */
	.board__name {
		font-family: var(--front-font-display);
		font-weight: 600;
		letter-spacing: 0.14em;
		line-height: 1.1;
		color: var(--front-ink);
	}

	.board__line {
		margin: 0;
		max-width: 32ch;
		text-wrap: balance;
		font-size: clamp(var(--text-lg), 2.6vw, var(--text-2xl));
		font-weight: 400;
		letter-spacing: 0.16em;
		line-height: 1.5;
	}

	.board__line--red {
		max-width: none;
		color: var(--front-accent);
	}

	.doors {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(17rem, 1fr));
		/* Taller rows than columns: the Goblin Mode door's tape pokes 0.8rem
		   above its top edge, and stacked on a phone it would otherwise land
		   on the door above's shadow. */
		gap: var(--space-10) var(--space-6);
	}

	/* Every door reads its look from --livery-* (see $lib/livery): the
	   destination's paper, ink, faces and shape. Only ornaments that one
	   livery alone has (the portfolio's top stripe, the goblin's tape) are
	   named per livery below. */
	.door {
		position: relative;
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
		height: 100%;
		min-height: 11rem;
		padding: var(--space-8) var(--space-6) var(--space-6);
		background-color: var(--livery-paper);
		color: var(--livery-ink);
		font-family: var(--livery-font-body);
		border: var(--livery-card-border);
		border-radius: var(--livery-card-radius);
		box-shadow: var(--livery-card-shadow);
		transform: rotate(var(--livery-card-tilt));
		text-decoration: none;
		transition:
			border-color var(--dur-micro) var(--ease-standard),
			transform var(--dur-micro) var(--ease-standard);
	}

	.door:hover {
		border-color: var(--livery-accent);
		transform: rotate(0deg) translateY(-3px);
	}

	.door:focus-visible {
		outline: 2px solid var(--color-primary-text);
		outline-offset: 3px;
	}

	.door__number {
		font-family: var(--font-mono);
		font-size: var(--text-sm);
		color: var(--livery-accent);
	}

	.door__label {
		font-family: var(--livery-font-display);
		font-size: var(--text-3xl);
		font-weight: 700;
		/* The global heading colour is this site's ink, not the livery's. */
		color: var(--livery-ink);
	}

	.door__line {
		margin: 0;
		font-size: var(--text-base);
		line-height: 1.4;
		color: var(--livery-ink-soft);
	}

	.door__go {
		margin-top: auto;
		font-size: var(--text-sm);
		font-weight: 600;
		color: var(--livery-pop);
	}

	/* Portfolio ornament: the survey-mark stripe along the top edge. */
	.door[data-livery='portfolio'] {
		border-top: 4px solid var(--portfolio-stripe);
	}

	/* Goblin Mode ornament: two strips of masking tape holding the sheet to
	   the page, in the goblin site's own tape colour. */
	.door[data-livery='goblin-mode'] .door__label {
		letter-spacing: 0.01em;
	}

	.door[data-livery='goblin-mode']:hover {
		border-color: var(--livery-ink);
	}

	.door__tape {
		position: absolute;
		top: -0.8rem;
		left: 1.75rem;
		width: 6rem;
		height: 1.6rem;
		background-color: var(--goblin-mode-tape);
		transform: rotate(-4deg);
	}

	.door__tape--right {
		left: auto;
		right: 2rem;
		width: 4.5rem;
		transform: rotate(5deg);
	}

	@media (prefers-reduced-motion: reduce) {
		/* Keeps its resting tilt; only the lift goes. */
		.door:hover {
			transform: rotate(var(--livery-card-tilt));
		}
	}
</style>
