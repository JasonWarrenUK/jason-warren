<script lang="ts">
	/**
	 * The toybox by period, as a timeline for phones, where a tile per period
	 * ran to eleven screens (Jason, 29 Dec 2026). Each row is a link to that
	 * period's toys and its dot marks the year the period starts.
	 *
	 * A longer period gets a taller row. The height follows the square root of
	 * its length: drawn to scale, the Bronze Age would be over a hundred times
	 * the height of 1991 to 2007. The part of the line before the year 1 is
	 * tinted, with a rule across the row where BCE turns to CE.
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
		groups.map((group) => {
			const { years, bceShare } = measurePeriod(group.value, thisYear);
			return {
				group,
				bceShare,
				dated: years !== undefined || group.value.startsWith('Before '),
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
	{#each rows as { group, bceShare, dated, height, pictured } (group.value)}
		<li
			class="period"
			class:period--undated={!dated}
			style:--period-height={height}
			style:--period-bce="{bceShare * 100}%"
		>
			{#if bceShare > 0 && bceShare < 1}
				<p class="period__turn" aria-hidden="true"><span>BCE</span><span>CE</span></p>
			{/if}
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
		list-style: none;
		margin: 0;
		padding: 0;
		overflow: hidden;
		border: var(--gallery-card-border);
		border-radius: var(--gallery-card-radius);
		background-color: var(--color-surface-raised);
		box-shadow: 5px 5px 0 var(--gallery-sticker);
	}

	/* The line down the left, one stretch per row, and the tint behind it. Both
	   change over at --period-bce. */
	.period {
		--bce: var(--gallery-sticker-3);
		--ce: var(--gallery-sticker-2);
		position: relative;
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: var(--space-3);
		min-height: var(--period-height, 3.5rem);
		padding: var(--space-2) var(--space-2) var(--space-2) 2.75rem;
		background: linear-gradient(
			color-mix(in oklab, var(--bce) 18%, transparent) var(--period-bce),
			transparent var(--period-bce)
		);
	}

	.period + .period {
		border-top: 1px solid var(--color-border);
	}

	.period::before {
		content: '';
		position: absolute;
		inset: -1px auto 0 1rem;
		width: 0.375rem;
		background: linear-gradient(var(--bce) var(--period-bce), var(--ce) var(--period-bce));
	}

	.period::after {
		content: '';
		position: absolute;
		top: 0.7rem;
		left: 0.6875rem;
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
		background-color: transparent;
	}

	.period__turn {
		position: absolute;
		top: var(--period-bce);
		left: 0;
		right: 0;
		margin: 0;
		border-top: 3px solid var(--gallery-ink);
	}

	.period__turn span {
		position: absolute;
		right: var(--space-3);
		font-family: var(--font-mono);
		font-size: var(--text-xs);
		font-weight: 700;
		line-height: 1.6;
		color: var(--color-text);
	}

	.period__turn span:first-child {
		bottom: 3px;
	}

	.period__turn span:last-child {
		top: 0;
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
