<script lang="ts">
	/** Each prompt version: what it asked for, the toys it made and what came of them. */
	import ToyMark from './ToyMark.svelte';
	import type { Toy } from '$lib/data/toybox.js';
	import { VERDICTS, versionBands } from '$lib/gallery/toy-evolution.js';

	interface Props {
		/** Every toy, oldest first. */
		toys: Toy[];
	}

	let { toys }: Props = $props();

	const bands = $derived(versionBands(toys));
</script>

<ol class="versions" role="list">
	{#each bands as { version, title, changes, start, count } (version)}
		<li>
			<h5><span>v{version}</span> {title ?? ''}</h5>
			<p>{changes}.</p>
			<svg
				class="tally"
				viewBox="0 0 {count * 19 + 2} 20"
				width={count * 19 + 2}
				height="20"
				role="img"
				aria-label="{count} toys"
			>
				{#each toys.slice(start, start + count) as each, index (each.slug)}
					<ToyMark toy={each} x={index * 19 + 10} y={10} />
				{/each}
			</svg>
			{#if VERDICTS[version]}<p class="verdict">{VERDICTS[version]}</p>{/if}
		</li>
	{/each}
</ol>

<style>
	h5,
	p,
	ol {
		margin: 0;
		padding: 0;
	}

	ol {
		list-style: none;
	}

	h5 {
		font-size: var(--text-base);
		font-weight: 700;
		line-height: 1.3;
	}

	.versions {
		padding-bottom: var(--space-4);
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(14rem, 1fr));
		gap: var(--space-5) var(--space-6);
	}

	.versions li {
		display: grid;
		align-content: start;
		gap: 0.25rem;
		padding-top: var(--space-2);
		border-top: 4px solid var(--gallery-rule);
		font-size: var(--text-sm);
		line-height: 1.4;
	}

	.versions h5 span {
		margin-right: 0.25rem;
		color: var(--gallery-ink-soft);
	}

	.tally {
		max-width: 100%;
		height: auto;
	}

	.verdict {
		font-weight: 700;
	}
</style>
