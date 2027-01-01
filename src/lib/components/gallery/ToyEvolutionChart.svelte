<script lang="ts">
	/**
	 * How many toys each prompt version made of each kind: a row for every
	 * sticker, genre, theme or period, a column for every version and the count
	 * where they meet. Opening a count names its toys under that row. The
	 * versions are listed below: what each asked for, its toys and what came of
	 * them.
	 */
	import { base } from '$app/paths';
	import ToyMark from './ToyMark.svelte';
	import type { Toy } from '$lib/data/toybox.js';
	import {
		STICKERS,
		VERDICTS,
		captionFor,
		cellsFor,
		cutVerdict,
		evolutionViews,
		lanesFor,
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
	/** The count whose toys are showing. */
	let open = $state<{ label: string; version: number } | undefined>();

	const bands = $derived(versionBands(toys));
	const lanes = $derived(lanesFor(toys, view));
	const rows = $derived(lanes.map((lane) => ({ ...lane, cells: cellsFor(lane, bands) })));
	const most = $derived(Math.max(1, ...rows.flatMap(({ cells }) => cells.map((at) => at.length))));
	const sharesRows = $derived(lanes.reduce((sum, { at }) => sum + at.length, 0) > toys.length);

	const isOpen = (label: string, version: number): boolean =>
		open?.label === label && open.version === version;
	const countOf = (count: number): string => `${count} ${count === 1 ? 'toy' : 'toys'}`;

	/** A label leading into its meaning: a colon, unless it asks its own question. */
	const named = (label: string): string => (label.endsWith('?') ? label : `${label}:`);

	function show(next: EvolutionView): void {
		view = next;
		open = undefined;
	}
</script>

<div class="layout">
	<div class="stage">
		<div class="questions" role="group" aria-label="What the chart shows">
			{#each evolutionViews as { id, label } (id)}
				<button type="button" aria-pressed={view === id} onclick={() => show(id)}>{label}</button>
			{/each}
		</div>

		<p class="caption" aria-live="polite">{captionFor(toys, view)}</p>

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
				{#each rows as { label, heading, sticker, cells } (label)}
					{#if heading}
						<tr><th scope="colgroup" colspan={bands.length + 1} class="family">{heading}</th></tr>
					{/if}
					<tr>
						<th scope="row" class="name" class:name--sticker={sticker}>
							{#if sticker}
								<svg width="22" height="22" aria-hidden="true"
									><ToyMark toy={sticker.as} tapeOnly={sticker.tapeOnly} x={11} y={11} /></svg
								>
								<span><b>{named(label)}</b><br /> {sticker.means}</span>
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
								<ul role="list">
									{#each chosen.map((index) => toys[index]) as toy (toy.slug)}
										<li>
											{#if toy.imageAlt}<img
													src={imageFor(toy)}
													alt=""
													width="128"
													height="80"
												/>{/if}
											<svg width="22" height="22" aria-hidden="true"
												><ToyMark {toy} x={11} y={11} /></svg
											>
											<div>
												<a href="{base}/gallery/toybox/all#{toy.slug}">{toy.title}</a>
												{#if cutVerdict(toy)}<p>{cutVerdict(toy)}</p>{/if}
											</div>
										</li>
									{/each}
								</ul>
							</td>
						</tr>
					{/if}
				{/each}
			</tbody>
		</table>

		{#if view !== 'sticker'}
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

	<ol class="versions" role="list">
		{#each bands as { version, title, changes, start, count } (version)}
			<li class:on={open?.version === version}>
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

	.family,
	.answer {
		grid-column: 1 / -1;
	}

	.family {
		padding-top: var(--space-3);
		font-weight: 800;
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

	.answer ul {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 15rem), 1fr));
		gap: var(--space-2) var(--space-4);
		margin-top: var(--space-2);
	}

	.answer li {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		font-size: var(--text-sm);
		line-height: 1.35;
	}

	.answer li > svg {
		flex: none;
	}

	.answer img {
		flex: none;
		width: 4rem;
		height: auto;
		border: 2px solid var(--gallery-ink);
		border-radius: 0.25rem;
	}

	.answer a {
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
			grid-template-columns: 5.75rem repeat(var(--versions), minmax(0, 1fr));
			gap: 3px;
		}

		thead th {
			font-size: 0.6875rem;
		}

		.name {
			padding-right: var(--space-1);
			font-size: 0.8125rem;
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
