<script lang="ts">
	/**
	 * Every filter row on a gallery room page, under one collapsed "Filter"
	 * disclosure, with one status line outside it so the count is always
	 * visible.
	 *
	 * Each row is its own URL param (?genres=, ?players=, ?made=...), so a
	 * filtered view can be linked. Within a row an item matches ANY selected
	 * chip; across rows it must match every row that has a selection. The page
	 * does the matching (it knows its items); this component only shows the
	 * rows and writes the URL.
	 */
	import type { Snippet } from 'svelte';
	import FilterDisclosure from '$lib/components/gallery/FilterDisclosure.svelte';
	import TagFilter from '$lib/components/gallery/TagFilter.svelte';
	import { encodeTagSet } from '$lib/url-state.js';
	import { writeParam, writeParams } from '$lib/url-write.js';
	import type { FilterRowSpec } from '$lib/gallery/tag-filter.js';

	interface Props {
		rows: FilterRowSpec[];
		shown: number;
		total: number;
		/** Plural noun for the status line, e.g. "toys". */
		noun: string;
		/** Extra controls beside the status line (the experiments sort). */
		aside?: Snippet;
	}

	let { rows, shown, total, noun, aside }: Props = $props();

	const activeCount = $derived(rows.reduce((sum, row) => sum + row.active.size, 0));

	function toggle(row: FilterRowSpec, tag: string): void {
		const next = new Set(row.active);
		if (next.has(tag)) next.delete(tag);
		else next.add(tag);
		writeParam(row.param, encodeTagSet(next));
	}

	function clearAll(): void {
		writeParams(Object.fromEntries(rows.map((row) => [row.param, null])));
	}
</script>

<div class="filter-panel">
	<FilterDisclosure label="Filter" {activeCount}>
		<div class="filter-panel__rows">
			{#each rows as row (row.param)}
				<TagFilter
					label={row.label}
					tags={row.counts}
					active={row.active}
					ontoggle={(tag) => toggle(row, tag)}
					collapsible={false}
				/>
			{/each}
		</div>
	</FilterDisclosure>
	<div class="filter-panel__status">
		<p aria-live="polite">
			{#if activeCount > 0}
				{shown} of {total} {noun}
			{:else}
				All {total} {noun}
			{/if}
		</p>
		{#if activeCount > 0}
			<button type="button" class="filter-panel__clear" onclick={clearAll}>Clear</button>
		{/if}
		{#if aside}
			<div class="filter-panel__aside">{@render aside()}</div>
		{/if}
	</div>
</div>

<style>
	.filter-panel {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
	}

	.filter-panel__rows {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
	}

	.filter-panel__status {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: var(--space-3);
		font-size: var(--text-sm);
		color: var(--color-text-muted);
	}

	.filter-panel__status p {
		margin: 0;
	}

	.filter-panel__aside {
		margin-left: auto;
	}

	.filter-panel__clear {
		font: inherit;
		color: var(--color-primary-text);
		background: none;
		border: none;
		padding: 0;
		text-decoration: underline;
		text-underline-offset: 3px;
		cursor: pointer;
	}

	.filter-panel__clear:hover {
		color: var(--color-primary);
	}

	.filter-panel__clear:focus-visible {
		outline: 2px solid var(--color-primary);
		outline-offset: 2px;
	}
</style>
