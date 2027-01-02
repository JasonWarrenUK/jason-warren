<script lang="ts">
	/**
	 * Two of genre, theme and period against each other. Every square says what
	 * share of its row's toys it holds, under the same share for the whole box,
	 * and has a sticker for each of them. Opening a square names its toys.
	 */
	import { SvelteSet } from 'svelte/reactivity';
	import ToyEvolutionKey from './ToyEvolutionKey.svelte';
	import ToyEvolutionToys from './ToyEvolutionToys.svelte';
	import ToyMark from './ToyMark.svelte';
	import type { Toy } from '$lib/data/toybox.js';
	import { QUALITY_LEVELS, lanesFor } from '$lib/gallery/toy-evolution.js';
	import { byJudgement } from '$lib/gallery/toy-findings.js';
	import { pairCaption, pairCells, type Pair } from '$lib/gallery/toy-pairs.js';

	interface Props {
		/** Every toy, oldest first. */
		toys: Toy[];
		pair: Pair;
		imageFor: (toy: Toy) => string;
	}

	let { toys, pair, imageFor }: Props = $props();

	const columns = $derived(lanesFor(toys, pair.columns));
	const lanes = $derived(lanesFor(toys, pair.rows));
	/** Broad rows showing their parts. */
	const expanded = new SvelteSet<string>();
	const rows = $derived(
		lanes
			.flatMap((lane) => [
				{ ...lane, isPart: false },
				...(expanded.has(lane.label) ? (lane.parts ?? []) : []).map((part) => ({
					...part,
					isPart: true
				}))
			])
			.map((lane) => ({
				...lane,
				cells: pairCells(lane, columns).map((at) =>
					byJudgement(
						at.map((position) => toys[position]),
						'quality'
					)
				)
			}))
	);

	/** The square whose toys are showing. */
	let open = $state<{ row: string; column: string } | undefined>();
	const isOpen = (row: string, column: string): boolean =>
		open?.row === row && open.column === column;
	const countOf = (count: number): string => `${count} ${count === 1 ? 'toy' : 'toys'}`;

	function toggle(label: string): void {
		if (!expanded.delete(label)) expanded.add(label);
	}
</script>

