<script lang="ts">
	/**
	 * A gallery room card (toy, game, experiment), collapsed by default.
	 *
	 * Modelled on the explainers index cards, themselves modelled on the
	 * portfolio's project cards: closed, it shows the screenshot, title, any
	 * strapline and the chips, and the whole face is one hit area that opens
	 * it. Open, it adds the detail snippet (prose, credits, links).
	 *
	 * The screenshot stays on the closed face. On a games page a card without
	 * its in-play shot is a list of names; collapsing is about hiding the
	 * prose, and the prose is what makes the open cards long.
	 *
	 * The toggle is a real button inside the title heading, so the heading
	 * outline survives; its ::after stretches over the face so the picture and
	 * chips open it too. The detail sits outside the face, so its links are
	 * never under that overlay.
	 *
	 * The card's main link (Play, Open) can sit on the closed face as well, so
	 * the thing the card is for is one tap away (Jason, 11 Dec 2026). It is a
	 * real link lifted above the face's overlay, never inside the toggle
	 * button, so it can be middle-clicked, long-pressed and crawled.
	 *
	 * Collaborators' profile links sit on the closed face too, under the
	 * strapline, so a collaborative build credits its people before anyone
	 * opens it (Jason, 11 Dec 2026). Like the main link, each profile link is
	 * lifted above the overlay; the "Made with" words around them stay part of
	 * the hit area and open the card.
	 *
	 * Opened in a grid wide enough for two columns, the card takes the whole
	 * row: picture and face on the left, detail on the right (Jason's pick, 11
	 * Dec 2026, over leaving a hole beside it). The page's grid sets
	 * `grid-auto-flow: dense` and `container: gallery-grid / inline-size` so
	 * later cards fill the cells it leaves; on one column nothing changes.
	 * Because the card can move down a row as it opens, it is scrolled back
	 * into view.
	 *
	 * Arriving at #id (a "Same world as" link, a shared URL) opens the card.
	 *
	 * A corner sticker (the toybox's "Certified Banger", Jason, 12 Dec 2026)
	 * runs diagonally across the face's top-right corner, over the
	 * screenshot. It sits on the face rather than the card so it stays on the
	 * picture when an opened card spreads across the row, and it ignores the
	 * pointer so the corner still opens the card. Its words are real text,
	 * read after the title.
	 */
	import { onMount, tick, type Snippet } from 'svelte';
	import { slide } from 'svelte/transition';
	import { slideDuration } from '$lib/gallery/motion.js';
	import CardActions from '$lib/components/gallery/CardActions.svelte';
	import Credits from '$lib/components/gallery/Credits.svelte';
	import type { CardAction } from '$lib/gallery/card-action.js';
	import type { Strapline } from '$lib/gallery/strapline.js';

	interface CardImage {
		src: string;
		alt: string;
		width: number;
		height: number;
	}

	interface Props {
		/** Anchor id, unique on the page. */
		id: string;
		title: string;
		/** Heading level for the title, to fit the page's outline. */
		level?: 2 | 3;
		image?: CardImage;
		/** Small line above the title, usually a date. */
		meta?: Snippet;
		/** A very short line under the title, visible while closed. */
		strapline?: Strapline;
		/** Chips on the closed face. */
		chips?: Snippet;
		/** The main link, shown on the closed face beside the expand hint. */
		action?: CardAction;
		/** Other people's GitHub logins, credited on the closed face. */
		collaborators?: string[];
		/** Words on a sticker across the face's top-right corner, e.g. "Certified Banger". */
		cornerSticker?: string;
		/** Everything the open card adds. */
		detail: Snippet;
	}

	let {
		id,
		title,
		level = 2,
		image,
		meta,
		strapline,
		chips,
		action,
		collaborators = [],
		cornerSticker,
		detail
	}: Props = $props();

	let open = $state(false);
	let card: HTMLLIElement | undefined = $state();

	async function toggle(): Promise<void> {
		open = !open;
		if (!open || !card) return;
		await tick();
		const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		card.scrollIntoView({ block: 'nearest', behavior: smooth ? 'smooth' : 'auto' });
	}
	const detailId = $derived(`${id}-detail`);
	const headingTag = $derived(`h${level}`);

	onMount(() => {
		const openIfTargeted = (): void => {
			if (decodeURIComponent(window.location.hash.slice(1)) === id) open = true;
		};
		openIfTargeted();
		window.addEventListener('hashchange', openIfTargeted);
		return () => window.removeEventListener('hashchange', openIfTargeted);
	});
