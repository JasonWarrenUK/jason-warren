<script lang="ts">
	/**
	 * How many toys each prompt version made of each kind: a row for every
	 * sticker, genre, theme or period, a column for every version and the count
	 * where they meet. Opening a count names its toys under that row.
	 * Each grid can be drawn as a line graph instead (Jason, 1 Jan 2027).
	 */
	import { SvelteSet } from 'svelte/reactivity';
	import { base } from '$app/paths';
	import ToyEvolutionLines from './ToyEvolutionLines.svelte';
	import ToyMark from './ToyMark.svelte';
	import type { Toy } from '$lib/data/toybox.js';
	import {
		STICKERS,
		captionFor,
		cellsFor,
		cutVerdict,
		everyLane,
		evolutionViews,
		lanesFor,
		versionBands,
		type EvolutionView,
		type Lane
	} from '$lib/gallery/toy-evolution.js';

	interface Props {
		/** Every toy, oldest first. */
		toys: Toy[];
		imageFor: (toy: Toy) => string;
	}

	let { toys, imageFor }: Props = $props();

	let view = $state<EvolutionView>('sticker');
	let asLines = $state(false);
	/** The count whose toys are showing. */
	let open = $state<{ label: string; version: number } | undefined>();

	const bands = $derived(versionBands(toys));
	const lanes = $derived(lanesFor(toys, view));
	/** Broad rows showing their parts. */
	const expanded = new SvelteSet<string>();
	const withCells = (lane: Lane): Lane & { cells: number[][] } => ({
		...lane,
		cells: cellsFor(lane, bands)
	});
	const allRows = $derived(everyLane(lanes).map(withCells));
	const rows = $derived(
		lanes.flatMap((lane) => [
			{ ...withCells(lane), isPart: false },
			...(expanded.has(lane.label) ? (lane.parts ?? []) : []).map((part) => ({
				...withCells(part),
				isPart: true
			}))
		])
	);
	const most = $derived(
		Math.max(1, ...allRows.flatMap(({ cells }) => cells.map((at) => at.length)))
	);
	const sharesRows = $derived(lanes.reduce((sum, { at }) => sum + at.length, 0) > toys.length);

	const isOpen = (label: string, version: number): boolean =>
		open?.label === label && open.version === version;
	const countOf = (count: number): string => `${count} ${count === 1 ? 'toy' : 'toys'}`;

	/** A label leading into its meaning: a colon, unless it asks its own question. */
	const named = (label: string): string => (label.endsWith('?') ? label : `${label}:`);

	function toggle(label: string): void {
		if (!expanded.delete(label)) expanded.add(label);
	}

	function show(next: EvolutionView): void {
		view = next;
		open = undefined;
	}
</script>

