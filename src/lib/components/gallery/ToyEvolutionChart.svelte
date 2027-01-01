<script lang="ts">
	/**
	 * Every toy in build order, left to right, under the prompt version that
	 * built it, in rows by sticker, genre, theme or period. The versions are
	 * listed under it: what each asked for, its toys and what came of them.
	 *
	 * The slider is the chart's keyboard and touch control: a column is too thin
	 * for a fingertip once there are forty of them. It and the picked toy stick
	 * to the bottom of the window, so a tap anywhere on a tall chart shows its
	 * answer.
	 */
	import { base } from '$app/paths';
	import ToyMark from './ToyMark.svelte';
	import type { Toy } from '$lib/data/toybox.js';
	import {
		STICKERS,
		VERDICTS,
		awarenessOf,
		captionFor,
		cutVerdict,
		evolutionViews,
		lanesFor,
		repeatOf,
		stack,
		versionBands,
		type EvolutionView
	} from '$lib/gallery/toy-evolution.js';

	interface Props {
		/** Every toy, oldest first. */
		toys: Toy[];
		imageFor: (toy: Toy) => string;
	}

	let { toys, imageFor }: Props = $props();

	let view = $state<EvolutionView>('sticker');
	let picked = $state<number | undefined>();
	/** Zero while the chart is folded away. */
	let measured = $state(0);
	const width = $derived(measured || 720);

	const current = $derived(picked ?? toys.length - 1);
	const toy = $derived(toys[current]);
	const repeat = $derived(repeatOf(toys, toy));
	const bands = $derived(versionBands(toys));
	const lanes = $derived(lanesFor(toys, view));
	const sharesRows = $derived(lanes.reduce((sum, { at }) => sum + at.length, 0) > toys.length);

	// Wide: names in a column down the left. Narrow: each name sits over its row.
	const narrow = $derived(width < 560);
	const left = $derived(narrow ? 8 : view === 'sticker' ? 210 : 160);
	const RIGHT = 8;
	const column = $derived((width - left - RIGHT) / toys.length);
	const markSize = $derived(narrow ? 0.8 : 1);
	const footprint = $derived(16 * markSize);
	const HEADING = 26;
	const TOP = 30;

	const rows = $derived.by(() => {
		let y = TOP;
		return lanes.map((lane) => {
			if (lane.heading) y += HEADING;
			const top = y;
			const offsets = stack(lane.at, column, footprint);
			const spread = (Math.max(0, ...offsets) * 2 + 1) * footprint;
			const space = Math.max(spread, narrow ? 14 : lane.sticker ? 34 : 20) + 6;
			y += (narrow ? 17 : 0) + space;
			return { ...lane, top, offsets, mid: y - space / 2 };
		});
	});
	const height = $derived((rows.at(-1)?.mid ?? TOP) + footprint * 1.5 + 6);
	const centre = (index: number): number => left + (index + 0.5) * column;

	function pickFrom(event: PointerEvent): void {
		if (event.type === 'pointermove' && event.buttons === 0) return;
		const box = (event.currentTarget as SVGElement).getBoundingClientRect();
		const index = Math.floor((event.clientX - box.left - left) / column);
		if (index >= 0 && index < toys.length) picked = index;
	}

	function step(by: number): void {
		picked = Math.min(toys.length - 1, Math.max(0, current + by));
	}
</script>

