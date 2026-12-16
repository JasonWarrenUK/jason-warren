<!--
	The corridor: the one strip that is the same on every hub of this domain.
	Home mark, the three hubs, the theme control. It wears no hub's livery,
	so a visitor can always tell they are still on the same site.

	The core layout renders it as a component. The proxy renders the same
	component to HTML and injects it into Goblin Mode and explainers pages
	(see $lib/server/corridor-inject.ts), which is why its styles travel with
	it (css="injected") and its colours come from palette.ts rather than
	tokens.css. Behaviour comes from wireThemeControl in theme.ts, never from
	Svelte handlers, because an injected copy is never hydrated.
-->
<svelte:options css="injected" />

<script lang="ts">
	import { hubLinks } from '$lib/nav.js';
	import { corridorStyle } from './palette.js';
	import { THEME_CHOICES, type ThemeChoice } from './theme.js';

	interface Props {
		/** The hub the page belongs to (a hubLinks path), or null. */
		activeHub: string | null;
		/** Whether the page is the front page, where the doors stand in for the hub links. */
		isHome?: boolean;
		/**
		 * 'core' when this app renders the page; 'subsite' when the proxy injects
		 * the bar into a page another app owns, so every link is a full load.
		 */
		host?: 'core' | 'subsite';
		/**
		 * On a subsite page, the id of its <main>: the corridor then opens with
		 * a skip link, so the bar never stands between a keyboard and the content.
		 * The core layout has its own skip link ahead of the corridor.
		 */
		skipTo?: string | null;
	}

	let { activeHub, isHome = false, host = 'core', skipTo = null }: Props = $props();

	const labels: Record<ThemeChoice, string> = {
		light: 'Light theme',
		system: 'Follow the system theme',
		dark: 'Dark theme'
	};

	/** A link leaves the rendering app when it points at a hub another deployment serves. */
	function leavesApp(served: 'here' | 'proxied'): boolean {
		return host === 'subsite' || served === 'proxied';
	}
</script>

