<script lang="ts">
	/**
	 * A button that opens one version of the nightly job's prompt, word for
	 * word, with a button to copy it (Jason, 29 Dec 2026). The text is fetched
	 * the first time it is asked for.
	 *
	 * A native modal <dialog>, so focus stays inside, Escape closes it and focus
	 * goes back to the button that opened it.
	 */
	interface Props {
		/** The version's name, e.g. "v6: Replayability". */
		title: string;
		load: () => Promise<string>;
	}

	let { title, load }: Props = $props();

	const id = $props.id();
	let dialog: HTMLDialogElement | undefined = $state();
	let textBlock: HTMLElement | undefined = $state();
	let text: string | undefined = $state();
	let failed = $state(false);
	let copyLabel = $state('Copy');

	// The later copies were kept from the second section on.
	const startsLate = $derived(text?.startsWith('## 2.') ?? false);

	async function show(): Promise<void> {
		copyLabel = 'Copy';
		failed = false;
		dialog?.showModal();
		if (text !== undefined) return;
		try {
			text = await load();
		} catch {
			failed = true;
		}
	}

	async function copy(): Promise<void> {
		if (text === undefined) return;
		try {
			await navigator.clipboard.writeText(text);
			copyLabel = 'Copied';
		} catch {
			// No clipboard access: select it, so the reader's own copy works.
			if (textBlock) window.getSelection()?.selectAllChildren(textBlock);
			copyLabel = 'Selected';
		}
	}
</script>

<button type="button" class="opener" aria-haspopup="dialog" onclick={show}>
	Read prompt<span class="visually-hidden">, {title}</span>
</button>

<!-- A tap on the dimmed page lands on the dialog itself; one inside lands on
     its contents. Escape is the keyboard's way out, so no key handler. -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog
	class="prompt"
	bind:this={dialog}
	aria-labelledby="{id}-title"
	onclick={(event) => {
		if (event.target === dialog) dialog?.close();
	}}
>
	<div class="prompt__inner">
		<div class="prompt__head">
			<h2 class="prompt__title" id="{id}-title">{title}</h2>
			<button type="button" class="prompt__close" aria-label="Close" onclick={() => dialog?.close()}
				>×</button
			>
		</div>
		{#if startsLate}
			<p class="prompt__note">The copy I kept starts at section 2.</p>
		{/if}
		<!-- Focusable, so a keyboard can scroll it. -->
		<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
		<div class="prompt__scroll" tabindex="0" role="region" aria-label="Prompt text">
			{#if failed}
				<p class="prompt__note" role="alert">The prompt didn’t load. Close this and try again.</p>
			{:else if text === undefined}
				<p class="prompt__note">Loading the prompt…</p>
			{:else}
				<pre class="prompt__text" bind:this={textBlock}>{text}</pre>
			{/if}
		</div>
		<div class="prompt__foot">
			<button type="button" class="prompt__copy" disabled={text === undefined} onclick={copy}>
				<span aria-live="polite">{copyLabel}</span>
			</button>
		</div>
	</div>
</dialog>

<style>
	/* Above the tile's own link, which covers the whole tile. */
	.opener {
		position: relative;
		z-index: 1;
		align-self: flex-start;
		min-height: 2.75rem;
		margin-top: var(--space-2);
		padding: 0 var(--space-3);
		font: inherit;
		font-size: var(--text-sm);
		font-weight: 700;
		color: var(--color-text);
		background-color: var(--color-surface-raised);
		border: 2px solid var(--color-border-strong);
		border-radius: var(--radius-full);
		cursor: pointer;
	}

	@media (hover: hover) {
		.opener:hover {
			background-color: var(--color-primary-bg);
		}
	}

	.visually-hidden {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}

	.prompt {
		width: min(46rem, calc(100vw - 1.5rem));
		max-width: none;
		height: calc(100dvh - 3rem);
		max-height: 56rem;
		margin: auto;
		padding: 0;
		overflow: hidden;
		color: var(--color-text);
		background-color: var(--color-surface-raised);
		border: 3px solid var(--color-border-strong);
		border-radius: var(--gallery-card-radius);
	}

	.prompt::backdrop {
		background-color: rgb(0 0 0 / 0.6);
	}

	/* The page behind stays put while the prompt scrolls. */
	:global(html:has(.prompt[open])) {
		overflow: hidden;
	}

	.prompt__inner {
		display: flex;
		flex-direction: column;
		height: 100%;
	}

	.prompt__head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-3);
		padding: var(--space-2) var(--space-2) var(--space-2) var(--space-4);
		border-bottom: 2px solid var(--color-border-strong);
	}

	.prompt__title {
		margin: 0;
		font-size: var(--text-lg);
		line-height: 1.25;
	}

	.prompt__close {
		flex: none;
		width: 2.75rem;
		height: 2.75rem;
		font: inherit;
		font-size: var(--text-2xl);
		line-height: 1;
		color: var(--color-text);
		background: none;
		border: 0;
		cursor: pointer;
	}

	.prompt__note {
		margin: 0;
		padding: var(--space-3) var(--space-4) 0;
		font-size: var(--text-sm);
		color: var(--color-text-subtle);
	}

	.prompt__scroll {
		flex: 1;
		min-height: 0;
		overflow-y: auto;
		overscroll-behavior: contain;
	}

	.prompt__text {
		margin: 0;
		padding: var(--space-4);
		font-family: var(--font-mono);
		font-size: 0.8125rem;
		line-height: 1.55;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
		color: var(--color-text);
		background: none;
		border: 0;
	}

	.prompt__foot {
		padding: var(--space-3) var(--space-4);
		border-top: 1px solid var(--color-border);
	}

	.prompt__copy {
		width: 100%;
		min-height: 3rem;
		font: inherit;
		font-weight: 700;
		color: var(--color-surface-raised);
		background-color: var(--color-primary);
		border: 0;
		border-radius: var(--radius-md);
		cursor: pointer;
	}

	.opener:focus-visible,
	.prompt__copy:focus-visible {
		outline: 3px solid var(--color-primary-text);
		outline-offset: 2px;
	}

	.prompt__close:focus-visible,
	.prompt__scroll:focus-visible {
		outline: 3px solid var(--color-primary-text);
		outline-offset: -4px;
	}
</style>
