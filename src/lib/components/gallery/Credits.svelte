<script lang="ts">
	/**
	 * "Made with @someone and @someone-else": the other people behind a
	 * collaborative gallery item, each linked to their GitHub profile.
	 * Renders nothing for solo work.
	 */
	import { githubProfileUrl } from '$lib/gallery/authorship.js';

	let { logins = [] }: { logins?: string[] } = $props();
</script>

{#if logins.length > 0}
	<p class="credits">
		Made with
		{#each logins as login, index (login)}{#if index > 0}{index === logins.length - 1
					? ' and '
					: ', '}{/if}<a
				href={githubProfileUrl(login)}
				class="credits__link"
				target="_blank"
				rel="noopener noreferrer"
				aria-label="{login} on GitHub (opens in a new tab)">@{login}</a
			>{/each}
	</p>
{/if}

<style>
	.credits {
		margin: 0;
		font-size: var(--text-sm);
		color: var(--color-text-subtle);
	}

	.credits__link {
		font-family: var(--font-mono);
		color: var(--color-primary-text);
		text-decoration: underline;
		text-underline-offset: 3px;
	}

	.credits__link:focus-visible {
		outline: 2px solid var(--color-primary-text);
		outline-offset: 2px;
	}
</style>
