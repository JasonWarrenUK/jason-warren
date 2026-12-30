<script lang="ts">
	import { base } from '$app/paths';
	import Seo from '$lib/components/seo/Seo.svelte';
	import LatestAdditions from '$lib/components/gallery/LatestAdditions.svelte';
	import { galleryRooms } from '$lib/gallery.js';
	import { liveryFor } from '$lib/livery.js';
	// The Explainers room's livery faces: the explainers site's own display
	// and body type. The render check fails if a room's faces never load.
	import '@fontsource-variable/fraunces/opsz.css';
	import '@fontsource/newsreader/latin-400.css';

	let { data } = $props();
</script>

<Seo
	title="Gallery | Jason Warren"
	description="Games, interactive explainers, experiments and an ongoing AI toybox laboratory."
/>

<div class="page">
	<header class="page__header">
		<h1>Gallery</h1>
		<p class="page__intro">
			Games, interactive explainers, experiments and an ongoing AI toybox laboratory. Head to the <a
				href="{base}/portfolio"
				class="link">portfolio</a
			> for more serious work.
		</p>
	</header>

	<LatestAdditions additions={data.latest} />

	<ul class="rooms" role="list">
		{#each galleryRooms as room (room.path)}
			{@const livery = liveryFor(room.path)}
			<li>
				<a
					href="{base}{room.path}"
					class="room"
					data-livery={livery}
					rel={room.served === 'proxied' ? 'external' : undefined}
				>
					<img
						class="room__shot"
						src="{base}{room.image}"
						alt=""
						width="1280"
						height="800"
						loading="lazy"
						decoding="async"
					/>
					<div class="room__text">
						<h2 class="room__label">{room.label}</h2>
						<p class="room__pitch">{room.pitch}</p>
						{#if data.counts[room.path]}
							<p class="room__count">{data.counts[room.path]}</p>
						{/if}
					</div>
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

	/* Two by two: four rooms never leave one alone on a row. */
	.rooms {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: var(--space-8);
	}

	/* Every room reads its look from --livery-* (see $lib/livery). Only
	   ornaments one livery alone has are named per livery below. */
	.room {
		display: flex;
		flex-direction: column;
		height: 100%;
		overflow: hidden;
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

	.room:hover {
		border-color: var(--livery-accent);
		transform: rotate(0deg) translateY(-2px);
	}

	.room__shot {
		display: block;
		width: 100%;
		height: auto;
		aspect-ratio: 16 / 10;
		object-fit: cover;
		object-position: top left;
		border-bottom: var(--livery-card-border);
	}

	.room__text {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
		padding: var(--space-6);
		flex: 1;
	}

	.room__count {
		margin: auto 0 0;
		font-family: var(--font-mono);
		font-size: var(--text-sm);
		color: var(--livery-ink-soft);
	}

	.room:focus-visible {
		outline: 2px solid var(--color-primary-text);
		outline-offset: 2px;
	}

	.room__label {
		font-family: var(--livery-font-display);
		font-size: var(--text-2xl);
		font-weight: 700;
		/* The global heading colour is this site's ink, not the livery's. */
		color: var(--livery-ink);
	}

	.room__pitch {
		font-size: var(--text-base);
		line-height: 1.6;
		color: var(--livery-ink-soft);
		margin: 0;
	}

	/* Explainers ornament: the site's collection card, with its marked left
	   edge, a big optical-size Fraunces headline over a hairline rule and a
	   reading-size pitch. */
	.room[data-livery='explainers'] {
		border-left: 3px solid var(--livery-accent);
	}

	.room[data-livery='explainers'] .room__text {
		gap: var(--space-4);
	}

	.room[data-livery='explainers'] .room__label {
		padding-bottom: var(--space-3);
		border-bottom: 1px solid var(--livery-rule);
		font-size: var(--text-3xl);
		font-variation-settings: 'opsz' 144;
		line-height: 1.02;
		letter-spacing: -0.02em;
	}

	.room[data-livery='explainers'] .room__pitch {
		font-size: var(--text-lg);
		line-height: 1.55;
	}

	/* Still two by two on a phone, with everything a size down to suit. */
	@media (max-width: 46.49rem) {
		.page {
			gap: var(--space-6);
			padding-top: var(--space-8);
		}

		.rooms {
			gap: var(--space-5) var(--space-4);
		}

		.room__text,
		.room[data-livery='explainers'] .room__text {
			gap: var(--space-2);
			padding: var(--space-3);
		}

		.room__label {
			font-size: var(--text-lg);
		}

		.room[data-livery='explainers'] .room__label {
			padding-bottom: var(--space-2);
			font-size: var(--text-xl);
		}

		.room__pitch,
		.room[data-livery='explainers'] .room__pitch {
			font-size: var(--text-sm);
			line-height: 1.4;
		}

		.room__count {
			font-size: var(--text-xs);
		}
	}

	/* "Experiments" has to fit on one line on the narrowest phones. */
	@media (max-width: 23rem) {
		.room__label {
			font-size: var(--text-base);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.room:hover {
			transform: rotate(var(--livery-card-tilt));
		}
	}
</style>
