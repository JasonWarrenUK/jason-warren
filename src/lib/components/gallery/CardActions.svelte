<script lang="ts">
	/**
	 * The link row at the foot of an open gallery card. The first action is
	 * the main one (a filled button: Play, Open); the rest are plain links
	 * (GitHub, How it was made). External links open in a new tab and say so
	 * to screen readers.
	 */
	import type { CardAction } from '$lib/gallery/card-action.js';

	let { actions }: { actions: CardAction[] } = $props();

	function accessibleName(action: CardAction): string {
		const name = `${action.label}: ${action.subject}`;
		return action.external ? `${name} (opens in a new tab)` : name;
	}
</script>

<div class="card-actions">
	{#each actions as action, index (action.href + action.label)}
		<a
			href={action.href}
			class={index === 0 ? 'card-actions__main' : 'card-actions__more'}
			target={action.external ? '_blank' : undefined}
			rel={action.external ? 'noopener noreferrer' : undefined}
			aria-label={accessibleName(action)}>{action.label}</a
		>
	{/each}
</div>

<style>
	.card-actions {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--space-3) var(--space-5);
		margin-top: var(--space-1);
	}

	.card-actions__main {
		display: inline-flex;
		align-items: center;
		padding: var(--space-2) var(--space-5);
		font-weight: 600;
		white-space: nowrap;
		/* Same ink-on-surface pairing as the JW badge, so it holds in both themes. */
		color: var(--color-surface-raised);
		background-color: var(--color-primary);
		border-radius: var(--radius-md);
		text-decoration: none;
		transition: opacity var(--dur-micro) var(--ease-standard);
	}

	.card-actions__main:hover {
		opacity: 0.88;
	}

	.card-actions__more {
		font-size: var(--text-sm);
		white-space: nowrap;
		color: var(--color-primary-text);
		text-decoration: underline;
		text-underline-offset: 3px;
	}

	.card-actions__main:focus-visible,
	.card-actions__more:focus-visible {
		outline: 2px solid var(--color-primary-text);
		outline-offset: 2px;
	}
</style>
