<script lang="ts">
	import type { Snippet } from 'svelte';
	// The sticker shop's one face, display and body alike (see aesthetics.css).
	import '@fontsource-variable/bricolage-grotesque/opsz.css';

	let { children }: { children: Snippet } = $props();
</script>

<!-- Opts every gallery page into the sticker-shop look; aesthetics.css
     re-points the site's tokens while this is on the page. -->
<div class="gallery" data-aesthetic="gallery">
	{@render children()}
</div>
