<!-- doc-changelog: generated 2026-08-26. Delete this line once you hand-edit this file. -->

# Changelog

All notable changes to this project are documented here. Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

## [9.0.0] - 2026-12-17

### Breaking

- The portfolio now lives under `/portfolio`: `/projects` becomes `/portfolio/projects`, and the same goes for the map, timeline, toolkit, about, hire and drift-engine pages. Old URLs redirect permanently with a 308, query string intact, so shared filter links still filter.

### Added

- `/` is now an entry page with three doors (Portfolio, Gallery and Goblin Mode), each with a line saying who it is for.
- A hub bar and one theme control run across every hub, including the proxied Goblin Mode and explainers pages and their not-found pages. Every hub shares one sticker favicon.
- Goblin Mode is served at `/goblin-mode` and the explainers at `/gallery/explainers`, both under this domain while keeping their own repos and builds.
- The Gallery hub at `/gallery`, with a picture and a count on every room card:
  - **Toybox**: the nightly toys, with title screens, genre and theme filters kept in `?tags=` and Certified Banger and Proper Stinker stickers that sort and filter.
  - **Games**: three dated sections, among them Released and Ongoing, a Play button and strapline on each card, a separate player-count filter and linked shared-world notes.
  - **Experiments**: sixteen experiments from five GitHub accounts, with straplines, collaborators, deployment links, in-use screenshots and a date order you can reverse.
  - **Explainers**: dressed as the explainers site itself.
- Gallery cards collapse to a summary and open to take the whole row. Their prose supports links and ~~struck-through~~ words, and the tag filters fold away behind a disclosure, with live counts and a way out of zero results.
- The front page and the gallery each get their own look, and every entry card is dressed in its destination's colours.
- `bun run prose:extract`, `prose:build` and `prose:apply` build a local editor for the site's copy, with the repos' copy rules shown as warnings. Approved copy stays hidden until it changes.
- `drift register <path|name>` adds a newly cloned repo to the portfolio from the command line or the `drift` menu, as a project or as a companion of one. The next `drift sync` admits it to the site.

### Fixed

- Muted text and code colours now meet WCAG AA contrast.
- The theme control applies a stored theme correctly, ignores a stored value that is neither light nor dark and stays available on pages with a fixed look.
- A tapped filter chip no longer keeps its hover fill on touch screens.
- Project kinds on the map show their proper labels, and each collapsed project card links to its case study.
- A solo project overlay no longer keeps the inferred team label.
- Corrected copy across the experiments, games and project write-ups, including credits and contribution notes.
- `drift register` treats two spellings of one checkout (a different case or a symlink) as the same repo, and refuses to use another project's companion as a parent or to change a repo's role on re-register.
- `drift sync` no longer writes `null` fingerprint fields for a repo with nothing saved, which had failed schema validation.

## [8.4.2] - 2026-09-29

### Changed

- The `/drift-engine` page now uses the ADR-001 names for the split: Drift Engine and Drift Framework replace "core engine" and "integration layer". It also states what copying the Engine into another repo gets you today, and what has to land before a published package.

## [8.4.1] - 2026-09-25

### Fixed

- `/hire` is now listed in the sitemap. It was prerendered and indexable but missing from the hand-maintained static path list.
- Open Graph images now declare their width, height and type, so link previews render at the correct size instead of guessing.
- An overridden Open Graph image no longer claims the default card's dimensions when its own differ.

## [8.4.0] - 2026-09-24

### Added

- Retired technologies keep their lineage instead of disappearing from the adoption timeline. A tech overlay can now declare `lastUsed`, and the timeline and adoption modal render a retirement date for anything that's left the codebase.
- New `drift tech set --last-used` flag authors a retirement date directly on a tech overlay.

### Fixed

- A retired technology's timeline rail now ends at its actual retirement date instead of running through to the present.
- Kind resolution for synced-only tech now prefers the carried kind over the taxonomy tiebreak, and a technology that retired with no overlay of its own is anchored correctly.
- `drift` now refuses a tech-set edit that would break an overlay's date invariants, rather than writing an inconsistent record.

## [8.3.0] - 2026-09-23

### Added

- `drift new`: reports newly-discovered repos under `scanRoot` without running the full drift/conflict report. Writes nothing, and shares its scan with `drift report`'s own "new repos" section, so the two can never disagree.
- Adoption history now survives a major tech migration instead of being erased. When a detected technology leaves detection (a Svelte 4 to 5 upgrade, for example), `drift sync` keeps its original `detectedTechFirstSeen` date and adds a `detectedTechLastSeen` date recording when it retired, rather than dropping all record it was ever used.

