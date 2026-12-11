/** One link at the foot of an open gallery card (see CardActions.svelte). */
export interface CardAction {
	href: string;
	label: string;
	/** The thing the link is about, for the accessible name ("Play: Grue"). */
	subject: string;
	external: boolean;
}
