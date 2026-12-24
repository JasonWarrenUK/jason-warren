<script lang="ts">
	/**
	 * Tag filter row for gallery listings. Stateless: the page owns the active
	 * set (usually in the URL) and passes toggle/clear handlers, so the same
	 * component serves the toybox and the games page. Matching rules live in
	 * $lib/gallery/tag-filter.ts.
	 *
	 * A page with more than one filter row (the games page splits players
	 * from genres) gives each row a label and leaves out shown/total/noun,
	 * then writes one status line for the lot itself.
	 *
	 * The chips sit in a FilterDisclosure, collapsed by default; the status
	 * line stays outside it so the count is always visible. A page that
	 * groups several rows under one disclosure passes collapsible={false} to
	 * each and wraps them itself.
	 */
	import FilterDisclosure from '$lib/components/gallery/FilterDisclosure.svelte';
	import FilterChip from '$lib/components/filter/FilterChip.svelte';
	import type { FilterRowSection, TagCount } from '$lib/gallery/tag-filter.js';

	interface Props {
		/** Every tag in use, with how many items carry it (see countTags). */
		tags: TagCount[];
		active: Set<string>;
		ontoggle: (tag: string) => void;
		onclear?: () => void;
		/** Visible name for the row, e.g. "Players". Omit for a lone filter. */
		label?: string;
		/** Headings to sort the chips under. A heading with no chips is left out. */
		sections?: FilterRowSection[];
		/** How many items the current selection shows, out of how many. */
		shown?: number;
		total?: number;
		/** Plural noun for the status line, e.g. "toys" or "games". Omit for no status line. */
		noun?: string;
		/** Wrap the chips in a collapsed disclosure. Default true. */
		collapsible?: boolean;
	}

	let {
		tags,
		active,
		ontoggle,
		onclear,
		label,
		sections,
		shown,
		total,
		noun,
		collapsible = true
	}: Props = $props();

	const id = $props.id();
	const groups = $derived(
		sections
			?.map((section) => ({
				label: section.label,
				tags: tags.filter(({ tag }) => section.tags.includes(tag))
			}))
			.filter((section) => section.tags.length > 0)
	);
</script>

{#snippet chips(list: TagCount[], labelledby?: string)}
	<ul class="tag-filter__chips" aria-labelledby={labelledby}>
		{#each list as { tag, count } (tag)}
			<li>
				<FilterChip
					label="{tag} ({count})"
					active={active.has(tag)}
					disabled={count === 0}
					onclick={() => ontoggle(tag)}
				/>
			</li>
		{/each}
	</ul>
{/snippet}

{#snippet row()}
	<div class="tag-filter__row">
		{#if label}
			<span class="tag-filter__label" aria-hidden="true">{label}</span>
		{/if}
		{#if groups}
			<div class="tag-filter__sections">
				{#each groups as group, index (group.label)}
					<div class="tag-filter__section">
						<span class="tag-filter__section-label" id="{id}-{index}">{group.label}</span>
						{@render chips(group.tags, `${id}-${index}`)}
					</div>
				{/each}
			</div>
		{:else}
			{@render chips(tags)}
		{/if}
	</div>
{/snippet}

<div
	class="tag-filter"
	role="group"
	aria-label={label ? `Filter by ${label.toLowerCase()}` : 'Filter by tag'}
>
	{#if collapsible}
		<FilterDisclosure
			label="Filter by {label ? label.toLowerCase() : 'tag'}"
			activeCount={active.size}
		>
			{@render row()}
		</FilterDisclosure>
	{:else}
		{@render row()}
	{/if}

	{#if noun !== undefined}
		<div class="tag-filter__status">
			<p aria-live="polite">
				{#if active.size === 0}
					All {total} {noun}
				{:else}
					{shown} of {total} {noun}, matching every selected tag
				{/if}
			</p>
			{#if active.size > 0 && onclear}
				<button type="button" class="tag-filter__clear" onclick={onclear}>Clear</button>
			{/if}
		</div>
	{/if}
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

	.tag-filter__row {
		display: flex;
		align-items: baseline;
		gap: var(--space-3);
	}

	.tag-filter__label {
		flex: none;
		width: 4.5rem;
		font-size: var(--text-sm);
		font-weight: 600;
		color: var(--color-text-subtle);
	}

	.tag-filter__sections {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
	}

	.tag-filter__section {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
	}

	.tag-filter__section-label {
		font-size: var(--text-sm);
		color: var(--color-text-subtle);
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
