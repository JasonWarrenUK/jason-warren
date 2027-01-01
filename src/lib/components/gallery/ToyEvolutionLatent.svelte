<script lang="ts">
	/** Themes that toys carry but the site holds back, and what each is too close to (Jason, 1 Jan 2027). */
	import { base } from '$app/paths';
	import type { LatentTheme } from '$lib/data/latent-themes.js';
	import type { Toy } from '$lib/data/toybox.js';

	interface Props {
		latent: readonly LatentTheme[];
		toys: Toy[];
	}

	let { latent, toys }: Props = $props();

	const inWords = new Intl.ListFormat('en-GB');
	const carriers = (slugs: readonly string[]): Toy[] =>
		toys.filter(({ slug }) => slugs.includes(slug));
</script>

{#if latent.length === 0}
	<p>Nothing’s waiting at the moment.</p>
{:else}
	<ul role="list">
		{#each latent as { theme, toys: slugs, blockedBy } (theme)}
			<li>
				<p><b>{theme}</b>, too close to {inWords.format(blockedBy)}</p>
				<ul role="list">
					{#each carriers(slugs) as { slug, title } (slug)}
						<li><a href="{base}/gallery/toybox/all#{slug}">{title}</a></li>
					{/each}
				</ul>
			</li>
		{/each}
	</ul>
{/if}

<style>
	p,
	ul {
		margin: 0;
		padding: 0;
	}

	ul {
		display: grid;
		gap: var(--space-4);
		list-style: none;
		line-height: 1.45;
	}

	ul ul {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-1) var(--space-4);
		font-size: var(--text-sm);
	}

	a {
		display: inline-block;
		padding-block: var(--space-1);
		color: inherit;
		text-decoration: underline double var(--gallery-sticker) 3px;
		text-underline-offset: 4px;
	}
</style>
