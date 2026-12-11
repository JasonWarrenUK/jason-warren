<script lang="ts">
	/**
	 * Collapsed-by-default wrapper for gallery filter rows. A native <details>,
	 * so it opens with a click, Enter or Space and needs no script to work.
	 *
	 * It opens itself once on load when a filter is already active (someone
	 * followed a filtered link), so the reader can see why the list is short.
	 * After that the reader decides; clearing the filter does not slam it shut.
	 */
	import { onMount, type Snippet } from 'svelte';

	interface Props {
		/** Summary text, e.g. "Filter by tag". */
		label: string;
		/** How many filters are switched on, shown beside the label. */
		activeCount: number;
		children: Snippet;
	}

	let { label, activeCount, children }: Props = $props();
	let open = $state(false);

	onMount(() => {
		if (activeCount > 0) open = true;
	});
</script>

<details class="filter-disclosure" bind:open>
	<summary class="filter-disclosure__summary">
		<span class="filter-disclosure__chevron" aria-hidden="true"></span>
		{label}
		{#if activeCount > 0}
			<span class="filter-disclosure__count">{activeCount} selected</span>
		{/if}
	</summary>
	<div class="filter-disclosure__body">
		{@render children()}
	</div>
</details>

<style>
	.filter-disclosure__summary {
		display: inline-flex;
		align-items: center;
		gap: var(--space-2);
		font-size: var(--text-sm);
		font-weight: 600;
		color: var(--color-text-subtle);
		cursor: pointer;
		list-style: none;
		border-radius: var(--radius-sm);
	}

	.filter-disclosure__summary::-webkit-details-marker {
		display: none;
	}

	.filter-disclosure__summary:hover {
		color: var(--color-primary-text);
	}

	.filter-disclosure__summary:focus-visible {
		outline: 2px solid var(--color-primary);
		outline-offset: 3px;
	}

	/* A CSS triangle that turns from pointing right to pointing down. */
	.filter-disclosure__chevron {
		width: 0;
		height: 0;
		border-block: 0.3em solid transparent;
		border-inline-start: 0.45em solid currentColor;
		transition: transform var(--dur-micro) var(--ease-standard);
	}

	.filter-disclosure[open] .filter-disclosure__chevron {
		transform: rotate(90deg);
	}

	.filter-disclosure__count {
		font-weight: 500;
		padding: 0 var(--space-2);
		border-radius: var(--radius-full);
		background-color: var(--color-primary-bg);
		color: var(--color-primary-text);
	}

	.filter-disclosure__body {
		padding-top: var(--space-3);
	}

	@media (prefers-reduced-motion: reduce) {
		.filter-disclosure__chevron {
			transition: none;
		}
	}
</style>
