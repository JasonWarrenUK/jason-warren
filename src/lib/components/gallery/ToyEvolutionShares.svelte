<script lang="ts">
	/**
	 * Groups of toys as bars of one length, split by sticker or by amount of
	 * work, so a big group can't win by being big (Jason, 1 Jan 2027).
	 */
	import type { Level } from '$lib/gallery/toy-evolution.js';
	import type { MarkRows } from '$lib/gallery/toy-findings.js';
	import ToyEvolutionKey from './ToyEvolutionKey.svelte';

	interface Props {
		rows: MarkRows;
		levels: readonly Level[];
	}

	let { rows, levels }: Props = $props();

	const bars = $derived(
		rows.rows.map(({ label, toys }) => ({
			label,
			size: toys.length,
			parts: levels
				.map((level) => ({
					...level,
					count: toys.filter((toy) => toy[rows.by] === level.label).length
				}))
				.filter(({ count }) => count > 0)
		}))
	);
</script>

{#each bars as { label, size, parts } (label)}
	<div class="group">
		<p>
			<b>{label}:</b>
			{size}
			{size === 1 ? 'toy' : 'toys'}
		</p>
		<ul class="bar" role="list">
			{#each parts as part (part.label)}
				<li
					style:flex-grow={part.count}
					style:background-color={part.tone}
					style:color={part.ink}
					title="{part.label}: {part.count} of {size}"
				>
					<span class="visually-hidden">{part.label}</span>
					{Math.round((part.count / size) * 100)}<span class="sign">%</span>
				</li>
			{/each}
		</ul>
	</div>
{/each}

{#if rows.by === 'quality'}
	<ToyEvolutionKey brief {levels} />
{:else}
	<!-- A worn card is white however worn it is, so these need the bar's colour. -->
	<ul class="key" role="list">
		{#each levels as { label, tone } (label)}
			<li><span class="swatch" style:background-color={tone}></span>{label}</li>
		{/each}
	</ul>
{/if}

<style>
	p,
	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.group {
		display: grid;
		gap: 0.125rem;
		font-size: var(--text-sm);
		line-height: 1.25;
	}

	.bar {
		display: flex;
		overflow: hidden;
		border: 2px solid var(--gallery-ink);
		border-radius: 0.375rem;
	}

	.bar li {
		position: relative;
		container-type: inline-size;
		flex-basis: 0;
		min-width: 0;
		padding-block: 0.3rem;
		font-size: 0.6875rem;
		font-weight: 700;
		letter-spacing: -0.02em;
		text-align: center;
	}

	.visually-hidden {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}

	.bar li + li {
		border-left: 2px solid var(--gallery-ink);
	}

	.key {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-1) var(--space-4);
		font-size: var(--text-sm);
	}

	.key li {
		display: flex;
		align-items: center;
		gap: var(--space-2);
	}

	.swatch {
		width: 1rem;
		height: 1rem;
		border: 2px solid var(--gallery-ink);
		border-radius: 0.25rem;
	}

	/* A sliver has room for the number alone. */
	@container (max-width: 1.6rem) {
		.sign {
			display: none;
		}
	}

	@media (min-width: 46.5rem) {
		.bar li {
			font-size: var(--text-sm);
		}
	}
</style>
