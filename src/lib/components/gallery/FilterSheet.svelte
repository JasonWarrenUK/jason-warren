<script lang="ts">
	/**
	 * A gallery page's filter rows as a sheet that slides over the foot of a
	 * phone screen (Jason, 29 Dec 2026). Laid out in the page, the toybox's
	 * rows pushed the first toy three screens down, so a tap on a chip changed
	 * a list nobody could see. The button at the foot counts what is left.
	 *
	 * A row that sits `within` another (themes within subjects) stays folded:
	 * its chips appear under the broader chip once that is picked, or once one
	 * of them is.
	 *
	 * A native modal <dialog>, so focus stays inside, Escape closes it and focus
	 * goes back to the button that opened it.
	 */
	import FilterChip from '$lib/components/filter/FilterChip.svelte';
	import type { FilterRowSpec, TagCount } from '$lib/gallery/tag-filter.js';

	interface Props {
		rows: FilterRowSpec[];
		activeCount: number;
		shown: number;
		/** Plural noun for the closing button, e.g. "toys". */
		noun: string;
		ontoggle: (row: FilterRowSpec, tag: string) => void;
		onclear: () => void;
	}

	let { rows, activeCount, shown, noun, ontoggle, onclear }: Props = $props();

	const id = $props.id();
	let dialog: HTMLDialogElement | undefined = $state();
	// The chips are only in the page while the sheet is up, so they never
	// repeat the desktop rows' chips to a crawler or a find-in-page.
	let open = $state(false);

	function show(): void {
		open = true;
		dialog?.showModal();
	}

	interface FoldedSection {
		row: FilterRowSpec;
		label: string;
		tags: TagCount[];
	}

	/** The folded sections to show under a row, given what is picked. */
	function sectionsUnder(parent: FilterRowSpec): FoldedSection[] {
		return rows
			.filter((row) => row.within === parent.param)
			.flatMap((row) =>
				(row.sections ?? []).map(({ label, tags }) => ({
					row,
					label,
					tags: row.counts.filter(({ tag }) => tags.includes(tag))
				}))
			)
			.filter(
				({ row, label, tags }) =>
					tags.length > 0 &&
					(parent.active.has(label) || tags.some(({ tag }) => row.active.has(tag)))
			);
	}
</script>

