<script lang="ts">
	/**
	 * A static genre or subject label for gallery cards (toys, games). Display
	 * only: no click behaviour, so it renders as a span and stays out of the
	 * tab order. The filter chips on /projects are FilterChip, which is a
	 * button.
	 */
	interface Props {
		label: string;
	}

	let { label }: Props = $props();
</script>

<span class="tag-chip">{label}</span>

<style>
	.tag-chip {
		display: inline-flex;
		align-items: center;
		font-size: var(--text-xs);
		font-weight: 500;
		line-height: 1.4;
		padding: 2px var(--space-2);
		border-radius: var(--radius-sm);
		border: 1px solid var(--color-border);
		color: var(--color-text-subtle);
		background-color: var(--color-surface-sunken);
		white-space: nowrap;
	}
</style>
