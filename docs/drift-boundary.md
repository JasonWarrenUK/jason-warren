# Drift Boundary Document

> Defines the contract between the three artefacts ADR-001 names: **Drift Engine**
> (`scripts/`), **Drift Framework** (`src/lib/data/`) and **Portfolio** (`src/routes/`,
> `src/lib/components/`, the content files). This document is the source of truth for
> which artefact owns what. See
> [ADR-001](./adr/0001-extraction-shape.md) for the decision and
> [`docs/drift/01-entanglement.md`](./drift/01-entanglement.md) for the coupling ledger
> this table feeds.

---

## The three artefacts

### Drift Engine

`scripts/check-drift.js` and siblings: a portable CLI tool that fingerprints git repos,
manages the drift manifest and provides an interactive reporting surface.

The Engine:

- is a plain Node/Bun script with no framework dependency
- reads and writes the data files under `config.paths` (`sources.json`, `overrides.json`,
  `excluded.json`, `in-progress.json`, `.drift-cache.json`), plus the hand-authored
  `source-topology.json`
- emits a structured JSON fingerprint per repo (the `SyncedSource` shape)
- owns the overlay contract (ADR-001): the field names, enums and file shapes the nine
  overlay verbs read and write, today still declared in `src/lib/data/types.ts` pending
  10EX.7 and 10EX.8
- knows nothing about how those fingerprints are rendered on screen

### Drift Framework

`src/lib/data/` mechanism files: the build-time registry that turns raw fingerprints and
the Engine's overlay contract into fully-typed `Project` objects a Svelte app can render.

The Framework:

- is Vite/SvelteKit build-time code
- consumes the Engine's data files as static JSON imports and imports the overlay
  contract's types from the Engine
- owns `defaults.ts`, `index.ts`, the merge pipeline and the presentation-policy tables
  layered on Engine types (`SURFACE_KINDS`, `theme-queries.ts`)
- knows the full `Project` shape, contribution logic and scoring

### Portfolio

`src/routes/`, `src/lib/components/` and the content files (`projects/*.ts`,
`tech-overlays.ts`, `tech-relationships.ts`, `themes.ts`): one site built on the
Framework, filled with Jason's own editorial content in the Engine's overlay shape.

Dependency runs one way: Portfolio depends on the Framework, the Framework depends on
the Engine. The Engine is usable without the Framework. The Framework has no purpose
without the Engine.

---

## Ownership table

