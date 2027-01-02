<script lang="ts">
	/**
	 * How the toys have changed as Jason rewrote the prompt (1 Jan 2027): the
	 * toys by sticker and work, genre, theme and period against each other, the
	 * same by prompt, what each rewrite did and didn't fix, what no prompt asked
	 * for, and how often a build repeats the one before. Every heading at every level
	 * is a fold, and every fold starts shut (Jason).
	 */
	import { base } from '$app/paths';
	import ToyEvolutionChart from './ToyEvolutionChart.svelte';
	import ToyEvolutionCombinations from './ToyEvolutionCombinations.svelte';
	import ToyEvolutionLatent from './ToyEvolutionLatent.svelte';
	import ToyEvolutionPrompt from './ToyEvolutionPrompt.svelte';
	import ToyEvolutionKey from './ToyEvolutionKey.svelte';
	import ToyEvolutionPairs from './ToyEvolutionPairs.svelte';
	import ToyEvolutionShares from './ToyEvolutionShares.svelte';
	import ToyMark from './ToyMark.svelte';
	import type { LatentTheme } from '$lib/data/latent-themes.js';
	import { LATENT_THEMES, toyImagePath, type Toy } from '$lib/data/toybox.js';
	import { TRAITS } from '$lib/gallery/toy-awareness.js';
	import {
		ITERATION_LEVELS,
		QUALITY_LEVELS,
		findingsFor,
		versionBands,
		type Level
	} from '$lib/gallery/toy-evolution.js';
	import { COMBINATIONS, combinationFindings } from '$lib/gallery/toy-combinations.js';
	import type { Finding, FindingBar, FindingGroup, MarkRows } from '$lib/gallery/toy-findings.js';
	import { habitsFor } from '$lib/gallery/toy-habits.js';
	import { PAIRS, pairFindings } from '$lib/gallery/toy-pairs.js';
	import { memoryComparisons, repeatsByTrait, type Comparison } from '$lib/gallery/toy-repeats.js';

	interface Props {
		/** Every toy, oldest first. */
		toys: Toy[];
		/** Where a toy's picture is, if not on this site. */
		imageFor?: (toy: Toy) => string;
		/** Themes the site isn't showing yet. */
		latent?: readonly LatentTheme[];
	}

	let {
		toys,
		imageFor = (toy) => `${base}${toyImagePath(toy.slug)}`,
		latent = LATENT_THEMES
	}: Props = $props();

	/** The judgements that turn up in some rows of marks. */
	const levelsIn = ({ by, rows }: MarkRows): Level[] =>
		(by === 'quality' ? QUALITY_LEVELS : ITERATION_LEVELS).filter(({ label }) =>
			rows.some((row) => row.toys.some((toy) => toy[by] === label))
		);
</script>