<div class="layout">
	<div class="stage">
		<div class="questions" role="group" aria-label="What the chart shows">
			{#each evolutionViews as { id, label } (id)}
				<button type="button" aria-pressed={view === id} onclick={() => (view = id)}>{label}</button
				>
			{/each}
		</div>

		<p class="caption" aria-live="polite">{captionFor(toys, view)}</p>

		<div class="chart" bind:clientWidth={measured}>
			<!-- svelte-ignore a11y_no_static_element_interactions -- the slider below does this by keyboard -->
			<svg {width} {height} aria-hidden="true" onpointerdown={pickFrom} onpointermove={pickFrom}>
				{#each bands as each, index (each.version)}
					<rect
						x={left + each.start * column}
						y="0"
						width={each.count * column}
						{height}
						class="band"
						class:band--odd={index % 2 === 0}
					/>
					<text
						x={left + (each.start + each.count / 2) * column}
						y="19"
						class="version"
						class:version--on={each.version === toy.prompt}>v{each.version}</text
					>
				{/each}
				<rect
					x={left + current * column}
					y={TOP - 4}
					width={column}
					height={height - TOP + 4}
					class="here"
				/>
				{#each rows as { label, heading, sticker, at, top, mid, offsets } (label)}
					{#if heading}
						<text x={narrow ? left : 0} y={top - 7} class="heading">{heading}</text>
					{/if}
					<line x1={left} x2={width - RIGHT} y1={mid} y2={mid} class="rail" />
					{#if at.length > 1}
						<line
							x1={centre(at[0])}
							x2={centre(at[at.length - 1])}
							y1={mid}
							y2={mid}
							class="span"
						/>
					{/if}
					{#if sticker}
						<!-- Each sticker's row says what it means, so this view needs no key. -->
						<ToyMark
							toy={sticker.as}
							x={narrow ? left + 8 : 12}
							y={narrow ? top + 8 : mid - 8}
							size={markSize}
						/>
						<text
							x={narrow ? left + 20 : 28}
							y={narrow ? top + 13 : mid - 3}
							class="label"
							class:label--on={at.includes(current)}
							><tspan class="sticker">{label}{narrow ? ':' : ''}</tspan><tspan
								x={narrow ? undefined : 28}
								dx={narrow ? 4 : undefined}
								dy={narrow ? 0 : 16}>{sticker.means}</tspan
							></text
						>
					{:else}
						<text
							x={narrow ? left : left - 12}
							y={narrow ? top + 13 : mid + 4.5}
							class="label"
							class:label--right={!narrow}
							class:label--on={at.includes(current)}>{label}</text
						>
					{/if}
					{#each at as index, nth (index)}
						<ToyMark
							toy={toys[index]}
							x={centre(index)}
							y={mid + offsets[nth] * footprint}
							size={index === current ? markSize * 1.25 : markSize}
						/>
					{/each}
				{/each}
			</svg>
		</div>

		<div class="picked">
			<input
				type="range"
				min="0"
				max={toys.length - 1}
				value={current}
				style:margin-left="{left}px"
				style:width="{width - left - RIGHT}px"
				aria-label="Toy"
				aria-valuetext="Toy {current + 1}, {toy.title}, v{toy.prompt}"
				oninput={(event) => (picked = event.currentTarget.valueAsNumber)}
			/>
			<article class="toy">
				<button
					type="button"
					aria-label="Toy before"
					disabled={current === 0}
					onclick={() => step(-1)}
				>
					<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M13 3 6 10l7 7" /></svg>
				</button>
				<div class="toy__body">
					{#if toy.imageAlt}
						{#key toy.slug}<img src={imageFor(toy)} alt="" width="128" height="80" />{/key}
					{/if}
					<div>
						<h4><a href="{base}/gallery/toybox/all#{toy.slug}">{toy.title}</a></h4>
						<p>
							v{toy.prompt} · {toy.genres.join(', ')}<span class="themes"
								>{' · '}{toy.themes.join(', ')}</span
							>
						</p>
						{#if cutVerdict(toy)}<p>{cutVerdict(toy)}</p>{/if}
						{#if repeat && awarenessOf(toy)}
							<p>{repeat.genre} twice running.</p>
						{/if}
					</div>
				</div>
				<button
					type="button"
					aria-label="Toy after"
					disabled={current === toys.length - 1}
					onclick={() => step(1)}
				>
					<svg viewBox="0 0 20 20" aria-hidden="true"><path d="m7 3 7 7-7 7" /></svg>
				</button>
			</article>
		</div>

		{#if view !== 'sticker'}
			<ul class="key" role="list">
				{#each STICKERS as { label, means, as } (label)}
					<li>
						<svg width="22" height="22" aria-hidden="true"><ToyMark toy={as} x={11} y={11} /></svg>
						<span><b>{label}:</b> {means}</span>
					</li>
				{/each}
			</ul>
		{/if}
		{#if sharesRows}<p class="small">Some toys are in more than one row.</p>{/if}
	</div>

	<ol class="versions" role="list">
		{#each bands as { version, title, changes, start, count } (version)}
			<li class:on={version === toy.prompt}>
				<h4><span>v{version}</span> {title ?? ''}</h4>
				<p>{changes}.</p>
				<svg
					class="tally"
					viewBox="0 0 {count * 19 + 2} 20"
					width={count * 19 + 2}
					height="20"
					role="img"
					aria-label="{count} toys"
				>
					{#each toys.slice(start, start + count) as each, index (each.slug)}
						<ToyMark toy={each} x={index * 19 + 10} y={10} />
					{/each}
				</svg>
				{#if VERDICTS[version]}<p class="verdict">{VERDICTS[version]}</p>{/if}
			</li>
		{/each}
	</ol>
</div>

<style>
	h4,
	p,
	ul,
	ol {
		margin: 0;
		padding: 0;
	}

	ul,
	ol {
		list-style: none;
	}

	h4 {
		font-size: var(--text-base);
		font-weight: 700;
		line-height: 1.3;
	}

	.layout {
		display: grid;
		gap: var(--space-6);
	}

	.stage {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
		min-width: 0;
	}

	.questions {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
	}

	.questions button {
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

	.questions button[aria-pressed='true'] {
		background-color: var(--gallery-sun);
		color: var(--gallery-on-sun);
	}

	.questions button:focus-visible {
		outline: 3px solid var(--gallery-ink);
		outline-offset: 2px;
	}

	.caption {
		font-size: var(--text-lg);
		line-height: 1.45;
	}

	.small {
		font-size: var(--text-sm);
		line-height: 1.5;
	}

	.chart {
		min-width: 0;
		overflow: hidden;
	}

	.chart > svg {
		display: block;
		touch-action: pan-y;
		cursor: pointer;
		user-select: none;
	}

	.band {
		fill: transparent;
	}

	.band--odd {
		fill: color-mix(in oklab, var(--gallery-sticker-3) 13%, transparent);
	}

	.here {
		fill: color-mix(in oklab, var(--gallery-sticker) 32%, transparent);
	}

	.rail {
		stroke: var(--gallery-rule);
		stroke-width: 1;
	}

	.span {
		stroke: var(--gallery-sticker-3);
		stroke-width: 2;
	}

	text {
		fill: var(--gallery-ink);
		font-size: 13px;
	}

	.version {
		font-weight: 700;
		text-anchor: middle;
	}

	.version--on {
		text-decoration: underline;
		text-decoration-thickness: 3px;
		text-decoration-color: var(--gallery-sticker);
	}

	.heading {
		font-weight: 800;
	}

	.label {
		fill: var(--gallery-ink-soft);
	}

	.label--right {
		text-anchor: end;
	}

	.sticker {
		fill: var(--gallery-ink);
		font-weight: 700;
	}

	.label--on {
		fill: var(--gallery-ink);
		font-weight: 700;
	}

	input[type='range'] {
		display: block;
		height: 2.75rem;
		margin-block: 0;
		margin-right: 0;
		accent-color: var(--gallery-sticker);
		cursor: pointer;
	}

	input[type='range']:focus-visible {
		outline: 3px solid var(--gallery-ink);
		outline-offset: -4px;
		border-radius: var(--radius-md);
	}

	.toy > button {
		display: grid;
		place-items: center;
		border: 0;
		background-color: var(--gallery-sun);
		color: var(--gallery-on-sun);
		cursor: pointer;
	}

	.toy > button:disabled {
		background: none;
		color: var(--gallery-rule);
		cursor: default;
	}

	.toy > button:focus-visible {
		outline: 3px solid currentColor;
		outline-offset: -6px;
	}

	.toy > button svg {
		width: 1.25rem;
		fill: none;
		stroke: currentColor;
		stroke-width: 3;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	.toy h4 a {
		color: inherit;
		text-decoration: underline double var(--gallery-sticker) 3px;
		text-underline-offset: 4px;
	}

	.picked {
		position: sticky;
		bottom: 0;
		z-index: 1;
		padding-bottom: var(--space-2);
		background-color: var(--color-surface-raised);
	}

	/* Too short a window to give a third of it away. */
	@media (max-height: 30rem) {
		.picked {
			position: static;
		}
	}

	.toy {
		display: grid;
		grid-template-columns: 2.75rem minmax(0, 1fr) 2.75rem;
		border: 2px solid var(--gallery-ink);
		border-radius: var(--radius-md);
		overflow: hidden;
	}

	.toy__body {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		min-height: 6.5rem;
		padding: var(--space-2) var(--space-3);
		font-size: var(--text-sm);
		line-height: 1.4;
	}

	.toy__body > div {
		display: grid;
		gap: 0.25rem;
	}

	.toy img {
		flex: none;
		width: 8rem;
		height: auto;
		border: 2px solid var(--gallery-ink);
		border-radius: 0.375rem;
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

	.versions {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(14rem, 1fr));
		gap: var(--space-5) var(--space-6);
	}

	.versions li {
		display: grid;
		align-content: start;
		gap: 0.25rem;
		padding-top: var(--space-2);
		border-top: 4px solid var(--gallery-rule);
		font-size: var(--text-sm);
		line-height: 1.4;
	}

	.versions li.on {
		border-top-color: var(--gallery-sticker);
	}

	.versions h4 span {
		margin-right: 0.25rem;
		color: var(--gallery-ink-soft);
	}

	.tally {
		max-width: 100%;
		height: auto;
	}

	.verdict {
		font-weight: 700;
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

		.toy {
			grid-template-columns: 2.25rem minmax(0, 1fr) 2.25rem;
		}

		.toy__body {
			min-height: 7.25rem;
			gap: var(--space-2);
			padding-inline: var(--space-2);
		}

		.toy img {
			width: 4.5rem;
		}

		/* The chart's own rows name them, and the card has to stay short. */
		.themes {
			display: none;
		}
	}
</style>
