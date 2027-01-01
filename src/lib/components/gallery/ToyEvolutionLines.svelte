<script lang="ts">
	/**
	 * One grid of the evolution chart as a line graph: each picked row's share
	 * of every version's toys. Shares, because versions made anything from two
	 * toys to ten and raw counts would mostly plot that. Stickers keep their
	 * own colours; anything else takes one of three, each with its own shape.
	 */
	import { untrack, type Snippet } from 'svelte';
	import type { SvelteSet } from 'svelte/reactivity';
	import ToyMark from './ToyMark.svelte';
	import type { Toy } from '$lib/data/toybox.js';
	import {
		MOST_LINES,
		cellsFor,
		everyLane,
		openingLines,
		scaleTop,
		type Lane,
		type VersionBand
	} from '$lib/gallery/toy-evolution.js';

	interface Props {
		toys: Toy[];
		lanes: Lane[];
		bands: VersionBand[];
		/** Broad rows showing their parts, shared with the grid. */
		expanded: SvelteSet<string>;
		/** Draws a list of toys with their pictures, stickers and links. */
		toyList: Snippet<[Toy[]]>;
	}

	let { toys, lanes, bands, expanded, toyList }: Props = $props();

	const rows = $derived(
		everyLane(lanes).map((lane) => ({ ...lane, cells: cellsFor(lane, bands) }))
	);

	const TONES = ['--gallery-sticker', '--gallery-sticker-2', '--gallery-sticker-3'];
	const SHAPES = ['M-5 0a5 5 0 1 0 10 0a5 5 0 1 0-10 0Z', 'M-4.5-4.5h9v9h-9Z', 'M0-6 6 4.5H-6Z'];

	const stickers = $derived(rows.every(({ sticker }) => sticker));
	/** What is drawn. A row keeps its place, and so its colour, until it is taken off. */
	let picked = $state<Array<string | undefined>>(untrack(() => openingLines(lanes)));
	/** Places in the order they were filled, so a fourth pick takes over the oldest. */
	let filled = $state(untrack(() => picked.map((_, place) => place)));
	/** The version whose toys are showing. */
	let open = $state<number | undefined>();

	let width = $state(0);
	const LEFT = 42;
	const TOP = 12;
	const HEIGHT = 240;
	const BASE = HEIGHT - 12;
	const column = $derived((width - LEFT) / bands.length);

	const shareAt = (cells: number[][], index: number): number =>
		cells[index].length / bands[index].count;
	const top = $derived(
		scaleTop(rows.flatMap(({ cells }) => cells.map((_, index) => shareAt(cells, index))))
	);
	const yOf = (share: number): number => BASE - (share / top) * (BASE - TOP);

	const lines = $derived(
		picked.flatMap((label, place) => {
			const row = rows.find((each) => each.label === label);
			if (!row) return [];
			// Side by side, so two rows with the same share both show.
			const nudge = (place - (picked.length - 1) / 2) * Math.min(7, column / (picked.length + 1.5));
			return {
				...row,
				place,
				tone: row.sticker?.tone ?? TONES[place],
				points: row.cells.map((_, index) => ({
					x: LEFT + (index + 0.5) * column + nudge,
					y: yOf(shareAt(row.cells, index))
				}))
			};
		})
	);

	function toggle(label: string): void {
		const place = picked.indexOf(label);
		if (place >= 0) {
			picked[place] = undefined;
			filled = filled.filter((each) => each !== place);
			return;
		}
		const home = stickers
			? rows.findIndex((row) => row.label === label)
			: picked.indexOf(undefined);
		const into = home >= 0 ? home : filled[0];
		picked[into] = label;
		filled = [...filled.filter((each) => each !== into), into];
	}

	const showVersion = (index: number): void => {
		open = open === index ? undefined : index;
	};

	function pickColumn(event: MouseEvent): void {
		const box = (event.currentTarget as SVGElement).getBoundingClientRect();
		const index = Math.floor((event.clientX - box.left - LEFT) / column);
		if (index >= 0 && index < bands.length) showVersion(index);
	}
</script>

