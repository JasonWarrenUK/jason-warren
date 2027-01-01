<script lang="ts">
	/** What the stickers or the card wear on an evolution chart mean. */
	import ToyMark from './ToyMark.svelte';
	import type { Level } from '$lib/gallery/toy-evolution.js';

	interface Props {
		levels: readonly Level[];
		/** Names only, in a line. */
		brief?: boolean;
	}

	let { levels, brief = false }: Props = $props();
</script>

<ul role="list" class:brief>
	{#each levels as { label, means, as } (label)}
		<li>
			<svg width="22" height="22" aria-hidden="true"><ToyMark {...as} x={11} y={11} /></svg>
			{#if brief}{label}{:else}<span><b>{label}:</b> {means}</span>{/if}
		</li>
	{/each}
</ul>

<style>
	ul {
		display: grid;
		gap: var(--space-1);
		margin: 0;
		padding: 0;
		list-style: none;
		font-size: var(--text-sm);
		line-height: 1.35;
	}

	li {
		display: flex;
		gap: var(--space-2);
	}

	.brief {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-1) var(--space-3);
	}

	.brief li {
		align-items: center;
		gap: var(--space-1);
	}

	svg {
		flex: none;
	}
</style>
