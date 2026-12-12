# Prose editor

The [Site prose editor](https://claude.ai/artifact/EHpFPRSqLZYVKU2WQSiJg1) is a private claude.ai artefact for rewriting the hand-written copy on all three sites in place. Edits save to the artefact's own database as you type; **Submit edits** gathers them into a batch that Claude turns into one pull request per repo.

## What it covers

| Repo         | Read from                                                                                             | Left out                                                                                                                                                                                                               |
| ------------ | ----------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| jason-warren | `src/routes`, `src/lib` (components, nav, entry doors), `experiments.json`, `toybox.json`, `games.ts` | Drift's territory: `sources.json`, `overrides.json`, `excluded.json`, `in-progress.json`, `source-topology.json`, `projects/*.ts`, `tech-overlays.ts`, `tech-relationships.ts`, `themes.ts`. Edit those through drift. |
| explainers   | `src`                                                                                                 | Navigation, theme tokens, tag-filter and hash-state plumbing                                                                                                                                                           |
| goblin-mode  | `site/src`                                                                                            | Paths, theme choice, line breaks and generated facts (counts come from the repo at build time)                                                                                                                         |

Text that the page builds at run time (counts, dates, "Next in …" labels) has no single source string, so it is not listed; its fixed parts are.

## Pieces

- `scripts/prose-lib.ts`: finds prose in Svelte markup and attributes, TS/JS string literals and JSON values, and writes edits back. Each entry records its exact source span plus the 24 characters either side; an edit lands only where all three still match, so a file that has moved on is reported, never guessed at.
- `scripts/prose-extract.ts` (`bun run prose:extract --out inventory.json`): builds the list the artefact shows. Expects `../explainers` and `../goblin-mode` beside this repo, or `PROSE_REPOS_ROOT`.
- `scripts/prose-apply.ts` (`bun run prose:apply batch.json [--dry-run]`): applies a batch across the three repos and runs Prettier where the repo uses it. Exit code 2 means something was skipped.

## Applying a batch (for Claude)

1. Read the batch: `db_query` on artefact `6b9fd20f-0725-48b9-b458-862821cb6752`, collection `edits`, where `batch == <id>`; the batch's own note is `batches/<id>`.
2. Save the records as a JSON array and run `bun run prose:apply batch.json --dry-run`, then without `--dry-run`, with all three repos on a fresh branch from `main`.
3. Run each touched repo's checks (here: `bun run lint`, `bun run check`, `bun run test`), then open one PR per repo. Quote each edit's `note` in the PR, and list anything skipped and why.
4. Write back: set each applied edit's `state` to `applied`, and the batch's `state` (`applied` or `partly applied`), `prs` (`[{repo, url}]`) and `report` (one line naming anything skipped).
5. Once the PRs merge, regenerate the inventory and republish it as the artefact's `inventory.json`, so the editor shows the new text.

Markup entries are edited as source: inline tags and `{expressions}` stay in the text. The editor warns when an edit drops or adds one, and so does `prose:apply`.
