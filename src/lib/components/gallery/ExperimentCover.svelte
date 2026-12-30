<script lang="ts">
	/**
	 * A drawing for an experiment that has nothing to screenshot (a bot, an
	 * API, a plan), so its card isn't the short one in its row (Jason, 30 Dec
	 * 2026). One small drawing each, of the thing itself: the hat bot's vest,
	 * the kleptomaniac's swag bag. Decoration, so hidden from screen readers.
	 *
	 * The art is square and always fits whole: centred on a card, and small in
	 * a phone's narrow row.
	 */
	let { slug }: { slug: string } = $props();
</script>

<!-- Each background is a sticker colour; a slug with no drawing gets a plain one. -->
<svg class="cover" data-cover={slug} viewBox="0 0 100 100" aria-hidden="true" focusable="false">
	{#if slug === 'chronolecticon'}
		<path class="paper" d="M12 26q19-8 38 2 19-10 38-2v50q-19-8-38 2-19-10-38-2z" />
		<path d="M50 28v50" /><path d="M20 38q10-4 22 0M20 50q10-4 22 0M20 62q10-4 14 0" />
		<circle class="paper" cx="69" cy="49" r="12" /><path
			class="ink"
			d="M57 47h24v6h-9l-3-3-3 3h-9z"
		/><path d="M58 40l-6-8M80 40l6-8" />
	{:else if slug === 'story-generator'}
		<path d="M50 90V62M50 62Q50 44 22 34M50 62V22M50 62q0-18 28-28" stroke-dasharray="7 5" />
		<circle class="ink" cx="50" cy="90" r="4" />
		<path class="sun" d="M22 14v20M22 14l16 6-16 6z" /><path
			class="one"
			d="M50 4v20M50 4l16 6-16 6z"
		/><path class="paper" d="M78 14v20M78 14l16 6-16 6z" />
	{:else if slug === 'memory-bot'}
		<path class="paper" d="M12 14h50v32H38L26 58V46H12z" /><path d="M20 24h32M20 34h22" />
		<rect class="sun" x="46" y="54" width="40" height="32" rx="6" /><path d="M66 54V44" /><circle
			class="one"
			cx="66"
			cy="41"
			r="4"
		/>
		<path d="M54 66q4-5 8 0M70 66q4-5 8 0" /><path d="M56 76q10 7 20 0" />
	{:else if slug === 'mood-time'}
		<rect class="paper" x="10" y="24" width="80" height="54" rx="6" /><rect
			class="sun"
			x="18"
			y="32"
			width="64"
			height="24"
			rx="3"
		/>
		<circle class="paper" cx="35" cy="44" r="7" /><circle
			class="paper"
			cx="65"
			cy="44"
			r="7"
		/><path d="M42 44h16" />
		<path class="two" d="M28 78l5-14h34l5 14z" />
	{:else if slug === 'craft-and-graft'}
		<path
			class="sun"
			d="M26 88V58L14 44q-3-8 5-7l9 9V20q1-8 7-7 5 0 5 7v18V12q1-7 7-7 6 0 6 7v26V16q1-7 7-6 5 1 5 7v22V26q1-6 6-6 6 1 6 7v36q0 10-6 25z"
		/>
		<path d="M26 76h46" /><path class="one" d="M40 52h20v12H40z" />
	{:else if slug === 'sakura'}
		<g class="one"
			><path d="M50 50q-16-18-6-34l6 6 6-6q10 16-6 34" /><path
				d="M50 50q-16-18-6-34l6 6 6-6q10 16-6 34"
				transform="rotate(72 50 50)"
			/><path d="M50 50q-16-18-6-34l6 6 6-6q10 16-6 34" transform="rotate(144 50 50)" /><path
				d="M50 50q-16-18-6-34l6 6 6-6q10 16-6 34"
				transform="rotate(216 50 50)"
			/><path d="M50 50q-16-18-6-34l6 6 6-6q10 16-6 34" transform="rotate(288 50 50)" /></g
		>
		<circle class="sun" cx="50" cy="50" r="7" />
	{:else if slug === 'beacons'}
		<path class="paper" d="M36 92l5-48h18l5 48z" /><path d="M39 62h22M37 78h26" /><path
			class="ink"
			d="M32 38h36v7H32z"
		/>
		<path class="sun" d="M50 6q16 14 10 26-3 6-10 6t-10-6q-4-9 4-14 0 5 3 6 4-8 3-18z" /><path
			d="M24 22l-12-6M76 22l12-6M22 34H8M78 34h14"
		/>
	{:else if slug === 'hat-recommender'}
		<path class="paper" d="M30 14q4 18 20 26 16-8 20-26l10 5q-3 14 6 25v44H14V44q9-11 6-25z" /><path
			d="M50 40v48"
		/>
		<g class="ink"
			><circle cx="56" cy="52" r="2" /><circle cx="56" cy="64" r="2" /><circle
				cx="56"
				cy="76"
				r="2"
			/></g
		>
		<path d="M22 68h16v12H22zM64 68h14v12H64z" />
	{:else if slug === 'nihilistic-onboarder'}
		<rect class="ink" x="10" y="16" width="80" height="62" rx="5" /><path
			class="light"
			d="M20 30l8 6-8 6M34 42h12"
		/><path d="M36 90h28M50 78v12" />
		<circle class="paper" cx="62" cy="52" r="14" /><path d="M56 48v3M68 48v3" /><path
			d="M56 60q6-5 12 0"
		/>
	{:else if slug === 'the-forgotten-one'}
		<path class="sun" d="M8 90V74h12V60h12V46h36v14h12v14h12v16z" /><path
			class="ink"
			d="M44 90V72h12v18z"
		/><path d="M20 74h60M32 60h36" />
		<path class="paper" d="M26 24q24-22 48 0-24 22-48 0z" /><circle
			class="one"
			cx="50"
			cy="24"
			r="8"
		/><circle class="ink" cx="50" cy="24" r="2.5" />
	{:else if slug === 'prism'}
		<path d="M50 50L20 22M50 50l32-26M50 50L18 74M50 50l34 22M20 22l62 2M18 74l66-2M20 22l-2 52" />
		<circle class="sun" cx="50" cy="50" r="11" /><circle
			class="paper"
			cx="20"
			cy="22"
			r="9"
		/><circle class="one" cx="82" cy="24" r="9" /><circle
			class="one"
			cx="18"
			cy="74"
			r="9"
		/><circle class="paper" cx="84" cy="72" r="9" />
	{:else if slug === 'kleptotooliac'}
		<path class="paper" d="M40 30q-32 16-28 44 2 16 38 16t38-16q4-28-28-44z" /><path
			class="one"
			d="M38 24h24v8H38z"
		/><path class="paper" d="M40 24q-8-10-4-16 8 6 14 0 6 6 14 0 4 6-4 16z" />
		<path d="M36 74l22-22" stroke-width="7" /><path
			class="two"
			d="M54 46q2-9 12-7l-5 6 4 5 7-3q0 10-9 11-9-2-9-12z"
		/>
	{:else if slug === 'redot'}
		<path class="paper" d="M24 10h38l16 16v64H24z" /><path d="M62 10v16h16" /><path
			d="M34 36h22M34 46h10"
		/>
		<path d="M38 70a14 14 0 0 1 25-8M66 72a14 14 0 0 1-25 8" /><path
			class="one"
			d="M66 54v11H55zM38 88V77h11z"
		/>
	{:else if slug === 'commons-traybake'}
		<path class="paper" d="M6 30h88l-6 52H12z" /><path
			class="sun"
			d="M16 38h32v16H16zM52 38h32v16H52zM17 58h14v16H17zM35 58h30v16H35zM69 58h14v16H69z"
		/>
		<path d="M24 22q-4-6 0-12M50 22q-4-6 0-12M76 22q-4-6 0-12" />
	{:else if slug === 'lyra-rose'}
		<path class="one" d="M18 20l22-8 4 22-18 6z" /><path
			class="sun"
			d="M60 14l18 12-10 18-14-10z"
		/><path class="two" d="M44 48l20 6-6 24-22-8z" /><path
			class="three"
			d="M12 60l14-4 2 18-12 8z"
		/><path class="paper" d="M74 62l14 6-6 20-14-8z" />
	{/if}
</svg>

<style>
	.cover {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		padding: 4%;
		fill: none;
		stroke: var(--gallery-on-sun);
		stroke-width: 3;
		stroke-linecap: round;
		stroke-linejoin: round;
		background-color: var(--gallery-sticker-2);
	}

	.cover[data-cover='chronolecticon'],
	.cover[data-cover='hat-recommender'],
	.cover[data-cover='kleptotooliac'] {
		background-color: var(--gallery-sun);
	}

	.cover[data-cover='memory-bot'],
	.cover[data-cover='sakura'],
	.cover[data-cover='the-forgotten-one'],
	.cover[data-cover='redot'] {
		background-color: var(--gallery-sticker-3);
	}

	.cover[data-cover='mood-time'],
	.cover[data-cover='nihilistic-onboarder'],
	.cover[data-cover='commons-traybake'] {
		background-color: var(--gallery-sticker);
	}

	.cover[data-cover='lyra-rose'] {
		background-color: var(--gallery-on-sun);
	}

	.sun {
		fill: var(--gallery-sun);
	}

	.one {
		fill: var(--gallery-sticker);
	}

	.two {
		fill: var(--gallery-sticker-2);
	}

	.three {
		fill: var(--gallery-sticker-3);
	}

	.ink {
		fill: var(--gallery-on-sun);
	}

	.paper {
		fill: var(--gallery-tape);
	}

	.light {
		stroke: var(--gallery-sun);
	}
</style>