{#snippet chevron()}
	<svg class="chevron" viewBox="0 0 20 20" aria-hidden="true"><path d="m7 3 7 7-7 7" /></svg>
{/snippet}

{#snippet barList(bars: FindingBar[])}
	<dl>
		{#each bars as { label, fill, says } (label)}
			<dt>{label}</dt>
			<dd>
				<span class="bar" aria-hidden="true"><span style:width="{fill * 100}%"></span></span>
				{says}
			</dd>
		{/each}
	</dl>
{/snippet}

{#snippet markRows({ by, rows }: MarkRows)}
	{#each rows as { label, toys: list } (label)}
		<div class="marks">
			<p><b>{label}:</b> {list.length}</p>
			<ul role="list">
				{#each list as toy (toy.slug)}
					<li>
						<svg width="22" height="22" role="img" aria-label="{toy.title}, {toy[by]}">
							<title>{toy.title}, {toy[by]}</title>
							<ToyMark
								{...by === 'quality' ? { quality: toy.quality } : { iterations: toy.iterations }}
								x={11}
								y={11}
							/>
						</svg>
					</li>
				{/each}
			</ul>
		</div>
	{/each}
{/snippet}

{#snippet squares({ text, key, sides }: Comparison)}
	<p>{text}</p>
	<p class="key"><span class="square square--did" aria-hidden="true"></span>{key}</p>
	{#each sides as side (side.label)}
		<div class="side">
			<p>
				<b>{side.label}:</b>
				{side.count} of {side.toys.length}
			</p>
			<div
				aria-hidden="true"
				style:--columns={Math.max(...sides.map(({ toys: list }) => list.length))}
			>
				{#each side.toys as { toy, did } (toy.slug)}
					<span class="square" class:square--did={did} title={toy.title}></span>
				{/each}
			</div>
		</div>
	{/each}
{/snippet}

{#snippet findingList(findings: Finding[])}
	<div class="findings">
		{#each findings as finding (finding.title)}
			<details class="finding">
				<summary>
					{@render chevron()}
					<h5>{finding.title}</h5>
				</summary>
				<div class="finding__body">
					<p>{finding.text}</p>
					{#if finding.bars.length > 0}
						{@render barList(finding.bars)}
					{/if}
					{#if finding.shares}
						<ToyEvolutionShares rows={finding.shares} levels={levelsIn(finding.shares)} />
					{/if}
					{#if finding.rows}
						{@render markRows(finding.rows)}
						<ToyEvolutionKey brief levels={levelsIn(finding.rows)} />
					{/if}
				</div>
			</details>
		{/each}
	</div>
{/snippet}

{#snippet groupList(groups: FindingGroup[])}
	{#each groups as { title, findings } (title)}
		<details class="fold fold--small">
			<summary>
				{@render chevron()}
				<h4>{title}</h4>
			</summary>
			{@render findingList(findings)}
		</details>
	{/each}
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
			<h3>{toys.length} Toys, {COMBINATIONS} Combinations</h3>
		</summary>
		<div class="fold__body">
			<ToyEvolutionCombinations {toys} {imageFor} />
		</div>
	</details>

	<details class="fold">
		<summary>
			{@render chevron()}
			<h3>What the Combinations Say</h3>
		</summary>
		<div class="fold__body">
			{@render groupList(combinationFindings(toys))}
		</div>
	</details>

	<details class="fold">
		<summary>
			{@render chevron()}
			<h3>What Goes With What</h3>
		</summary>
		<div class="fold__body">
			{#each PAIRS as pair (pair.title)}
				<details class="fold fold--small">
					<summary>
						{@render chevron()}
						<h4>{pair.title}</h4>
					</summary>
					<ToyEvolutionPairs {toys} {pair} {imageFor} />
				</details>
			{/each}
		</div>
	</details>

	<details class="fold">
		<summary>
			{@render chevron()}
			<h3>What the Pairs Say</h3>
		</summary>
		<div class="fold__body">
			{@render groupList(pairFindings(toys))}
		</div>
	</details>

	<details class="fold">
		<summary>
			{@render chevron()}
			<h3>{versionBands(toys).length} Prompts</h3>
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
			{@render groupList(findingsFor(toys))}
		</div>
	</details>

	<details class="fold">
		<summary>
			{@render chevron()}
			<h3>What I Never Asked For</h3>
		</summary>
		<div class="fold__body">
			<p class="lead">
				Nothing in the prompts explains these. Claude did the counting, so it’s marking its own
				homework.
			</p>
			{@render groupList(habitsFor(toys))}
		</div>
	</details>

	<details class="fold">
		<summary>
			{@render chevron()}
			<h3>It Repeats What It Can’t Look Up</h3>
		</summary>
		<div class="fold__body">
			<p class="lead">
				Every toy is made by a fresh Claude that can’t remember making the others. It checks a list
				to find out what came before. I have to approve each toy before it goes on the list, so
				sometimes the last one’s missing.
			</p>
			{#each TRAITS as trait (trait)}
				{@const comparison = repeatsByTrait(toys, trait)}
				<details class="fold fold--small">
					<summary>
						{@render chevron()}
						<h4>{comparison.title}</h4>
					</summary>
					<div class="findings">
						<div class="finding__body">
							{@render squares(comparison)}
						</div>
						<details class="finding">
							<summary>
								{@render chevron()}
								<h5>The Repeats</h5>
							</summary>
							<ul class="finding__body" role="list">
								{#each comparison.repeats as { toy, before, labels } (toy.slug)}
									<li><b>{labels.join(', ')}:</b> {before.title}, then {toy.title}</li>
								{/each}
							</ul>
						</details>
					</div>
				</details>
			{/each}
			<details class="fold fold--small">
				<summary>
					{@render chevron()}
					<h4>What Else Changes</h4>
				</summary>
				<div class="findings">
					{#each memoryComparisons(toys) as comparison (comparison.title)}
						<details class="finding">
							<summary>
								{@render chevron()}
								<h5>{comparison.title}</h5>
							</summary>
							<div class="finding__body">
								{@render squares(comparison)}
							</div>
						</details>
					{/each}
				</div>
			</details>
		</div>
	</details>

	<details class="fold">
		<summary>
			{@render chevron()}
			<h3>Themes in Waiting</h3>
		</summary>
		<div class="fold__body">
			<p class="lead">
				A theme stays hidden while it completely overlaps with another one, because it wouldn’t tell
				you anything new.
			</p>
			<ToyEvolutionLatent {latent} {toys} />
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
		summary:hover :is(h2, h3, h4, h5) {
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

	.findings {
		padding-bottom: var(--space-4);
	}

	.finding > summary {
		padding: var(--space-1) 0 var(--space-1) var(--space-4);
	}

	.finding__body {
		display: grid;
		align-content: start;
		gap: var(--space-2);
		max-width: var(--measure-lead);
		line-height: 1.45;
	}

	.finding > .finding__body {
		padding: 0 0 var(--space-4) calc(var(--space-4) + 1.25rem + var(--space-3));
	}

	.key {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		font-size: var(--text-sm);
	}

	.marks {
		display: grid;
		grid-template-columns: 9rem minmax(0, 1fr);
		gap: var(--space-2);
		align-items: center;
		font-size: var(--text-sm);
		line-height: 1.25;
	}

	.findings .marks ul {
		display: flex;
		flex-wrap: wrap;
		gap: 2px;
	}

	.marks svg {
		display: block;
	}

	.side {
		display: grid;
		gap: var(--space-1);
	}

	.side > div {
		display: grid;
		grid-template-columns: repeat(var(--columns), minmax(0, 1.25rem));
		gap: 0.1875rem;
	}

	.square {
		aspect-ratio: 1;
		border: 2px solid var(--gallery-ink);
		border-radius: 0.25rem;
	}

	.key .square {
		flex: none;
		width: 1.125rem;
	}

	.square--did {
		background-color: var(--gallery-sticker);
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

	.findings ul {
		display: grid;
		gap: var(--space-1);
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

		/* The name sits over its row, so a long row keeps to one or two lines. */
		.marks {
			grid-template-columns: minmax(0, 1fr);
			gap: 0.125rem;
		}
	}
</style>