</script>

<li class="gcard sticker" class:gcard--open={open} {id} bind:this={card}>
	<div class="gcard__face">
		{#if image}
			<img
				class="gcard__shot sticker__shot"
				src={image.src}
				alt={image.alt}
				width={image.width}
				height={image.height}
				loading="lazy"
				decoding="async"
			/>
		{/if}
		<div class="gcard__body">
			{#if meta}
				<div class="gcard__meta">{@render meta()}</div>
			{/if}
			<svelte:element this={headingTag} class="gcard__title">
				<button
					type="button"
					class="gcard__toggle"
					aria-expanded={open}
					aria-controls={detailId}
					onclick={toggle}>{title}</button
				>
			</svelte:element>
			{#if cornerSticker}
				<p class="gcard__corner corner-sticker">{cornerSticker}</p>
			{/if}
			{#if strapline}
				{#if typeof strapline === 'string'}
					<p class="gcard__strapline">{strapline}</p>
				{:else}
					<p class="gcard__strapline gcard__strapline--corrected">
						{#each strapline as part, index (index)}{#if typeof part === 'string'}{part}{:else}<span
									class="gcard__fix"
									><del aria-hidden="true">{part.struck}</del><span
										class="gcard__caret"
										aria-hidden="true">‸</span
									><ins>{part.inserted}</ins></span
								>{/if}{/each}
					</p>
				{/if}
			{/if}
			{#if collaborators.length > 0}
				<div class="gcard__credits"><Credits logins={collaborators} /></div>
			{/if}
			{#if chips}
				<div class="gcard__chips">{@render chips()}</div>
			{/if}
			<div class="gcard__foot">
				{#if action}
					<div class="gcard__action"><CardActions actions={[action]} /></div>
				{/if}
				<span class="gcard__hint" aria-hidden="true">{open ? 'Collapse −' : 'Expand +'}</span>
			</div>
		</div>
	</div>

	{#if open}
		<div class="gcard__detail" id={detailId} transition:slide={{ duration: slideDuration() }}>
			{@render detail()}
		</div>
	{/if}
</li>

<style>
	.gcard {
		display: flex;
		flex-direction: column;
		overflow: hidden;
		background-color: var(--color-surface-raised);
		border: 1px solid var(--color-border);
		border-radius: var(--radius-md);
		scroll-margin-top: calc(var(--site-header-height) + var(--space-6));
	}

	.gcard__face {
		position: relative;
		display: flex;
		flex-direction: column;
		cursor: pointer;
		/* Clips the corner sticker to the face. */
		overflow: hidden;
	}

	/* A sash across the top-right corner: centred on a point inset equally
	   from the top and right edges, then turned 45 degrees, so both ends run
	   off the card and the face clips them. The inset sets how much corner
	   it crosses; at 4.2rem the band's inner edge is about 10rem long, room
	   for the words at this size without either end being cut off. */
	.gcard__corner {
		--corner-inset: 4.2rem;
		position: absolute;
		top: var(--corner-inset);
		right: var(--corner-inset);
		z-index: 1;
		width: 18rem;
		margin: 0;
		padding: var(--space-1) 0;
		transform: translate(50%, -50%) rotate(45deg);
		pointer-events: none;
		text-align: center;
		font-family: var(--font-display);
		font-size: var(--text-xs);
		font-weight: 800;
		line-height: 1.3;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--color-accent-text);
		background-color: var(--color-accent-bg);
		border-block: 2px solid var(--color-border-strong);
	}

	/* 16:10 in-play captures; the ratio and width/height attributes reserve
	   the box so the grid does not jump as they load. */
	.gcard__shot {
		display: block;
		width: 100%;
		height: auto;
		aspect-ratio: 16 / 10;
		object-fit: cover;
		object-position: top left;
		border-bottom: 1px solid var(--color-border);
		background-color: var(--color-surface-sunken);
	}

	.gcard__body {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: var(--space-2);
		padding: var(--space-4) var(--space-5) var(--space-4);
	}

	.gcard__meta {
		font-family: var(--font-mono);
		font-size: var(--text-xs);
		color: var(--color-text-muted);
	}

	.gcard__title {
		margin: 0;
		font-size: var(--text-xl);
		font-weight: 700;
		line-height: 1.2;
		color: var(--color-text);
	}

	.gcard__toggle {
		padding: 0;
		border: 0;
		background: none;
		color: inherit;
		font: inherit;
		text-align: left;
		cursor: pointer;
	}

	/* The whole face is the hit area. */
	.gcard__toggle::after {
		content: '';
		position: absolute;
		inset: 0;
	}

	.gcard__toggle:focus-visible {
		outline: none;
	}

	.gcard__face:has(.gcard__toggle:focus-visible) {
		outline: 2px solid var(--color-primary-text);
		outline-offset: -4px;
		border-radius: inherit;
	}

	.gcard__face:hover .gcard__toggle {
		color: var(--color-primary-text);
	}

	.gcard__strapline {
		margin: 0;
		font-size: var(--text-sm);
		line-height: 1.45;
		color: var(--color-text-subtle);
	}

	/* Room above the line for a correction written in over a caret. */
	.gcard__strapline--corrected {
		padding-top: 1.1em;
	}

	.gcard__fix {
		position: relative;
		display: inline-block;
	}

	.gcard__fix del {
		text-decoration-thickness: 2px;
		text-decoration-color: var(--color-accent-text);
	}

	.gcard__caret {
		color: var(--color-accent-text);
		font-weight: 700;
	}

	/* The insertion sits above the caret, as if pencilled in. */
	.gcard__fix ins {
		position: absolute;
		bottom: 72%;
		right: -0.4em;
		transform: translateX(50%);
		white-space: nowrap;
		text-decoration: none;
		font-size: 0.92em;
		font-style: italic;
		color: var(--color-accent-text);
	}

	/* Only the profile links rise above the overlay; the words between them
	   still open the card. */
	.gcard__credits :global(.credits__link) {
		position: relative;
		z-index: 1;
	}

	.gcard__chips {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-1);
		padding-top: var(--space-1);
	}

	.gcard__foot {
		align-self: stretch;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-3);
		padding-top: var(--space-1);
	}

	/* Above the toggle's face-wide overlay, so the link takes its own taps. */
	.gcard__action {
		position: relative;
		z-index: 1;
	}

	.gcard__action :global(.card-actions) {
		margin-top: 0;
	}

	.gcard__hint {
		margin-left: auto;
		font-family: var(--font-mono);
		font-size: var(--text-xs);
		font-weight: 600;
		text-transform: uppercase;
		letter-spacing: 0.08em;
		color: var(--color-accent-text);
	}

	.gcard__detail {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
		padding: var(--space-4) var(--space-5) var(--space-5);
		border-top: 1px dashed var(--color-border);
		font-size: var(--text-base);
		line-height: 1.6;
		color: var(--color-text-subtle);
	}

	@container gallery-grid (min-width: 42rem) {
		.gcard--open {
			grid-column: 1 / -1;
			display: grid;
			grid-template-columns: minmax(0, 5fr) minmax(0, 6fr);
			align-items: start;
		}

		.gcard--open .gcard__detail {
			align-self: stretch;
			border-top: 0;
			border-left: 1px dashed var(--color-border);
			padding-top: var(--space-5);
		}
	}

	.gcard__detail :global(p) {
		margin: 0;
	}
</style>