{#snippet toyList(list: Toy[])}
	<ul class="toys" role="list">
		{#each list as toy (toy.slug)}
			<li>
				{#if toy.imageAlt}<img src={imageFor(toy)} alt="" width="128" height="80" />{/if}
				<svg width="22" height="22" aria-hidden="true"><ToyMark {toy} x={11} y={11} /></svg>
				<div>
					<a href="{base}/gallery/toybox/all#{toy.slug}">{toy.title}</a>
					{#if cutVerdict(toy)}<p>{cutVerdict(toy)}</p>{/if}
				</div>
			</li>
		{/each}
	</ul>
{/snippet}

<div class="stage">
	<div class="questions" role="group" aria-label="What the chart shows">
		{#each evolutionViews as { id, label } (id)}
			<button type="button" aria-pressed={view === id} onclick={() => show(id)}>{label}</button>
		{/each}
	</div>

	<p class="caption" aria-live="polite">{captionFor(toys, view)}</p>

	<div class="forms" role="group" aria-label="How it is drawn">
		<button type="button" aria-pressed={!asLines} onclick={() => (asLines = false)}>Grid</button>
		<button type="button" aria-pressed={asLines} onclick={() => (asLines = true)}>Line Graph</button
		>
	</div>

	{#if asLines}
		{#key view}<ToyEvolutionLines {toys} {lanes} {bands} {expanded} {toyList} />{/key}
	{:else}
		<table class:stickers={view === 'sticker'} style:--versions={bands.length}>
			<thead>
				<tr>
					<td class="corner"></td>
					{#each bands as { version, count } (version)}
						<th scope="col"><b>v{version}</b>{countOf(count)}</th>
					{/each}
				</tr>
			</thead>
			<tbody>
				{#each rows as { label, sticker, parts, isPart, cells } (label)}
					{#if sticker?.tapeOnly}
						<tr aria-hidden="true"><td colspan={bands.length + 1} class="divider"></td></tr>
					{/if}
					<tr>
						<th scope="row" class="name" class:name--sticker={sticker} class:name--part={isPart}>
							{#if sticker}
								<svg width="22" height="22" aria-hidden="true"
									><ToyMark toy={sticker.as} tapeOnly={sticker.tapeOnly} x={11} y={11} /></svg
								>
								<span><b>{named(label)}</b><br /> {sticker.means}</span>
							{:else if parts}
								<button
									type="button"
									aria-expanded={expanded.has(label)}
									onclick={() => toggle(label)}
								>
									<svg class="chevron" viewBox="0 0 20 20" aria-hidden="true"
										><path d="m7 3 7 7-7 7" /></svg
									>
									{label}
								</button>
							{:else}
								{label}
							{/if}
						</th>
						{#each cells as at, index (index)}
							{@const { version } = bands[index]}
							<td class="cell">
								{#if at.length > 0}
									<button
										type="button"
										style:--shade="{15 + (at.length / most) * 45}%"
										aria-expanded={isOpen(label, version)}
										aria-label="v{version}, {label}: {countOf(at.length)}"
										onclick={() => (open = isOpen(label, version) ? undefined : { label, version })}
										>{at.length}</button
									>
								{/if}
							</td>
						{/each}
					</tr>
					{#if open?.label === label}
						{@const chosen = cells[bands.findIndex(({ version }) => version === open?.version)]}
						<tr>
							<td colspan={bands.length + 1} class="answer">
								<h4>v{open.version}, {label}</h4>
								{@render toyList(chosen.map((index) => toys[index]))}
							</td>
						</tr>
					{/if}
				{/each}
			</tbody>
		</table>
	{/if}

	{#if view !== 'sticker' || asLines}
		<ul class="key" role="list">
			{#each STICKERS as { label, means, as, tapeOnly } (label)}
				<li>
					<svg width="22" height="22" aria-hidden="true"
						><ToyMark toy={as} {tapeOnly} x={11} y={11} /></svg
					>
					<span><b>{named(label)}</b> {means}</span>
				</li>
			{/each}
		</ul>
	{/if}
	{#if sharesRows}<p class="small">Some toys are in more than one row.</p>{/if}
</div>

<style>
	h4,
	p,
	ul {
		margin: 0;
		padding: 0;
	}

	ul {
		list-style: none;
	}

	h4 {
		font-size: var(--text-base);
		font-weight: 700;
		line-height: 1.3;
	}

	.stage {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
		min-width: 0;
	}

	.questions,
	.forms {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
	}

	.questions button,
	.forms button {
		min-height: 2.75rem;
		padding: 0 var(--space-3);
		border: 2px solid var(--gallery-ink);
		border-radius: var(--radius-full);
		background: none;
		color: inherit;
		font: inherit;
		font-size: var(--text-sm);
		font-weight: 600;
		line-height: 1.2;
		cursor: pointer;
	}

	.questions button[aria-pressed='true'],
	.forms button[aria-pressed='true'] {
		background-color: var(--gallery-sun);
		color: var(--gallery-on-sun);
	}

	.questions button:focus-visible,
	.forms button:focus-visible {
		outline: 3px solid var(--gallery-ink);
		outline-offset: 2px;
	}

	/* Joined up, so it can't be taken for two more questions. */
	.forms {
		gap: 0;
	}

	.forms button {
		border-radius: 0;
	}

	.forms button:first-child {
		border-radius: var(--radius-md) 0 0 var(--radius-md);
	}

	.forms button:last-child {
		margin-left: -2px;
		border-radius: 0 var(--radius-md) var(--radius-md) 0;
	}

	.caption {
		font-size: var(--text-lg);
		line-height: 1.45;
	}

	.small {
		font-size: var(--text-sm);
		line-height: 1.5;
	}

	.key {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-1) var(--space-4);
		font-size: var(--text-sm);
	}

	.key li {
		display: flex;
		align-items: center;
		gap: var(--space-1);
	}

	.key svg {
		flex: none;
	}

	/* Laid out as a grid so a name can sit over its row on a phone. */
	table {
		display: grid;
		grid-template-columns: minmax(0, 13rem) repeat(var(--versions), minmax(0, 1fr));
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
		text-align: left;
	}

	thead td,
	thead th {
		position: sticky;
		/* Clear of the site's own sticky row. */
		top: var(--site-nav-height, 0px);
		z-index: 1;
		padding-block: var(--space-1);
		background-color: var(--color-surface-raised);
		font-size: var(--text-sm);
		line-height: 1.25;
		text-align: center;
	}

	thead b {
		display: block;
		font-size: var(--text-base);
	}

	.answer {
		grid-column: 1 / -1;
	}

	.divider {
		grid-column: 1 / -1;
		margin-block: var(--space-2);
		border-top: 3px solid var(--gallery-ink);
	}

	.name {
		align-self: center;
		padding-right: var(--space-2);
		font-size: var(--text-sm);
		line-height: 1.25;
	}

	.name--sticker {
		display: flex;
		align-items: center;
		gap: var(--space-2);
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
		font-weight: 700;
		text-align: left;
		cursor: pointer;
	}

	.name button:focus-visible {
		outline: 3px solid var(--gallery-ink);
		outline-offset: 1px;
	}

	.name--part {
		padding-left: 1.25rem;
	}

	.chevron {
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

	.name svg {
		flex: none;
	}

	.cell {
		min-height: 2.5rem;
		border-radius: 0.375rem;
		background-color: color-mix(in oklab, var(--gallery-sticker-3) 7%, transparent);
	}

	.cell button {
		display: block;
		width: 100%;
		height: 100%;
		min-height: 2.5rem;
		padding: 0;
		border: 2px solid transparent;
		border-radius: inherit;
		background-color: color-mix(in oklab, var(--gallery-sticker-3) var(--shade), transparent);
		color: inherit;
		font: inherit;
		font-weight: 700;
		cursor: pointer;
	}

	.cell button:hover {
		border-color: var(--gallery-ink);
	}

	.cell button[aria-expanded='true'] {
		border-color: var(--gallery-ink);
		background-color: var(--gallery-sun);
		color: var(--gallery-on-sun);
	}

	.cell button:focus-visible {
		outline: 3px solid var(--gallery-ink);
		outline-offset: 2px;
	}

	.answer {
		margin-bottom: var(--space-2);
		padding: var(--space-3);
		border: 2px solid var(--gallery-ink);
		border-radius: var(--radius-md);
	}

	.toys {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 15rem), 1fr));
		gap: var(--space-2) var(--space-4);
		margin-top: var(--space-2);
	}

	.toys li {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		font-size: var(--text-sm);
		line-height: 1.35;
	}

	.toys li > svg {
		flex: none;
	}

	.toys img {
		flex: none;
		width: 4rem;
		height: auto;
		border: 2px solid var(--gallery-ink);
		border-radius: 0.25rem;
	}

	.toys a {
		color: inherit;
		font-weight: 700;
		text-decoration: underline double var(--gallery-sticker) 3px;
		text-underline-offset: 4px;
	}

	@media (max-width: 46.49rem) {
		.questions {
			display: grid;
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}

		.questions button {
			padding: var(--space-1) var(--space-2);
		}

		.caption {
			font-size: var(--text-base);
		}

		table {
			grid-template-columns: 6.25rem repeat(var(--versions), minmax(0, 1fr));
			gap: 3px;
		}

		thead th {
			font-size: 0.6875rem;
		}

		.name {
			padding-right: var(--space-1);
			font-size: 0.8125rem;
		}

		.name--part {
			padding-left: var(--space-2);
		}

		/* A sticker's name and meaning need the whole width, so they sit over its row. */
		.stickers {
			grid-template-columns: repeat(var(--versions), minmax(0, 1fr));
		}

		.stickers .corner {
			display: none;
		}

		.stickers .name {
			grid-column: 1 / -1;
			padding-top: var(--space-2);
			font-size: var(--text-sm);
		}

		.stickers .name br {
			display: none;
		}
	}
</style>
