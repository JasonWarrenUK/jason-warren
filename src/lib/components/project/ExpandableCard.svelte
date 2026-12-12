<script lang="ts">
	import { base } from '$app/paths';
	import { slide } from 'svelte/transition';
	import type { Snippet } from 'svelte';

	interface Props {
		slug: string;
		name: string;
		/** Short card face, shown collapsed. */
		blurb: string;
		/** The full detail, rendered when expanded. Its textual region should link
		 *  to the detail page; interactive controls (links, tags) sit outside it. */
		expanded: Snippet;
		/** Heading level for the closed card's name, to fit the page's outline. */
		level?: 2 | 3;
	}

	let { slug, name, blurb, expanded, level = 3 }: Props = $props();

	let open = $state(false);
	const headingTag = $derived(`h${level}`);

	// Slide is the only motion. svelte/transition needs a numeric ms duration,
	// so read --dur-base off the resolved CSS rather than hand-picking a
	// value that could drift from the token scale — --motion-scale already
	// collapses it to 0 under reduced motion, so no separate matchMedia
	// check is needed here. Transitions never run on the initial (collapsed)
	// SSR render, only on toggle.
	//
	// --dur-base is a calc() expression (tokens.css), and getComputedStyle
	// only resolves calc() into a real value if the property is registered
	// with @property. Unregistered, it would return the literal, unparsed
	// text "calc(240ms * 1)" and parseFloat would silently give NaN → 0,
	// so the slide would never animate. tokens.css registers the duration
	// scale for exactly this reason.
	//
	// Registered <time> custom properties always serialise in seconds
	// ("0.24s"), regardless of the unit used when the value was written,
	// same as getComputedStyle(el).transitionDuration. parseFloat alone
	// would read that as 0.24ms, so the "s" suffix is converted explicitly;
	// the `|| 0` fallback stays as a guard against a value failing to
	// resolve at all, not as the expected path.
	function slideDuration(): number {
		if (typeof window === 'undefined') return 0;
		const raw = getComputedStyle(document.documentElement).getPropertyValue('--dur-base').trim();
		const value = parseFloat(raw) || 0;
		return raw.endsWith('ms') ? value : value * 1000;
	}
</script>

<article class="ecard" class:ecard--open={open}>
	{#if open}
		<button
			type="button"
			class="ecard__thumb ecard__thumb--button"
			aria-label="Collapse {name}"
			aria-expanded="true"
			onclick={() => (open = false)}
		>
			<img
				class="ecard__img"
				src="{base}/og/{slug}.png"
				alt="{name} social card"
				width="1200"
				height="630"
				loading="lazy"
			/>
		</button>

		<div class="ecard__detail" transition:slide={{ duration: slideDuration() }}>
			{@render expanded()}
		</div>
	{:else}
		<!-- Closed face, built like the gallery's cards: the expand toggle sits
		     in the heading and its ::after covers the face, so the picture and
		     blurb open it; the case-study link is a real link lifted above that
		     overlay, so it can be crawled, middle-clicked and long-pressed. -->
		<div class="ecard__collapsed">
			<span class="ecard__thumb">
				<img
					class="ecard__img"
					src="{base}/og/{slug}.png"
					alt="{name} social card"
					width="1200"
					height="630"
					loading="lazy"
				/>
			</span>
			<span class="ecard__face">
				<svelte:element this={headingTag} class="ecard__heading">
					<button
						type="button"
						class="ecard__toggle"
						aria-expanded="false"
						onclick={() => (open = true)}
					>
						<span class="ecard__name">{name}</span>
					</button>
				</svelte:element>
				<span class="ecard__blurb">{blurb}</span>
				<span class="ecard__foot">
					<a class="ecard__link" href="{base}/portfolio/projects/{slug}">
						Case study<span class="ecard__name"> for {name}</span> →
					</a>
					<span class="ecard__expand" aria-hidden="true">Expand +</span>
				</span>
			</span>
		</div>
	{/if}
</article>

<style>
	.ecard {
		display: flex;
		flex-direction: column;
		background-color: var(--color-surface-raised);
		border: 1px solid var(--color-border);
		border-radius: 10px;
		overflow: hidden;
		transition:
			border-color var(--dur-base) var(--ease-standard),
			box-shadow var(--dur-base) var(--ease-standard);
	}

	.ecard:hover {
		border-color: var(--color-border-strong);
		box-shadow: var(--shadow-warm-sm);
	}

	/* Collapsed face: the heading's toggle covers the tile, so the whole tile
	   still opens the card; only the case-study link sits above it. */
	.ecard__collapsed {
		position: relative;
		display: flex;
		flex-direction: column;
		flex: 1;
		cursor: pointer;
	}

	.ecard__heading {
		margin: 0;
	}

	.ecard__toggle {
		padding: 0;
		border: 0;
		background: none;
		color: inherit;
		font: inherit;
		cursor: pointer;
	}

	.ecard__toggle::after {
		content: '';
		position: absolute;
		inset: 0;
	}

	.ecard__toggle:focus-visible {
		outline: none;
	}

	.ecard__collapsed:has(.ecard__toggle:focus-visible) {
		outline: 2px solid var(--color-primary-text);
		outline-offset: -2px;
	}

	/* The name is already lettered on the social card above it, so on screen
	   it would say the same thing twice; it stays in the heading and the link
	   for screen readers and the outline. */
	.ecard__name {
		position: absolute;
		width: 1px;
		height: 1px;
		padding: 0;
		margin: -1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
		white-space: nowrap;
		border: 0;
	}

	.ecard__foot {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: var(--space-3);
		margin-top: auto;
	}

	.ecard__link {
		position: relative;
		z-index: 1;
		font-size: var(--text-sm);
		font-weight: 600;
		color: var(--color-primary-text);
		text-decoration: underline;
		text-underline-offset: 0.2em;
	}

	/* Thumbnail: wrapper owns the aspect ratio, image fills it. Shared by the
	   collapsed face and the expanded collapse-button. */
	.ecard__thumb {
		display: block;
		width: 100%;
		aspect-ratio: 1200 / 630;
		overflow: hidden;
		border-bottom: 1px solid var(--color-border);
	}

	.ecard__thumb--button {
		padding: 0;
		border-width: 0 0 1px 0;
		border-style: solid;
		border-color: var(--color-border);
		background: none;
		cursor: zoom-out;
	}

	.ecard__img {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}

	.ecard__face {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
		padding: var(--space-5);
		flex: 1;
	}

	.ecard__blurb {
		font-size: var(--text-sm);
		color: var(--color-text-subtle);
		line-height: 1.5;
	}

	.ecard__expand {
		font-family: var(--font-mono);
		font-size: 10.5px;
		font-weight: 600;
		text-transform: uppercase;
		letter-spacing: 0.08em;
		color: var(--color-accent);
	}

	.ecard__detail {
		display: flex;
		flex-direction: column;
		flex: 1;
	}

	.ecard__thumb--button:focus-visible {
		outline: 2px solid var(--color-primary-text);
		outline-offset: -2px;
	}
</style>
