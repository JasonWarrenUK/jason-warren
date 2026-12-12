/**
 * Build-time syntax highlighting via Shiki.
 *
 * Runs only during prerender — this module never ships to the browser.
 * The highlighter is created once per build process and reused across
 * all calls (singleton promise). The theme is Shiki's css-variables theme:
 * every token is coloured by a --code-* custom property, which tokens.css
 * defines from the site's palette for both colour schemes, so the code
 * follows the corridor's theme switch and the contrast test covers it.
 */
import { createCssVariablesTheme, createHighlighterCore, type HighlighterCore } from 'shiki/core';
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript';

/** Languages bundled into this highlighter. Extend the union and the langs array together. */
export type CodeLang = 'typescript' | 'json';

/** Token colours come from --code-* properties (tokens.css), never from Shiki. */
const siteCodeTheme = createCssVariablesTheme({
	name: 'site-code',
	variablePrefix: '--code-',
	fontStyle: true
});

let highlighterPromise: Promise<HighlighterCore> | null = null;

function getHighlighter(): Promise<HighlighterCore> {
	highlighterPromise ??= createHighlighterCore({
		themes: [siteCodeTheme],
		langs: [import('@shikijs/langs/typescript'), import('@shikijs/langs/json')],
		// JavaScript regex engine: no WASM binary, synchronous engine creation,
		// fully supports TypeScript and JSON grammars.
		engine: createJavaScriptRegexEngine()
	});
	return highlighterPromise;
}

/**
 * Highlight a code snippet to a static HTML string.
 *
 * Every token span's colour is a var(--code-token-*) reference; tokens.css
 * resolves those with light-dark(), so one HTML string serves both themes.
 *
 * Safe to call with {@html} in +page.svelte: all input is build-time
 * hardcoded literals, never user data.
 */
export async function highlight(code: string, lang: CodeLang): Promise<string> {
	const highlighter = await getHighlighter();
	return highlighter.codeToHtml(code, {
		lang,
		theme: 'site-code'
	});
}
