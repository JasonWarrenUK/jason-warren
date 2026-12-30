/** One link at the foot of an open gallery card (see CardActions.svelte). */
export interface CardAction {
	href: string;
	label: string;
	/** What the button says on a phone's compact row, where the full label would cover the words. */
	shortLabel?: string;
	/** The thing the link is about, for the accessible name ("Play: Grue"). */
	subject: string;
	external: boolean;
}