{#snippet swatch(line: (typeof lines)[number])}
	<svg width="22" height="22" aria-hidden="true">
		{#if line.sticker}
			<ToyMark toy={line.sticker.as} tapeOnly={line.sticker.tapeOnly} x={11} y={11} />
		{:else}
			<path
				d={SHAPES[line.place]}
				transform="translate(11 11)"
				class="point"
				style:fill="var({line.tone})"
			/>
		{/if}
	</svg>
{/snippet}

{#snippet choice(label: string, isPart = false)}
	{@const line = lines.find((each) => each.label === label)}
	<button
		type="button"
		class="choice"
		class:choice--part={isPart}
		aria-pressed={line !== undefined}
		onclick={() => toggle(label)}
	>
		{#if line}{@render swatch(line)}{/if}{label}
	</button>
{/snippet}

<div class="lines">
	<div
		class="rows"
		role="group"
		aria-label={stickers ? 'Lines to show' : `Lines to show, up to ${MOST_LINES}`}
	>
		{#each lanes as { label, parts } (label)}
			{@const isExpanded = expanded.has(label)}
			{#if parts}
				<div class="broad">
					{@render choice(label)}
					<button
						type="button"
						class="more"
						aria-expanded={isExpanded}
						aria-label="{label}, in detail"
						onclick={() => (isExpanded ? expanded.delete(label) : expanded.add(label))}
					>
						<svg class="chevron" viewBox="0 0 20 20" aria-hidden="true"
							><path d="m7 3 7 7-7 7" /></svg
						>
					</button>
				</div>
				<!-- A part that is drawn stays listed, or its line would have no name. -->
				{#each parts.filter((part) => isExpanded || picked.includes(part.label)) as part (part.label)}
					{@render choice(part.label, true)}
				{/each}
			{:else}
				{@render choice(label)}
			{/if}
		{/each}
	</div>

	<p class="axis">Share of each prompt’s toys</p>

	<div class="graph" bind:clientWidth={width}>
		<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -- the version buttons below do this by keyboard -->
		<svg {width} height={HEIGHT} aria-hidden="true" onclick={pickColumn}>
			{#if open !== undefined}
				<rect x={LEFT + open * column} y="0" width={column} height={HEIGHT} class="here" />
			{/if}
			{#each [0, top / 2, top] as tick (tick)}
				<line x1={LEFT} x2={width} y1={yOf(tick)} y2={yOf(tick)} class="rule" />
				<text x={LEFT - 8} y={yOf(tick) + 4}>{+(tick * 100).toFixed(1)}%</text>
			{/each}
			{#each lines as { label, points, tone } (label)}
				{@const path = points.map(({ x, y }) => `${x},${y}`).join(' ')}
				<polyline points={path} class="casing" />
				<polyline points={path} class="line" style:stroke="var({tone})" />
			{/each}
			{#each lines as { label, points, tone, place, sticker } (label)}
				{#each points as { x, y }, index (index)}
					{#if sticker}
						<ToyMark toy={sticker.as} tapeOnly={sticker.tapeOnly} {x} {y} />
					{:else}
						<path
							d={SHAPES[place]}
							transform="translate({x} {y})"
							class="point"
							style:fill="var({tone})"
						/>
					{/if}
				{/each}
			{/each}
		</svg>
		<div class="versions" style:margin-left="{LEFT}px" style:--versions={bands.length}>
			{#each bands as { version, count }, index (version)}
				<button type="button" aria-expanded={open === index} onclick={() => showVersion(index)}>
					<b>v{version}</b>{count} toys
				</button>
			{/each}
		</div>
	</div>

	{#if open !== undefined}
		{@const index = open}
		<div class="answer">
			<h4>v{bands[index].version}</h4>
			{#each lines as line (line.label)}
				<h5>
					{@render swatch(line)}{line.label}, {line.cells[index].length || 'none'} of {bands[index]
						.count}
				</h5>
				{#if line.cells[index].length > 0}
					{@render toyList(line.cells[index].map((position) => toys[position]))}
				{/if}
			{/each}
		</div>
	{/if}
</div>

<style>
	h4,
	h5,
	p {
		margin: 0;
	}

	h4 {
		font-size: var(--text-base);
		font-weight: 700;
	}

	h5 {
		display: flex;
		align-items: center;
		gap: var(--space-1);
		margin-top: var(--space-3);
		font-size: var(--text-sm);
		font-weight: 700;
	}

	.lines {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--space-3);
	}

	.rows {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
	}

	button {
		color: inherit;
		font: inherit;
		font-size: var(--text-sm);
		cursor: pointer;
	}

	button:focus-visible {
		outline: 3px solid var(--gallery-ink);
		outline-offset: 2px;
	}

	.rows button {
		display: flex;
		align-items: center;
		min-height: 2.25rem;
		padding: 0 var(--space-2);
		border: 2px solid color-mix(in oklab, var(--gallery-ink) 45%, transparent);
		border-radius: var(--radius-md);
		background: none;
	}

	.broad {
		display: flex;
	}

	.broad .choice {
		border-radius: var(--radius-md) 0 0 var(--radius-md);
	}

	.broad .more {
		margin-left: -2px;
		padding: 0 var(--space-1);
		border-radius: 0 var(--radius-md) var(--radius-md) 0;
	}

	.rows .choice--part {
		border-style: dashed;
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

	.rows button[aria-pressed='true'] {
		padding-left: 0.25rem;
		border-color: var(--gallery-ink);
		font-weight: 700;
	}

	.axis {
		font-size: var(--text-sm);
		font-weight: 700;
	}

	.graph {
		min-width: 0;
	}

	.graph > svg {
		display: block;
		cursor: pointer;
	}

	.here {
		fill: color-mix(in oklab, var(--gallery-sticker-3) 15%, transparent);
	}

	.rule {
		stroke: var(--gallery-rule);
	}

	text {
		fill: var(--gallery-ink);
		font-size: 12px;
		text-anchor: end;
	}

	polyline {
		fill: none;
		stroke-linejoin: round;
	}

	/* Dark either side of the colour, so the yellow holds up on white. */
	.casing {
		stroke: var(--gallery-on-sun);
		stroke-width: 5;
	}

	.line {
		stroke-width: 2.5;
	}

	.point {
		stroke: var(--gallery-on-sun);
		stroke-width: 1.5;
	}

	.versions {
		display: grid;
		grid-template-columns: repeat(var(--versions), minmax(0, 1fr));
	}

	.versions button {
		min-height: 2.75rem;
		padding: var(--space-1) 0;
		border: 2px solid transparent;
		border-radius: 0.375rem;
		background: none;
		line-height: 1.25;
	}

	.versions b {
		display: block;
		font-size: var(--text-base);
	}

	.versions button:hover {
		border-color: var(--gallery-ink);
	}

	.versions button[aria-expanded='true'] {
		border-color: var(--gallery-ink);
		background-color: var(--gallery-sun);
		color: var(--gallery-on-sun);
	}

	.answer {
		padding: var(--space-3);
		border: 2px solid var(--gallery-ink);
		border-radius: var(--radius-md);
	}

	@media (max-width: 46.49rem) {
		.versions button {
			font-size: 0.6875rem;
		}
	}
</style>
