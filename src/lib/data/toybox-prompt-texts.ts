// Kept out of toybox.ts because import.meta.glob only exists under Vite, and
// `bun run toybox:add` imports toybox.ts under plain Bun.

// Lazy, so a prompt's text is only downloaded when somebody asks to read it.
const promptTexts = import.meta.glob<string>('./toybox-prompts/v*.md', {
	query: '?raw',
	import: 'default'
});

/** Fetches a version's full text, or undefined where none was kept. */
export function promptTextLoader(version: number): (() => Promise<string>) | undefined {
	return promptTexts[`./toybox-prompts/v${version}.md`];
}
