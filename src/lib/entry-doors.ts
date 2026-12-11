/**
 * A few words under each door on the entry page at /, so a visitor can tell
 * what is behind a door without guessing that games live in "Gallery".
 *
 * Three to five words each: Jason took longer lines off these doors on
 * purpose (11 Dec 2026), then asked for these short ones. Keyed by the hub's
 * path in $lib/nav, so a door with no line here simply shows none.
 */
export const doorLines: Record<string, string> = {
	'/portfolio': 'Projects and how they work',
	'/gallery': 'Games, toys and explainers',
	'/goblin-mode/': 'Plugins for Claude Code'
};
