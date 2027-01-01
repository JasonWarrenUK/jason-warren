<script lang="ts">
	/**
	 * How the toys have changed as Jason rewrote the prompt (1 Jan 2027): the
	 * chart, what each rewrite did and didn't fix, and how often a build repeats
	 * the one before. Everything folds, and every fold starts shut (Jason).
	 */
	import { base } from '$app/paths';
	import ToyEvolutionChart from './ToyEvolutionChart.svelte';
	import ToyEvolutionPrompt from './ToyEvolutionPrompt.svelte';
	import { toyImagePath, type Toy } from '$lib/data/toybox.js';
	import {
		awarenessOf,
		awarenessSplit,
		findingsFor,
		repeatOf,
		versionBands
	} from '$lib/gallery/toy-evolution.js';

	interface Props {
		/** Every toy, oldest first. */
		toys: Toy[];
		/** Where a toy's picture is, if not on this site. */
		imageFor?: (toy: Toy) => string;
	}

	let { toys, imageFor = (toy) => `${base}${toyImagePath(toy.slug)}` }: Props = $props();

	const split = $derived(awarenessSplit(toys));
	const judged = $derived([...split.could, ...split.couldNot]);
	const sides = $derived([
		{ label: 'When It Could Look Up the Last Genre', toys: split.could },
		{ label: 'When It Couldn’t', toys: split.couldNot }
	]);
	const repeats = (list: Toy[]): number => list.filter((toy) => repeatOf(toys, toy)).length;
	const repeatsThen = (list: Toy[]): number =>
		list.filter((toy) => awarenessOf(toy)?.repeatedGenreThen).length;
	const everyRepeat = $derived(
		toys.filter((toy) => awarenessOf(toy)).flatMap((toy) => repeatOf(toys, toy) ?? [])
	);
</script>

