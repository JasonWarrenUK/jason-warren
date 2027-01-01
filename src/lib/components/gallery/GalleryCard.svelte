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
	 * With `row`, a closed card on a phone is a compact row: the picture cropped
	 * hard against the left edge, the words, then the main link (Jason, 29 Dec
	 * 2026, once the toybox reached 37 cards and 26 screens). Its stickers
	 * become small labels among the words. Opened, it turns back into the full
	 * card, picture and stickers included.
	 *
	 * Arriving at #id (a "Same world as" link, a shared URL) opens the card.
	 *
	 * A corner sticker (the toybox's "Certified Banger", Jason, 12 Dec 2026)
	 * is a round sticker slapped on the screenshot's top-right corner, as if
	 * by someone in a hurry: each card's copy sits at its own angle and
	 * offset, with its own peeling edge and scuffing, all derived from the
	 * card's id so a card always looks the same (Jason, 12 Dec 2026: "if it
	 * still covers a letter or two, it doesn't matter"). It sits on the face
	 * rather than the card so it stays on the picture when an opened card
	 * spreads across the row, and it ignores the pointer so the corner still
	 * opens the card. Its words are real text, read after the title.
	 *
	 * Its tone says which way the verdict goes. Praise is the banger's orange;
	 * a shrug ("Fine I Guess?", the default since 1 Jan 2027) is a small yellow
	 * label like a supermarket's reduced sticker, kept small because most toys
	 * wear it; scorn (the toybox's "Proper Stinker", Jason, 15 Dec 2026) is a bilious
	 * green with stink lines rising off it, so they can never be confused
	 * at a glance.
	 *
	 * A verdict can come in a better grade (the toybox's "One Shot", Jason, 1
	 * Jan 2027): the same sticker cut jagged and in red, with the grade on a dark
	 * band. It replaces the round sticker rather than joining it, because a
	 * toy can't earn the grade without the verdict. A phone's compact row has
	 * no room for both sets of words, so it takes one short name for the pair.
	 *
	 * Tape (the toybox's "Director's Cut", Jason, 21 Dec 2026) is a strip of
	 * masking tape across the screenshot's top-left corner, for a toy Jason
	 * has reworked himself. It is a fact about the toy rather than a verdict,
	 * so it sits on the opposite corner and can share a card with a sticker.
	 * Its tilt and reach are hashed from the id like the sticker's.
	 */
	import '@fontsource/permanent-marker/latin-400.css';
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

	interface StickerGrade {
		band: string;
		short: string;
	}

	interface Props {
		/** Anchor id, unique on the page. */
		id: string;
		title: string;
		/** Heading level for the title, to fit the page's outline. */
		level?: 2 | 3;
		image?: CardImage;
		/** Drawn in the picture's place when there is no `image`. */
		cover?: Snippet;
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
		/** Which way the sticker's verdict goes: praise (the default), a shrug or scorn. */
		cornerStickerTone?: 'praise' | 'shrug' | 'scorn';
		quality?: 'banger' | 'respectable' | 'slop' | 'squib' | 'stinker';
		wear?: 'wrapped' | 'handled' | 'tattered';
		/** A better grade of the same verdict: its words on the sticker's band, and the pair's name on a compact row. */
		cornerStickerGrade?: StickerGrade;
		/** Words on a strip of tape across the face's top-left corner, e.g. "Director's Cut". */
		tape?: string;
		/** On a phone, show the closed card as a compact row. */
		row?: boolean;
		/** Everything the open card adds. */
		detail: Snippet;
	}

	let {
		id,
		title,
		level = 2,
		image,
		cover,
		meta,
		strapline,
		chips,
		action,
		collaborators = [],
		cornerSticker,
		cornerStickerTone = 'praise',
		quality,
		wear,
		cornerStickerGrade,
		tape,
		row = false,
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

	/**
	 * How carelessly this card's sticker went on: a turn, an offset from the
	 * corner, which edge is peeling and how scuffed it is. Seeded by the id
	 * (FNV-1a), so the same card gets the same sticker on every build.
	 */
	function seededPick(seed: string): (shift: number) => number {
		let hash = 2166136261;
		for (let index = 0; index < seed.length; index++) {
			hash ^= seed.charCodeAt(index);
			hash = Math.imul(hash, 16777619);
		}
		return (shift) => ((hash >>> shift) & 0xff) / 255;
	}
	function stickerStyle(seed: string): string {
		const pick = seededPick(seed);
		const turn = Math.round(-26 + pick(0) * 40);
		const top = (0.35 + pick(8) * 1.1).toFixed(2);
		const right = (0.35 + pick(16) * 1.3).toFixed(2);
		const peel = Math.round(pick(24) * 360);
		const wear = (0.25 + pick(4) * 0.5).toFixed(2);
		return `--sticker-turn: ${turn}deg; --sticker-top: ${top}rem; --sticker-right: ${right}rem; --sticker-peel: ${peel}deg; --sticker-wear: ${wear};`;
	}
	/** The graded sticker's jagged outline, as points in a 100 by 100 box. */
	const BURST_SPIKES = 18;
	const burstPoints = Array.from({ length: BURST_SPIKES * 2 }, (_, index) => {
		const radius = index % 2 === 0 ? 49 : 43;
		const angle = (Math.PI * index) / BURST_SPIKES;
		return `${(50 + radius * Math.cos(angle)).toFixed(1)},${(50 + radius * Math.sin(angle)).toFixed(1)}`;
	}).join(' ');
	/** How the tape went on: a slight tilt and how far down the corner it sits. */
	function tapeStyle(seed: string): string {
		const pick = seededPick(`${seed}:tape`);
		const turn = (-9 + pick(0) * 7).toFixed(1);
		const top = (0.5 + pick(8) * 0.9).toFixed(2);
		return `--tape-turn: ${turn}deg; --tape-top: ${top}rem;`;
	}
	const headingTag = $derived(`h${level}`);

	onMount(() => {
		const openIfTargeted = async (): Promise<void> => {
			if (decodeURIComponent(window.location.hash.slice(1)) !== id) return;
			open = true;
			await tick();
			// Opening moves the card to a row of its own, after the browser has
			// already scrolled to where it used to be.
			requestAnimationFrame(() => card?.scrollIntoView({ block: 'start', behavior: 'instant' }));
		};
		void openIfTargeted();
		window.addEventListener('hashchange', openIfTargeted);
		return () => window.removeEventListener('hashchange', openIfTargeted);
	});
</script>

<li
	class="gcard sticker"
	class:gcard--open={open}
	data-wear={wear}
	class:gcard--row={row && !open}
	{id}
	bind:this={card}
>
	<svg class="gcard__filters" aria-hidden="true" width="0" height="0"
		><filter id="tatter" x="-5%" y="-5%" width="110%" height="110%"
			><feTurbulence
				type="fractalNoise"
				baseFrequency="0.045"
				numOctaves="3"
				seed="7"
			/><feDisplacementMap
				in="SourceGraphic"
				scale="11"
				xChannelSelector="R"
				yChannelSelector="G"
			/></filter
		></svg
	>
	<div class="gcard__face">
		{#if wear && wear !== 'wrapped'}<span class="gcard__dent" aria-hidden="true"></span>{/if}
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
		{:else if cover}
			<div class="gcard__shot gcard__shot--drawn sticker__shot">{@render cover()}</div>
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
			{#if quality}
				<p class="gcard__corner q" data-q={quality} style={stickerStyle(id)}>
					<svg viewBox="0 0 100 100" aria-hidden="true" class="q__shape">
						{#if quality === 'banger'}<polygon points={burstPoints} />
						{:else if quality === 'respectable'}<circle cx="50" cy="50" r="46" /><circle
								cx="50"
								cy="50"
								r="42"
								class="q__ring"
							/>
						{:else if quality === 'squib'}<path
								d="M50 5C76 5 95 22 95 46c0 13-4 20-7 26-2 5 0 12-5 12s-4-8-8-8-3 20-9 20-5-14-10-14-5 6-9 6-3-6-8-7C18 77 5 66 5 46 5 22 24 5 50 5Z"
							/>
						{:else if quality === 'stinker'}<path
								d="M51 5c17-2 30 6 38 19 9 14 7 28 3 43-5 18-19 28-38 29-18 1-33-5-42-20C3 61 3 46 9 31 16 14 32 6 51 5Z"
							/>{/if}
					</svg>
					{#if quality === 'stinker'}<svg
							class="gcard__fumes"
							viewBox="0 0 36 24"
							aria-hidden="true"
							><path
								d="M6 22c-3-3 3-5 0-8s3-5 0-8M18 22c-3-3 3-5 0-8s3-5 0-8s3-4 1-6M30 22c-3-3 3-5 0-8s3-5 0-8"
							/></svg
						>{/if}
					{cornerSticker}
				</p>
			{:else if cornerSticker}
				<p
					class="gcard__corner corner-sticker"
					data-tone={cornerStickerTone}
					data-graded={cornerStickerGrade ? '' : undefined}
					style={stickerStyle(id)}
				>
					{#if cornerStickerTone === 'scorn'}<svg
							class="gcard__fumes"
							viewBox="0 0 36 24"
							aria-hidden="true"
							focusable="false"
							><path
								d="M6 22c-3-3 3-5 0-8s3-5 0-8M18 22c-3-3 3-5 0-8s3-5 0-8s3-4 1-6M30 22c-3-3 3-5 0-8s3-5 0-8"
							/></svg
						>{/if}{#if cornerStickerGrade}<svg
							class="gcard__burst"
							viewBox="0 0 100 100"
							aria-hidden="true"
							focusable="false"><polygon points={burstPoints} /></svg
						><span class="gcard__verdict">{cornerSticker}</span>
						<span class="gcard__band">{cornerStickerGrade.band}</span><span class="gcard__short"
							>{cornerStickerGrade.short}</span
						>{:else}{cornerSticker}{/if}
				</p>
			{/if}
			{#if tape}
				<p class="gcard__tape corner-tape" style={tapeStyle(id)}>{tape}</p>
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

	{#if wear}<span class="gcard__wear" aria-hidden="true"></span>{/if}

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

	/* A round sticker on the screenshot's top-right corner, put on in a hurry:
	   the turn, the offset, the peeling edge and the scuffing come from
	   stickerStyle(), so no two cards wear it the same way. Colours come from
	   the room's look (.corner-sticker in aesthetics.css). */
	.gcard__corner {
		position: absolute;
		top: var(--sticker-top, 0.75rem);
		right: var(--sticker-right, 0.75rem);
		z-index: 1;
		display: grid;
		place-items: center;
		width: 5.75rem;
		aspect-ratio: 1;
		margin: 0;
		padding: var(--space-2);
		border-radius: 50%;
		transform: rotate(var(--sticker-turn, -12deg));
		pointer-events: none;
		text-align: center;
		font-family: var(--font-display);
		font-size: var(--text-xs);
		font-weight: 800;
		line-height: 1.05;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: var(--color-accent-text);
		background-color: var(--color-accent-bg);
		border: 2px solid var(--color-border-strong);
	}

	/* A strip of masking tape over the screenshot's top-left corner, its left
	   end running off the face (which clips it) and its right end torn.
	   Colours come from the room's look (.corner-tape in aesthetics.css). */
	.gcard__tape {
		position: absolute;
		top: var(--tape-top, 0.75rem);
		left: -0.75rem;
		z-index: 1;
		margin: 0;
		padding: 0.3rem 1.1rem 0.3rem 1.4rem;
		transform: rotate(var(--tape-turn, -5deg));
		transform-origin: left center;
		pointer-events: none;
		font-family: var(--font-display);
		font-size: var(--text-xs);
		font-weight: 800;
		line-height: 1.1;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		white-space: nowrap;
		color: var(--color-text);
		background-color: var(--color-surface-sunken);
		clip-path: polygon(
			0 0,
			100% 0,
			calc(100% - 0.3rem) 18%,
			100% 34%,
			calc(100% - 0.4rem) 52%,
			100% 70%,
			calc(100% - 0.25rem) 86%,
			100% 100%,
			0 100%
		);
	}

	/* Scuffs: pale patches where it has been rubbed, stronger on some copies. */
	/* Scorn: a lumpier sticker, as if it has been sat on, with stink lines
	   rising over the words. The lines sit inside the sticker because the
	   face clips anything past its edge. */
	.gcard__corner[data-tone='scorn'] {
		align-content: center;
		gap: 0.1rem;
		border-radius: 47% 53% 44% 56% / 55% 46% 54% 45%;
	}
	/* A shrug: a small oblong label, the size of the verdict it carries. */
	.gcard__corner[data-tone='shrug'] {
		width: auto;
		aspect-ratio: auto;
		max-width: 5.25rem;
		padding: 0.4rem 0.7rem;
		border-radius: 0.3rem;
		font-size: var(--text-sm);
		letter-spacing: 0.02em;
		text-transform: none;
	}
	.gcard__corner[data-tone='shrug']::before {
		background: radial-gradient(
			circle at 82% 30%,
			rgb(255 255 255 / 0.9) 0 0.1rem,
			transparent 0.35rem
		);
	}
	/* One corner lifting, in place of the round stickers' peeling rim. */
	.gcard__corner[data-tone='shrug']::after {
		inset: auto -3px -3px auto;
		width: 0.8rem;
		height: 0.8rem;
		border-radius: 0.5rem 0 0 0;
		background: linear-gradient(135deg, rgb(250 248 240) 50%, transparent 50%);
		mask: none;
	}
	.gcard__fumes {
		width: 1.6rem;
		height: auto;
		fill: none;
		stroke: currentColor;
		stroke-width: 2.2;
		stroke-linecap: round;
		opacity: 0.8;
	}
	.gcard__corner::before {
		content: '';
		position: absolute;
		inset: 0;
		border-radius: inherit;
		background:
			radial-gradient(circle at 28% 72%, rgb(255 255 255 / 0.9) 0 0.18rem, transparent 0.5rem),
			radial-gradient(circle at 70% 24%, rgb(255 255 255 / 0.8) 0 0.1rem, transparent 0.35rem),
			radial-gradient(circle at 62% 80%, rgb(255 255 255 / 0.7) 0 0.08rem, transparent 0.3rem);
		opacity: var(--sticker-wear, 0.4);
	}

	/* The peeling edge: one stretch of the rim lifted off the picture, showing
	   the sticker's pale backing. A wedge of the circle, masked to the rim. */
	.gcard__corner::after {
		content: '';
		position: absolute;
		inset: -2px;
		border-radius: inherit;
		background: conic-gradient(
			from var(--sticker-peel, 40deg),
			rgb(250 248 240) 0 38deg,
			transparent 38deg
		);
		mask: radial-gradient(circle closest-side, transparent 80%, #000 81%);
		filter: drop-shadow(0 1px 1px rgb(0 0 0 / 0.35));
	}

	/* The better grade: the circle gives way to a jagged outline drawn behind
	   the words, a touch bigger to fit the band. No scuffs or peeling edge,
	   which are both cut to a circle. */
	.gcard__corner[data-graded] {
		width: 6.9rem;
		align-content: center;
		gap: 0.3rem;
		isolation: isolate;
	}
	.gcard__corner[data-graded]::before,
	.gcard__corner[data-graded]::after {
		content: none;
	}
	.gcard__burst {
		position: absolute;
		inset: 0;
		z-index: -1;
		width: 100%;
		height: 100%;
		overflow: visible;
		fill: var(--color-accent-bg);
		stroke: var(--color-border-strong);
		stroke-width: 2.6;
		stroke-linejoin: round;
	}
	.gcard__band {
		padding: 0.2rem 0.5rem;
		border-radius: 2px;
		color: var(--color-accent-bg);
		background-color: var(--color-accent-text);
	}
	.gcard__short {
		display: none;
	}

	/* 16:10 in-play captures; the ratio and width/height attributes reserve
	   the box so the grid does not jump as they load. */
	.gcard__filters {
		position: absolute;
	}
	.gcard__corner.q.q.q {
		width: 6.1rem;
		align-content: center;
		gap: 0.1rem;
		isolation: isolate;
		color: var(--q-ink);
		background: none;
		border: 0;
		box-shadow: none;
		filter: drop-shadow(0 3px 0 rgb(0 0 0 / 0.45));
	}
	.q.q::before,
	.q.q::after {
		content: none;
	}
	.q__shape {
		position: absolute;
		inset: 0;
		z-index: -1;
		width: 100%;
		height: 100%;
		overflow: visible;
		fill: var(--q);
		stroke: var(--gallery-ink);
		stroke-width: 3;
		stroke-linejoin: round;
	}
	.q__ring {
		fill: none;
		stroke: var(--q-ink);
		stroke-width: 1.5;
		stroke-dasharray: 3 3;
	}
	.q[data-q='banger'] {
		--q: var(--color-blue-4);
		--q-ink: var(--color-blue-1);
	}
	.q.q.q[data-q='banger'] {
		width: 6.7rem;
	}
	.q[data-q='respectable'] {
		--q: color-mix(in oklab, var(--color-green-2) 45%, var(--color-green-3));
		--q-ink: var(--color-green-6);
		font-size: 0.6875rem;
		letter-spacing: -0.01em;
	}
	.q.q.q[data-q='respectable'] {
		width: 6.6rem;
	}
	.q[data-q='slop'] {
		--q: var(--gallery-sun);
		--q-ink: var(--gallery-on-sun);
	}
	.gcard__corner.q.q.q[data-q='slop'] {
		width: 6.2rem;
		aspect-ratio: auto;
		padding: 0.45rem 0.5rem;
		font-size: var(--text-sm);
		letter-spacing: 0.01em;
		text-transform: none;
		background: var(--gallery-sun);
		border: 3px solid var(--gallery-ink);
		border-radius: 0.3rem;
	}
	.q[data-q='slop'] .q__shape {
		display: none;
	}
	.q[data-q='squib'] {
		--q: color-mix(in oklab, var(--color-orange-3) 62%, var(--color-yellow-2));
		--q-ink: var(--color-orange-6);
		padding-bottom: 1rem;
	}
	.q[data-q='stinker'] {
		--q: var(--color-red-4);
		--q-ink: var(--color-red-1);
	}

	/* ---- wear ---- */
	.gcard__wear {
		position: absolute;
		inset: 0;
		z-index: 2;
		pointer-events: none;
		border-radius: inherit;
	}
	/* Shrink wrap: film stretched over the card, heat-sealed past its edges. */
	[data-wear='wrapped'].gcard.gcard {
		overflow: visible;
	}
	[data-wear='wrapped'] .gcard__face {
		border-radius: calc(var(--gallery-card-radius) - 3px);
	}
	[data-wear='wrapped'] > .gcard__wear {
		inset: -9px;
		border-radius: 0.5rem;
		border: 1px solid rgb(255 255 255 / 0.75);
		box-shadow:
			0 0 0 1px rgb(60 70 110 / 0.35),
			inset 0 0 10px rgb(255 255 255 / 0.55);
		background:
			linear-gradient(
				116deg,
				transparent 12%,
				rgb(255 255 255 / 0.5) 12.3%,
				rgb(255 255 255 / 0.12) 19%,
				transparent 19.3%,
				transparent 22%,
				rgb(255 255 255 / 0.4) 22.2%,
				rgb(255 255 255 / 0.2) 24%,
				transparent 24.2%,
				transparent 74%,
				rgb(255 255 255 / 0.32) 74.2%,
				rgb(255 255 255 / 0.05) 84%,
				transparent 84.2%
			),
			repeating-linear-gradient(90deg, rgb(120 130 170 / 0.5) 0 2px, rgb(255 255 255 / 0.6) 2px 5px)
				top / 100% 8px no-repeat,
			repeating-linear-gradient(90deg, rgb(120 130 170 / 0.5) 0 2px, rgb(255 255 255 / 0.6) 2px 5px)
				bottom / 100% 8px no-repeat;
	}
	/* Damage to the paper sits under the words; damage to the picture, over it. */
	[data-wear='handled'] > .gcard__wear,
	[data-wear='tattered'] > .gcard__wear {
		z-index: -1;
	}
	.gcard__dent {
		position: absolute;
		inset: 0 0 auto;
		z-index: 1;
		aspect-ratio: 16 / 10;
		pointer-events: none;
	}

	.gcard__corner.q.q.q,
	.gcard__tape {
		z-index: 2;
	}
	[data-wear='handled'] .gcard__dent {
		background:
			linear-gradient(
				38deg,
				transparent 15.4%,
				rgb(0 0 0 / 0.35) 15.7%,
				rgb(255 255 255 / 0.85) 16.1%,
				transparent 16.7%
			),
			radial-gradient(ellipse 2.4rem 0.35rem at 34% 0, rgb(255 255 255 / 0.9), transparent),
			radial-gradient(ellipse 0.35rem 1.6rem at 0 46%, rgb(255 255 255 / 0.9), transparent);
	}
	[data-wear='tattered'] .gcard__dent {
		background:
			linear-gradient(
				164deg,
				transparent 62.4%,
				rgb(0 0 0 / 0.4) 62.7%,
				rgb(255 255 255 / 0.85) 63.2%,
				transparent 64%
			),
			linear-gradient(
				66deg,
				transparent 47.4%,
				rgb(0 0 0 / 0.4) 47.7%,
				rgb(255 255 255 / 0.8) 48.1%,
				transparent 48.8%
			),
			radial-gradient(circle at 50.5% 60%, rgb(255 255 255 / 0.75) 0 0.14rem, transparent 0.4rem),
			radial-gradient(ellipse 0.4rem 2rem at 0 70%, rgb(255 255 255 / 0.85), transparent),
			radial-gradient(ellipse 2.5rem 0.4rem at 60% 0, rgb(255 255 255 / 0.85), transparent);
	}
	/* Handled: a folded-over corner, one crease and rubbed edges. */
	[data-wear='handled'] > .gcard__wear {
		background:
			linear-gradient(
				24deg,
				transparent 21.6%,
				var(--crease-dark) 21.8%,
				var(--crease-light) 22.1%,
				transparent 22.5%
			),
			radial-gradient(ellipse 1.6rem 0.3rem at 32% 0, var(--scuff), transparent),
			radial-gradient(ellipse 0.3rem 2rem at 100% 62%, var(--scuff), transparent),
			radial-gradient(ellipse 0.3rem 1.4rem at 0 40%, var(--scuff), transparent);
	}
	[data-wear='handled'] > .gcard__wear::after {
		content: '';
		position: absolute;
		right: -3px;
		bottom: -3px;
		width: 2rem;
		height: 2rem;
		background: linear-gradient(
			135deg,
			var(--gallery-ink) 0 3px,
			var(--dog-ear) 3px 50%,
			var(--gallery-ink) 50% calc(50% + 3px),
			var(--sticker-pop) calc(50% + 3px)
		);
	}
	.gcard {
		position: relative;
		isolation: isolate;
		--crease-dark: light-dark(rgb(40 30 60 / 0.3), rgb(0 0 0 / 0.55));
		--crease-light: light-dark(rgb(255 255 255 / 0.95), rgb(255 255 255 / 0.3));
		--scuff: light-dark(rgb(255 255 255 / 0.95), rgb(255 255 255 / 0.5));
		--dog-ear: light-dark(#e9e2cf, #4a5185);
	}
	@media (max-width: 46.49rem) {
		.gcard--row .gcard__dent {
			inset: 0 auto 0 0;
			width: var(--row-shot);
			aspect-ratio: auto;
		}
		.gcard--row[data-wear='wrapped'] > .gcard__wear {
			inset: -6px;
		}
	} /* Tattered: torn edges, a missing corner, creases and a tea ring. */
	[data-wear='tattered'].gcard.gcard.gcard {
		overflow: visible;
		background: none;
		border-color: transparent;
		box-shadow: none;
		filter: drop-shadow(7px 7px 0 var(--sticker-pop));
		isolation: isolate;
	}
	[data-wear='tattered']::before,
	[data-wear='tattered']::after {
		content: '';
		position: absolute;
		inset: -3px;
		border-radius: 0.9rem 1.5rem 0.4rem 1.2rem;
		filter: url(#tatter);
		pointer-events: none;
	}
	[data-wear='tattered']::before {
		z-index: -1;
		background: var(--gallery-paper);
	}
	[data-wear='tattered']::after {
		z-index: 3;
		border: 4px solid var(--gallery-ink);
	}
	[data-wear='tattered'] .gcard__face {
		border-radius: 0.9rem 1.5rem 0 0;
		overflow: hidden;
	}
	[data-wear='tattered'] > .gcard__wear {
		background:
			radial-gradient(
				circle at 74% 84%,
				transparent 2.55rem,
				var(--tea) 2.65rem 2.8rem,
				var(--tea-faint) 2.85rem 2.95rem,
				transparent 3rem
			),
			linear-gradient(
				164deg,
				transparent 37.6%,
				var(--crease-dark) 37.8%,
				var(--crease-light) 38.2%,
				transparent 38.7%
			),
			linear-gradient(
				71deg,
				transparent 57.7%,
				var(--crease-dark) 57.9%,
				var(--crease-light) 58.3%,
				transparent 58.8%
			),
			linear-gradient(
				24deg,
				transparent 14.6%,
				var(--crease-dark) 14.8%,
				var(--crease-light) 15.1%,
				transparent 15.5%
			);
		--tea: light-dark(rgb(140 84 20 / 0.36), rgb(222 170 100 / 0.3));
		--tea-faint: light-dark(rgb(140 84 20 / 0.16), rgb(222 170 100 / 0.14));
	}
	.gcard__tape.gcard__tape.gcard__tape {
		font-family: 'Permanent Marker', cursive;
		font-size: 1rem;
		font-weight: 400;
		letter-spacing: 0.01em;
		text-transform: none;
	}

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

	/* The drawing fits the frame; it never sets the frame's height. */
	.gcard__shot--drawn {
		position: relative;
		overflow: hidden;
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

	/* A grid marked data-wide-orphan (Games) lays a card left alone on its last
	   row out across the whole row. 63rem fits three columns, 41.5rem two.
	   Not while a card is open: that one already rearranges the rows. */
	@container gallery-grid (min-width: 41.5rem) and (max-width: 62.99rem) {
		:global([data-wide-orphan]:not(:has(.gcard--open))) > .gcard:last-child:nth-child(odd) {
			grid-column: 1 / -1;
			--gallery-card-tilt: 0.4deg;
		}

		:global([data-wide-orphan]:not(:has(.gcard--open)))
			> .gcard:last-child:nth-child(odd)
			.gcard__face {
			display: grid;
			grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
			align-items: center;
		}
	}

	@container gallery-grid (min-width: 63rem) {
		:global([data-wide-orphan]:not(:has(.gcard--open))) > .gcard:last-child:nth-child(3n + 1) {
			grid-column: 1 / -1;
			--gallery-card-tilt: 0.4deg;
		}

		:global([data-wide-orphan]:not(:has(.gcard--open)))
			> .gcard:last-child:nth-child(3n + 1)
			.gcard__face {
			display: grid;
			grid-template-columns: minmax(0, 5fr) minmax(0, 6fr);
			align-items: center;
		}
	}

	/* The compact row. One column of cards starts below 46.5rem; from there up the
	   grid has room for two and the full cards come back. The extra classes
	   outrank the sticker shop's own card rules in aesthetics.css. */
	@media (max-width: 46.49rem) {
		.gcard.gcard--row.sticker.sticker {
			--row-shot: 6rem;
			border-radius: var(--radius-md);
			box-shadow: 4px 4px 0 var(--sticker-pop, var(--color-border-strong));
			transform: none;
		}

		.gcard--row .gcard__face {
			min-height: 6.25rem;
			padding-left: var(--row-shot);
		}

		.gcard--row.sticker .gcard__shot.sticker__shot.sticker__shot {
			position: absolute;
			inset: 0 auto 0 0;
			width: var(--row-shot);
			height: 100%;
			aspect-ratio: auto;
			object-position: center;
			border-bottom: 0;
			border-right: 2px solid var(--color-border-strong);
		}

		.gcard--row .gcard__body {
			flex: 1;
			flex-flow: row wrap;
			align-content: center;
			align-items: center;
			gap: var(--space-1);
			padding: var(--space-2) 5.25rem var(--space-2) 0.625rem;
		}

		.gcard--row .gcard__title,
		.gcard--row .gcard__strapline {
			flex: 0 0 100%;
		}

		.gcard--row .gcard__title {
			font-size: var(--text-base);
		}

		.gcard--row .gcard__strapline {
			line-height: 1.3;
		}

		/* Kept inside the words' column, clear of the button. */
		.gcard--row .gcard__fix ins {
			right: 0;
			transform: none;
		}

		/* Read after the title, shown after the strapline. */
		.gcard--row :is(.gcard__corner, .gcard__tape) {
			order: 1;
		}

		.gcard--row.sticker .gcard__corner.gcard__corner.gcard__corner,
		.gcard--row.sticker .gcard__tape.gcard__tape.gcard__tape {
			position: static;
			display: block;
			width: auto;
			aspect-ratio: auto;
			padding: 1px 0.375rem;
			white-space: nowrap;
			transform: none;
			clip-path: none;
			filter: none;
			border: 1.5px solid var(--color-border-strong);
			border-radius: var(--radius-full);
			box-shadow: none;
			font-size: 0.6875rem;
			line-height: 1.4;
			letter-spacing: 0;
			text-transform: none;
		}

		.gcard--row.sticker .gcard__corner.gcard__corner.gcard__corner[data-graded] {
			color: var(--row-sticker, var(--color-accent-bg));
			background: var(--row-sticker-bg, var(--color-accent-text));
		}

		.gcard--row.sticker .gcard__corner.q.q.q.q {
			width: auto;
			background: var(--q);
		}
		.gcard--row .q__shape {
			display: none;
		}
		.gcard--row.sticker .gcard__tape.gcard__tape.gcard__tape {
			border-radius: 2px;
		}

		.gcard--row .gcard__corner::before,
		.gcard--row .gcard__corner::after {
			content: none;
		}

		.gcard--row :is(.gcard__fumes, .gcard__burst, .gcard__verdict, .gcard__band) {
			display: none;
		}

		.gcard--row .gcard__short {
			display: inline;
		}

		/* Each chip flows on from the sticker labels rather than starting a line. */
		.gcard--row .gcard__chips {
			display: contents;
		}

		.gcard--row .gcard__chips :global(.tag-chip) {
			order: 1;
		}

		/* Play sits centred at the right, the expand hint tucked under it. */
		.gcard--row .gcard__foot {
			position: absolute;
			inset: 0 0.375rem 0 auto;
			flex-flow: column;
			justify-content: center;
			gap: var(--space-1);
			padding: 0;
			pointer-events: none;
		}

		.gcard--row .gcard__action {
			pointer-events: auto;
		}

		.gcard--row .gcard__action :global(.card-actions__main) {
			justify-content: center;
			min-width: 4.375rem;
			min-height: 2.75rem;
			padding-inline: var(--space-2);
			font-size: var(--text-sm);
		}

		/* "See it on GitHub" is wider than the words beside it. */
		.gcard--row .gcard__action :global(.card-actions__full:has(+ .card-actions__short)) {
			display: none;
		}

		.gcard--row .gcard__action :global(.card-actions__short) {
			display: inline;
		}

		.gcard--row .gcard__hint {
			margin: 0;
			font-size: 0.6875rem;
			letter-spacing: 0;
		}
	}

	@media (max-width: 22rem) {
		.gcard.gcard--row.sticker.sticker {
			--row-shot: 4.5rem;
		}
	}

	.gcard__detail :global(p) {
		margin: 0;
	}
</style>