<div class="stage">
	<p class="caption">{pairCaption(toys, pair)}</p>

	<table style:--columns={columns.length}>
		<thead>
			<tr>
				<td class="corner"></td>
				{#each columns as { label } (label)}
					<th scope="col"><span>{label}</span></th>
				{/each}
			</tr>
		</thead>
		<tbody>
			<tr>
				<th scope="row" class="name"><b>The Whole Box</b> {countOf(toys.length)}</th>
				{#each columns as { label, at } (label)}
					<td class="whole">{@render percent(at.length, toys.length)}</td>
				{/each}
			</tr>
			{#each rows as { label, parts, isPart, at, cells } (label)}
				<tr>
					<th scope="row" class="name" class:name--part={isPart}>
						{#if parts}
							<button
								type="button"
								aria-expanded={expanded.has(label)}
								onclick={() => toggle(label)}
							>
								<svg class="chevron" viewBox="0 0 20 20" aria-hidden="true"
									><path d="m7 3 7 7-7 7" /></svg
								>
								<span><b>{label}</b> {countOf(at.length)}</span>
							</button>
						{:else}
							<b>{label}</b> {countOf(at.length)}
						{/if}
					</th>
					{#each cells as here, index (index)}
						{@const column = columns[index].label}
						<td class="cell">
							{#if here.length > 0}
								<button
									type="button"
									style:--shade="{12 + (here.length / at.length) * 48}%"
									aria-expanded={isOpen(label, column)}
									aria-label="{label}, {column}: {here.length} of {countOf(at.length)}"
									onclick={() =>
										(open = isOpen(label, column) ? undefined : { row: label, column })}
								>
									{@render percent(here.length, at.length)}
									<span class="marks" aria-hidden="true">
										{#each here as toy (toy.slug)}
											<svg viewBox="0 0 20 20"><ToyMark quality={toy.quality} x={10} y={10} /></svg>
										{/each}
									</span>
								</button>
							{/if}
						</td>
					{/each}
				</tr>
				{#if open?.row === label}
					{@const chosen = cells[columns.findIndex((column) => column.label === open?.column)]}
					<tr>
						<td colspan={columns.length + 1} class="answer">
							<p><b>{label}, {open.column}:</b> {chosen.length} of {countOf(at.length)}</p>
							<ToyEvolutionToys toys={chosen} {imageFor} />
						</td>
					</tr>
				{/if}
			{/each}
		</tbody>
	</table>
	<ToyEvolutionKey brief levels={QUALITY_LEVELS} />
	<p class="small">Some toys are in more than one row or column.</p>
</div>

{#snippet percent(count: number, of: number)}
	<b class="percent">{Math.round((count / of) * 100)}<span class="sign">%</span></b>
{/snippet}

<style>
	p {
		margin: 0;
	}

	.stage {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--space-3);
	}

	.caption {
		font-size: var(--text-lg);
		line-height: 1.45;
	}

	.small {
		font-size: var(--text-sm);
		line-height: 1.5;
	}

	/* Laid out as a grid so a name can sit over its row on a phone. */
	table {
		display: grid;
		grid-template-columns: minmax(0, 11rem) repeat(var(--columns), minmax(0, 1fr));
		gap: 4px;
	}

	thead,
	tbody,
	tr {
		display: contents;
	}

	th,
	td {
		min-width: 0;
		padding: 0;
		font-weight: inherit;
		font-size: var(--text-sm);
		line-height: 1.25;
		text-align: left;
	}

	thead td,
	thead th {
		position: sticky;
		/* Clear of the site's own sticky row. */
		top: var(--site-nav-height, 0px);
		z-index: 1;
		display: grid;
		place-items: end center;
		padding-block: var(--space-1);
		background-color: var(--color-surface-raised);
		font-size: 0.75rem;
		font-weight: 700;
		line-height: 1.15;
		text-align: center;
	}

	.name {
		align-self: center;
		padding-right: var(--space-2);
	}

	.name b {
		display: block;
	}

	.name button {
		display: flex;
		align-items: center;
		gap: var(--space-1);
		width: 100%;
		min-height: 2.5rem;
		padding: 0;
		border: 0;
		background: none;
		color: inherit;
		font: inherit;
		text-align: left;
		cursor: pointer;
	}

	.name--part {
		padding-left: 1.25rem;
	}

	.chevron {
		flex: none;
		width: 1rem;
		fill: none;
		stroke: currentColor;
		stroke-width: 3;
		transition: transform var(--dur-micro) var(--ease-standard);
	}

	[aria-expanded='true'] > .chevron {
		transform: rotate(90deg);
	}

	@media (prefers-reduced-motion: reduce) {
		.chevron {
			transition: none;
		}
	}

	.whole {
		display: grid;
		place-items: center;
		min-height: 2.5rem;
		border-bottom: 2px solid var(--gallery-ink);
	}

	.cell {
		min-height: 3rem;
		border-radius: 0.375rem;
		background-color: color-mix(in oklab, var(--gallery-sticker-3) 5%, transparent);
	}

	.cell button {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 2px;
		width: 100%;
		height: 100%;
		padding: var(--space-1) 0;
		border: 2px solid transparent;
		border-radius: inherit;
		background-color: color-mix(in oklab, var(--gallery-sticker-3) var(--shade), transparent);
		color: inherit;
		font: inherit;
		cursor: pointer;
	}

	.cell button:hover,
	.cell button[aria-expanded='true'] {
		border-color: var(--gallery-ink);
	}

	button:focus-visible {
		outline: 3px solid var(--gallery-ink);
		outline-offset: 2px;
	}

	.marks {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 1px;
	}

	.marks svg {
		width: 1.125rem;
	}

	.answer {
		grid-column: 1 / -1;
		margin-bottom: var(--space-2);
		padding: var(--space-3);
		border: 2px solid var(--gallery-ink);
		border-radius: var(--radius-md);
	}

	/* No room for the sign on the narrowest phones. */
	@media (max-width: 22rem) {
		.sign {
			display: none;
		}
	}

	@media (max-width: 46.49rem) {
		.caption {
			font-size: var(--text-base);
		}

		table {
			grid-template-columns: repeat(var(--columns), minmax(0, 1fr));
			gap: 3px;
		}

		.corner {
			display: none;
		}

		thead th span {
			writing-mode: vertical-rl;
			rotate: 180deg;
			text-align: left;
			white-space: nowrap;
		}

		.name {
			grid-column: 1 / -1;
			padding-top: var(--space-2);
		}

		.name b {
			display: inline;
		}

		.percent {
			font-size: 0.6875rem;
			letter-spacing: -0.03em;
		}

		.marks svg {
			width: 0.8125rem;
		}
	}
</style>
