<script lang="ts">
	/**
	 * One group of toys as a picture tile: up to four of its title screens, its
	 * name and how many toys it holds. The whole tile is a link to the list
	 * filtered down to that group.
	 *
	 * A subject with several topics opens instead (Jason, 29 Dec 2026): the tile
	 * takes the whole row, its pictures shrink to a strip and it lists all of the
	 * subject's toys, then each topic. A native <details>, so it works without
	 * script.
	 *
	 * Four toys or more make a two by two collage and three leave the last
	 * square bare. One or two get a single full-size picture, since half a
	 * collage looks like something failed to load.
	 *
	 * The pictures are decoration (alt=""): the link's name is its words.
	 */
	import { base } from '$app/paths';
	import {
		TOY_IMAGE_HEIGHT,
		TOY_IMAGE_WIDTH,
		promptToys,
		toyImagePath,
		type Toy
	} from '$lib/data/toybox.js';
	import { promptTextLoader } from '$lib/data/toybox-prompt-texts.js';
	import PromptDialog from './PromptDialog.svelte';
	import { groupQuery, groupTopics, type ToyGroup } from '$lib/gallery/toy-groups.js';

	interface Props {
		group: ToyGroup;
		/** The toys to picture (see tileCovers). None left: the tile names its toys. */
		covers?: Toy[];
	}

	let { group, covers = [] }: Props = $props();

	let tile: HTMLLIElement | undefined = $state();

	// Opening moves the tile to a row of its own, so keep it in view.
	function keepInView(event: Event): void {
		if (!(event.currentTarget as HTMLDetailsElement).open) return;
		const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		tile?.scrollIntoView({ block: 'nearest', behavior: smooth ? 'smooth' : 'auto' });
	}

	// A prompt version whose text was kept offers it, above the tile's own link.
	const promptVersion = $derived(group.by === 'prompt' ? Number(group.value.slice(1)) : undefined);
	const promptText = $derived(
		promptVersion === undefined ? undefined : promptTextLoader(promptVersion)
	);
	const { inResponseTo, first } = $derived(
		promptVersion === undefined ? {} : promptToys(promptVersion)
	);
	const topics = $derived(groupTopics(group));
	const listHref = $derived(`${base}/gallery/toybox/all${groupQuery(group)}`);
</script>