| Concern                                                                                                                                                | Owner                                  | Notes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fingerprinting (commits, churn, language detection)                                                                                                    | Engine                                 | Core reason the Engine exists                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| New-repo discovery (scan `scanRoot` for untracked git repos)                                                                                           | Engine                                 | **5DR.30**: `scanForNewRepos`, hoisted out of `computeDrift`'s own scan so `drift new` can call it directly without paying for a full fingerprint pass over every already-tracked repo. `drift report`'s "new repos" section and `drift new` share this one walk. Read-only: writes nothing.                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `sources.json`, reading                                                                                                                                | Both                                   | Engine reads for drift state; Framework reads for registry                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `sources.json`, writing (`sources` section)                                                                                                            | Engine only                            | `drift sync` is the sanctioned writer of this section only                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `sources.json`, writing (`enriched` section)                                                                                                           | Engine only                            | **5DR.22**: `drift enrich` is the sanctioned writer of this section only; `drift sync` never reads or writes it. Opt-in, `gh`-backed: the Engine's one network-touching verb (see "Offline by default" below).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `overrides.json`, reading                                                                                                                              | Both                                   | Engine reads for conflict detection; Framework for metric precedence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `overrides.json`, writing                                                                                                                              | Engine only                            | `drift keep` / `drift keep-all` only                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `excluded.json`, reading                                                                                                                               | Both                                   | Engine filters scan; Framework filters registry                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `excluded.json`, writing                                                                                                                               | Engine only                            | `drift hide` only                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `.drift-cache.json`                                                                                                                                    | Engine only                            | Never read by the Svelte build                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Tag taxonomy (`tag-taxonomy.js`)                                                                                                                       | Engine (`scripts/tag-taxonomy.js`)     | **Resolved (5DR.4)**: taxonomy moved to the Engine; the Framework imports the four `*_TAGS` maps from `scripts/tag-taxonomy.js`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Output schema (`sources.schema.json`)                                                                                                                  | Engine (`scripts/sources.schema.json`) | **Resolved (5DR.5)**: schema lives in the Engine; validated at write time; `FINGERPRINT_FIELDS` derived from it.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Data-file contracts: `SyncedSource`, `EnrichedSource`, `TrackedField`, `InProgressEntry`                                                               | Engine (ADR-001)                       | Already Engine contracts, hand-mirrored in `src/lib/data/types.ts`: the first two from `scripts/sources.schema.json`, the last two from `src/lib/data/in-progress.schema.json`. 10EX.8 removes them from `types.ts` and moves `sources.schema.test.ts` and `in-progress.schema.test.ts` into the Engine's suite.                                                                                                                                                                                                                                                                                                                                                                                                            |
| Overlay contract: `AuthoredProject`, `AuthoredContribution`, `Collaboration`, `ProjectKind`, `ProjectTrack`, `RelationshipKind`, `ProjectRelationship` | Engine (ADR-001)                       | The Engine writes and validates these, so it owns the type. Still declared in `src/lib/data/types.ts` today: 10EX.7 moves them to `scripts/overlay.schema.json` and a mirrored `.d.ts`; 10EX.8 removes them from `types.ts`. This row states intended ownership, not current file location.                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `Project` and its derived types: `ProjectMetrics`, `SyncedMetricKey`, `ProjectRole`, `ProjectProgress`                                                 | Framework                              | Only exist after the merge; stays in `src/lib/data/types.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `projects/*.ts` authored overlays, shape                                                                                                               | Engine (ADR-001)                       | The field names and structure are Engine-defined; `drift author` scaffolds the file, and `drift flag`, `drift tag` and `drift relate project` splice it                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `projects/*.ts` authored overlays, content                                                                                                             | Portfolio                              | **Resolved (5DR.6)**: the Engine no longer reads overlay content as source text. Filename-only `readdirSync` in `buildCoverageStats` is still allowed (lists names, never opens files). `drift author` and `drift flag` (5DR.15/5DR.16, the latter renamed from `drift pin` in 5DR.17) create and modify overlay files: creating and flag-setting is distinct from content-parsing. `drift audit` and `drift authored` read overlay content via dynamic `import()` of the typed export value; under ADR-001 this is the Engine reading its own output contract, not a crossing into Portfolio content.                                                                                                                      |
| `curatedLanguages(slug)` / `curatedStatus(slug)`                                                                                                       | ~~Engine~~ retired                     | **Resolved (5DR.6)**: both functions deleted. Advisory hints (`ungated`, `statusHint`) removed from the report. The correctness gate (curated tags ⊆ detected) remains as a CI test in `data.test.ts`; completeness belongs in `drift audit` (5DR.11).                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `defaultProjectFromManifest` / `mergeAuthored`                                                                                                         | Framework                              | Pure build-time builders                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `withSyncedMetrics`                                                                                                                                    | Framework                              | Applies override > synced > provisional precedence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Config (paths, scan root, author identity, brand colours)                                                                                              | Engine (`scripts/drift-config.js`)     | **Resolved (5DR.3)**: `drift.config.ts` per-machine config; built-in defaults reproduce previous behaviour                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `repoNames` exclusion list                                                                                                                             | Engine (`config.excludedRepoNames`)    | **Resolved (5DR.3)**: moved to `drift.config.ts`, paired with `scanRoot`; `excluded.json` now holds only `slugs`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Project scoring / hero selection                                                                                                                       | Framework                              | `scoring.ts`; the Engine never touches this                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Graph / relationship edges                                                                                                                             | Framework                              | `graph.ts`, `threads.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Tech identity types: `TechTag`, `TagKind`, `TechSurface`, `TechOverlay`, `LineageKind`, `TechRelationship`                                             | Engine (ADR-001)                       | Same rule as the overlay contract above. Still in `src/lib/data/types.ts` pending 10EX.7/10EX.8                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `tech-overlays.ts` / `tech-relationships.ts`, content                                                                                                  | Portfolio                              | `techOverlays` and `techRelationships` arrays are Jason's editorial content, in the Engine's shape                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Themes: `Theme` shape                                                                                                                                  | Engine (ADR-001)                       | Same rule again; still declared at `src/lib/data/themes.ts:16` pending 10EX.7/10EX.8                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Themes: `ThemeWithProjects`, `theme-queries.ts`                                                                                                        | Framework                              | Only exists after the merge, joining themes against `Project[]`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Themes: content (the `themes` array in `themes.ts`)                                                                                                    | Portfolio                              | Jason's territory groupings, in the Engine's `Theme` shape                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Authorship signals (bot exclusion, author headcount)                                                                                                   | Engine                                 | **5DR.21**: `commitsHuman`, `authorsDistinct`, `authorsDistinctHuman`, `commitMeRoot`. Measurement, so the Engine owns it; non-human authors are matched by `config.author.botPattern`. `authorsDistinctHuman` collapses every AUTHOR_PATTERN identity to one, so it counts people rather than addresses. **Requires a PCRE-enabled git:** excluding an author needs a negative lookahead (`--perl-regexp`), because `--invert-grep` inverts the message match, not `--author`. Without PCRE those two queries fail, the counts return null and the guards omit `commitsHuman` and `authorsDistinctHuman`; `inferContribution` then divides by the raw `commitsAny`, degrading to pre-5DR.21 behaviour rather than failing. |
| Role inference (solo / lead / collaborator)                                                                                                            | Framework                              | **5DR.21**: `inferContribution` in `defaults.ts`. Editorial judgement, not measurement: the Engine supplies the signals and never stores a role. An authored `contribution.role` still wins outright via `mergeContribution`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Intra-span activity shape                                                                                                                              | Engine                                 | **5DR.20**: `spanMonthsActive`, `spanMonthsAll`, `spanGapMaxDays`, `commitMeLast`. Author-scoped, matching `commitAnyRoot`: measures whether Jason was sustained or bursty, not whether the repo had a pulse. On a team repo the two diverge sharply. **5DR.25** surfaced the three span fields to `Project.metrics` via `SyncedMetricKey`, as raw counts for visualisation consumers (the timeline, future graphs), not reduced to a displayed percentage, since active/total is confounded by project age.                                                                                                                                                                                                                |
| Tech surface scope (which kinds each surface renders)                                                                                                  | Framework                              | **4QU.8**: `SURFACE_KINDS` in `tech-overlays.ts`, the single policy table both the map and the toolkit read, layered on the Engine's `TechSurface` type. The Engine owns tech identity; which of those labels a given surface shows is a presentation decision.                                                                                                                                                                                                                                                                                                                                                                                                                                                             |

---

## Data flow

```
primary and companion git repos on disk
      │
      │  source-topology.json (hand-authored companion groupings)
      ▼
  [Engine]
  check-drift.js
  - fingerprint every repo
  - write sources.json (via drift sync)
  - write overrides.json (via drift keep / keep-all)
  - write excluded.json (via drift hide)
  - write in-progress.json (via drift promote)
  - write .drift-cache.json (HEAD-sha cache; engine-only)
      │
      │  sources.json ─────────────────────────┐
      │  overrides.json ───────────────────────┤
      │  excluded.json ────────────────────────┤
      │  in-progress.json ─────────────────────┤
      ▼                                        ▼
  [Engine reads for drift report]     [Framework reads at build time]
                                       index.ts / defaults.ts
                                       + projects/*.ts authored overlays
                                              │
                                              ▼
                                    mergeAuthored → withSyncedMetrics
                                    (override > synced > provisional)
                                              │
                                              ▼
                                         Project[]
                                       (fully typed, merged)
                                              │
                                              ▼
                                     Portfolio components
```

For the per-metric precedence chain inside `withSyncedMetrics` (not the layer-level
flow above), see `docs/drift-engine-reference.md`.

---

## The Engine's public output contract

The Engine writes `SyncedSource` records (one per slug) into `sources.json`. The
Framework depends on this and, per ADR-001, on the Engine's overlay contract too: the
field names, enums and file shapes the nine overlay verbs read and write.

Repository relationships are declared in the tracked `source-topology.json` file. Local
absolute paths only resolve the source IDs from that topology. Metrics, dates, contribution
inference, `commitHead`, and `urlRepo` come from the primary repository. Languages, runtimes,
frameworks, and databases are merged as an ordered union across the primary and every
companion. `urlsRepoCompanion` preserves topology order for portfolio links. Cache entries
include every source HEAD, so a companion-only commit invalidates the project fingerprint.

**Canonical contract:** `scripts/sources.schema.json` (`$defs/SyncedSource`), a JSON Schema
draft-07 definition with `additionalProperties: false`. The Engine validates every assembled
`SyncedSource` record against this schema before writing `sources.json`. A contract violation
causes `drift sync` to throw and write nothing (fail-closed).

The shape (for illustration — the schema is authoritative):

```typescript
interface SyncedSource {
	commitHead?: string;
	measuredRef?: string; // metadata; excluded from drift comparison
	// commit grid
	commitsAny?: number;
	commitsAnyRecent?: number;
	commitsMe?: number;
	commitsMeRecent?: number;
	// inference-only inputs: never reach Project; consumed in defaults.ts
	commitsHuman?: number;
	authorsDistinct?: number;
	authorsDistinctHuman?: number;
	commitMeRoot?: boolean;
	commitMeLast?: string;
	detectedLanguages?: string[];
	// dates
	commitAnyLast?: string;
	commitAnyRoot?: string;
	// intra-span activity shape: surfaced via SyncedMetricKey (5DR.25)
	spanMonthsActive?: number;
	spanMonthsAll?: number;
	spanGapMaxDays?: number;
	// codebase size
	linesAny?: number;
	// churn grid (8 fields)
	linesMeAdded?: number;
	linesMeRemoved?: number;
	linesAnyAdded?: number;
	linesAnyRemoved?: number;
	linesMeAddedRecent?: number;
	linesMeRemovedRecent?: number;
	linesAnyAddedRecent?: number;
	linesAnyRemovedRecent?: number;
	// repo identity and dependency-manifest fields
	urlRepo?: string;
	urlsRepoCompanion?: string[];
	detectedRuntime?: string[];
	detectedDatabase?: string[];
	detectedFramework?: string[];
	detectedTechFirstSeen?: Record<string, string>;
	detectedTechLastSeen?: Record<string, string>;
}
```

All fields are optional. The Framework must tolerate any subset being absent.
Adding a field requires three coordinated edits: the schema property in
`scripts/sources.schema.json` (the gate), the `SyncedSource` interface in `types.ts`,
and the `getFingerprint` return value in `check-drift.js` (the `FINGERPRINT_FIELDS`
derivation picks up the new field automatically once the schema is updated). Only 13
of these fields reach the site as metrics (the `SyncedMetricKey` union in `types.ts`);
see `docs/drift-engine-reference.md` for the full data-model breakdown.

**Exception: `detectedTechLastSeen` (5DR.31)** is not written by `getFingerprint` at
all. It is computed entirely by `mergeFingerprint` at merge time, from the saved and
current `detectedTechFirstSeen` maps, since a retired identity has by definition left
`getFingerprint`'s live detection and can only be recovered from what was already
saved. It reaches the site through a different seam than the "three coordinated
edits" rule above: `Project` gains its own `detectedTechLastSeen` (label-keyed, not
identity-keyed), and `inferTechLastSeen` (`defaults.ts`) re-keys it through the
taxonomy tables, the retirement sibling of `inferTechFirstSeen` (5DR.32). It is still
absent from `SyncedMetricKey`: no metric consumer needs it, only the toolkit adoption
timeline via `adoption.ts`.

---

## Resolved couplings

The 5DR-era boundary violations are resolved. Two Engine-to-Framework reaches remain
open, both older than ADR-001 and tracked below: ADR-001 assigns their types to the
Engine, which settles how each one closes.

### Coupling [5DR.4] — tag taxonomy import (resolved)

`tag-taxonomy.js` moved to `scripts/tag-taxonomy.js` (5DR.4). The Engine now imports
`EXTENSION_LANGUAGE` locally (`./tag-taxonomy.js`); the Framework imports the four
`*_TAGS` maps back from `../../../scripts/tag-taxonomy.js`. The Engine no longer imports
from `src/lib/data/` for the taxonomy.

### Coupling [5DR.6] — regex-parse of `.ts` overlays (resolved)

Both `curatedLanguages` and `curatedStatus` deleted from the Engine (5DR.6, Route B).
The advisory hints they fed (`ungated` and `statusHint`) were removed from the report.
The Engine took Route B: it dropped the overlay dependency entirely rather than building
a JSON-bridge file. The `ungated` completeness nudge was not ported to a hard CI test
because curation is intentionally selective (omitting HTML/CSS/Shell is correct); the
existing correctness gate in `data.test.ts` (curated ⊆ detected) is sufficient. A
completeness audit belongs in `drift audit` (5DR.11).

### Coupling [10EX.4]: scaffold emits a Framework import (open)

The scaffold template emits `import type { AuthoredProject } from '../types.js'`, naming
a type ADR-001 assigns to the Engine. The import stays wrong until 10EX.7 gives the
Engine its own exported types and 10EX.4 repoints the emission at them.

### Coupling [10EX.8]: `tag-taxonomy.d.ts` reaches into the Framework (open)

`scripts/tag-taxonomy.d.ts` imports `TechTag` from `../src/lib/data/types.js`, an Engine
file reaching into the Framework for a type ADR-001 assigns to the Engine. Closes when
10EX.8 repoints it at the Engine's own `.d.ts`.

---

## Write-isolation contract

See [`docs/drift-authoring.md`](./drift-authoring.md#what-will-overwrite-me) for the
per-field authoring guide's own verb-by-verb table, kept current against the source
`Write-isolation` declarations in `check-drift.js`.

The Engine enforces single-file writes per verb. No verb touches more than one data file,
**with two exceptions**. `sources.json` has two sanctioned writers, each confined to its
own top-level section, and neither reads or writes the other's. And `drift register
--companion-of` writes a companion's path to `sources.local.json` (per-machine,
gitignored) and its grouping to `source-topology.json` (shared, committed): the two facts
cannot live in one file. Both payloads are built before either write, so a refusal never
leaves one file written without the other.

| Verb                                         | File written                                                                                |
| -------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `drift sync`                                 | `sources.json` `sources` section only                                                       |
| `drift enrich`                               | `sources.json` `enriched` section only (opt-in, `gh`-backed — **5DR.22**)                   |
| `drift register`                             | `sources.local.json` only; plus `source-topology.json` with `--companion-of` (**11LC.2**)   |
| `drift keep` / `drift keep-all`              | `overrides.json` only                                                                       |
| `drift hide`                                 | `excluded.json` only                                                                        |
| `drift promote`                              | `in-progress.json` only                                                                     |
| `drift author`                               | `projects/<slug>.ts` only (create-if-absent)                                                |
| `drift flag`                                 | `projects/<slug>.ts` only (insert or flip `pin`/`hide`; renamed from `drift pin` in 5DR.17) |
| `drift tag`                                  | `projects/<slug>.ts` only (splice `tags` / `suppressTags`)                                  |
| `drift relate project`                       | `projects/<slug>.ts` only (append to `relationships`)                                       |
| `drift tech`                                 | `tech-overlays.ts` only                                                                     |
| `drift relate tech`                          | `tech-relationships.ts` only                                                                |
| `drift theme`                                | `themes.ts` only                                                                            |
| `drift audit`, `drift authored`, `drift new` | (no writes — read-only)                                                                     |
| (cache)                                      | `.drift-cache.json` only                                                                    |

The Framework never writes any of these files. Every verb above that touches
`projects/<slug>.ts` inserts or flips named properties via a TypeScript-compiler splice
(or, for `drift author`, creates the file from a template); none rewrites editorial
content wholesale. See `docs/drift-authoring.md#what-will-overwrite-me` for the
per-verb table this one summarises.

### Offline by default

`drift sync` and every other verb above are pure local git and filesystem operations,
no network access, ever. `drift enrich` (5DR.22) is the sole exception: it shells out to
`gh` to read GitHub's own `archived` flag and homepage URL, because git has no way to
see either fact. It is opt-in (never invoked by `sync` or any other verb) and writes only
its own `enriched` section, so the offline guarantee for the rest of the Engine holds
regardless of whether `gh` is installed, authenticated or ever run.

**5DR.28** replaced enrich's sequential, blocking `gh repo view` fan-out with a
bounded-concurrency pool (`config.enrichConcurrency`, default 4), the same shared-cursor
shape `computeDrift` already used for its own git fan-out but sized fixed and small
rather than CPU-scaled, since this pool crosses the network and a large concurrent burst
risks GitHub's secondary rate limits. Per-repo error semantics are unchanged: one bad
repo still cannot sink the whole run.

---

## What moved in 5DR.6 (done)

The engine/integration split named in 5DR.6 has landed; ADR-001 later replaced that
two-layer model with the three artefacts this document now uses. What changed in 5DR.6:

1. ~~`curatedLanguages` and `curatedStatus` move out of the Engine.~~ Done: both functions deleted; the Engine never parses `.ts` files.
2. ~~The Framework (or a build step) exposes overlay data as JSON.~~ Not taken: Route B (drop the dependency) was chosen over the JSON-bridge route.
3. The Engine no longer parses any file from `src/lib/data/`. Filename-only `readdirSync` of `projects/` remains for coverage counting (lists names, never opens content).
4. ~~`tag-taxonomy.js` moves to a shared boundary location~~: done in 5DR.4, moved to `scripts/tag-taxonomy.js`.

The Engine's repo dependency is the data files under `config.paths` it reads and
writes (`sources.json`, `overrides.json`, `excluded.json`, `in-progress.json`,
`.drift-cache.json`), the hand-authored `source-topology.json`, plus a filename-only
`readdirSync` of `projects/` for coverage counting and, for `drift audit` and
`drift authored`, a read-only dynamic import of each overlay's exported value.

Milestone 10 exists because an earlier version of this document claimed the Engine "can
in principle be extracted into a standalone package" and the claim was verified false:
`repoRoot` resolves against the package directory once installed under `node_modules/`
(10EX.2), three overlay sibling files have no `config.paths` entry (10EX.3) and the
scaffold names a type the Engine has no business naming (10EX.4). ADR-001 fixes the
extraction shape; the acceptance test it defines is a bare copy of `scripts/` in an
empty repository running `drift init`, `drift sync` and `drift author`, with the
scaffolded overlay type-checking against the Engine's own types and no `src/lib/data/`
present (10EX.10).

### Overlay reads and writes [5DR.11 / 5DR.15 / 5DR.16]

Nine verbs read or write the Engine's overlay files: `drift author`, `drift flag`
(renamed from `drift pin` in 5DR.17), `drift tag`, `drift relate project`, `drift tech`,
`drift relate tech`, `drift theme`, `drift audit` and `drift authored`. Under ADR-001
these are Engine verbs operating on the Engine's own output contract, not a crossing
into Framework or Portfolio territory.

**`drift author` (5DR.15) and `drift flag` (5DR.16)** write `projects/<slug>.ts`.
Creating a new overlay file is distinct from parsing one for data: the Engine produces a
TypeScript source string (the scaffold template) and uses the TypeScript compiler API
(targeted text-splice) for `flag`. The `projects/*.ts` files are git-tracked and owned
by the developer; these verbs automate the mechanical parts of authoring without reading
editorial content.

**`drift audit` (5DR.11) and `drift authored`** read overlay content via `await import()`
of each `projects/*.ts` file using Bun's native ESM loader (`pathToFileURL`). `drift
audit` imports the typed export value to access `description`, `highlights` and
`contribution` fields for mechanical-proxy tier scoring; `drift authored` imports it to
list every authored field per overlay. This is distinct from the retired
`curatedLanguages`/`curatedStatus` regex-scraping (5DR.6): it operates on the live
module value, not on source text, and writes nothing.
