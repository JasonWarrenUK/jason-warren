<script lang="ts">
	/**
	 * One group of toys as a picture tile: up to four of its title screens, its
	 * name and how many toys it holds. The whole tile is a link to the list
	 * filtered down to that group.
	 *
	 * Four toys or more make a two by two collage and three leave the last
	 * square bare. One or two get a single full-size picture, since half a
	 * collage looks like something failed to load.
	 *
	 * The pictures are decoration (alt=""): the link's name is its words.
	 */
	import { base } from '$app/paths';
	import { TOY_IMAGE_HEIGHT, TOY_IMAGE_WIDTH, toyImagePath } from '$lib/data/toybox.js';
	import { groupQuery, type ToyGroup } from '$lib/gallery/toy-groups.js';

	interface Props {
		group: ToyGroup;
		/** Heading level: 3 when the tile sits under a section heading. */
		level?: 2 | 3;
	}

	let { group, level = 2 }: Props = $props();

	// A place shows its most local toys first, or one toy that travels through
	// twenty nations would be the picture on every tile.
	const pictured = $derived.by(() => {
		const toys = group.toys.filter((toy) => toy.imageAlt);
		if (group.by !== 'where') return toys;
		return toys.toSorted((a, b) => a.setting.where.length - b.setting.where.length);
	});
	const shots = $derived(pictured.slice(0, pictured.length >= 3 ? 4 : 1));
</script>

<li class="tile sticker">
	<div class="tile__shots sticker__shot" class:tile__shots--collage={shots.length > 1}>
		{#each shots as toy (toy.slug)}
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
	<div class="tile__text">
		<svelte:element this={`h${level}`} class="tile__label">
			<a href="{base}/gallery/toybox/all{groupQuery(group)}" class="tile__link">{group.label}</a>
		</svelte:element>
		{#if group.pitch}
			<p class="tile__pitch">{group.pitch}</p>
		{/if}
		<p class="tile__count">{group.toys.length} {group.toys.length === 1 ? 'toy' : 'toys'}</p>
	</div>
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
</style>
