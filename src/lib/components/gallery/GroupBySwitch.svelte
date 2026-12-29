<script lang="ts">
	/**
	 * The toybox's view switch (Jason, 22 Dec 2026; reworded 29 Dec, when
	 * "Group by: Nothing" became "All 37"). Each choice is a link: the groupings
	 * are views of /gallery/toybox and the first is the plain list at
	 * /gallery/toybox/all, so every view can be linked and the back button
	 * steps through them. It sits on both pages in the same place, as one strip
	 * that spans a phone's width without wrapping.
	 */
	import { base } from '$app/paths';
	import { toyGroupings, type ToyGrouping } from '$lib/gallery/toy-groups.js';

	interface Props {
		current: ToyGrouping | 'all';
		/** How many toys there are, for the first choice's label. */
		total: number;
	}

	let { current, total }: Props = $props();

	const choices = $derived([
		{ id: 'all', label: `All ${total}`, href: `${base}/gallery/toybox/all` },
		...toyGroupings.map(({ by, label }) => ({
			id: by,
			label,
			href: `${base}/gallery/toybox?by=${by}`
		}))
	]);
</script>

<nav aria-label="Browse the toybox">
	<ul class="views" role="list">
		{#each choices as { id, label, href } (id)}
			<li class="views__item">
				<a
					{href}
					class="views__choice"
					aria-current={id === current ? 'true' : undefined}
					data-sveltekit-noscroll
					data-sveltekit-keepfocus>{label}</a
				>
			</li>
		{/each}
	</ul>
</nav>

<style>
	.views {
		display: flex;
		width: fit-content;
		margin: 0;
		padding: 0;
		list-style: none;
		overflow: hidden;
		border: 2px solid var(--color-border-strong);
		border-radius: var(--radius-md);
		background-color: var(--color-surface-raised);
	}

	.views__item + .views__item {
		border-left: 2px solid var(--color-border-strong);
	}

	.views__choice {
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: 2.75rem;
		padding: 0 var(--space-5);
		color: var(--color-text);
		font-size: var(--text-sm);
		font-weight: 600;
		text-decoration: none;
		white-space: nowrap;
	}

	@media (max-width: 30rem) {
		.views {
			width: 100%;
		}

		.views__item {
			flex: 1 0 auto;
		}

		.views__choice {
			padding-inline: var(--space-1);
		}
	}

	/* Six choices don't fit across the narrowest phones: two rows of three. */
	@media (max-width: 23rem) {
		.views {
			display: grid;
			grid-template-columns: repeat(3, 1fr);
		}

		.views__item:nth-child(4) {
			border-left: 0;
		}

		.views__item:nth-child(n + 4) {
			border-top: 2px solid var(--color-border-strong);
		}
	}

	@media (hover: hover) {
		.views__choice:hover {
			background-color: var(--color-primary-bg);
		}
	}

	.views__choice[aria-current] {
		background-color: var(--gallery-sun);
		color: var(--gallery-on-sun);
	}

	/* Inside the strip, which clips anything drawn past its edge. */
	.views__choice:focus-visible {
		outline: 3px solid var(--color-primary-text);
		outline-offset: -4px;
		border-radius: var(--radius-md);
	}

	.views__choice[aria-current]:focus-visible {
		outline-color: var(--gallery-on-sun);
	}
</style>
