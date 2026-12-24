<script lang="ts">
	/**
	 * The toybox's "Group by" switch (Jason, 22 Dec 2026). Each choice is a
	 * link: the groupings are views of /gallery/toybox, and "Nothing" is the
	 * plain list at /gallery/toybox/all, so every view can be linked and the
	 * back button steps through them. It sits on both pages in the same place.
	 */
	import { base } from '$app/paths';
	import { toyGroupings, type ToyGrouping } from '$lib/gallery/toy-groups.js';

	interface Props {
		current: ToyGrouping | 'nothing';
	}

	let { current }: Props = $props();

	const choices = [
		...toyGroupings.map(({ by, label }) => ({
			id: by,
			label,
			href: `${base}/gallery/toybox?by=${by}`
		})),
		{ id: 'nothing', label: 'Nothing', href: `${base}/gallery/toybox/all` }
	];
</script>

<nav class="group-by" aria-labelledby="group-by-label">
	<span class="group-by__label" id="group-by-label">Group by</span>
	<ul class="group-by__choices" role="list">
		{#each choices as { id, label, href } (id)}
			<li>
				<a
					{href}
					class="group-by__choice"
					aria-current={id === current ? 'true' : undefined}
					data-sveltekit-noscroll
					data-sveltekit-keepfocus>{label}</a
				>
			</li>
		{/each}
	</ul>
</nav>

<style>
	.group-by {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--space-3);
	}

	.group-by__label {
		font-family: var(--font-mono);
		font-size: var(--text-sm);
		font-weight: 600;
		color: var(--color-text-subtle);
	}

	.group-by__choices {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.group-by__choice {
		display: inline-flex;
		align-items: center;
		min-height: 2.75rem;
		padding: 0 var(--space-4);
		border: 2px solid var(--color-border-strong);
		border-radius: var(--radius-full);
		background-color: var(--color-surface-raised);
		color: var(--color-text);
		font-size: var(--text-sm);
		font-weight: 600;
		text-decoration: none;
	}

	/* Narrower, so all six take two rows on a phone. */
	@media (max-width: 30rem) {
		.group-by__choice {
			padding-inline: var(--space-3);
		}
	}

	.group-by__choice:hover {
		background-color: var(--color-primary-bg);
	}

	.group-by__choice[aria-current] {
		background-color: var(--gallery-sun);
		color: var(--gallery-on-sun);
	}

	.group-by__choice:focus-visible {
		outline: 2px solid var(--color-primary-text);
		outline-offset: 2px;
	}
</style>
