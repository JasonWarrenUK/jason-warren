# Prose editor

The [Site prose editor](https://claude.ai/artifact/EHpFPRSqLZYVKU2WQSiJg1) is a private claude.ai artefact for rewriting the hand-written copy on all three sites in place. Edits save to the artefact's own database as you type; **Submit edits** gathers them into a batch that Claude turns into one pull request per repo.

## What it covers

| Repo         | Read from                                                                                                                                                                                                                          | Left out                                                                                                                                                                                                                   |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| jason-warren | `src/routes`, `src/lib` (components, nav, entry doors), `experiments.json`, `toybox.json`, `games.ts`, and the authored project write-ups drift splices around: `projects/*.ts`, `themes.ts`, `tech-relationships.ts` (notes only) | Drift's engine data: `sources.json`, `overrides.json`, `excluded.json`, `in-progress.json`, `source-topology.json`, `tech-overlays.ts`. Tags, team lists and relationship endpoints are identifiers, so they stay out too. |
| explainers   | `src`                                                                                                                                                                                                                              | Navigation, theme tokens, tag-filter and hash-state plumbing                                                                                                                                                               |
| goblin-mode  | `site/src`                                                                                                                                                                                                                         | Paths, theme choice, line breaks and generated facts (counts come from the repo at build time)                                                                                                                             |

Drift edits overlays through the TypeScript AST, splicing one property at a time, so a reworded string in `projects/*.ts` survives the next `drift` run untouched.

Text that the page builds at run time (counts, dates, "Next in …" labels) has no single source string, so it is not listed; its fixed parts are.

## Approving copy

**Approve** on a card says the text is fine as it stands. Approved cards drop out of the list, so what is left is what still needs reading: the header counts it (`4,812 of 4,961 left to review`), the site tabs and page list count it per site and page, and a page with nothing left shows a tick. **Show approved** brings them back, with **Unapprove** on each. A card with an unsent edit has no Approve button, since the approval is for the text on the site, not the draft.

An approval holds while the text does. Entry ids hash the text, so when a sentence changes on the site, its entry comes back unapproved. Where the editor can tell which spot it was (same file and context, one neighbouring anchor unchanged), the card says **Changed since you approved it** with a diff from the approved wording. Approving it again clears the old record.

Approvals live in the artefact's `approvals` collection, one document per entry (`approvals/<base64url(entryId)>`: entry id, repo, file, area, context, the two anchors, the approved `text` and `approvedAt`), apart from `edits` and `batches`. Without the database they stay in the browser, like drafts. Nothing in the repo reads them: applying a batch and the nightly refresh leave them alone, and an approval whose text has gone simply stops matching.

## Warnings as you type

Each entry carries the copy rules its repo's tests enforce, so the editor says so before a batch goes anywhere near a PR:

- **Would fail `<test>`**: the named test fails on this text. The header counts these, the submit dialog lists them with a **Fix it** jump, and you can still **Submit anyway**.
- **Careful**: an edit drops or adds markup or a `{placeholder}`.
- **House style**: no test catches it, but it breaks a rule of the house (em-dashes), or empties a field.

Rules that compare two fields (a blurb shorter than its tagline, a card mentioning another card without linking it) re-check both cards whenever either changes.

| Where                                             | Mirrors                     | Rules                                                                                                                   |
| ------------------------------------------------- | --------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `projects/*.ts`                                   | `src/lib/data/data.test.ts` | blurb shorter than tagline and description, not equal to tagline; description 25+ words, no `[Placeholder]`; no em-dash |
| `experiments.json`                                | `experiments.test.ts`       | length limits from the schema, strapline differs from title with no full stop, valid prose links, named cards linked    |
| `toybox.json`                                     | `toybox.test.ts`            | summary at most 280 characters, required fields non-empty                                                               |
| `games.ts`                                        | `games.test.ts`             | strapline at most 80 characters, pitch and alt text non-empty                                                           |
| goblin-mode mod files, metadata and tutorial copy | goblin-mode content tests   | only `{placeholders}` the build fills; no retired mod names; stage files and expected output flagged as style only      |

The rules live in `scripts/prose-rules.ts` (evaluation, shared with the page) and `scripts/prose-rule-map.ts` (which entry gets which rule, with limits read from the schemas). `scripts/prose-rules.test.ts` checks each rule and proves that today's jason-warren copy raises no would-fail warning, so a rule that drifts from its test shows up in CI.

**Not checked:** how the words fit the layout (wrapping, overflow), `drift audit`'s advisory copy checks, explainers (it has no copy tests, so only house style applies), and whether a file has moved on since the inventory was built; `prose:apply` reports that one at apply time.

## Pieces

- `scripts/prose-lib.ts`: finds prose in Svelte markup and attributes, TS/JS string literals and JSON values, and writes edits back. Each entry records its exact source span plus the 24 characters either side; an edit lands only where all three still match, so a file that has moved on is reported, never guessed at.
- `scripts/prose-extract.ts` (`bun run prose:extract --out inventory.json`): builds the list the artefact shows. Expects `../explainers` and `../goblin-mode` beside this repo, or `PROSE_REPOS_ROOT`.
- `scripts/prose-build.ts` (`bun run prose:build [--out .prose-editor]`): writes the artefact's `index.html` (the page in `scripts/prose-editor/page.html` with the rules compiled in) and a fresh `inventory.json`. Publish both files to the artefact. With `--against <dir> [--edits edits.json]` it also compares the build with the live files saved in `<dir>` and writes `report.json`: whether anything changed (timestamps and commit hashes don't count) and which unapplied edits no longer match an entry.
- `scripts/prose-apply.ts` (`bun run prose:apply batch.json [--dry-run]`): applies a batch across the three repos and runs Prettier where the repo uses it. Exit code 2 means something was skipped.

## Keeping it current

The scheduled task **Prose editor refresh** runs nightly at 05:27 London, after Toybox to site, so the night's new toy is in. It checks out `main` of all three repos, saves the artefact's live `index.html` and `inventory.json` and its `edits` collection, runs `bun run prose:build --against`, and republishes both files only when `report.json` says `changed`. A night with nothing new ends quietly.

Entry ids are the repo, the file and a hash of the entry's context and text, so a saved draft or approval stays attached however much the file around it moves. It comes loose only when its own text changes in the source; the editor then shows a banner, and the nightly run reports each such edit by its original text instead of dropping it. Ids made before 15 Dec were source offsets and are all different.

## Applying a batch (for Claude)

1. Read the batch: `db_query` on artefact `6b9fd20f-0725-48b9-b458-862821cb6752`, collection `edits`, where `batch == <id>`; the batch's own note is `batches/<id>`.
2. Save the records as a JSON array and run `bun run prose:apply batch.json --dry-run`, then without `--dry-run`, with all three repos on a fresh branch from `main`.
3. Run each touched repo's checks (here: `bun run lint`, `bun run check`, `bun run test`), then open one PR per repo. Quote each edit's `note` in the PR, and list anything skipped and why.
4. Write back: set each applied edit's `state` to `applied`, and the batch's `state` (`applied` or `partly applied`), `prs` (`[{repo, url}]`) and `report` (one line naming anything skipped).
5. Once the PRs merge, the nightly refresh picks the new text up. To see it sooner, run `bun run prose:build` and republish both files to the artefact.

Markup entries are edited as source: inline tags and `{expressions}` stay in the text. The editor warns when an edit drops or adds one, and so does `prose:apply`.
