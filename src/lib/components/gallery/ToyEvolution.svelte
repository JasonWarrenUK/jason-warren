<script lang="ts">
	/**
	 * How the toys have changed: every toy in build order, left to right, under
	 * the prompt version that built it, sorted into rows by sticker, genre,
	 * theme or period. Under it, what each build could read about the toys
	 * before it, and whether that stopped it repeating itself.
	 *
	 * Everything folds, and starts folded: the whole panel, each half, and the
	 * working inside the second half.
	 *
	 * The slider is the chart's keyboard and touch control: a column is too thin
	 * for a fingertip once there are forty of them.
	 */
	import { base } from '$app/paths';
	import ToyMark from './ToyMark.svelte';
	import { toyImagePath, type Toy } from '$lib/data/toybox.js';
	import {
		awarenessOf,
		awarenessSplit,
		captionFor,
		evolutionViews,
		lanesFor,
		versionBands,
		type EvolutionView,
		type LastToy
	} from '$lib/gallery/toy-evolution.js';

	interface Props {
		/** Every toy, oldest first. */
		toys: Toy[];
		/** Where a toy's picture is, if not on this site. */
		imageFor?: (toy: Toy) => string;
	}

	let { toys, imageFor = (toy) => `${base}${toyImagePath(toy.slug)}` }: Props = $props();

	let view = $state<EvolutionView>('genre');
	let picked = $state<number | undefined>();
	/** Zero while the chart is folded away. */
	let measured = $state(0);
	const width = $derived(measured || 720);

	const current = $derived(picked ?? toys.length - 1);
	const toy = $derived(toys[current]);
	const before = $derived(toys[current - 1]);
	const known = $derived(awarenessOf(toy));

	const bands = $derived(versionBands(toys));
	const band = $derived(bands.find(({ version }) => version === toy.prompt));
	const lanes = $derived(lanesFor(toys, view));
	const split = $derived(awarenessSplit(toys));
	const repeats = (list: Toy[]): number =>
		list.filter((each) => awarenessOf(each)?.repeatedGenre).length;

	const repeatsToday = (list: Toy[]): number =>
		list.filter((each) => each.genres[0] === toys[toys.indexOf(each) - 1]?.genres[0]).length;

	// Wide: names in a column down the left. Narrow: each name sits over its row.
	const narrow = $derived(width < 560);
	const left = $derived(narrow ? 5 : 168);
	const RIGHT = 5;
	const column = $derived((width - left - RIGHT) / toys.length);
	const rowHeight = $derived(narrow ? 37 : 26);
	const HEADING = 26;
	const TOP = 30;

	const rows = $derived.by(() => {
		let y = TOP;
		return lanes.map((lane) => {
			if (lane.heading) y += HEADING;
			const top = y;
			y += rowHeight;
			return { ...lane, top, mid: top + (narrow ? 26 : rowHeight / 2) };
		});
	});
	const height = $derived((rows.at(-1)?.top ?? TOP) + rowHeight + 6);
	const centre = (index: number): number => left + (index + 0.5) * column;

	/** What each version is told to read before it picks, and since when. */
	const senses = [
		{ label: 'Titles & Blurbs', from: 1 },
		{ label: 'Genre & Theme Labels', from: 2 },
		{ label: 'Stickers', from: 6 }
	];
	/** How far the toy before had got when a build started, for the toy card. */
	const beforeWas: Record<LastToy, string> = {
		listed: 'was already on the list',
		artifact: 'was out, but not on the list yet',
		unseen: 'wasn’t out yet'
	};
	const sides: ReadonlyArray<{ id: LastToy; label: string }> = [
		{ id: 'listed', label: 'Last Toy on the List' },
		{ id: 'artifact', label: 'Only Its Artifact' },
		{ id: 'unseen', label: 'Not Out Yet' }
	];
	const startOf = (version: number): number =>
		bands.find((each) => each.version >= version)?.start ?? toys.length;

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

