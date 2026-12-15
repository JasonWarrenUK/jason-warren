<script lang="ts">
	/**
	 * Card prose with its links drawn in (see $lib/gallery/prose-links).
	 *
	 * Struck-through words (`~~janky~~`) render as <s>, so the crossing-out is
	 * in the markup and reaches screen readers that announce it.
	 *
	 * Two kinds of link, styled apart because they go to different places:
	 * - A link to another card stays in the room: a plain underline in the
	 *   page's own accent. If that card is hidden by the filters, the page's
	 *   `onMissingCard` clears them first, so the link never lands on nothing.
	 * - A link to a portfolio project leaves the gallery, so it is dressed as
	 *   the portfolio (the livery rule: a link wears its destination): the
	 *   project's name in the portfolio's serif, underlined in its survey-mark
	 *   stripe, with a small "Portfolio" tab borrowed from the portfolio door.
	 */
	import { base } from '$app/paths';
	import { liveryFor } from '$lib/livery.js';
	import { parseProse, portfolioProjectPath } from '$lib/gallery/prose-links.js';

	interface Props {
		text: string;
		/** Called instead of following a card link whose card is not on the page. */
		onMissingCard?: (slug: string) => void;
	}

	let { text, onMissingCard }: Props = $props();

	const segments = $derived(parseProse(text));

	function followCard(event: MouseEvent, slug: string): void {
		if (!onMissingCard || document.getElementById(slug)) return;
		event.preventDefault();
		onMissingCard(slug);
	}
</script>

{#each segments as segment, index (index)}{#if segment.kind === 'text'}{segment.text}{:else if segment.kind === 'struck'}<s
			>{segment.text}</s
		>{:else if segment.kind === 'card'}<a
			href="#{segment.slug}"
			class="prose-link"
			onclick={(event) => followCard(event, segment.slug)}>{segment.text}</a
		>{:else}{@const path = portfolioProjectPath(segment.slug)}<a
			href="{base}{path}"
			class="prose-link prose-link--hub"
			data-livery={liveryFor(path)}
			aria-label="{segment.text}, in the portfolio"
			><span class="prose-link__words">{segment.text}</span><span
				class="prose-link__hub"
				aria-hidden="true">Portfolio →</span
			></a
		>{/if}{/each}

<style>
	.prose-link {
		color: inherit;
		text-decoration: underline;
		text-decoration-color: var(--color-accent-text);
		text-decoration-thickness: 1.5px;
		text-underline-offset: 3px;
		transition: color var(--dur-micro) var(--ease-standard);
	}

	.prose-link:hover {
		color: var(--color-primary-text);
	}

	.prose-link:focus-visible {
		outline: 2px solid var(--color-primary-text);
		outline-offset: 2px;
		border-radius: 2px;
	}

	/* Leaving for the portfolio: its type, its stripe, its door's tab. */
	.prose-link--hub {
		text-decoration: none;
		white-space: nowrap;
	}

	.prose-link__words {
		font-family: var(--livery-font-display);
		font-weight: 600;
		color: var(--livery-ink);
		border-bottom: 2px solid var(--portfolio-stripe);
	}

	.prose-link__hub {
		display: inline-block;
		margin-left: 0.35em;
		padding: 0 0.4em;
		font-family: var(--font-mono);
		font-size: 0.68em;
		font-weight: 600;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		line-height: 1.6;
		vertical-align: 0.15em;
		color: var(--livery-ink-soft);
		background-color: var(--livery-paper);
		border: 1px solid var(--livery-rule);
		border-top: 2px solid var(--portfolio-stripe);
		border-radius: 2px;
		transition:
			color var(--dur-micro) var(--ease-standard),
			border-color var(--dur-micro) var(--ease-standard);
	}

	.prose-link--hub:hover .prose-link__words {
		color: var(--livery-pop);
	}

	.prose-link--hub:hover .prose-link__hub {
		color: var(--livery-pop);
		border-color: var(--livery-pop);
		border-top-color: var(--portfolio-stripe);
	}
</style>