{#snippet chevron()}
	<svg class="chevron" viewBox="0 0 20 20" aria-hidden="true"><path d="m7 3 7 7-7 7" /></svg>
{/snippet}

<details class="evolution">
	<summary>
		{@render chevron()}
		<h2>How the Toys Evolve</h2>
		<p>What changed each time I rewrote the prompt.</p>
	</summary>

	<details class="fold">
		<summary>
			{@render chevron()}
			<h3>{toys.length} Toys, {versionBands(toys).length} Prompts</h3>
		</summary>
		<div class="fold__body">
			<ToyEvolutionChart {toys} {imageFor} />
		</div>
	</details>

	<details class="fold">
		<summary>
			{@render chevron()}
			<h3>What Each Prompt Asked For</h3>
		</summary>
		<div class="fold__body">
			{#each versionBands(toys) as band (band.version)}
				<details class="fold fold--small">
					<summary>
						{@render chevron()}
						<h4>v{band.version} {band.title ?? ''}</h4>
					</summary>
					<ToyEvolutionPrompt {band} {toys} />
				</details>
			{/each}
		</div>
	</details>

	<details class="fold">
		<summary>
			{@render chevron()}
			<h3>What Stuck & What Didn’t</h3>
		</summary>
		<div class="fold__body">
			{#each findingsFor(toys) as { title, findings } (title)}
				<details class="fold fold--small">
					<summary
						>{@render chevron()}
						<h4>{title}</h4></summary
					>
					<div class="findings">
						{#each findings as finding (finding.title)}
							<section>
								<h5>{finding.title}</h5>
								<p>{finding.text}</p>
								{#if finding.bars.length > 0}
									<dl>
										{#each finding.bars as { label, fill, says } (label)}
											<dt>{label}</dt>
											<dd>
												<span class="bar" aria-hidden="true"
													><span style:width="{fill * 100}%"></span></span
												>
												{says}
											</dd>
										{/each}
									</dl>
								{/if}
							</section>
						{/each}
					</div>
				</details>
			{/each}
		</div>
	</details>

	<details class="fold">
		<summary>
			{@render chevron()}
			<h3>It Repeats What It Can’t Look Up</h3>
		</summary>
		<div class="fold__body">
			<p class="lead">
				When Claude can’t see what it made last, it’s likelier to make the same thing again. Every
				toy is built by a fresh Claude that has to look up what came before. Since v2 it’s been told
				to pick a different genre from the last toy, but the genres are in a file that only updates
				when I approve the new toy. If I’m slow, it isn’t in there yet.
			</p>
			<div class="split">
				{#each sides as side (side.label)}
					<div class="side">
						<h4>{side.label}</h4>
						<p class="side__count">
							<b>{repeats(side.toys)}</b> of {side.toys.length} repeated it
						</p>
						<ul role="list" aria-hidden="true">
							{#each side.toys as toy (toy.slug)}
								<li class:repeat={repeatOf(toys, toy)} title={toy.title}></li>
							{/each}
						</ul>
					</div>
				{/each}
			</div>

			<details class="fold fold--small">
				<summary
					>{@render chevron()}
					<h4>The Repeats</h4></summary
				>
				<ul class="repeats" role="list">
					{#each everyRepeat as { toy, before, genre } (toy.slug)}
						<li><b>{genre}:</b> {before.title}, then {toy.title}</li>
					{/each}
				</ul>
			</details>
			<details class="fold fold--small">
				<summary
					>{@render chevron()}
					<h4>How Far to Trust This</h4></summary
				>
				<p class="small">
					Not very. It’s {judged.length} toys. I don’t know when each build started, so I’ve guessed 90
					minutes before it came out. I also renamed the genres in late December, and by the names Claude
					was reading at the time it’s {repeatsThen(split.could)} of {split.could.length} against {repeatsThen(
						split.couldNot
					)} of {split.couldNot.length}.
				</p>
			</details>
		</div>
	</details>
</details>

<style>
	h2,
	h3,
	h4,
	h5,
	p,
	ul,
	dl,
	dd {
		margin: 0;
		padding: 0;
	}

	ul {
		list-style: none;
	}

	h4,
	h5 {
		font-size: var(--text-base);
		font-weight: 700;
		line-height: 1.3;
	}

	.evolution {
		border: var(--gallery-card-border);
		border-radius: var(--gallery-card-radius);
		background-color: var(--color-surface-raised);
		box-shadow: 7px 7px 0 var(--gallery-sticker-2);
		color: var(--color-text);
	}

	h2 {
		font-size: var(--text-2xl);
		line-height: 1.1;
	}

	h3 {
		font-size: var(--text-xl);
		line-height: 1.2;
	}

	summary {
		display: grid;
		grid-template-columns: 1.25rem minmax(0, 1fr);
		align-items: center;
		gap: var(--space-2) var(--space-3);
		min-height: 2.75rem;
		padding: var(--space-4) var(--space-6);
		border-radius: var(--radius-md);
		list-style: none;
		cursor: pointer;
	}

	summary::-webkit-details-marker {
		display: none;
	}

	summary:focus-visible {
		outline: 3px solid currentColor;
		outline-offset: -5px;
	}

	summary p {
		grid-column: 2;
		line-height: 1.45;
	}

	.evolution > summary {
		padding-block: var(--space-5);
	}

	.chevron {
		width: 1.25rem;
		height: 1.25rem;
		fill: none;
		stroke: currentColor;
		stroke-width: 3;
		transition: transform var(--dur-micro) var(--ease-standard);
	}

	details[open] > summary > .chevron {
		transform: rotate(90deg);
	}

	.fold {
		border-top: 3px solid var(--gallery-ink);
	}

	.fold--small {
		border-top: 2px solid var(--gallery-ink);
	}

	.fold--small + .fold--small {
		margin-top: calc(-1 * var(--space-4));
	}

	.fold--small > summary {
		padding: var(--space-2) 0;
	}

	@media (hover: hover) {
		summary:hover :is(h2, h3, h4) {
			text-decoration: underline;
			text-decoration-thickness: 2px;
			text-underline-offset: 0.2em;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.chevron {
			transition: none;
		}
	}

	.fold__body {
		display: flex;
		flex-direction: column;
		gap: var(--space-4);
		padding: 0 var(--space-6) var(--space-6);
	}

	.lead {
		max-width: var(--measure-lead);
		font-size: var(--text-lg);
		line-height: 1.45;
	}

	.small {
		max-width: var(--measure-lead);
		padding-bottom: var(--space-4);
		font-size: var(--text-sm);
		line-height: 1.5;
	}

	.findings {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: var(--space-6);
		padding-bottom: var(--space-6);
	}

	.findings section {
		display: grid;
		align-content: start;
		gap: var(--space-2);
		line-height: 1.45;
	}

	.findings dl {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		gap: 0.25rem var(--space-3);
		align-items: center;
		font-size: var(--text-sm);
	}

	.findings dt {
		font-weight: 700;
	}

	.findings dd {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 5.25rem;
		gap: var(--space-2);
		align-items: center;
	}

	.bar {
		height: 1rem;
		overflow: hidden;
		border: 2px solid var(--gallery-ink);
		border-radius: 0.25rem;
	}

	.bar span {
		display: block;
		height: 100%;
		background-color: var(--gallery-sticker);
	}

	.split {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: var(--space-6);
	}

	.side__count b {
		font-size: var(--text-4xl);
		font-weight: 800;
		line-height: 1.1;
	}

	.side ul {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(1.5rem, 1fr));
		gap: var(--space-1);
		margin-top: var(--space-2);
	}

	.side li {
		aspect-ratio: 1;
		max-width: 2.25rem;
		border: 2px solid var(--gallery-ink);
		border-radius: 0.375rem;
	}

	.side li.repeat {
		background-color: var(--gallery-sticker);
	}

	.repeats {
		display: grid;
		gap: var(--space-1);
		padding-bottom: var(--space-4);
		font-size: var(--text-sm);
	}

	@media (max-width: 46.49rem) {
		.evolution > summary,
		.evolution > .fold > summary {
			padding-inline: var(--space-3);
		}

		.fold__body {
			padding-inline: var(--space-3);
		}

		.lead {
			font-size: var(--text-base);
		}

		.findings,
		.split {
			grid-template-columns: minmax(0, 1fr);
		}
	}
</style>
