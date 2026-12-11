<script lang="ts">
	import { base } from '$app/paths';
	import Seo from '$lib/components/seo/Seo.svelte';
	import { galleryRooms } from '$lib/gallery.js';
	// Only the Explainers room's livery uses these: the explainers site's own
	// display and body faces, so the card reads as the publication it opens.
	import '@fontsource-variable/fraunces/opsz.css';
	import '@fontsource/newsreader/latin-400.css';
</script>

<Seo
	title="Gallery | Jason Warren"
	description="Games, interactive explainers and small experiments by Jason Warren. No reading about the code required."
/>

<div class="page">
	<header class="page__header">
		<h1>Gallery</h1>
		<p class="page__intro">
			The things I've made that you can actually play with. Nothing here expects you to know or care
			how software works; if you do care, the <a href="{base}/portfolio" class="link">portfolio</a> has
			the workings.
		</p>
	</header>

	<ul class="rooms" role="list">
		{#each galleryRooms as room (room.path)}
			<li>
				<a
					href="{base}{room.path}"
					class="room"
					data-livery={room.livery}
					rel={room.served === 'proxied' ? 'external' : undefined}
				>
					<h2 class="room__label">{room.label}</h2>
					<p class="room__pitch">{room.pitch}</p>
				</a>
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

	.rooms {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr));
		gap: var(--space-6);
	}

	.room {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
		height: 100%;
		padding: var(--space-6);
		background-color: var(--color-surface-raised);
		border: 1px solid var(--color-border);
		border-radius: var(--radius-md);
		color: var(--color-text);
		text-decoration: none;
		transition:
			border-color var(--dur-micro) var(--ease-standard),
			transform var(--dur-micro) var(--ease-standard);
	}

	.room:hover {
		border-color: var(--color-accent);
		transform: translateY(-2px);
	}

	.room:focus-visible {
		outline: 2px solid var(--color-primary-text);
		outline-offset: 2px;
	}

	.room__label {
		font-size: var(--text-2xl);
		font-weight: 700;
	}

	.room__pitch {
		font-size: var(--text-base);
		line-height: 1.6;
		color: var(--color-text-subtle);
		margin: 0;
	}

	/* Explainers livery: a printed sheet from the explainers site, with its
	   paper, ink, square corners, Fraunces headline and hairline rule. That
	   site has no dark scheme, so the card stays paper in dark mode, a page
	   lying on a dark desk (see $lib/livery). */
	.room[data-livery='explainers'] {
		gap: var(--space-4);
		background-color: var(--color-explainers-paper);
		color: var(--color-explainers-ink);
		border-color: var(--color-explainers-rule);
		border-radius: 0;
		/* A sheet lying on the desk rather than a panel set into it. */
		box-shadow:
			0 1px 2px color-mix(in oklab, var(--color-explainers-ink) 12%, transparent),
			0 6px 16px color-mix(in oklab, var(--color-explainers-ink) 10%, transparent);
	}

	.room[data-livery='explainers']:hover {
		border-color: var(--color-explainers-mark);
	}

	.room[data-livery='explainers'] .room__label {
		padding-bottom: var(--space-3);
		border-bottom: 1px solid var(--color-explainers-rule);
		font-family: var(--font-explainers-display);
		font-size: var(--text-3xl);
		font-variation-settings: 'opsz' 144;
		font-weight: 700;
		line-height: 1.02;
		letter-spacing: -0.02em;
		/* The global heading colour is the site's own ink; this is theirs. */
		color: var(--color-explainers-ink);
	}

	.room[data-livery='explainers'] .room__pitch {
		font-family: var(--font-explainers-body);
		font-size: var(--text-lg);
		line-height: 1.55;
		color: var(--color-explainers-ink-mid);
	}

	@media (prefers-reduced-motion: reduce) {
		.room:hover {
			transform: none;
		}
	}
</style>
