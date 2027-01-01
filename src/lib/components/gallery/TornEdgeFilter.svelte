<script lang="ts">
	/**
	 * The ragged edge a tattered GalleryCard wears, as an SVG filter that
	 * card-wear.css points at by id. Once per page, however many cards use it.
	 * A card on a page without it shows no torn edge at all, so a page that
	 * passes `wear` needs one of these.
	 */
</script>

<svg aria-hidden="true" focusable="false" width="0" height="0">
	<filter id="torn-edge" x="-5%" y="-5%" width="110%" height="110%">
		<feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="3" seed="7" />
		<feDisplacementMap in="SourceGraphic" scale="11" xChannelSelector="R" yChannelSelector="G" />
	</filter>
</svg>

<style>
	svg {
		position: absolute;
	}
</style>
