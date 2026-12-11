<script lang="ts">
	/**
	 * Tag filter row for gallery listings. Stateless: the page owns the active
	 * set (usually in the URL) and passes toggle/clear handlers, so the same
	 * component serves the toybox and the games page. Matching rules live in
	 * $lib/gallery/tag-filter.ts.
	 *
	 * The chips sit in a FilterDisclosure, collapsed by default; the status
	 * line stays outside it so the count is always visible. A page that
	 * groups several filter rows under one disclosure passes
	 * collapsible={false} and wraps them itself.
	 */
	import FilterDisclosure from '$lib/components/gallery/FilterDisclosure.svelte';
	import FilterChip from '$lib/components/filter/FilterChip.svelte';
	import type { TagCount } from '$lib/gallery/tag-filter.js';

	interface Props {
		/** Every tag in use, with how many items carry it (see countTags). */
		tags: TagCount[];
		active: Set<string>;
		ontoggle: (tag: string) => void;
		onclear: () => void;
		/** How many items the current selection shows, out of how many. */
		shown: number;
		total: number;
		/** Plural noun for the status line, e.g. "toys" or "games". */
		noun: string;
		/** Wrap the chips in a collapsed disclosure. Default true. */
		collapsible?: boolean;
	}

	let { tags, active, ontoggle, onclear, shown, total, noun, collapsible = true }: Props = $props();
</script>

{#snippet chips()}
	<ul class="tag-filter__chips">
		{#each tags as { tag, count } (tag)}
			<li>
				<FilterChip
					label="{tag} ({count})"
					active={active.has(tag)}
					onclick={() => ontoggle(tag)}
				/>
			</li>
		{/each}
	</ul>
{/snippet}

<div class="tag-filter" role="group" aria-label="Filter by tag">
	{#if collapsible}
		<FilterDisclosure label="Filter by tag" activeCount={active.size}>
			{@render chips()}
		</FilterDisclosure>
	{:else}
		{@render chips()}
	{/if}

	<div class="tag-filter__status">
		<p aria-live="polite">
			{#if active.size === 0}
				All {total} {noun}
			{:else}
				{shown} of {total} {noun}, matching any selected tag
			{/if}
		</p>
		{#if active.size > 0}
			<button type="button" class="tag-filter__clear" onclick={onclear}>Clear</button>
		{/if}
	</div>
</div>

<style>
	.tag-filter {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
	}

	.tag-filter__chips {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
	}

	.tag-filter__status {
		display: flex;
		align-items: baseline;
		gap: var(--space-3);
		font-size: var(--text-sm);
		color: var(--color-text-muted);
	}

	.tag-filter__status p {
		margin: 0;
	}

	.tag-filter__clear {
		font: inherit;
		color: var(--color-primary-text);
		background: none;
		border: none;
		padding: 0;
		text-decoration: underline;
		text-underline-offset: 3px;
		cursor: pointer;
	}

	.tag-filter__clear:hover {
		color: var(--color-primary);
	}

	.tag-filter__clear:focus-visible {
		outline: 2px solid var(--color-primary);
		outline-offset: 2px;
	}
</style>
