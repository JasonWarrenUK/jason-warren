/**
 * What the subsites still owe the corridor. The bar itself has one copy (the
 * proxy injects it), but each subsite has a few lines that must agree with
 * $lib/corridor/theme.ts: the shared key, and the opt-out and step-aside
 * hooks. scripts/check-corridor-contract.ts reads each file from the
 * subsite's main daily, so a rename over there fails here.
 */

import { THEME_KEY } from './theme.js';

export interface ContractClause {
	repo: string;
	path: string;
	/** What the clause guarantees, for the failure message. */
	promise: string;
	pattern: RegExp;
}

const key = THEME_KEY.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const corridorContract: ContractClause[] = [
	{
		repo: 'JasonWarrenUK/goblin-mode',
		path: 'site/src/lib/theme-choice.ts',
		promise: `Goblin Mode's toggle stores the choice under '${THEME_KEY}'`,
		pattern: new RegExp(`THEME_KEY\\s*=\\s*['"]${key}['"]`)
	},
	{
		repo: 'JasonWarrenUK/goblin-mode',
		path: 'site/src/app.html',
		promise: `Goblin Mode's pre-paint script reads '${THEME_KEY}'`,
		pattern: new RegExp(`getItem\\(\\s*['"]${key}['"]\\s*\\)`)
	},
	{
		repo: 'JasonWarrenUK/goblin-mode',
		path: 'site/src/lib/styles/global.css',
		promise: 'Goblin Mode hides its own toggle, back link and skip link under the bar',
		pattern: /body:has\(>\s*\.corridor\)\s*\[data-standalone-only\]/
	},
	{
		repo: 'JasonWarrenUK/explainers',
		path: 'src/lib/theme/tokens.ts',
		promise: 'the explainers hub pages go dark on data-theme="dark"',
		pattern: /\[data-theme="dark"\]/
	},
	{
		repo: 'JasonWarrenUK/explainers',
		path: 'src/routes/explainer/[id]/+layout.svelte',
		promise: 'each explainer page opts out of the shared theme',
		pattern: /name="corridor-theme"\s+content="off"/
	},
	{
		repo: 'JasonWarrenUK/explainers',
		path: 'src/routes/explainer/[id]/+layout.svelte',
		promise: `leaving an explainer restores the choice stored under '${THEME_KEY}'`,
		pattern: new RegExp(`getItem\\(\\s*['"]${key}['"]\\s*\\)`)
	}
];

/** The clauses a file's text breaks; empty when it keeps them all. */
export function brokenClauses(clauses: ContractClause[], text: string | null): ContractClause[] {
	if (text === null) return clauses;
	return clauses.filter((clause) => !clause.pattern.test(text));
}