### Changed

- `drift enrich` fetches GitHub repo metadata concurrently instead of one repo at a time, cutting wall-clock time on a large tracked set. Pool size is configurable via `drift.config.ts`'s new `enrichConcurrency` (default 4).

### Fixed

- `drift.config.ts` values for `scanDepth` and `enrichConcurrency` are now validated: an unparseable, zero, negative or non-finite value falls back to the built-in default instead of silently breaking the repo scan or the enrich pool.

## [8.2.1] - 2026-09-22

### Added

- Drift consumer documentation suite under `docs/drift/`: what Drift touches in a host repo and what it leaves alone, a CLI reference with the config resolution order, the data contracts it reads and writes, framework integration and a build guide. The root README is recentred on Drift adopters as the suite's entry point.

### Changed

- Project data refreshed from a full `drift sync`: code-arcana now reports Svelte 5, and commit, line and activity metrics across every tracked repo reflect current history.

## [8.2.0] - 2026-09-17

### Added

- New `drift enrich` verb: opt-in, `gh`-backed enrichment that fetches GitHub's own archived flag and homepage URL for every tracked repo and writes them into a new `enriched` section of `sources.json`. Requires the GitHub CLI, authenticated. `drift sync` never reads or writes this section and stays fully offline; `enrich` is the engine's only network-touching verb, and it never runs automatically.

## [8.1.0] - 2026-09-17

### Added

- Project data now carries three intra-span activity metrics (`spanMonthsActive`, `spanMonthsAll`, `spanGapMaxDays`), showing how work was distributed across a project's lifetime rather than just its start and end. Data-layer only for now: no visual reads them yet, and a manual override on any of the three is validated the same way as the existing synced fields.

## [8.0.0] - 2026-09-15

### Breaking

- The built-in default bot pattern no longer matches `noreply@anthropic.com`; it now only matches generic CI bots (`[bot]`, `github-actions`). A config that omits `botPattern` will count AI-agent commits as human unless the pattern is set explicitly.

### Fixed

- `drift init` now scaffolds `author.botPattern` in the generated config, with a comment showing how to add AI-agent identities, instead of silently inheriting the hidden default.

## [7.2.1] - 2026-08-27

### Fixed

- The project detail page's metrics panel now labels `linesAny` "Lines of code" instead of "Source files", which was measuring lines, not files.
- The `/drift-engine` page's metric-precedence diagram now shows the correct three tiers (override, synced, provisional), matching the prose beside it; the fourth "authored" tier it drew doesn't exist for metrics.

## [7.2.0] - 2026-08-26

### Added

- The by-stack map view now lists a project's tags for the active connection categories, both on hover and in the selection modal, so isolating (say) runtime and framework on a node shows exactly its runtime and framework tags.

### Fixed

- Graph edges are no longer dropped in a way that fragments the map into disconnected islands. The per-node edge cap now bridges back any cluster it would otherwise sever, so shared-tech, theme, and technology-landscape views stay one connected graph instead of splitting into isolated groups.

[Unreleased]: https://github.com/JasonWarrenUK/jason-warren/compare/v9.0.0...HEAD
[9.0.0]: https://github.com/JasonWarrenUK/jason-warren/compare/v8.4.2...v9.0.0
[8.4.2]: https://github.com/JasonWarrenUK/jason-warren/compare/v8.4.1...v8.4.2
[8.4.1]: https://github.com/JasonWarrenUK/jason-warren/compare/v8.4.0...v8.4.1
[8.4.0]: https://github.com/JasonWarrenUK/jason-warren/compare/v8.3.0...v8.4.0
[8.3.0]: https://github.com/JasonWarrenUK/jason-warren/compare/v8.2.1...v8.3.0
[8.2.1]: https://github.com/JasonWarrenUK/jason-warren/compare/v8.2.0...v8.2.1
[8.2.0]: https://github.com/JasonWarrenUK/jason-warren/compare/v8.1.0...v8.2.0
[8.1.0]: https://github.com/JasonWarrenUK/jason-warren/compare/v8.0.0...v8.1.0
[8.0.0]: https://github.com/JasonWarrenUK/jason-warren/compare/v7.2.1...v8.0.0
[7.2.1]: https://github.com/JasonWarrenUK/jason-warren/compare/v7.2.0...v7.2.1
[7.2.0]: https://github.com/JasonWarrenUK/jason-warren/compare/v7.1.0...v7.2.0
