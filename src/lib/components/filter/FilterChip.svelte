<script lang="ts">
	interface Props {
		label: string;
		active: boolean;
		/** Picking it would show nothing more; a picked chip is never disabled. */
		disabled?: boolean;
		onclick: () => void;
	}

	let { label, active, disabled = false, onclick }: Props = $props();
</script>

<button
	type="button"
	class="filter-chip"
	class:filter-chip--active={active}
	aria-pressed={active}
	disabled={disabled && !active}
	{onclick}
>
	{label}
</button>

<style>
	.filter-chip {
		display: inline-flex;
		align-items: center;
		font-size: var(--text-sm);
		font-weight: 500;
		padding: var(--space-1) var(--space-3);
		border-radius: var(--radius-full);
		border: 1px solid var(--color-border);
		background-color: var(--color-surface);
		color: var(--color-text-subtle);
		cursor: pointer;
		white-space: nowrap;
		transition:
			color var(--dur-micro) var(--ease-standard),
			border-color var(--dur-micro) var(--ease-standard),
			background-color var(--dur-micro) var(--ease-standard);
	}

	/* Only where a pointer can really hover. A touch screen keeps :hover on
	   the last chip tapped, and this fill is the selected chip's fill, so a
	   tapped chip went on looking selected whether or not it was (Jason's
	   phone, 12 Dec 2026). */
	@media (hover: hover) {
		.filter-chip:hover:not(:disabled) {
			color: var(--color-primary-text);
			border-color: var(--color-primary-light);
			background-color: var(--color-primary-bg);
		}
	}

	.filter-chip--active {
		color: var(--color-primary-text);
		border-color: var(--color-primary);
		background-color: var(--color-primary-bg);
		font-weight: 600;
	}

	/* Still legible (the count says why), just plainly not on offer. */
	.filter-chip:disabled {
		cursor: default;
		border-style: dashed;
		color: var(--color-text-muted);
		background-color: transparent;
		opacity: 0.6;
	}

	.filter-chip:focus-visible {
		outline: 2px solid var(--color-primary);
		outline-offset: 2px;
	}
</style>