<div class="corridor" data-corridor style={corridorStyle()}>
	{#if skipTo}
		<a class="corridor__skip" href="#{skipTo}">Skip to content</a>
	{/if}
	<nav class="corridor__inner" aria-label="Jason Warren's site">
		<a
			class="corridor__home"
			href="/"
			aria-current={isHome ? 'page' : undefined}
			data-sveltekit-reload={host === 'subsite' ? '' : undefined}
		>
			<span class="corridor__mark" aria-hidden="true">JW</span>
			<span class="corridor__name">Jason Warren</span>
		</a>

		{#if !isHome}
			<ul class="corridor__hubs" role="list">
				{#each hubLinks as hub (hub.path)}
					<li>
						<a
							class="corridor__hub"
							href={hub.path}
							aria-current={activeHub === hub.path ? 'true' : undefined}
							data-sveltekit-reload={leavesApp(hub.served) ? '' : undefined}>{hub.label}</a
						>
					</li>
				{/each}
			</ul>
		{/if}

		<div class="corridor__theme" role="group" aria-label="Colour theme">
			{#each THEME_CHOICES as choice (choice)}
				<button
					type="button"
					class="corridor__choice"
					data-corridor-theme={choice}
					aria-pressed="false"
					aria-label={labels[choice]}
					title={labels[choice]}
				>
					{#if choice === 'light'}
						<svg viewBox="0 0 24 24" aria-hidden="true">
							<circle cx="12" cy="12" r="4" />
							<path
								d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"
							/>
						</svg>
					{:else if choice === 'system'}
						<svg viewBox="0 0 24 24" aria-hidden="true">
							<circle cx="12" cy="12" r="8" />
							<path d="M12 4a8 8 0 0 1 0 16z" class="corridor__fill" />
						</svg>
					{:else}
						<svg viewBox="0 0 24 24" aria-hidden="true">
							<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
						</svg>
					{/if}
				</button>
			{/each}
		</div>
	</nav>
</div>

<style>
	/*
	 * Every property the host page might have set is set here, because on a
	 * subsite this sits inside someone else's stylesheet (Goblin Mode styles
	 * bare links and buttons; the explainers set body type).
	 */
	.corridor {
		--corridor-face:
			ui-monospace, 'SF Mono', SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace;

		color-scheme: light dark;
		display: block;
		position: relative;
		z-index: 101;
		/* No margin: a subsite places the bar in its own layout (Goblin Mode
		   pulls it out through its body padding to run edge to edge). */
		padding: 0;
		background: var(--corridor-paper);
		color: var(--corridor-ink);
		border-bottom: 1px solid var(--corridor-rule);
		font-family: var(--corridor-face);
		font-size: 0.75rem;
		font-weight: 400;
		font-style: normal;
		line-height: 1;
		letter-spacing: 0.02em;
		text-transform: none;
		text-align: left;
	}

	:global(:root[data-theme='light']) .corridor {
		color-scheme: light;
	}

	:global(:root[data-theme='dark']) .corridor {
		color-scheme: dark;
	}

	.corridor__skip {
		position: absolute;
		top: -100vh;
		left: 1rem;
		z-index: 1;
		padding: 0.5rem 0.75rem;
		background: var(--corridor-ink);
		color: var(--corridor-paper);
		font: inherit;
		font-weight: 600;
		text-decoration: none;
	}

	.corridor__skip:focus {
		top: 0.25rem;
	}

	.corridor__inner {
		box-sizing: border-box;
		max-width: 72rem;
		height: var(--corridor-height, 2.5rem);
		margin: 0 auto;
		padding: 0 clamp(1rem, 5vw, 3rem);
		display: flex;
		align-items: stretch;
		gap: 1.25rem;
	}

	.corridor__home,
	.corridor__hub {
		display: inline-flex;
		align-items: center;
		height: 100%;
		margin: 0;
		padding: 0;
		font: inherit;
		text-decoration: none;
		background: none;
		border: 0;
		border-radius: 0;
	}

	.corridor__home {
		gap: 0.5rem;
		color: var(--corridor-ink);
		flex-shrink: 0;
	}

	.corridor__mark {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 1.5rem;
		height: 1.5rem;
		background: var(--corridor-ink);
		color: var(--corridor-paper);
		font-size: 0.6875rem;
		font-weight: 700;
		letter-spacing: 0.04em;
	}

	.corridor__name {
		font-weight: 600;
	}

	.corridor__hubs {
		display: flex;
		align-items: stretch;
		gap: 1rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.corridor__hubs li {
		display: flex;
		margin: 0;
		padding: 0;
	}

	.corridor__hubs li::before,
	.corridor__hubs li::marker {
		content: none;
	}

	.corridor__hub {
		color: var(--corridor-ink-soft);
		white-space: nowrap;
	}

	.corridor__hub:hover,
	.corridor__home:hover .corridor__name {
		color: var(--corridor-ink);
		text-decoration: underline;
		text-underline-offset: 3px;
	}

	/* The one active style, on every hub: ink, with a rule along the floor. */
	.corridor__hub[aria-current] {
		color: var(--corridor-ink);
		box-shadow: inset 0 -2px 0 var(--corridor-ink);
	}

	.corridor__hub[aria-current]:hover {
		text-decoration: none;
	}

	.corridor__theme {
		display: flex;
		align-items: center;
		gap: 0.125rem;
		margin-left: auto;
	}

	.corridor__choice {
		all: unset;
		box-sizing: border-box;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 1.75rem;
		height: 1.75rem;
		color: var(--corridor-ink-soft);
		cursor: pointer;
	}

	.corridor__choice:hover {
		color: var(--corridor-ink);
		background: var(--corridor-rule);
	}

	.corridor__choice:global([aria-pressed='true']) {
		color: var(--corridor-paper);
		background: var(--corridor-ink);
	}

	.corridor__choice svg {
		width: 1rem;
		height: 1rem;
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	.corridor__fill {
		fill: currentColor;
	}

	.corridor__home:focus-visible,
	.corridor__hub:focus-visible,
	.corridor__choice:focus-visible {
		outline: 2px solid var(--corridor-ink);
		outline-offset: -2px;
	}

	/* A page that keeps a fixed look of its own (an individual explainer) says
	   so with <meta name="corridor-theme" content="off">. The control stays,
	   so the bar keeps its shape and the saved choice still shows, but faded:
	   wireThemeControl marks it aria-disabled and labels why. */
	:global(:root:has(meta[name='corridor-theme'][content='off'])) .corridor__choice {
		opacity: 0.45;
		cursor: not-allowed;
	}

	:global(:root:has(meta[name='corridor-theme'][content='off'])) .corridor__choice:hover {
		color: var(--corridor-ink-soft);
		background: none;
	}

	@media (max-width: 40rem) {
		.corridor__skip {
			position: absolute;
			top: -100vh;
			left: 1rem;
			z-index: 1;
			padding: 0.5rem 0.75rem;
			background: var(--corridor-ink);
			color: var(--corridor-paper);
			font: inherit;
			font-weight: 600;
			text-decoration: none;
		}

		.corridor__skip:focus {
			top: 0.25rem;
		}

		.corridor__inner {
			gap: 0.875rem;
			padding: 0 1rem;
		}

		.corridor__name {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
			white-space: nowrap;
		}

		.corridor__hubs {
			gap: 0.75rem;
		}
	}
</style>