{#snippet chevron()}
	<svg class="chevron" viewBox="0 0 20 20" aria-hidden="true"><path d="m7 3 7 7-7 7" /></svg>
{/snippet}

<details class="evolution">
	<summary>
		{@render chevron()}
		<h2>How the Toys Evolve</h2>
		<p>
			Every toy so far, lined up by the version of the prompt that built it. Claude does the
			building and I keep rewriting the prompt.
		</p>
	</summary>

	<details class="fold">
		<summary
			>{@render chevron()}
			<h3>{toys.length} Toys, {bands.length} Prompts</h3></summary
		>
		<div class="fold__body">
			<div class="views" role="group" aria-label="Sort the chart by">
				{#each evolutionViews as { id, label } (id)}
					<button type="button" aria-pressed={view === id} onclick={() => (view = id)}
						>{label}</button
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
					{#each rows as { label, heading, at, top, mid } (label)}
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
						<text
							x={narrow ? left : left - 12}
							y={narrow ? top + 12 : mid + 4.5}
							class="label"
							class:label--right={!narrow}
							class:label--on={at.includes(current)}>{label}</text
						>
						{#each at as index (index)}
							<ToyMark
								toy={toys[index]}
								x={centre(index)}
								y={mid}
								size={index === current ? 1.35 : 1}
							/>
						{/each}
					{/each}
				</svg>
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
			</div>

			<ul class="key" role="list">
				{#each [{ label: 'Banger', as: { banger: true as const } }, { label: 'One-Shot', as: { banger: true as const, oneShot: true as const } }, { label: 'Stinker', as: { stinker: true as const } }, { label: 'No Sticker', as: {} }, { label: 'Director’s Cut', as: { reworked: true as const } }] as entry (entry.label)}
					<li>
						<svg width="22" height="22" aria-hidden="true"
							><ToyMark toy={entry.as} x={11} y={11} /></svg
						>
						{entry.label}
					</li>
				{/each}
			</ul>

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
						<p>{toy.genres.join(', ')} · {toy.themes.join(', ')}</p>
						<p><b>v{toy.prompt}{band?.title ? `: ${band.title}` : ''}.</b> {band?.changes}.</p>
						{#if before && known}
							<p>
								{before.title}
								{beforeWas[known.lastToy]}{known.repeatedGenre
									? ', and this repeated its genre.'
									: '.'}
							</p>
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
	</details>

	<details class="fold">
		<summary
			>{@render chevron()}
			<h3>It Repeats Itself When the List Is Behind</h3></summary
		>
		<div class="fold__body">
			<p class="caption">
				From v2 on, a toy has to open with a different genre from the last one. The job never looks
				at this page. It fetches the list of toys behind it from GitHub, genres and all, then asks
				Claude for any artifact I haven’t added yet. Those only come with a title and a blurb.
			</p>

			<div class="split">
				{#each sides as { id, label } (id)}
					<div class="side">
						<h4>{label}</h4>
						<p class="side__count">
							<b>{repeats(split[id])}</b> of {split[id].length} repeated its genre
						</p>
						<ul role="list" aria-hidden="true">
							{#each split[id] as each (each.slug)}
								<li class:repeat={awarenessOf(each)?.repeatedGenre} title={each.title}></li>
							{/each}
						</ul>
					</div>
				{/each}
			</div>
			<details class="fold fold--small">
				<summary
					>{@render chevron()}
					<h4>What Each Prompt Is Told to Read</h4></summary
				>
				<div class="fold__body senses">
					<ul role="list">
						{#each senses as { label, from } (label)}
							<li>
								<span class="senses__bar" style:margin-left="{(startOf(from) / toys.length) * 100}%"
								></span>
								<span
									class="senses__label"
									style:margin-left="{(startOf(from) / toys.length) * 100}%"
									>{label}, from v{from}</span
								>
							</li>
						{/each}
					</ul>
				</div>
			</details>

			<details class="fold fold--small">
				<summary
					>{@render chevron()}
					<h4>How I Counted</h4></summary
				>
				<p class="fold__body small">
					Counted by the genre names each toy went up with. I’ve renamed them since, and by today’s
					names it’s {repeatsToday(split.listed)}, {repeatsToday(split.artifact)} and {repeatsToday(
						split.unseen
					)}. Start times are a guess: 90 minutes before each toy was published. Themes are murkier.
					3 of these {split.listed.length + split.artifact.length + split.unseen.length} toys share one
					with the toy before, and shuffling them at random averages 5.
				</p>
			</details>
		</div>
	</details>
</details>

<style>
	.evolution {
		border: var(--gallery-card-border);
		border-radius: var(--gallery-card-radius);
		background-color: var(--color-surface-raised);
		box-shadow: 7px 7px 0 var(--gallery-sticker-2);
		color: var(--color-text);
	}

	h2,
	h3,
	h4,
	p,
	ul {
		margin: 0;
		padding: 0;
	}

	ul {
		list-style: none;
	}

	h2 {
		font-size: var(--text-2xl);
		line-height: 1.1;
	}

	h3 {
		font-size: var(--text-xl);
		line-height: 1.2;
	}

	h4 {
		font-size: var(--text-base);
		font-weight: 700;
		line-height: 1.3;
	}

	/* The chevron has a column of its own, so a wrapped heading stays clear of it. */
	summary {
		display: grid;
		grid-template-columns: 1.25rem minmax(0, 1fr);
		align-items: center;
		gap: var(--space-2) var(--space-3);
		min-height: 2.75rem;
		padding: var(--space-4) var(--space-6);
		border-radius: var(--radius-md);
		list-style: none;
		cursor: pointer;
	}

	summary::-webkit-details-marker {
		display: none;
	}

	summary:focus-visible {
		outline: 3px solid currentColor;
		outline-offset: -5px;
	}

	@media (hover: hover) {
		summary:hover :is(h2, h3, h4) {
			text-decoration: underline;
			text-decoration-thickness: 2px;
			text-underline-offset: 0.2em;
		}
	}

	summary p {
		grid-column: 2;
		max-width: var(--measure-lead);
		line-height: 1.45;
	}

	.evolution > summary {
		padding-block: var(--space-5);
	}

	.chevron {
		width: 1.25rem;
		height: 1.25rem;
		fill: none;
		stroke: currentColor;
		stroke-width: 3;
		transition: transform var(--dur-micro) var(--ease-standard);
	}

	details[open] > summary > .chevron {
		transform: rotate(90deg);
	}

	@media (prefers-reduced-motion: reduce) {
		.chevron {
			transition: none;
		}
	}

	.fold {
		border-top: 3px solid var(--gallery-ink);
	}

	.fold__body {
		display: flex;
		flex-direction: column;
		gap: var(--space-4);
		padding: 0 var(--space-6) var(--space-6);
	}

	.fold--small {
		border-top: 2px solid var(--gallery-ink);
	}

	.fold--small + .fold--small {
		margin-top: calc(-1 * var(--space-4));
	}

	.fold--small > summary {
		padding: var(--space-2) 0;
	}

	.fold--small > .fold__body {
		display: block;
		padding: 0 0 var(--space-4);
	}

	.caption {
		max-width: var(--measure-lead);
		font-size: var(--text-lg);
		line-height: 1.45;
	}

	.small {
		max-width: var(--measure-lead);
		font-size: var(--text-sm);
		line-height: 1.5;
		color: var(--color-text-subtle);
	}

	.views {
		display: flex;
		width: fit-content;
		overflow: hidden;
		border: 2px solid var(--gallery-ink);
		border-radius: var(--radius-md);
	}

	.views button {
		flex: 1 0 auto;
		min-height: 2.75rem;
		padding: 0 var(--space-5);
		border: 0;
		background: none;
		color: inherit;
		font: inherit;
		font-size: var(--text-sm);
		font-weight: 600;
		cursor: pointer;
	}

	.views button + button {
		border-left: 2px solid var(--gallery-ink);
	}

	.views button[aria-pressed='true'] {
		background-color: var(--gallery-sun);
		color: var(--gallery-on-sun);
	}

	.views button:focus-visible {
		outline: 3px solid currentColor;
		outline-offset: -5px;
		border-radius: var(--radius-md);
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

	.toy {
		display: grid;
		grid-template-columns: 2.75rem minmax(0, 1fr) 2.75rem;
		border: 2px solid var(--gallery-ink);
		border-radius: var(--radius-md);
		overflow: hidden;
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

	.toy__body {
		display: flex;
		align-items: flex-start;
		gap: var(--space-4);
		min-height: 9.5rem;
		padding: var(--space-3) var(--space-4);
		font-size: var(--text-sm);
		line-height: 1.45;
	}

	.toy__body > div {
		display: grid;
		gap: var(--space-1);
	}

	.toy h4 a {
		color: inherit;
		text-decoration: underline double var(--gallery-sticker) 3px;
		text-underline-offset: 4px;
	}

	.toy img {
		flex: none;
		width: 12rem;
		height: auto;
		border: 2px solid var(--gallery-ink);
		border-radius: 0.5rem;
	}

	.senses ul {
		display: grid;
		gap: var(--space-2);
		margin-top: var(--space-2);
	}

	.senses li {
		position: relative;
		font-size: var(--text-sm);
	}

	.senses__label {
		display: block;
	}

	.senses__bar {
		display: block;
		height: 0.625rem;
		border: 2px solid var(--gallery-ink);
		border-radius: var(--radius-full);
		background-color: var(--gallery-sticker-2);
	}

	.split {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: var(--space-6);
	}

	.side__count b {
		font-size: var(--text-4xl);
		font-weight: 800;
		line-height: 1.1;
	}

	.side ul {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(1.5rem, 1fr));
		gap: var(--space-1);
		margin-top: var(--space-2);
	}

	.side li {
		aspect-ratio: 1;
		max-width: 2.25rem;
		border: 2px solid var(--gallery-ink);
		border-radius: 0.375rem;
	}

	.side li.repeat {
		background-color: var(--gallery-sticker);
	}

	@media (max-width: 46.49rem) {
		summary {
			padding-inline: var(--space-3);
		}

		.fold__body {
			padding-inline: var(--space-3);
		}

		.views {
			width: 100%;
		}

		.views button {
			padding-inline: var(--space-1);
		}

		.caption {
			font-size: var(--text-base);
		}

		.toy__body {
			flex-direction: column;
			gap: var(--space-2);
			min-height: 24rem;
			padding-inline: var(--space-3);
		}

		.toy img {
			width: 100%;
			max-width: 14rem;
		}

		.split {
			grid-template-columns: minmax(0, 1fr);
			gap: var(--space-4);
		}
	}
</style>
