<script lang="ts">
	/**
	 * Every sticker against every amount of work: twenty squares, a mark for each
	 * toy, and a menu that picks out one prompt, genre, theme or period (Jason,
	 * 1 Jan 2027). Opening a square names its toys.
	 */
	import ToyEvolutionKey from './ToyEvolutionKey.svelte';
	import ToyEvolutionToys from './ToyEvolutionToys.svelte';
	import ToyMark from './ToyMark.svelte';
	import {
		TOY_ITERATIONS,
		TOY_QUALITIES,
		type Toy,
		type ToyIterations,
		type ToyQuality
	} from '$lib/data/toybox.js';
	import { combinationCaption, combinationOf, slicesOf } from '$lib/gallery/toy-combinations.js';
	import { ITERATION_LEVELS, QUALITY_LEVELS } from '$lib/gallery/toy-evolution.js';

	interface Props {
		/** Every toy, oldest first. */
		toys: Toy[];
		imageFor: (toy: Toy) => string;
	}

	let { toys, imageFor }: Props = $props();

	const EVERYTHING = 'all';
	const menuId = $props.id();
	const groups = $derived(slicesOf(toys));
	let chosen = $state(EVERYTHING);
	const slice = $derived(groups.flatMap(({ slices }) => slices).find(({ id }) => id === chosen));
	const shown = $derived(slice?.toys ?? toys);

	let open = $state<{ quality: ToyQuality; iterations: ToyIterations } | undefined>();
	const isOpen = (quality: ToyQuality, iterations: ToyIterations): boolean =>
		open?.quality === quality && open.iterations === iterations;
</script>

<div class="stage">
	<div class="menu">
		<label for={menuId}>Show</label>
		<select id={menuId} bind:value={chosen} onchange={() => (open = undefined)}>
			<option value={EVERYTHING}>All {toys.length} toys</option>
			{#each groups as { label, slices } (label)}
				<optgroup {label}>
					{#each slices as { id, label: name, toys: list } (id)}
						<option value={id}>{name} ({list.length})</option>
					{/each}
				</optgroup>
			{/each}
		</select>
	</div>

	<p class="caption" aria-live="polite">{combinationCaption(toys, slice)}</p>

	<table>
		<thead>
			<tr>
				<td></td>
				{#each TOY_ITERATIONS as iterations (iterations)}
					<th scope="col">
						<svg width="22" height="22" aria-hidden="true"
							><ToyMark {iterations} x={11} y={11} /></svg
						>
						{iterations}
						<b>{shown.filter((toy) => toy.iterations === iterations).length}</b>
					</th>
				{/each}
			</tr>
		</thead>
		<tbody>
			{#each TOY_QUALITIES as quality (quality)}
				<tr>
					<th scope="row">
						{quality}
						<b>{shown.filter((toy) => toy.quality === quality).length}</b>
					</th>
					{#each TOY_ITERATIONS as iterations (iterations)}
						{@const all = combinationOf(toys, quality, iterations)}
						{@const here = combinationOf(shown, quality, iterations)}
						<td>
							{#if here.length > 0}
								<button
									type="button"
									aria-expanded={isOpen(quality, iterations)}
									aria-label="{quality}, {iterations}: {here.length} {here.length === 1
										? 'toy'
										: 'toys'}"
									onclick={() =>
										(open = isOpen(quality, iterations) ? undefined : { quality, iterations })}
								>
									<b>{here.length}</b>
									{@render marks(all, here)}
								</button>
							{:else}
								<div class="empty" class:empty--never={all.length === 0}>
									{@render marks(all, here)}
								</div>
							{/if}
						</td>
					{/each}
				</tr>
				{#if open?.quality === quality}
					<tr>
						<td colspan={TOY_ITERATIONS.length + 1} class="answer">
							<p><b>{quality}, {open.iterations}</b></p>
							<ToyEvolutionToys toys={combinationOf(shown, quality, open.iterations)} {imageFor} />
						</td>
					</tr>
				{/if}
			{/each}
		</tbody>
	</table>

	<div class="keys">
		<ToyEvolutionKey levels={QUALITY_LEVELS} />
		<ToyEvolutionKey levels={ITERATION_LEVELS} />
	</div>
</div>

{#snippet marks(all: Toy[], here: Toy[])}
	<span class="marks" aria-hidden="true">
		{#each all as toy (toy.slug)}
			<svg viewBox="0 0 20 20" class:elsewhere={!here.includes(toy)}
				><ToyMark quality={toy.quality} x={10} y={10} /></svg
			>
		{/each}
	</span>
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

	.menu {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		font-weight: 700;
	}

	select {
		min-width: 0;
		max-width: 100%;
		min-height: 2.75rem;
		padding: 0 var(--space-3);
		border: 2px solid var(--gallery-ink);
		border-radius: var(--radius-md);
		background-color: var(--color-surface-raised);
		color: inherit;
		font: inherit;
	}

	select:focus-visible,
	button:focus-visible {
		outline: 3px solid var(--gallery-ink);
		outline-offset: 2px;
	}

	.caption {
		font-size: var(--text-lg);
		line-height: 1.45;
	}

	table {
		display: grid;
		grid-template-columns: minmax(0, 8rem) repeat(4, minmax(0, 1fr));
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
		line-height: 1.2;
		text-align: left;
	}

	th b {
		display: block;
	}

	thead th {
		align-self: end;
		padding-bottom: var(--space-1);
		text-align: center;
	}

	thead svg {
		display: block;
		margin: 0 auto 2px;
	}

	tbody th {
		align-self: center;
	}

	td > button,
	.empty {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 2px;
		width: 100%;
		height: 100%;
		min-height: 4.5rem;
		padding: var(--space-1);
		border: 2px solid transparent;
		border-radius: 0.375rem;
		background-color: color-mix(in oklab, var(--gallery-sticker-3) 14%, transparent);
		color: inherit;
		font: inherit;
		font-size: var(--text-base);
	}

	td > button {
		cursor: pointer;
	}

	td > button:hover,
	td > button[aria-expanded='true'] {
		border-color: var(--gallery-ink);
	}

	td > button[aria-expanded='true'] {
		background-color: color-mix(in oklab, var(--gallery-sticker-3) 40%, transparent);
	}

	.empty {
		background-color: color-mix(in oklab, var(--gallery-sticker-3) 5%, transparent);
	}

	.empty--never {
		border: 2px dashed color-mix(in oklab, var(--gallery-ink) 30%, transparent);
		background: none;
	}

	.marks {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 2px;
	}

	.marks svg {
		width: 1.25rem;
	}

	.elsewhere {
		opacity: 0.15;
	}

	.answer {
		grid-column: 1 / -1;
		margin-bottom: var(--space-2);
		padding: var(--space-3);
		border: 2px solid var(--gallery-ink);
		border-radius: var(--radius-md);
	}

	.keys {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 20rem), 1fr));
		gap: var(--space-3) var(--space-6);
		margin-top: var(--space-2);
	}

	@media (max-width: 46.49rem) {
		.caption {
			font-size: var(--text-base);
		}

		table {
			grid-template-columns: 5rem repeat(4, minmax(0, 1fr));
			gap: 3px;
		}

		th {
			font-size: 0.75rem;
		}

		.marks svg {
			width: 1rem;
		}

		td > button,
		.empty {
			padding-inline: 0;
		}
	}

	@media (max-width: 22rem) {
		table {
			grid-template-columns: 4rem repeat(4, minmax(0, 1fr));
		}

		th {
			font-size: 0.625rem;
		}
	}
</style>