{#snippet chips(row: FilterRowSpec, tags: TagCount[], labelledby: string)}
	<ul class="sheet__chips" aria-labelledby={labelledby} role="list">
		{#each tags as { tag, count } (tag)}
			<li>
				<FilterChip
					label="{tag} ({count})"
					active={row.active.has(tag)}
					disabled={count === 0}
					onclick={() => ontoggle(row, tag)}
				/>
			</li>
		{/each}
	</ul>
{/snippet}

<button type="button" class="sheet-opener" aria-haspopup="dialog" onclick={show}>
	Filter{#if activeCount > 0}<span class="sheet-opener__count">{activeCount}</span>{/if}
</button>

<!-- A tap on the dimmed page lands on the dialog itself; one inside lands on
     its contents. Escape is the keyboard's way out, so no key handler. -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog
	class="sheet"
	bind:this={dialog}
	aria-labelledby="{id}-title"
	onclose={() => (open = false)}
	onclick={(event) => {
		if (event.target === dialog) dialog?.close();
	}}
>
	{#if open}
		<div class="sheet__inner">
			<div class="sheet__head">
				<h2 class="sheet__title" id="{id}-title">Filter</h2>
				{#if activeCount > 0}
					<button type="button" class="sheet__clear" onclick={onclear}>Clear</button>
				{/if}
			</div>
			<div class="sheet__rows">
				{#each rows.filter((row) => !row.within) as row (row.param)}
					<div class="sheet__row">
						<h3 class="sheet__label" id="{id}-{row.param}">{row.label}</h3>
						{@render chips(row, row.counts, `${id}-${row.param}`)}
						{#each sectionsUnder(row) as section, index (section.label)}
							<div class="sheet__section">
								<h4 class="sheet__section-label" id="{id}-{row.param}-{index}">{section.label}</h4>
								{@render chips(section.row, section.tags, `${id}-${row.param}-${index}`)}
							</div>
						{/each}
					</div>
				{/each}
			</div>
			<div class="sheet__foot">
				<button type="button" class="sheet__done" onclick={() => dialog?.close()}>
					<span aria-live="polite">Show {shown} {shown === 1 ? noun.replace(/s$/, '') : noun}</span>
				</button>
			</div>
		</div>
	{/if}
</dialog>

<style>
	.sheet-opener {
		display: inline-flex;
		align-items: center;
		gap: var(--space-2);
		min-height: 2.75rem;
		padding: 0 var(--space-4);
		font: inherit;
		font-size: var(--text-sm);
		font-weight: 700;
		color: var(--color-text);
		background-color: var(--color-surface-raised);
		border: 2px solid var(--color-border-strong);
		border-radius: var(--radius-full);
		cursor: pointer;
	}

	.sheet-opener__count {
		min-width: 1.5em;
		border-radius: var(--radius-full);
		text-align: center;
		background-color: var(--gallery-sun);
		color: var(--gallery-on-sun);
	}

	.sheet {
		/* Clear of the edges it doesn't touch; the top gap keeps some page in
		   view, so it reads as a sheet over the list. */
		inset: auto 0 0;
		width: 100%;
		max-width: none;
		max-height: calc(100dvh - 4rem);
		margin: 0;
		padding: 0;
		overflow: hidden;
		color: var(--color-text);
		background-color: var(--color-surface-raised);
		border: 3px solid var(--color-border-strong);
		border-bottom: 0;
		border-radius: var(--gallery-card-radius) var(--gallery-card-radius) 0 0;
	}

	.sheet[open] {
		animation: sheet-in var(--dur-base) var(--ease-standard);
	}

	@keyframes sheet-in {
		from {
			transform: translateY(100%);
		}
	}

	.sheet::backdrop {
		background-color: rgb(0 0 0 / 0.6);
	}

	/* The page behind stays put while the sheet scrolls. */
	:global(html:has(.sheet[open])) {
		overflow: hidden;
	}

	.sheet__inner {
		display: flex;
		flex-direction: column;
		max-height: calc(100dvh - 4rem - 3px);
	}

	.sheet__head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		min-height: 3.25rem;
		padding: var(--space-1) var(--space-4) 0;
	}

	.sheet__title {
		margin: 0;
		font-size: var(--text-xl);
	}

	.sheet__clear {
		min-height: 2.75rem;
		padding: 0 var(--space-2);
		font: inherit;
		font-size: var(--text-sm);
		font-weight: 600;
		color: var(--color-primary-text);
		background: none;
		border: 0;
		text-decoration: underline;
		text-underline-offset: 3px;
		cursor: pointer;
	}

	.sheet__rows {
		flex: 1;
		min-height: 0;
		overflow-y: auto;
		overscroll-behavior: contain;
		display: flex;
		flex-direction: column;
		gap: var(--space-5);
		padding: var(--space-1) var(--space-4) var(--space-5);
	}

	.sheet__label,
	.sheet__section-label {
		margin: 0 0 var(--space-2);
		font-size: var(--text-sm);
		font-weight: 700;
		color: var(--color-text);
	}

	.sheet__section {
		margin-top: var(--space-3);
		padding-left: var(--space-3);
		border-left: 4px solid var(--gallery-sun);
	}

	.sheet__chips {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
		margin: 0;
		padding: 0;
		list-style: none;
	}

	/* Thumb-sized, and the picked ones in the shop's highlighter yellow. */
	.sheet__chips :global(.filter-chip) {
		min-height: 2.75rem;
		border-width: 2px;
		font-weight: 600;
	}

	.sheet__chips :global(.filter-chip:not(:disabled)) {
		color: var(--color-text);
		border-color: var(--color-border-strong);
	}

	.sheet__chips :global(.filter-chip.filter-chip--active:not(:disabled)) {
		color: var(--gallery-on-sun);
		background-color: var(--gallery-sun);
	}

	.sheet__foot {
		padding: var(--space-3) var(--space-4) calc(var(--space-3) + env(safe-area-inset-bottom));
		border-top: 1px solid var(--color-border);
	}

	.sheet__done {
		width: 100%;
		min-height: 3rem;
		font: inherit;
		font-weight: 700;
		color: var(--color-surface-raised);
		background-color: var(--color-primary);
		border: 0;
		border-radius: var(--radius-md);
		cursor: pointer;
	}

	.sheet-opener:focus-visible,
	.sheet__clear:focus-visible,
	.sheet__done:focus-visible {
		outline: 3px solid var(--color-primary-text);
		outline-offset: 2px;
	}
</style>
