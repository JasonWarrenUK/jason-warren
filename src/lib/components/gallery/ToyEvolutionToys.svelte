<script lang="ts">
	/** Some toys on an evolution chart, each with its picture, its judgements and a link. */
	import { base } from '$app/paths';
	import ToyMark from './ToyMark.svelte';
	import type { Toy } from '$lib/data/toybox.js';

	interface Props {
		toys: Toy[];
		imageFor: (toy: Toy) => string;
	}

	let { toys, imageFor }: Props = $props();
</script>

<ul class="toys" role="list">
	{#each toys as toy (toy.slug)}
		<li>
			{#if toy.imageAlt}<img src={imageFor(toy)} alt="" width="128" height="80" />{/if}
			<div>
				<a href="{base}/gallery/toybox/all#{toy.slug}">{toy.title}</a>
				<p>
					<svg width="18" height="18" viewBox="0 0 22 22" aria-hidden="true"
						><ToyMark quality={toy.quality} x={11} y={11} /></svg
					>{toy.quality}
				</p>
				<p>
					<svg width="18" height="18" viewBox="0 0 22 22" aria-hidden="true"
						><ToyMark iterations={toy.iterations} x={11} y={11} /></svg
					>{toy.iterations}
				</p>
			</div>
		</li>
	{/each}
</ul>

<style>
	.toys {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 15rem), 1fr));
		gap: var(--space-3) var(--space-4);
		margin: var(--space-2) 0 0;
		padding: 0;
		list-style: none;
	}

	li {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		font-size: var(--text-sm);
		line-height: 1.35;
	}

	p {
		display: flex;
		align-items: center;
		gap: var(--space-1);
		margin: 0;
	}

	a + p {
		margin-top: 0.4rem;
	}

	img {
		flex: none;
		width: 5rem;
		height: auto;
		border: 2px solid var(--gallery-ink);
		border-radius: 0.25rem;
	}

	a {
		color: inherit;
		font-weight: 700;
		text-decoration: underline double var(--gallery-sticker) 3px;
		text-underline-offset: 4px;
	}
</style>
