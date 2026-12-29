<script lang="ts">
	/**
	 * The toybox by period, as a timeline for phones, where a tile per period
	 * ran to eleven screens (Jason, 29 Dec 2026). Each row is a link to that
	 * period's toys and its dot marks the year the period starts.
	 *
	 * A longer period gets a taller row. The height follows the square root of
	 * its length: drawn to scale, the Bronze Age would be over a hundred times
	 * the height of 1991 to 2007. Each is a card of its own, like the
	 * list page's rows, hung on a line down the left. Those before the year 1
	 * are tinted, with a labelled break before the first CE one.
	 *
	 * The pictures are decoration. They favour toys that belong to few periods,
	 * so one that spans most of history doesn't illustrate every row.
	 */
	import { base } from '$app/paths';
	import { TOY_IMAGE_HEIGHT, TOY_IMAGE_WIDTH, toyImagePath } from '$lib/data/toybox.js';
	import { groupQuery, measurePeriod, type ToyGroup } from '$lib/gallery/toy-groups.js';

	interface Props {
		groups: ToyGroup[];
	}

	let { groups }: Props = $props();

	const PICTURES = 3;
	const thisYear = new Date().getFullYear();

	const rows = $derived(
		groups.map((group, index) => {
			const { years, era } = measurePeriod(group.value, thisYear);
			const previous = groups[index - 1];
			return {
				group,
				era,
				turnsToCe:
					era === 'CE' &&
					previous !== undefined &&
					measurePeriod(previous.value, thisYear).era === 'BCE',
				height:
					years === undefined ? undefined : `${(2.75 + Math.sqrt(years) * 0.19).toFixed(2)}rem`,
				pictured: group.toys
					.filter((toy) => toy.imageAlt)
					.sort((a, b) => a.when.length - b.when.length)
					.slice(0, PICTURES)
			};
		})
	);
</script>

<ol class="timeline" role="list">
	{#each rows as { group, era, turnsToCe, height, pictured } (group.value)}
		{#if turnsToCe}
			<li class="turn" aria-hidden="true"><span>BCE</span><span>CE</span></li>
		{/if}
		<li
			class="period sticker"
			class:period--bce={era === 'BCE'}
			class:period--undated={era === undefined}
			style:--period-height={height}
		>
			<div class="period__text">
				<h2 class="period__label">
					<a href="{base}/gallery/toybox/all{groupQuery(group)}" class="period__link"
						>{group.label}</a
					>
				</h2>
				<p class="period__count">{group.toys.length} {group.toys.length === 1 ? 'toy' : 'toys'}</p>
			</div>
			<div class="period__shots">
				{#each pictured as toy (toy.slug)}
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
		</li>
	{/each}
</ol>

<style>
	.timeline {
		--gutter: 1.5rem;
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
		list-style: none;
		margin: 0;
		padding: 0 0 0 var(--gutter);
	}

	.period {
		--era: var(--gallery-sticker-2);
		position: relative;
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: var(--space-3);
		min-height: var(--period-height, 3.5rem);
		padding: var(--space-2) var(--space-2) var(--space-2) var(--space-3);
		background-color: var(--color-surface-raised);
	}

	.period--bce {
		--era: var(--gallery-sticker-3);
		background-color: color-mix(in oklab, var(--era) 18%, var(--color-surface-raised));
	}

	/* The line down the gutter, one stretch per card and over the gap below. */
	.period::before {
		content: '';
		position: absolute;
		inset: 0.75rem auto calc(-1 * var(--space-3) - 1.25rem) calc(-1 * var(--gutter) + 2px);
		width: 0.375rem;
		background-color: var(--era);
	}

	.period:last-child::before {
		bottom: 0;
	}

	/* The dot on it, where the period starts. */
	.period::after {
		content: '';
		position: absolute;
		top: 0.6rem;
		left: calc(-1 * var(--gutter) - 3px);
		width: 1rem;
		aspect-ratio: 1;
		border: 3px solid var(--gallery-ink);
		border-radius: 50%;
		background-color: var(--gallery-sun);
	}

	/* No date, so no line: only the dot, left hollow. */
	.period--undated::before {
		content: none;
	}

	.period--undated::after {
		border-style: dotted;
		background-color: var(--color-surface);
	}

	/* The break at the year 1: a label either side of a heavy rule. */
	.turn {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: flex-end;
		margin-left: calc(-1 * var(--gutter));
		font-family: var(--font-mono);
		font-size: var(--text-sm);
		font-weight: 700;
		line-height: 1.6;
	}

	.turn::before {
		content: '';
		position: absolute;
		inset: calc(50% - 1.5px) 0 auto;
		height: 3px;
		background-color: var(--gallery-ink);
	}

	.period__label {
		margin: 0;
		font-size: var(--text-base);
		line-height: 1.3;
		color: var(--color-text);
	}

	.period__link {
		color: inherit;
		text-decoration: none;
	}

	/* The whole row is the hit area. */
	.period__link::after {
		content: '';
		position: absolute;
		inset: 0;
		z-index: 1;
	}

	.period__link:focus-visible {
		outline: none;
	}

	.period:has(.period__link:focus-visible) {
		outline: 3px solid var(--color-primary-text);
		outline-offset: -5px;
	}

	.period__count {
		margin: 0;
		font-family: var(--font-mono);
		font-size: var(--text-xs);
		color: var(--color-text-subtle);
	}

	.period__shots {
		flex: none;
		display: flex;
		gap: 3px;
	}

	.period__shots img {
		display: block;
		width: 2.5rem;
		height: 2.5rem;
		object-fit: cover;
		object-position: center;
		border-radius: 0.375rem;
	}
</style>
