<script lang="ts">
	/**
	 * Every filter row on a gallery room page, under one collapsed "Filter"
	 * disclosure, with one status line outside it so the count is always
	 * visible.
	 *
	 * Each row is its own URL param (?genres=, ?players=, ?made=...), so a
	 * filtered view can be linked. An item has to match every selected chip, in
	 * whichever row. The page does the matching (it knows its items); this component only shows the
	 * rows and writes the URL.
	 *
	 * Rows come from applyFacets ($lib/gallery/facets), so each chip's count
	 * already reflects the selection and a chip that can't be combined with it
	 * is disabled. A link carrying values no item has (a stale or
	 * mistyped URL) is tidied once: those values are dropped from the URL.
	 *
	 * With `sheet`, a phone gets the rows in a pop-up sheet instead of in the
	 * page (see FilterSheet); wider screens keep the disclosure.
	 *
	 * Clicking never reaches zero, but a link can ask for a combination no item
	 * has, so an empty result gets a sentence and a way out, in the list's place.
	 */
	import type { Snippet } from 'svelte';
	import FilterDisclosure from '$lib/components/gallery/FilterDisclosure.svelte';
	import FilterSheet from '$lib/components/gallery/FilterSheet.svelte';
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
		/** Whether an active filter opens the rows (see FilterDisclosure). */
		openWhenActive?: boolean;
		/** Give phones the rows as a pop-up sheet. */
		sheet?: boolean;
		/** Extra controls beside the status line (the experiments sort). */
		aside?: Snippet;
	}

	let { rows, shown, total, noun, openWhenActive = true, sheet = false, aside }: Props = $props();

	const activeCount = $derived(rows.reduce((sum, row) => sum + row.active.size, 0));

	// Drop URL values no item carries. Runs only in the browser, and pages
	// only read the URL once hydrated, so this never fires during SSR.
	$effect(() => {
		const stale = rows.filter((row) => row.unknown.length > 0);
		if (stale.length === 0) return;
		writeParams(
			Object.fromEntries(
				stale.map((row) => [row.param, row.active.size > 0 ? encodeTagSet(row.active) : null])
			)
		);
	});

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

<div class="filter-panel" class:filter-panel--sheet={sheet}>
	<div class="filter-panel__inline">
		<FilterDisclosure label="Filter" {activeCount} {openWhenActive}>
			<div class="filter-panel__rows">
				{#each rows as row (row.param)}
					<TagFilter
						label={row.label}
						tags={row.counts}
						active={row.active}
						sections={row.sections}
						ontoggle={(tag) => toggle(row, tag)}
						collapsible={false}
					/>
				{/each}
			</div>
		</FilterDisclosure>
	</div>
	<div class="filter-panel__status">
		{#if sheet}
			<div class="filter-panel__sheet">
				<FilterSheet {rows} {activeCount} {shown} {noun} ontoggle={toggle} onclear={clearAll} />
			</div>
		{/if}
		<p aria-live="polite">
			{#if activeCount > 0}
				{shown} of {total} <span class="filter-panel__noun">{noun}</span>
			{:else}
				All {total} <span class="filter-panel__noun">{noun}</span>
			{/if}
		</p>
		{#if activeCount > 0}
			<button type="button" class="filter-panel__clear" onclick={clearAll}>Clear</button>
		{/if}
		{#if aside}
			<div class="filter-panel__aside">{@render aside()}</div>
		{/if}
	</div>
	{#if activeCount > 0 && shown === 0}
		<div class="filter-panel__empty">
			<p>Nothing matches all of those.</p>
			<button type="button" class="filter-panel__empty-clear" onclick={clearAll}>
				Clear filters
			</button>
		</div>
	{/if}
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

	.filter-panel__sheet {
		display: none;
	}

	@media (max-width: 46.49rem) {
		.filter-panel--sheet .filter-panel__inline {
			display: none;
		}

		.filter-panel--sheet .filter-panel__sheet {
			display: block;
		}

		.filter-panel--sheet .filter-panel__status {
			align-items: center;
		}

		/* The order switch has to fit on the same line. */
		.filter-panel--sheet .filter-panel__noun {
			position: absolute;
			clip-path: inset(50%);
		}

		.filter-panel--sheet .filter-panel__clear {
			min-height: 2.75rem;
		}
	}

	.filter-panel__empty {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--space-3) var(--space-4);
		padding: var(--space-6);
		border: 1px dashed var(--color-border-strong);
		border-radius: var(--radius-md);
		color: var(--color-text);
	}

	.filter-panel__empty p {
		margin: 0;
		font-size: var(--text-lg);
	}

	.filter-panel__empty-clear {
		font: inherit;
		font-weight: 600;
		padding: var(--space-2) var(--space-5);
		color: var(--color-surface-raised);
		background-color: var(--color-primary);
		border: 0;
		border-radius: var(--radius-md);
		cursor: pointer;
	}

	.filter-panel__empty-clear:hover {
		opacity: 0.88;
	}

	.filter-panel__empty-clear:focus-visible,
	.filter-panel__clear:focus-visible {
		outline: 2px solid var(--color-primary);
		outline-offset: 2px;
	}
</style>