{#snippet shotStrip()}
	<div
		class="tile__shots sticker__shot"
		class:tile__shots--collage={covers.length > 1}
		class:tile__shots--named={covers.length === 0}
	>
		{#if covers.length === 0}
			<p class="tile__names">{group.toys.map(({ title }) => title).join(', ')}</p>
		{/if}
		{#each covers as toy (toy.slug)}
			<img
				src="{base}{toyImagePath(toy.slug)}"
				alt=""
				width={TOY_IMAGE_WIDTH}
				height={TOY_IMAGE_HEIGHT}
				loading="lazy"
				decoding="async"
			/>
		{/each}
	</div>
{/snippet}

{#snippet about()}
	{#if group.pitch}
		<p class="tile__pitch">{group.pitch}</p>
	{/if}
	<p class="tile__count">{group.toys.length} {group.toys.length === 1 ? 'toy' : 'toys'}</p>
{/snippet}

<li class="tile sticker" bind:this={tile}>
	{#if topics.length > 1}
		<details class="tile__details" ontoggle={keepInView}>
			<summary class="tile__face">
				{@render shotStrip()}
				<div class="tile__text">
					<h2 class="tile__label">{group.label}</h2>
					{@render about()}
				</div>
			</summary>
			<ul class="topics" role="list">
				<li>
					<a href={listHref} class="topics__link topics__link--all">
						All of {group.label} <span class="topics__count">{group.toys.length}</span>
					</a>
				</li>
				{#each topics as { label, count, query } (label)}
					<li>
						<a href="{base}/gallery/toybox/all{query}" class="topics__link">
							{label} <span class="topics__count">{count}</span>
						</a>
					</li>
				{/each}
			</ul>
		</details>
	{:else}
		{@render shotStrip()}
		<div class="tile__text">
			<h2 class="tile__label">
				<a href={listHref} class="tile__link">{group.label}</a>
			</h2>
			{@render about()}
			{#if first}
				<dl class="tile__toys">
					{#if inResponseTo}
						<div>
							<dt>In response to</dt>
							<dd>{inResponseTo.title}</dd>
						</div>
					{/if}
					<div>
						<dt>First toy</dt>
						<dd>{first.title}</dd>
					</div>
				</dl>
			{/if}
			{#if promptText}
				<PromptDialog title={group.label} load={promptText} />
			{/if}
		</div>
	{/if}
</li>

<style>
	.tile {
		position: relative;
		display: flex;
		flex-direction: column;
		overflow: hidden;
		background-color: var(--color-surface-raised);
	}

	.tile__shots {
		display: grid;
		aspect-ratio: 16 / 10;
		overflow: hidden;
		background-color: var(--color-surface-sunken);
	}

	.tile__shots--collage {
		grid-template-columns: repeat(2, minmax(0, 1fr));
		grid-template-rows: repeat(2, minmax(0, 1fr));
	}

	/* Every toy here is already pictured on an earlier tile. */
	.tile__shots--named {
		place-items: center;
		padding: var(--space-4);
		background-color: var(--gallery-sun);
	}

	.tile__names {
		margin: 0;
		font-family: var(--font-display);
		font-size: var(--text-2xl);
		font-weight: 800;
		line-height: 1.1;
		text-align: center;
		text-wrap: balance;
		color: var(--gallery-on-sun);
	}

	.tile__shots img {
		display: block;
		width: 100%;
		height: 100%;
		min-height: 0;
		object-fit: cover;
		object-position: top left;
	}

	.tile__text {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
		padding: var(--space-4) var(--space-5) var(--space-5);
	}

	.tile__label {
		margin: 0;
		font-size: var(--text-xl);
		line-height: 1.2;
		color: var(--color-text);
	}

	.tile__link {
		color: inherit;
		text-decoration: none;
	}

	/* The whole tile is the hit area. */
	.tile__link::after {
		content: '';
		position: absolute;
		inset: 0;
	}

	.tile__link:focus-visible {
		outline: none;
	}

	.tile:has(.tile__link:focus-visible) {
		outline: 3px solid var(--color-primary-text);
		outline-offset: 3px;
	}

	.tile__pitch {
		margin: 0;
		font-size: var(--text-sm);
		line-height: 1.45;
		color: var(--color-text-subtle);
	}

	.tile__count {
		margin: auto 0 0;
		font-family: var(--font-mono);
		font-size: var(--text-sm);
		color: var(--color-text-subtle);
	}

	.tile__toys {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
		margin: var(--space-2) 0 0;
		padding-top: var(--space-2);
		font-size: var(--text-sm);
		line-height: 1.3;
		border-top: 1px solid var(--color-border);
	}

	.tile__toys dt {
		font-family: var(--font-mono);
		font-size: var(--text-xs);
		color: var(--color-text-subtle);
	}

	.tile__toys dd {
		margin: 0;
		font-weight: 600;
		color: var(--color-text);
	}

	.tile__details {
		flex: 1;
		display: flex;
		flex-direction: column;
	}

	.tile__face {
		display: flex;
		flex-direction: column;
		height: 100%;
		list-style: none;
		cursor: pointer;
	}

	.tile__face::-webkit-details-marker {
		display: none;
	}

	/* The same +/- as the gallery's cards, so it reads as something that opens. */
	.tile__face .tile__label::after {
		content: '\a0+';
		color: var(--color-accent-text);
	}

	.tile__details[open] .tile__label::after {
		content: '\a0\2212';
	}

	.tile__face:focus-visible {
		outline: 3px solid var(--color-primary-text);
		outline-offset: -5px;
		border-radius: var(--gallery-card-radius);
	}

	.tile:has(.tile__details[open]) {
		/* Clear of the sticky header when it scrolls into view. */
		scroll-margin-top: 5.5rem;
		grid-column: 1 / -1;
	}

	/* The topics say all this once they are showing. */
	.tile__details[open] .tile__pitch,
	.tile__details[open] .tile__count {
		display: none;
	}

	.tile__details[open] .tile__face {
		height: auto;
	}

	/* Open, the pictures become a strip so the topics stay on screen. */
	.tile__details[open] .tile__shots {
		aspect-ratio: 64 / 10;
	}

	.tile__details[open] .tile__shots--collage {
		grid-template-columns: repeat(4, minmax(0, 1fr));
		grid-template-rows: minmax(0, 1fr);
	}

	.topics {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 9.5rem), 1fr));
		gap: var(--space-2);
		margin: 0;
		padding: 0 var(--space-4) var(--space-4);
		list-style: none;
	}

	.topics > :first-child {
		grid-column: 1 / -1;
	}

	.topics__link {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-2);
		min-height: 2.75rem;
		padding: var(--space-1) var(--space-3);
		font-size: var(--text-sm);
		font-weight: 600;
		line-height: 1.2;
		color: var(--color-text);
		text-decoration: none;
		border: 2px solid var(--color-border-strong);
		border-radius: var(--radius-sm);
	}

	.topics__link--all {
		color: var(--gallery-on-sun);
		background-color: var(--gallery-sun);
	}

	.topics__count {
		font-family: var(--font-mono);
		font-weight: 400;
	}

	@media (hover: hover) {
		.topics__link:not(.topics__link--all):hover {
			background-color: var(--color-primary-bg);
		}
	}

	.topics__link:focus-visible {
		outline: 3px solid var(--color-primary-text);
		outline-offset: 2px;
	}

	/* Two across on a phone (see the toybox page). */
	@media (max-width: 46.49rem) {
		.tile__text {
			gap: var(--space-1);
			padding: var(--space-3);
		}

		.tile__label {
			font-size: var(--text-base);
		}
	}
</style>
