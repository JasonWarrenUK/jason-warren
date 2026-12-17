/**
 * Engine unit / integration tests for check-drift.js.
 *
 * check-drift.js is a CLI script with no exports. These tests use subprocess
 * invocations (bun run scripts/check-drift.js <verb>) and temporary fixture
 * repos to exercise observable behaviours:
 *
 *  1. `drift promote` write-isolation: sources.json is never touched.
 *  2. `drift promote` read-modify-write: in-progress.json entry is removed.
 *  3. `drift promote <slug> <field>`: single-field promotion leaves other fields.
 *  4. `measuredRef` is excluded from drift comparison (DRIFT_SKIP_FIELDS).
 *
 * The last assertion is structural (verified against the schema and constant)
 * rather than via subprocess, since diffFingerprint is not exported.
 *
 * Heavy blocking I/O warning: this file's spawnSync calls (up to 30s each)
 * block their worker's event loop long enough to occasionally miss vitest's
 * internal worker RPC heartbeat — a "[vitest-worker]: Timeout calling
 * onTaskUpdate" that fails the process even when every test here passed.
 * Sharing a worker pool with the rest of the suite made this worse (cross-
 * file contention), so package.json's "test" script runs this file as its
 * own separate vitest invocation — but CI's slower/more constrained runner
 * can still hit the heartbeat timeout on this file ALONE (seen at 79s wall
 * time vs ~40-60s locally), so that invocation is wrapped by
 * scripts/run-drift-tests.sh, which tolerates ONLY that exact failure
 * signature (RPC timeout + a clean "Tests N passed (N)" summary) and still
 * fails on any real test failure. Don't fold this back into a plain
 * `vitest run` without keeping both the isolation and the wrapper.
 *
 * Timeout: every test here waits on a spawnSync that is itself budgeted at
 * 15s or 30s, so vitest's 5s default cut in below the subprocess it was
 * waiting for. Locally the promote subprocesses finish in well under a
 * second and the default never bit; CI runs this file roughly twice as
 * slowly (77s wall vs ~40s here), which pushed the first promote over 5s
 * and failed it as a test timeout rather than anything to do with promote.
 * The file-level budget sits above the largest subprocess timeout so a
 * genuinely stuck subprocess is killed by spawnSync and reported as a
 * failed assertion on its exit status, instead of surfacing as an opaque
 * "Test timed out" with no stderr.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
	mkdtempSync,
	mkdirSync,
	writeFileSync,
	readFileSync,
	readdirSync,
	cpSync,
	symlinkSync,
	existsSync
} from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { rmSync } from 'node:fs';

// Above the 30s ceiling on this file's longest spawnSync, so the subprocess
// timeout always fires first and reports a real exit status. See the timeout
// note in the file header.
vi.setConfig({ testTimeout: 45_000 });

const scriptDir = fileURLToPath(new URL('.', import.meta.url));
const repoRoot = join(scriptDir, '..');
const checkDriftPath = join(scriptDir, 'check-drift.js');

// ---------------------------------------------------------------------------
// DRIFT_SKIP_FIELDS structural test (no subprocess needed)
// ---------------------------------------------------------------------------

describe('DRIFT_SKIP_FIELDS structural contract', () => {
	it('measuredRef is in sources.schema.json (write gate allows it)', () => {
		const schemaPath = join(scriptDir, 'sources.schema.json');
		const schema = JSON.parse(readFileSync(schemaPath, 'utf8'));
		const props = schema.$defs?.SyncedSource?.properties ?? {};
		expect(Object.keys(props)).toContain('measuredRef');
	});

	it('measuredRef description notes it is excluded from drift comparison', () => {
		const schemaPath = join(scriptDir, 'sources.schema.json');
		const schema = JSON.parse(readFileSync(schemaPath, 'utf8'));
		const desc: string = schema.$defs?.SyncedSource?.properties?.measuredRef?.description ?? '';
		// The description must mention skip/exclude/drift to be self-documenting.
		expect(desc.toLowerCase()).toMatch(/exclud|skip|drift/);
	});
});

// ---------------------------------------------------------------------------
// Project slug shape — mirrors check-drift.js's validateProjectSlug/runRelate
// regex (`/^[a-z0-9]+(-[a-z0-9]+)*$/`). check-drift.js is a CLI script with
// no exports, so this can't import the function directly; the regex is
// duplicated here as the single source of truth's OWN contract check, and
// the "drift relate" describe block below exercises the wired-up behaviour
// end-to-end via the real CLI ('exits 1 on a malformed project slug').
// If this regex and the one in check-drift.js ever diverge, this test and
// the CLI-level test will disagree, surfacing the drift.
// ---------------------------------------------------------------------------

describe('project slug shape (validateProjectSlug / runRelate contract)', () => {
	const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

	it.each([
		['my-project', true],
		['nib', true],
		['a1-b2-c3', true],
		['already-hyphenated-many-times', true]
	])('%s is valid: %s', (value, expected) => {
		expect(SLUG_PATTERN.test(value)).toBe(expected);
	});

	it.each([
		['Bad-Slug', false], // uppercase
		['bad_slug', false], // underscore
		['-leading-hyphen', false],
		['trailing-hyphen-', false],
		['double--hyphen', false],
		['', false], // empty
		['has space', false]
	])('%s is invalid: %s', (value, expected) => {
		expect(SLUG_PATTERN.test(value)).toBe(expected);
	});
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Creates a minimal temporary data directory for promote tests. */
function makeTempDataDir(inProgressContent: object, sourcesContent?: object) {
	const dir = mkdtempSync(join(tmpdir(), 'drift-promote-test-'));

	// Minimal in-progress.json
	writeFileSync(join(dir, 'in-progress.json'), JSON.stringify(inProgressContent, null, '\t'));

	// Minimal sources.json (reproduce sentinel values; promote must not change it)
	const sentinel = sourcesContent ?? {
		$schema: '../../scripts/sources.schema.json',
		sources: {}
	};
	writeFileSync(join(dir, 'sources.json'), JSON.stringify(sentinel, null, '\t'));

	// Minimal overrides.json and excluded.json (checked by loadManifests)
	writeFileSync(join(dir, 'overrides.json'), JSON.stringify({ overrides: {} }, null, '\t'));
	writeFileSync(
		join(dir, 'excluded.json'),
		JSON.stringify({ slugs: [], repoNames: [] }, null, '\t')
	);

	// Minimal .drift-cache.json
	writeFileSync(join(dir, '.drift-cache.json'), JSON.stringify({}, null, '\t'));

	// in-progress.schema.json must exist for JSON.parse of the manifest to succeed
	// (the engine doesn't validate the schema at runtime, but having it present avoids
	// potential issues). Copy the real one.
	const realSchema = join(repoRoot, 'src/lib/data/in-progress.schema.json');
	cpSync(realSchema, join(dir, 'in-progress.schema.json'));

	return dir;
}

/**
 * Returns the DRIFT_CONFIG env approach: write a temp config file.
 *
 * `scanRoot`/`scanDepth` are optional and default to today's behaviour
 * (omitted, so loadConfig falls back to ~/Code): only `drift new` tests
 * (5DR.30) opt into a sandboxed scan root, so the existing suite's
 * dependence on the real home directory is unchanged for everyone else.
 */
function makeDriftConfig(dataDir: string, scan?: { scanRoot: string; scanDepth?: number }): string {
	const configPath = join(dataDir, 'drift.config.mjs');
	const config: Record<string, unknown> = { dataDir };
	if (scan) {
		config.scanRoot = scan.scanRoot;
		config.scanDepth = scan.scanDepth ?? 3;
	}
	writeFileSync(configPath, `export default ${JSON.stringify(config)};\n`);
	return configPath;
}

/** Run promote with a config file pointing at a temp data dir. */
function runPromoteWithConfig(dataDir: string, args: string[]) {
	const configPath = makeDriftConfig(dataDir);
	return spawnSync('bun', ['run', checkDriftPath, 'promote', ...args], {
		cwd: repoRoot,
		env: { ...process.env, DRIFT_CONFIG: configPath },
		encoding: 'utf8',
		timeout: 15_000
	});
}

// ---------------------------------------------------------------------------
// promote write-isolation tests
// ---------------------------------------------------------------------------

describe('drift promote: write-isolation', () => {
	let dataDir: string;
	const sentinelSourcesContent = {
		$schema: '../../scripts/sources.schema.json',
		sources: {
			'test-project': {
				commitHead: 'abc1234',
				commitsAny: 42
			}
		}
	};

	beforeEach(() => {
		dataDir = makeTempDataDir(
			{
				$schema: './in-progress.schema.json',
				_note: 'test',
				inProgress: {
					'test-project': {
						branch: 'feat/my-feature',
						pipeline: ['feat/my-feature', 'main'],
						visibility: 'public',
						tracked: {
							linesAny: { value: 1500, baseOnMain: 1200 },
							commitsAny: { value: 55, baseOnMain: 42 }
						}
					}
				}
			},
			sentinelSourcesContent
		);
	});

	afterEach(() => {
		rmSync(dataDir, { recursive: true, force: true });
	});

	it('promote does not modify sources.json (write-isolation)', () => {
		const sourcesBefore = readFileSync(join(dataDir, 'sources.json'), 'utf8');
		runPromoteWithConfig(dataDir, ['test-project']);
		const sourcesAfter = readFileSync(join(dataDir, 'sources.json'), 'utf8');
		expect(sourcesAfter).toBe(sourcesBefore);
	});

	it('promote removes the whole entry from in-progress.json when no field given', () => {
		const result = runPromoteWithConfig(dataDir, ['test-project']);
		expect(result.status, result.stderr).toBe(0);

		const ip = JSON.parse(readFileSync(join(dataDir, 'in-progress.json'), 'utf8'));
		expect(ip.inProgress).not.toHaveProperty('test-project');
	});

	it('promote <slug> <field> removes only that field, leaving others', () => {
		const result = runPromoteWithConfig(dataDir, ['test-project', 'linesAny']);
		expect(result.status, result.stderr).toBe(0);

		const ip = JSON.parse(readFileSync(join(dataDir, 'in-progress.json'), 'utf8'));
		// linesAny should be gone
		expect(ip.inProgress['test-project'].tracked).not.toHaveProperty('linesAny');
		// commits should still be present
		expect(ip.inProgress['test-project'].tracked).toHaveProperty('commitsAny');
	});

	it('promote <slug> <field> retires the whole entry when it was the last field', () => {
		// First promote one field, leaving only commits
		runPromoteWithConfig(dataDir, ['test-project', 'linesAny']);
		// Now promote the last field
		const result = runPromoteWithConfig(dataDir, ['test-project', 'commitsAny']);
		expect(result.status, result.stderr).toBe(0);

		const ip = JSON.parse(readFileSync(join(dataDir, 'in-progress.json'), 'utf8'));
		expect(ip.inProgress).not.toHaveProperty('test-project');
	});

	it('promote warns (but succeeds) when slug is not in in-progress.json', () => {
		const result = runPromoteWithConfig(dataDir, ['nonexistent-slug']);
		// Should exit 0 (warning, not fatal)
		expect(result.status).toBe(0);
		expect(result.stdout).toMatch(/not in in-progress/i);
	});

	it('promote exits 1 when slug is present but field arg is not tracked', () => {
		const result = runPromoteWithConfig(dataDir, ['test-project', 'nonexistentField']);
		expect(result.status).toBe(1);
		expect(result.stderr).toMatch(/not tracked/i);
	});

	it('promote exits 1 when no slug is given', () => {
		const result = runPromoteWithConfig(dataDir, []);
		expect(result.status).toBe(1);
		expect(result.stderr).toMatch(/usage.*promote/i);
	});

	it('sources.json sentinel value is unchanged after full promote', () => {
		// Extra paranoia: the actual bytes of sources.json must match exactly.
		const before = readFileSync(join(dataDir, 'sources.json'), 'utf8');
		runPromoteWithConfig(dataDir, ['test-project']);
		const after = readFileSync(join(dataDir, 'sources.json'), 'utf8');
		expect(after).toBe(before);
		// And the sentinel content is still parseable and correct
		const parsed = JSON.parse(after);
		expect(parsed.sources['test-project'].commitsAny).toBe(42);
	});
});

// ---------------------------------------------------------------------------
// drift init tests
// ---------------------------------------------------------------------------

/**
 * Run `drift init` in a sandboxed temp directory.
 *
 * DRIFT_CONFIG is set to a config file inside the temp dir. runInit derives
 * the drift.config.ts write target from the same directory as DRIFT_CONFIG,
 * so both generated files stay inside the temp dir — the real repo root is
 * never touched.
 *
 * The config file passed via DRIFT_CONFIG points dataDir at the same temp dir
 * so sources.local.json (config.paths.local) also resolves inside it.
 */
function runInitInDir(dir: string) {
	// The DRIFT_CONFIG file lives in the temp dir. runInit writes drift.config.ts
	// alongside it (dirname of DRIFT_CONFIG).
	const configPath = join(dir, 'drift.config.mjs');
	writeFileSync(configPath, `export default { dataDir: ${JSON.stringify(dir)} };\n`);
	return spawnSync('bun', ['run', checkDriftPath, 'init', '--no-color'], {
		cwd: repoRoot,
		env: { ...process.env, DRIFT_CONFIG: configPath },
		encoding: 'utf8',
		timeout: 15_000
	});
}

describe('drift init', () => {
	let dir: string;

	beforeEach(() => {
		dir = mkdtempSync(join(tmpdir(), 'drift-init-test-'));
	});

	afterEach(() => {
		rmSync(dir, { recursive: true, force: true });
	});

	it('creates sources.local.json with an empty paths object', () => {
		const result = runInitInDir(dir);
		expect(result.status, result.stderr).toBe(0);

		const localPath = join(dir, 'sources.local.json');
		const parsed = JSON.parse(readFileSync(localPath, 'utf8'));
		expect(parsed).toHaveProperty('paths');
		expect(parsed.paths).toEqual({});
		expect(parsed).toHaveProperty('_note');
	});

	it('creates drift.config.ts as valid TypeScript with expected keys', () => {
		const result = runInitInDir(dir);
		expect(result.status, result.stderr).toBe(0);

		const configPath = join(dir, 'drift.config.ts');
		const source = readFileSync(configPath, 'utf8');
		// Must export a default object
		expect(source).toContain('export default');
		// Must contain the core config keys
		expect(source).toContain('scanRoot');
		expect(source).toContain('scanDepth');
		expect(source).toContain('pattern'); // author pattern key
		// The type annotation must reference drift-config.js
		expect(source).toContain('DriftUserConfig');
	});

	it('scaffolds a generic author.botPattern, not a personal AI-agent identity', () => {
		const result = runInitInDir(dir);
		expect(result.status, result.stderr).toBe(0);

		const configPath = join(dir, 'drift.config.ts');
		const source = readFileSync(configPath, 'utf8');
		expect(source).toContain('botPattern');
		// A blank pattern silently zeroes commitsHuman/authorsDistinctHuman via an
		// always-failing negative lookahead (see 5DR.26) rather than erroring, so
		// the scaffolded value must be non-empty.
		const match = source.match(/botPattern:\s*["'](.*)["']/);
		expect(match?.[1]).toBeTruthy();
		// The 5DR.26 fix: no fresh checkout should inherit Jason's own
		// AI-agent identity as the scaffolded value (the comment above it may
		// still mention it as an example of how to extend the pattern).
		expect(match?.[1]).not.toMatch(/anthropic/i);
	});

	it('reports "created" for each new file in stdout', () => {
		const result = runInitInDir(dir);
		expect(result.status, result.stderr).toBe(0);
		expect(result.stdout).toMatch(/created.*sources\.local\.json/);
		expect(result.stdout).toMatch(/created.*drift\.config\.ts/);
	});

	it('is idempotent — second run reports skipping for both files', () => {
		// First run creates the files
		runInitInDir(dir);
		// Second run must not overwrite them
		const localBefore = readFileSync(join(dir, 'sources.local.json'), 'utf8');
		const configBefore = readFileSync(join(dir, 'drift.config.ts'), 'utf8');

		const result = runInitInDir(dir);
		expect(result.status, result.stderr).toBe(0);
		expect(result.stdout).toContain('already exists, skipping');

		// Content must be byte-identical
		expect(readFileSync(join(dir, 'sources.local.json'), 'utf8')).toBe(localBefore);
		expect(readFileSync(join(dir, 'drift.config.ts'), 'utf8')).toBe(configBefore);
	});

	it('skips only the existing file when one already exists', () => {
		// Pre-create only sources.local.json
		writeFileSync(
			join(dir, 'sources.local.json'),
			JSON.stringify({ _note: 'pre-existing', paths: { 'my-project': '/some/path' } })
		);

		const result = runInitInDir(dir);
		expect(result.status, result.stderr).toBe(0);
		// sources.local.json skipped (pre-existing content preserved)
		expect(result.stdout).toMatch(/already exists, skipping.*sources\.local\.json/);
		// drift.config.ts still created
		expect(result.stdout).toMatch(/created.*drift\.config\.ts/);

		// Pre-existing file must be unchanged
		const parsed = JSON.parse(readFileSync(join(dir, 'sources.local.json'), 'utf8'));
		expect(parsed.paths).toHaveProperty('my-project');
	});
});

// ---------------------------------------------------------------------------
// Helpers: sandbox for author / pin / audit
// ---------------------------------------------------------------------------

/**
 * Creates a sandboxed temp directory with a `projects/` subdirectory and a
 * drift.config.mjs pointing dataDir at the temp dir. Returns the temp dir and
 * config path.
 *
 * The engine derives config.paths.projects from `<dataDir>/projects`, so all
 * overlay reads and writes go into the temp dir — the real projects/ is never
 * touched.
 */
function makeOverlaySandbox(): { dir: string; configPath: string } {
	const dir = mkdtempSync(join(tmpdir(), 'drift-overlay-test-'));
	mkdirSync(join(dir, 'projects'));
	const configPath = join(dir, 'drift.config.mjs');
	writeFileSync(configPath, `export default { dataDir: ${JSON.stringify(dir)} };\n`);
	return { dir, configPath };
}

function runVerbInSandbox(configPath: string, args: string[]) {
	return spawnSync('bun', ['run', checkDriftPath, ...args, '--no-color'], {
		cwd: repoRoot,
		env: { ...process.env, DRIFT_CONFIG: configPath, EDITOR: '', VISUAL: '' },
		encoding: 'utf8',
		timeout: 30_000
	});
}

// ---------------------------------------------------------------------------
// drift tech tests
// ---------------------------------------------------------------------------

const EMPTY_TECH_OVERLAYS = [
	"import type { TechOverlay } from './types.js';",
	'',
	'export const techOverlays: TechOverlay[] = [];',
	''
].join('\n');

describe('drift tech', () => {
	let dir: string;
	let configPath: string;

	beforeEach(() => {
		({ dir, configPath } = makeOverlaySandbox());
		writeFileSync(join(dir, 'tech-overlays.ts'), EMPTY_TECH_OVERLAYS);
	});

	afterEach(() => {
		rmSync(dir, { recursive: true, force: true });
	});

	it('set creates a record with the given fields, resolving label casing', () => {
		const result = runVerbInSandbox(configPath, [
			'tech',
			'set',
			'ink',
			'--first-used',
			'2019-06-15',
			'--note',
			'Where it all began.'
		]);
		expect(result.status, result.stderr).toBe(0);
		expect(result.stdout).toMatch(/Using 'Ink' for 'ink'/);

		const source = readFileSync(join(dir, 'tech-overlays.ts'), 'utf8');
		expect(source).toContain('label: "Ink"');
		expect(source).toContain('firstUsed: "2019-06-15"');
		expect(source).toContain('Where it all began.');
	});

	it('set updates one field leaving the others intact, and is idempotent', () => {
		runVerbInSandbox(configPath, ['tech', 'set', 'Ink', '--note', 'Original note.']);
		runVerbInSandbox(configPath, ['tech', 'set', 'Ink', '--first-used', '2019-06-15']);
		const source = readFileSync(join(dir, 'tech-overlays.ts'), 'utf8');
		expect(source).toContain('Original note.');
		expect(source).toContain('firstUsed: "2019-06-15"');

		const repeat = runVerbInSandbox(configPath, [
			'tech',
			'set',
			'Ink',
			'--first-used',
			'2019-06-15'
		]);
		expect(repeat.status, repeat.stderr).toBe(0);
		expect(repeat.stdout).toMatch(/already/i);
		expect(readFileSync(join(dir, 'tech-overlays.ts'), 'utf8')).toBe(source);
	});

	it('set with no field flags exits 1', () => {
		const result = runVerbInSandbox(configPath, ['tech', 'set', 'Ink']);
		expect(result.status).toBe(1);
		expect(result.stderr).toMatch(/nothing to change/i);
	});

	it('set refuses a lastUsed with no firstUsed anchor, and an inverted pair', () => {
		const noAnchor = runVerbInSandbox(configPath, [
			'tech',
			'set',
			'Ink',
			'--last-used',
			'2021-01-01'
		]);
		expect(noAnchor.status).toBe(1);
		expect(noAnchor.stderr).toMatch(/anchor the rail start/i);
		// The guard fires before any write.
		expect(readFileSync(join(dir, 'tech-overlays.ts'), 'utf8')).toBe(EMPTY_TECH_OVERLAYS);

		runVerbInSandbox(configPath, ['tech', 'set', 'Ink', '--first-used', '2024-01-01']);
		const inverted = runVerbInSandbox(configPath, [
			'tech',
			'set',
			'Ink',
			'--last-used',
			'2019-01-01'
		]);
		expect(inverted.status).toBe(1);
		expect(inverted.stderr).toMatch(/must fall after firstUsed/i);
		expect(readFileSync(join(dir, 'tech-overlays.ts'), 'utf8')).not.toContain('lastUsed');

		// Raising firstUsed past an existing lastUsed is the same invariant from
		// the other side.
		runVerbInSandbox(configPath, ['tech', 'set', 'Ink', '--last-used', '2025-01-01']);
		const raised = runVerbInSandbox(configPath, [
			'tech',
			'set',
			'Ink',
			'--first-used',
			'2026-01-01'
		]);
		expect(raised.status).toBe(1);
		expect(raised.stderr).toMatch(/must fall after firstUsed/i);
	});

	it('set rejects an unknown label and a malformed date', () => {
		const unknown = runVerbInSandbox(configPath, ['tech', 'set', 'Bogus', '--note', 'x']);
		expect(unknown.status).toBe(1);
		expect(unknown.stderr).toMatch(/unknown tech label 'Bogus'/i);

		const badDate = runVerbInSandbox(configPath, [
			'tech',
			'set',
			'Ink',
			'--first-used',
			'2019-13-01'
		]);
		expect(badDate.status).toBe(1);
		expect(badDate.stderr).toMatch(/ISO date/i);
	});

	it('set writes a lastUsed retirement date, validated the same as first-used', () => {
		const result = runVerbInSandbox(configPath, [
			'tech',
			'set',
			'Ink',
			'--first-used',
			'2019-06-15',
			'--last-used',
			'2021-01-15'
		]);
		expect(result.status, result.stderr).toBe(0);
		const source = readFileSync(join(dir, 'tech-overlays.ts'), 'utf8');
		expect(source).toContain('firstUsed: "2019-06-15"');
		expect(source).toContain('lastUsed: "2021-01-15"');

		const badDate = runVerbInSandbox(configPath, [
			'tech',
			'set',
			'Ink',
			'--last-used',
			'2021-13-01'
		]);
		expect(badDate.status).toBe(1);
		expect(badDate.stderr).toMatch(/--last-used must be an ISO date/i);

		const detail = runVerbInSandbox(configPath, ['tech', 'list', 'Ink']);
		expect(detail.status, detail.stderr).toBe(0);
		expect(detail.stdout).toMatch(/retired\s+2021-01-15/);
	});

	it('hide defaults to all four surfaces; unhide peels them back', () => {
		const hide = runVerbInSandbox(configPath, ['tech', 'hide', 'Ink']);
		expect(hide.status, hide.stderr).toBe(0);
		expect(readFileSync(join(dir, 'tech-overlays.ts'), 'utf8')).toContain(
			'hiddenFrom: ["toolkit", "map", "stack", "relate"]'
		);

		const unhide = runVerbInSandbox(configPath, ['tech', 'unhide', 'Ink', '--from', 'map,stack']);
		expect(unhide.status, unhide.stderr).toBe(0);
		expect(readFileSync(join(dir, 'tech-overlays.ts'), 'utf8')).toContain(
			'hiddenFrom: ["toolkit", "relate"]'
		);
	});

	it('hide is idempotent per surface and unions new surfaces in', () => {
		runVerbInSandbox(configPath, ['tech', 'hide', 'Ink', '--from', 'toolkit']);
		const before = readFileSync(join(dir, 'tech-overlays.ts'), 'utf8');
		const repeat = runVerbInSandbox(configPath, ['tech', 'hide', 'Ink', '--from', 'toolkit']);
		expect(repeat.stdout).toMatch(/already hidden/i);
		expect(readFileSync(join(dir, 'tech-overlays.ts'), 'utf8')).toBe(before);

		runVerbInSandbox(configPath, ['tech', 'hide', 'Ink', '--from', 'relate']);
		expect(readFileSync(join(dir, 'tech-overlays.ts'), 'utf8')).toContain(
			'hiddenFrom: ["toolkit", "relate"]'
		);
	});

	it('unhide --all removes a bare record entirely', () => {
		runVerbInSandbox(configPath, ['tech', 'hide', 'Ink']);
		const result = runVerbInSandbox(configPath, ['tech', 'unhide', 'Ink', '--all']);
		expect(result.status, result.stderr).toBe(0);
		const source = readFileSync(join(dir, 'tech-overlays.ts'), 'utf8');
		expect(source).not.toContain('Ink');
	});

	it('unhide preserves a record carrying a retirement date rather than deleting it', () => {
		// A record whose only reason to exist is its retirement date (firstUsed
		// here is just the anchor lastUsed needs, not the property under test):
		// unhiding it must NOT fall through to the bare-label removal branch,
		// which would silently drop the retirement history it exists to keep.
		runVerbInSandbox(configPath, ['tech', 'set', 'Ink', '--first-used', '2019-06-15']);
		runVerbInSandbox(configPath, ['tech', 'set', 'Ink', '--last-used', '2021-01-15']);
		runVerbInSandbox(configPath, ['tech', 'hide', 'Ink']);
		const result = runVerbInSandbox(configPath, ['tech', 'unhide', 'Ink', '--all']);
		expect(result.status, result.stderr).toBe(0);
		const source = readFileSync(join(dir, 'tech-overlays.ts'), 'utf8');
		expect(source).toContain('label: "Ink"');
		expect(source).toContain('lastUsed: "2021-01-15"');
	});

	it('unhide of a label hidden nowhere is a soft no-op', () => {
		const result = runVerbInSandbox(configPath, ['tech', 'unhide', 'Ink']);
		expect(result.status, result.stderr).toBe(0);
		expect(result.stdout).toMatch(/not hidden anywhere/i);
	});

	it('rejects an unknown surface token', () => {
		const result = runVerbInSandbox(configPath, ['tech', 'hide', 'Ink', '--from', 'toolbox']);
		expect(result.status).toBe(1);
		expect(result.stderr).toMatch(/unknown surface 'toolbox'/i);
	});

	it('a relate-hidden label disappears from relate resolution but stays visible to tech', () => {
		writeFileSync(
			join(dir, 'tech-relationships.ts'),
			[
				"import type { TechRelationship } from './types.js';",
				'',
				'export const techRelationships: TechRelationship[] = [];',
				''
			].join('\n')
		);
		runVerbInSandbox(configPath, ['tech', 'hide', 'Ink', '--from', 'relate']);

		const relate = runVerbInSandbox(configPath, ['relate', 'tech', 'Ink', 'leads-to', 'inkjs']);
		expect(relate.status).toBe(1);
		expect(relate.stderr).toMatch(/unknown tech label 'Ink'/i);

		const detail = runVerbInSandbox(configPath, ['tech', 'list', 'Ink']);
		expect(detail.status, detail.stderr).toBe(0);
		expect(detail.stdout).toMatch(/hidden from relate/i);
	});

	it('mutating actions exit 1 when tech-overlays.ts is missing; write isolation holds', () => {
		rmSync(join(dir, 'tech-overlays.ts'));
		const result = runVerbInSandbox(configPath, ['tech', 'hide', 'Ink']);
		expect(result.status).toBe(1);
		expect(result.stderr).toMatch(/not found/i);

		// Re-seed and confirm a tech write touches nothing else.
		writeFileSync(join(dir, 'tech-overlays.ts'), EMPTY_TECH_OVERLAYS);
		const sentinel = "export const sentinel = { slug: 'sentinel' };\n";
		writeFileSync(join(dir, 'projects', 'sentinel.ts'), sentinel);
		runVerbInSandbox(configPath, ['tech', 'set', 'Ink', '--note', 'n']);
		expect(readFileSync(join(dir, 'projects', 'sentinel.ts'), 'utf8')).toBe(sentinel);
	});
});

// ---------------------------------------------------------------------------
// drift tag tests
// ---------------------------------------------------------------------------

describe('drift tag', () => {
	let dir: string;
	let configPath: string;

	beforeEach(() => {
		({ dir, configPath } = makeOverlaySandbox());
	});

	afterEach(() => {
		rmSync(dir, { recursive: true, force: true });
	});

	it('add creates the overlay and a tags property, inferring a known label kind', () => {
		const result = runVerbInSandbox(configPath, ['tag', 'add', 'my-proj', 'ink']);
		expect(result.status, result.stderr).toBe(0);
		expect(result.stdout).toMatch(/Using 'Ink' for 'ink'/);
		expect(result.stdout).toMatch(/Tagged: 'my-proj' with 'Ink' \(language\)/);

		const source = readFileSync(join(dir, 'projects', 'my-proj.ts'), 'utf8');
		expect(source).toContain('label: "Ink"');
		expect(source).toContain('kind: "language"');
	});

	it('add of an unknown label requires --kind, then becomes addable', () => {
		const bare = runVerbInSandbox(configPath, ['tag', 'add', 'my-proj', 'Quantum Foam']);
		expect(bare.status).toBe(1);
		expect(bare.stderr).toMatch(/unknown tech label 'Quantum Foam'/i);

		const withKind = runVerbInSandbox(configPath, [
			'tag',
			'add',
			'my-proj',
			'Quantum Foam',
			'--kind',
			'concept'
		]);
		expect(withKind.status, withKind.stderr).toBe(0);
		const source = readFileSync(join(dir, 'projects', 'my-proj.ts'), 'utf8');
		expect(source).toContain('label: "Quantum Foam"');
		expect(source).toContain('kind: "concept"');
	});

	it('add is idempotent across casings and lifts an existing suppression', () => {
		runVerbInSandbox(configPath, ['tag', 'hide', 'my-proj', 'Ink']);
		const add = runVerbInSandbox(configPath, ['tag', 'add', 'my-proj', 'INK']);
		expect(add.status, add.stderr).toBe(0);
		expect(add.stdout).toMatch(/lifted suppression/i);
		const source = readFileSync(join(dir, 'projects', 'my-proj.ts'), 'utf8');
		expect(source).not.toContain('suppressTags');

		const repeat = runVerbInSandbox(configPath, ['tag', 'add', 'my-proj', 'ink']);
		expect(repeat.stdout).toMatch(/already carries/i);
		expect(readFileSync(join(dir, 'projects', 'my-proj.ts'), 'utf8')).toBe(source);
	});

	it('hide suppresses a label the project does not yet infer, with a note', () => {
		const result = runVerbInSandbox(configPath, ['tag', 'hide', 'my-proj', 'typescript']);
		expect(result.status, result.stderr).toBe(0);
		expect(result.stdout).toMatch(/does not currently infer/i);
		expect(readFileSync(join(dir, 'projects', 'my-proj.ts'), 'utf8')).toContain(
			'suppressTags: ["TypeScript"]'
		);

		const repeat = runVerbInSandbox(configPath, ['tag', 'hide', 'my-proj', 'TypeScript']);
		expect(repeat.stdout).toMatch(/already suppressed/i);
	});

	it('unhide removes the suppression, dropping an emptied property; soft no-ops otherwise', () => {
		runVerbInSandbox(configPath, ['tag', 'hide', 'my-proj', 'TypeScript']);
		const result = runVerbInSandbox(configPath, ['tag', 'unhide', 'my-proj', 'TypeScript']);
		expect(result.status, result.stderr).toBe(0);
		expect(readFileSync(join(dir, 'projects', 'my-proj.ts'), 'utf8')).not.toContain('suppressTags');

		const missing = runVerbInSandbox(configPath, ['tag', 'unhide', 'no-overlay', 'Ink']);
		expect(missing.status, missing.stderr).toBe(0);
		expect(missing.stdout).toMatch(/no overlay/i);
	});

	it('list shows authored, suppressed and effective labels', () => {
		runVerbInSandbox(configPath, ['tag', 'add', 'my-proj', 'Neo4j']);
		runVerbInSandbox(configPath, ['tag', 'hide', 'my-proj', 'TypeScript']);
		const result = runVerbInSandbox(configPath, ['tag', 'list', 'my-proj']);
		expect(result.status, result.stderr).toBe(0);
		expect(result.stdout).toMatch(/authored\s+Neo4j \(data\)/);
		expect(result.stdout).toMatch(/suppressed\s+TypeScript/);
		expect(result.stdout).toMatch(/effective\s+Neo4j/);
	});

	it('rejects a malformed slug and never touches other file families', () => {
		const bad = runVerbInSandbox(configPath, ['tag', 'add', 'Bad/Slug', 'Ink']);
		expect(bad.status).toBe(1);
		expect(bad.stderr).toMatch(/kebab-case/i);

		const overlaysSeed =
			"import type { TechOverlay } from './types.js';\n\nexport const techOverlays: TechOverlay[] = [];\n";
		writeFileSync(join(dir, 'tech-overlays.ts'), overlaysSeed);
		runVerbInSandbox(configPath, ['tag', 'add', 'my-proj', 'Ink']);
		expect(readFileSync(join(dir, 'tech-overlays.ts'), 'utf8')).toBe(overlaysSeed);
	});
});

// ---------------------------------------------------------------------------
// drift theme tests
// ---------------------------------------------------------------------------

const SEED_THEMES = [
	"import type { Theme } from './types.js';",
	'',
	'export const themes: Theme[] = [',
	'\t{',
	"\t\tid: 'first-theme',",
	"\t\tname: 'First Theme',",
	"\t\tblurb: 'The original.',",
	"\t\tslugs: ['alpha', 'beta']",
	'\t},',
	'\t{',
	"\t\tid: 'second-theme',",
	"\t\tname: 'Second Theme',",
	"\t\tblurb: 'The other one.',",
	"\t\tslugs: ['gamma', 'delta']",
	'\t}',
	'];',
	''
].join('\n');

describe('drift theme', () => {
	let dir: string;
	let configPath: string;

	beforeEach(() => {
		({ dir, configPath } = makeOverlaySandbox());
		writeFileSync(join(dir, 'themes.ts'), SEED_THEMES);
	});

	afterEach(() => {
		rmSync(dir, { recursive: true, force: true });
	});

	it('create appends a theme with members; duplicate ids exit 1', () => {
		const result = runVerbInSandbox(configPath, [
			'theme',
			'create',
			'new-theme',
			'--name',
			'New Theme',
			'--blurb',
			'Fresh.',
			'--slug',
			'alpha',
			'--slug',
			'gamma'
		]);
		expect(result.status, result.stderr).toBe(0);
		const source = readFileSync(join(dir, 'themes.ts'), 'utf8');
		expect(source).toContain('id: "new-theme"');
		expect(source).toContain('slugs: ["alpha", "gamma"]');

		const duplicate = runVerbInSandbox(configPath, [
			'theme',
			'create',
			'first-theme',
			'--name',
			'X'
		]);
		expect(duplicate.status).toBe(1);
		expect(duplicate.stderr).toMatch(/already exists/i);
	});

	it('create warns below two members and requires --name', () => {
		const thin = runVerbInSandbox(configPath, ['theme', 'create', 'thin-theme', '--name', 'Thin']);
		expect(thin.status, thin.stderr).toBe(0);
		expect(thin.stdout).toMatch(/at least 2/i);

		const nameless = runVerbInSandbox(configPath, ['theme', 'create', 'no-name']);
		expect(nameless.status).toBe(1);
		expect(nameless.stderr).toMatch(/requires --name/i);
	});

	it('edit changes only the named fields, leaving the sibling theme untouched', () => {
		const result = runVerbInSandbox(configPath, [
			'theme',
			'edit',
			'first-theme',
			'--blurb',
			'Rewritten.'
		]);
		expect(result.status, result.stderr).toBe(0);
		const source = readFileSync(join(dir, 'themes.ts'), 'utf8');
		expect(source).toContain('Rewritten.');
		// Prettier may renormalise quotes; assert content, not quote style.
		expect(source).toMatch(/name: ["']First Theme["']/);
		expect(source).toMatch(/id: ["']second-theme["']/);
		expect(source).toContain('The other one.');

		const nothing = runVerbInSandbox(configPath, ['theme', 'edit', 'first-theme']);
		expect(nothing.status).toBe(1);
		expect(nothing.stderr).toMatch(/nothing to change/i);
	});

	it('add and remove manage membership with idempotence and a below-2 warning', () => {
		const add = runVerbInSandbox(configPath, ['theme', 'add', 'first-theme', 'epsilon']);
		expect(add.status, add.stderr).toBe(0);
		expect(readFileSync(join(dir, 'themes.ts'), 'utf8')).toMatch(
			/slugs: \[["']alpha["'], ["']beta["'], ["']epsilon["']\]/
		);

		const again = runVerbInSandbox(configPath, ['theme', 'add', 'first-theme', 'epsilon']);
		expect(again.stdout).toMatch(/already in theme/i);

		runVerbInSandbox(configPath, ['theme', 'remove', 'first-theme', 'epsilon']);
		const below = runVerbInSandbox(configPath, ['theme', 'remove', 'first-theme', 'beta']);
		expect(below.status, below.stderr).toBe(0);
		expect(below.stdout).toMatch(/at least 2/i);

		const absent = runVerbInSandbox(configPath, ['theme', 'remove', 'first-theme', 'zeta']);
		expect(absent.status, absent.stderr).toBe(0);
		expect(absent.stdout).toMatch(/not in theme/i);
	});

	it('delete removes a theme; a missing id is a soft no-op', () => {
		const result = runVerbInSandbox(configPath, ['theme', 'delete', 'second-theme']);
		expect(result.status, result.stderr).toBe(0);
		const source = readFileSync(join(dir, 'themes.ts'), 'utf8');
		expect(source).not.toContain('second-theme');
		expect(source).toContain('first-theme');

		const missing = runVerbInSandbox(configPath, ['theme', 'delete', 'never-existed']);
		expect(missing.status, missing.stderr).toBe(0);
		expect(missing.stdout).toMatch(/nothing to delete/i);
	});

	it('the collection alias dispatches identically, including help', () => {
		const list = runVerbInSandbox(configPath, ['collection', 'list']);
		expect(list.status, list.stderr).toBe(0);
		expect(list.stdout).toMatch(/first-theme/);
		expect(list.stdout).toMatch(/2 themes/);

		const help = runVerbInSandbox(configPath, ['help', 'collection']);
		expect(help.status, help.stderr).toBe(0);
		expect(help.stdout).toMatch(/drift theme/);
	});

	it('exits 1 when themes.ts is missing and never touches other file families', () => {
		const sentinel = readFileSync(join(dir, 'themes.ts'), 'utf8');
		runVerbInSandbox(configPath, ['theme', 'add', 'first-theme', 'epsilon']);
		// themes changed, but nothing else exists to change — now prove the converse:
		writeFileSync(join(dir, 'themes.ts'), sentinel);
		const overlaysSeed =
			"import type { TechOverlay } from './types.js';\n\nexport const techOverlays: TechOverlay[] = [];\n";
		writeFileSync(join(dir, 'tech-overlays.ts'), overlaysSeed);
		runVerbInSandbox(configPath, ['theme', 'edit', 'first-theme', '--name', 'Renamed']);
		expect(readFileSync(join(dir, 'tech-overlays.ts'), 'utf8')).toBe(overlaysSeed);

		rmSync(join(dir, 'themes.ts'));
		const missing = runVerbInSandbox(configPath, ['theme', 'list']);
		expect(missing.status).toBe(1);
		expect(missing.stderr).toMatch(/not found/i);
	});
});

// ---------------------------------------------------------------------------
// drift author field-edit tests
// ---------------------------------------------------------------------------

describe('drift author field edit', () => {
	let dir: string;
	let configPath: string;

	beforeEach(() => {
		({ dir, configPath } = makeOverlaySandbox());
	});

	afterEach(() => {
		rmSync(dir, { recursive: true, force: true });
	});

	it('sets a prose field in place, creating the overlay when absent', () => {
		const result = runVerbInSandbox(configPath, [
			'author',
			'my-proj',
			'tagline',
			'A tool that does one thing well.'
		]);
		expect(result.status, result.stderr).toBe(0);
		const source = readFileSync(join(dir, 'projects', 'my-proj.ts'), 'utf8');
		expect(source).toContain('A tool that does one thing well.');
	});

	it('replaces an existing value and is idempotent on a repeat', () => {
		runVerbInSandbox(configPath, ['author', 'my-proj', 'kind', 'app']);
		runVerbInSandbox(configPath, ['author', 'my-proj', 'kind', 'tool']);
		const source = readFileSync(join(dir, 'projects', 'my-proj.ts'), 'utf8');
		expect(source).toMatch(/kind: ["']tool["']/);
		expect(source).not.toMatch(/kind: ["']app["']/);

		const repeat = runVerbInSandbox(configPath, ['author', 'my-proj', 'kind', 'tool']);
		expect(repeat.stdout).toMatch(/already holds/i);
	});

	// `status` is not among them: the field was decomposed into track × progress
	// plus released/retired/deployed and dropped from AuthoredProject, so the CLI
	// no longer offers it. Scaffolding one wrote a key that fails `bun run check`.
	it('validates enum fields and rejects unknown or flag fields', () => {
		const badKind = runVerbInSandbox(configPath, ['author', 'my-proj', 'kind', 'zombie']);
		expect(badKind.status).toBe(1);
		expect(badKind.stderr).toMatch(/invalid kind 'zombie'/i);

		const retiredField = runVerbInSandbox(configPath, ['author', 'my-proj', 'status', 'archived']);
		expect(retiredField.status).toBe(1);
		expect(retiredField.stderr).toMatch(/unknown or non-scalar field/i);

		const unknown = runVerbInSandbox(configPath, ['author', 'my-proj', 'sparkles', 'yes']);
		expect(unknown.status).toBe(1);
		expect(unknown.stderr).toMatch(/unknown or non-scalar field/i);

		const flag = runVerbInSandbox(configPath, ['author', 'my-proj', 'pin', 'true']);
		expect(flag.status).toBe(1);
		expect(flag.stderr).toMatch(/drift flag my-proj --pin/);
	});

	it('errors when no value is given outside a TTY', () => {
		const result = runVerbInSandbox(configPath, ['author', 'my-proj', 'name']);
		expect(result.status).toBe(1);
		expect(result.stderr).toMatch(/no interactive TTY/i);
	});

	it('the scaffold template writes liveUrl, matching the AuthoredProject type', () => {
		runVerbInSandbox(configPath, ['author', 'template-check']);
		const source = readFileSync(join(dir, 'projects', 'template-check.ts'), 'utf8');
		expect(source).toContain('liveUrl');
		expect(source).not.toContain('repoUrl');
	});

	/**
	 * Every key the scaffold emits must exist on AuthoredProject. The template
	 * once wrote `status: 'wip'`, a survivor of the pre-decomposition model that
	 * was deleted from the type, so `drift author <new-slug>` produced a file
	 * failing `bun run check` the moment it was created.
	 *
	 * Read against the real type rather than a hardcoded list: a list is exactly
	 * what let `status` through, since nobody revisits it when a field is
	 * removed. The old test asserted `liveUrl` was present and `repoUrl` absent,
	 * both true throughout, so it never saw the broken field.
	 */
	it('scaffolds no key that AuthoredProject does not declare', () => {
		runVerbInSandbox(configPath, ['author', 'template-check']);
		const source = readFileSync(join(dir, 'projects', 'template-check.ts'), 'utf8');

		// Top-level keys of the emitted object literal, ignoring commented lines.
		// Indentation-agnostic: the scaffold is prettier-formatted on write, so
		// it may arrive tab- or space-indented depending on the sandbox config.
		const scaffolded = source
			.split('\n')
			.filter((line) => /^\s+[a-zA-Z]+:/.test(line) && !line.trim().startsWith('//'))
			.map((line) => line.trim().split(':')[0]);
		expect(scaffolded.length).toBeGreaterThan(0);

		const types = readFileSync(
			join(import.meta.dirname, '..', 'src', 'lib', 'data', 'types.ts'),
			'utf8'
		);
		const block = types.slice(types.indexOf('export interface AuthoredProject'));
		const declared = new Set(
			[...block.slice(0, block.indexOf('\n}')).matchAll(/^\t(\w+)\??:/gm)].map((m) => m[1])
		);
		expect(declared.size).toBeGreaterThan(0);

		const undeclared = scaffolded.filter((key) => !declared.has(key));
		expect(
			undeclared,
			`scaffolded keys absent from AuthoredProject: ${undeclared.join(', ')}`
		).toEqual([]);
	});

	/**
	 * The scaffold must not pre-author stage or contribution values. Authoring a
	 * value that restates the inference pins no judgement and silently upgrades
	 * a heuristic guess to a confident claim; two tests in data.test.ts fail on
	 * exactly that. A template that scaffolds `contribution: { role: 'solo' }`
	 * into every new overlay manufactures those offenders by default.
	 */
	it('scaffolds no pre-authored stage or contribution value', () => {
		runVerbInSandbox(configPath, ['author', 'template-check']);
		const source = readFileSync(join(dir, 'projects', 'template-check.ts'), 'utf8');
		const uncommented = source
			.split('\n')
			.filter((line) => !line.trim().startsWith('//'))
			.join('\n');

		for (const field of ['track', 'progress', 'released', 'retired', 'contribution']) {
			expect(uncommented, `template pre-authors ${field}`).not.toMatch(
				new RegExp(`^\\s+${field}:`, 'm')
			);
		}
	});
});

// ---------------------------------------------------------------------------
// drift author tests
// ---------------------------------------------------------------------------

describe('drift author', () => {
	let dir: string;
	let configPath: string;

	beforeEach(() => {
		({ dir, configPath } = makeOverlaySandbox());
	});

	afterEach(() => {
		rmSync(dir, { recursive: true, force: true });
	});

	it('creates the overlay when absent', () => {
		const result = runVerbInSandbox(configPath, ['author', 'my-project']);
		expect(result.status, result.stderr).toBe(0);
		expect(result.stdout).toMatch(/created/);

		const overlayPath = join(dir, 'projects', 'my-project.ts');
		const source = readFileSync(overlayPath, 'utf8');
		expect(source).toContain('AuthoredProject');
		expect(source).toContain('export const myProject: AuthoredProject');
		expect(source).toContain('my-project');
	});

	it('generates the correct camelCase binding for a multi-part slug', () => {
		runVerbInSandbox(configPath, ['author', 'those-who-came-before']);
		const source = readFileSync(join(dir, 'projects', 'those-who-came-before.ts'), 'utf8');
		expect(source).toContain('export const thoseWhoCameBefore: AuthoredProject');
	});

	it('never overwrites an existing overlay', () => {
		const overlayPath = join(dir, 'projects', 'existing.ts');
		const sentinel = '// sentinel content — must not change\n';
		writeFileSync(overlayPath, sentinel);

		const result = runVerbInSandbox(configPath, ['author', 'existing']);
		expect(result.status, result.stderr).toBe(0);
		expect(result.stdout).toMatch(/already exists, skipping/);
		expect(readFileSync(overlayPath, 'utf8')).toBe(sentinel);
	});

	it('exits 1 on a missing slug argument', () => {
		const result = runVerbInSandbox(configPath, ['author']);
		expect(result.status).toBe(1);
		expect(result.stderr).toMatch(/usage.*author/i);
	});

	it('exits 1 on a malformed slug (uppercase, spaces)', () => {
		const result = runVerbInSandbox(configPath, ['author', 'Bad Slug']);
		expect(result.status).toBe(1);
		expect(result.stderr).toMatch(/invalid slug/i);
	});

	it('exits 1 on a malformed slug (path traversal attempt)', () => {
		const result = runVerbInSandbox(configPath, ['author', '../escape']);
		expect(result.status).toBe(1);
		expect(result.stderr).toMatch(/invalid slug/i);
	});

	it('template includes the depth-rubric hint', () => {
		runVerbInSandbox(configPath, ['author', 'rubric-test']);
		const source = readFileSync(join(dir, 'projects', 'rubric-test.ts'), 'utf8');
		expect(source).toContain('Depth rubric');
	});

	it('falls back to git core.editor when $EDITOR and $VISUAL are unset', () => {
		// Write a minimal git config that sets core.editor, completely isolated
		// from the real user config so the test is deterministic on any machine.
		const gitConfigPath = join(dir, 'git-config-test');
		writeFileSync(gitConfigPath, '[core]\n\teditor = test-editor-sentinel\n');
		const result = spawnSync(
			'bun',
			['run', checkDriftPath, 'author', 'editor-test', '--no-color'],
			{
				cwd: repoRoot,
				env: {
					...process.env,
					DRIFT_CONFIG: configPath,
					EDITOR: '',
					VISUAL: '',
					// Override git config lookup to our isolated file only.
					GIT_CONFIG_GLOBAL: gitConfigPath,
					GIT_CONFIG_SYSTEM: '/dev/null'
				},
				encoding: 'utf8',
				timeout: 30_000
			}
		);
		// The verb should succeed (exit 0): overlay created, editor resolved.
		// The editor command itself ("test-editor-sentinel") will fail to launch,
		// but spawnSync with shell:true exits non-zero without crashing the verb.
		// What matters: the "No editor found" fallback message must NOT appear.
		expect(result.stdout).not.toMatch(/No editor found/);
		expect(readFileSync(join(dir, 'projects', 'editor-test.ts'), 'utf8')).toContain(
			'AuthoredProject'
		);
	});

	it('prints the "No editor found" message when all editor sources are empty', () => {
		const gitConfigPath = join(dir, 'git-config-empty');
		writeFileSync(gitConfigPath, '[core]\n\t# no editor set\n');
		const result = spawnSync(
			'bun',
			['run', checkDriftPath, 'author', 'no-editor-test', '--no-color'],
			{
				cwd: repoRoot,
				env: {
					...process.env,
					DRIFT_CONFIG: configPath,
					EDITOR: '',
					VISUAL: '',
					GIT_CONFIG_GLOBAL: gitConfigPath,
					GIT_CONFIG_SYSTEM: '/dev/null'
				},
				encoding: 'utf8',
				timeout: 30_000
			}
		);
		// Non-TTY path: should print the plain "Edit the file directly" message
		// (the full TTY editor-open path is exercised manually, not in CI).
		expect(result.status, result.stderr).toBe(0);
		expect(result.stdout).toContain('no-editor-test.ts');
	});
});

// ---------------------------------------------------------------------------
// drift pin tests
// ---------------------------------------------------------------------------

describe('drift flag', () => {
	let dir: string;
	let configPath: string;

	beforeEach(() => {
		({ dir, configPath } = makeOverlaySandbox());
	});

	afterEach(() => {
		rmSync(dir, { recursive: true, force: true });
	});

	// ---- --pin flag -----------------------------------------------------------

	it('--pin creates the overlay and sets pin: true when the overlay is absent', () => {
		const result = runVerbInSandbox(configPath, ['flag', 'fresh-slug', '--pin']);
		expect(result.status, result.stderr).toBe(0);
		expect(result.stdout).toMatch(/pin/i);

		const source = readFileSync(join(dir, 'projects', 'fresh-slug.ts'), 'utf8');
		expect(source).toContain('pin: true');
		expect(source).toContain('fresh-slug');
	});

	it('--pin inserts pin: true into an existing overlay that lacks it, leaving other fields intact', () => {
		const overlayPath = join(dir, 'projects', 'has-no-pin.ts');
		writeFileSync(
			overlayPath,
			[
				"import type { AuthoredProject } from '../types.js';",
				'',
				'export const hasNoPin: AuthoredProject = {',
				"\tslug: 'has-no-pin',",
				"\tname: 'Has No Pin',",
				"\tdescription: 'A test overlay without a pin field.',",
				'\thighlights: [],',
				'\trelationships: [],',
				'\ttags: []',
				'};',
				''
			].join('\n')
		);

		const result = runVerbInSandbox(configPath, ['flag', 'has-no-pin', '--pin']);
		expect(result.status, result.stderr).toBe(0);

		const modified = readFileSync(overlayPath, 'utf8');
		expect(modified).toContain('pin: true');
		// Sibling fields must survive (write-isolation).
		expect(modified).toContain('Has No Pin');
		expect(modified).toContain('A test overlay without a pin field.');
	});

	it('--pin flips pin: false to pin: true', () => {
		const overlayPath = join(dir, 'projects', 'pinned-false.ts');
		writeFileSync(
			overlayPath,
			[
				"import type { AuthoredProject } from '../types.js';",
				'',
				'export const pinnedFalse: AuthoredProject = {',
				"\tslug: 'pinned-false',",
				'\tpin: false,',
				'\thighlights: [],',
				'\trelationships: [],',
				'\ttags: []',
				'};',
				''
			].join('\n')
		);

		const result = runVerbInSandbox(configPath, ['flag', 'pinned-false', '--pin']);
		expect(result.status, result.stderr).toBe(0);

		const modified = readFileSync(overlayPath, 'utf8');
		expect(modified).toContain('pin: true');
		expect(modified).not.toContain('pin: false');
	});

	it('--pin is idempotent when already pin: true', () => {
		const overlayPath = join(dir, 'projects', 'already-pinned.ts');
		writeFileSync(
			overlayPath,
			[
				"import type { AuthoredProject } from '../types.js';",
				'',
				'export const alreadyPinned: AuthoredProject = {',
				"\tslug: 'already-pinned',",
				'\tpin: true,',
				'\thighlights: [],',
				'\trelationships: [],',
				'\ttags: []',
				'};',
				''
			].join('\n')
		);
		const before = readFileSync(overlayPath, 'utf8');

		const result = runVerbInSandbox(configPath, ['flag', 'already-pinned', '--pin']);
		expect(result.status, result.stderr).toBe(0);
		expect(result.stdout).toMatch(/already/i);

		// File bytes must be unchanged.
		expect(readFileSync(overlayPath, 'utf8')).toBe(before);
	});

	// ---- --hide flag ----------------------------------------------------------

	it('--hide creates the overlay and sets hide: true when the overlay is absent', () => {
		const result = runVerbInSandbox(configPath, ['flag', 'hide-me', '--hide']);
		expect(result.status, result.stderr).toBe(0);
		expect(result.stdout).toMatch(/hid/i);

		const source = readFileSync(join(dir, 'projects', 'hide-me.ts'), 'utf8');
		expect(source).toContain('hide: true');
		expect(source).toContain('hide-me');
	});

	it('--hide inserts hide: true independently, leaving a pre-existing pin: true untouched', () => {
		const overlayPath = join(dir, 'projects', 'has-pin-no-hide.ts');
		writeFileSync(
			overlayPath,
			[
				"import type { AuthoredProject } from '../types.js';",
				'',
				'export const hasPinNoHide: AuthoredProject = {',
				"\tslug: 'has-pin-no-hide',",
				'\tpin: true,',
				'\thighlights: [],',
				'\trelationships: [],',
				'\ttags: []',
				'};',
				''
			].join('\n')
		);

		const result = runVerbInSandbox(configPath, ['flag', 'has-pin-no-hide', '--hide']);
		expect(result.status, result.stderr).toBe(0);

		const modified = readFileSync(overlayPath, 'utf8');
		expect(modified).toContain('hide: true');
		// Pre-existing pin must survive.
		expect(modified).toContain('pin: true');
	});

	it('--hide is idempotent when already hide: true', () => {
		const overlayPath = join(dir, 'projects', 'already-hidden.ts');
		writeFileSync(
			overlayPath,
			[
				"import type { AuthoredProject } from '../types.js';",
				'',
				'export const alreadyHidden: AuthoredProject = {',
				"\tslug: 'already-hidden',",
				'\thide: true,',
				'\thighlights: [],',
				'\trelationships: [],',
				'\ttags: []',
				'};',
				''
			].join('\n')
		);
		const before = readFileSync(overlayPath, 'utf8');

		const result = runVerbInSandbox(configPath, ['flag', 'already-hidden', '--hide']);
		expect(result.status, result.stderr).toBe(0);
		expect(result.stdout).toMatch(/already/i);

		// File bytes must be unchanged.
		expect(readFileSync(overlayPath, 'utf8')).toBe(before);
	});

	// ---- validation -----------------------------------------------------------

	it('exits 1 on a missing slug argument', () => {
		const result = runVerbInSandbox(configPath, ['flag']);
		expect(result.status).toBe(1);
		expect(result.stderr).toMatch(/usage.*flag/i);
	});

	it('exits 1 when neither --pin nor --hide is given', () => {
		const result = runVerbInSandbox(configPath, ['flag', 'iris']);
		expect(result.status).toBe(1);
		expect(result.stderr).toMatch(/--pin|--hide/i);
	});

	it('exits 1 when both --pin and --hide are given', () => {
		const result = runVerbInSandbox(configPath, ['flag', 'iris', '--pin', '--hide']);
		expect(result.status).toBe(1);
		expect(result.stderr).toMatch(/mutually exclusive/i);
	});

	it('exits 1 on a malformed slug', () => {
		const result = runVerbInSandbox(configPath, ['flag', 'Bad/Slug', '--pin']);
		expect(result.status).toBe(1);
		expect(result.stderr).toMatch(/invalid slug/i);
	});

	it('the modified overlay has balanced braces after --pin', () => {
		runVerbInSandbox(configPath, ['flag', 'importable', '--pin']);
		const source = readFileSync(join(dir, 'projects', 'importable.ts'), 'utf8');
		expect(source).toContain('pin: true');
		const openBraces = (source.match(/\{/g) ?? []).length;
		const closeBraces = (source.match(/\}/g) ?? []).length;
		expect(openBraces).toBe(closeBraces);
	});

	it('the modified overlay has balanced braces after --hide', () => {
		runVerbInSandbox(configPath, ['flag', 'importable-hide', '--hide']);
		const source = readFileSync(join(dir, 'projects', 'importable-hide.ts'), 'utf8');
		expect(source).toContain('hide: true');
		const openBraces = (source.match(/\{/g) ?? []).length;
		const closeBraces = (source.match(/\}/g) ?? []).length;
		expect(openBraces).toBe(closeBraces);
	});
});

// ---------------------------------------------------------------------------
// drift relate tests
// ---------------------------------------------------------------------------

describe('drift relate', () => {
	let dir: string;
	let configPath: string;

	beforeEach(() => {
		({ dir, configPath } = makeOverlaySandbox());
	});

	afterEach(() => {
		rmSync(dir, { recursive: true, force: true });
	});

	// ---- project mode -----------------------------------------------------

	it('project mode creates the overlay and appends a relationship when absent', () => {
		const result = runVerbInSandbox(configPath, [
			'relate',
			'project',
			'lonely',
			'powers',
			'nib',
			'--note',
			'Feeds nib somehow.'
		]);
		expect(result.status, result.stderr).toBe(0);
		expect(result.stdout).toMatch(/related/i);

		const source = readFileSync(join(dir, 'projects', 'lonely.ts'), 'utf8');
		expect(source).toContain('kind: "powers"');
		expect(source).toContain('target: "nib"');
		expect(source).toContain('Feeds nib somehow.');
	});

	it('project mode appends to a populated relationships array, leaving the existing entry intact', () => {
		const overlayPath = join(dir, 'projects', 'nib.ts');
		writeFileSync(
			overlayPath,
			[
				"import type { AuthoredProject } from '../types.js';",
				'',
				'export const nib: AuthoredProject = {',
				"\tslug: 'nib',",
				'\thighlights: [],',
				'\trelationships: [',
				'\t\t{',
				"\t\t\tkind: 'powers',",
				"\t\t\ttarget: 'the-work',",
				"\t\t\tnote: 'Existing note.'",
				'\t\t}',
				'\t],',
				'\ttags: []',
				'};',
				''
			].join('\n')
		);

		const result = runVerbInSandbox(configPath, ['relate', 'project', 'nib', 'related', 'lonely']);
		expect(result.status, result.stderr).toBe(0);

		const modified = readFileSync(overlayPath, 'utf8');
		expect(modified).toContain('target: "the-work"');
		expect(modified).toContain('Existing note.');
		expect(modified).toContain('kind: "related"');
		expect(modified).toContain('target: "lonely"');
	});

	it('project mode inserts a relationships property when the overlay has none', () => {
		const overlayPath = join(dir, 'projects', 'no-relationships.ts');
		writeFileSync(
			overlayPath,
			[
				"import type { AuthoredProject } from '../types.js';",
				'',
				'export const noRelationships: AuthoredProject = {',
				"\tslug: 'no-relationships',",
				'\thighlights: [],',
				'\ttags: []',
				'};',
				''
			].join('\n')
		);

		const result = runVerbInSandbox(configPath, [
			'relate',
			'project',
			'no-relationships',
			'related',
			'lonely'
		]);
		expect(result.status, result.stderr).toBe(0);

		const modified = readFileSync(overlayPath, 'utf8');
		expect(modified).toContain('relationships');
		expect(modified).toContain('target: "lonely"');
	});

	it('project mode is idempotent on an identical (kind, target) pair', () => {
		runVerbInSandbox(configPath, ['relate', 'project', 'nib', 'powers', 'the-work']);
		const before = readFileSync(join(dir, 'projects', 'nib.ts'), 'utf8');

		const result = runVerbInSandbox(configPath, ['relate', 'project', 'nib', 'powers', 'the-work']);
		expect(result.status, result.stderr).toBe(0);
		expect(result.stdout).toMatch(/already/i);
		expect(readFileSync(join(dir, 'projects', 'nib.ts'), 'utf8')).toBe(before);
	});

	it('prints the reciprocal reminder after a "powers" write', () => {
		const result = runVerbInSandbox(configPath, ['relate', 'project', 'nib', 'powers', 'the-work']);
		expect(result.status, result.stderr).toBe(0);
		expect(result.stdout).toMatch(/extracted-from nib/);
	});

	it('prints the reciprocal reminder after an "extracted-from" write', () => {
		const result = runVerbInSandbox(configPath, [
			'relate',
			'project',
			'the-work',
			'extracted-from',
			'nib'
		]);
		expect(result.status, result.stderr).toBe(0);
		expect(result.stdout).toMatch(/powers the-work/);
	});

	it('does not print a reciprocal reminder for a "related" write', () => {
		const result = runVerbInSandbox(configPath, ['relate', 'project', 'nib', 'related', 'lonely']);
		expect(result.status, result.stderr).toBe(0);
		expect(result.stdout).not.toMatch(/Reciprocal/);
	});

	// ---- tech mode ----------------------------------------------------------

	it('tech mode appends a relationship to the exported array', () => {
		writeFileSync(
			join(dir, 'tech-relationships.ts'),
			[
				"import type { TechRelationship } from './types.js';",
				'',
				'export const techRelationships: TechRelationship[] = [];',
				''
			].join('\n')
		);

		const result = runVerbInSandbox(configPath, [
			'relate',
			'tech',
			'Ink',
			'leads-to',
			'inkjs',
			'--note',
			'Ink needs a runtime.'
		]);
		expect(result.status, result.stderr).toBe(0);

		const modified = readFileSync(join(dir, 'tech-relationships.ts'), 'utf8');
		expect(modified).toContain('kind: "leads-to"');
		expect(modified).toContain('source: "Ink"');
		expect(modified).toContain('target: "inkjs"');
		expect(modified).toContain('Ink needs a runtime.');
	});

	it('tech mode appends to a populated array, leaving existing entries intact', () => {
		writeFileSync(
			join(dir, 'tech-relationships.ts'),
			[
				"import type { TechRelationship } from './types.js';",
				'',
				'export const techRelationships: TechRelationship[] = [',
				'\t{',
				"\t\tkind: 'replaced-by',",
				"\t\tsource: 'Node.js',",
				"\t\ttarget: 'Bun'",
				'\t}',
				'];',
				''
			].join('\n')
		);

		const result = runVerbInSandbox(configPath, ['relate', 'tech', 'Deno', 'leads-to', 'Oak']);
		expect(result.status, result.stderr).toBe(0);

		const modified = readFileSync(join(dir, 'tech-relationships.ts'), 'utf8');
		expect(modified).toContain('source: "Node.js"');
		expect(modified).toContain('target: "Bun"');
		expect(modified).toContain('source: "Deno"');
		expect(modified).toContain('target: "Oak"');
	});

	it('tech mode is idempotent on an identical (kind, source, target) triple', () => {
		writeFileSync(
			join(dir, 'tech-relationships.ts'),
			[
				"import type { TechRelationship } from './types.js';",
				'',
				'export const techRelationships: TechRelationship[] = [];',
				''
			].join('\n')
		);
		runVerbInSandbox(configPath, ['relate', 'tech', 'Deno', 'leads-to', 'Oak']);
		const before = readFileSync(join(dir, 'tech-relationships.ts'), 'utf8');

		const result = runVerbInSandbox(configPath, ['relate', 'tech', 'Deno', 'leads-to', 'Oak']);
		expect(result.status, result.stderr).toBe(0);
		expect(result.stdout).toMatch(/already/i);
		expect(readFileSync(join(dir, 'tech-relationships.ts'), 'utf8')).toBe(before);
	});

	it('tech mode resolves label casing to the canonical tag labels', () => {
		writeFileSync(
			join(dir, 'tech-relationships.ts'),
			[
				"import type { TechRelationship } from './types.js';",
				'',
				'export const techRelationships: TechRelationship[] = [];',
				''
			].join('\n')
		);

		const result = runVerbInSandbox(configPath, ['relate', 'tech', 'ink', 'leads-to', 'INKJS']);
		expect(result.status, result.stderr).toBe(0);
		expect(result.stdout).toMatch(/Using 'Ink' for 'ink'/);
		expect(result.stdout).toMatch(/Using 'inkjs' for 'INKJS'/);

		const modified = readFileSync(join(dir, 'tech-relationships.ts'), 'utf8');
		expect(modified).toContain('source: "Ink"');
		expect(modified).toContain('target: "inkjs"');
		expect(modified).not.toContain('"INKJS"');
	});

	it('tech mode is idempotent across label casings', () => {
		writeFileSync(
			join(dir, 'tech-relationships.ts'),
			[
				"import type { TechRelationship } from './types.js';",
				'',
				'export const techRelationships: TechRelationship[] = [];',
				''
			].join('\n')
		);
		runVerbInSandbox(configPath, ['relate', 'tech', 'Deno', 'leads-to', 'Oak']);
		const before = readFileSync(join(dir, 'tech-relationships.ts'), 'utf8');

		const result = runVerbInSandbox(configPath, ['relate', 'tech', 'deno', 'leads-to', 'oak']);
		expect(result.status, result.stderr).toBe(0);
		expect(result.stdout).toMatch(/already/i);
		expect(readFileSync(join(dir, 'tech-relationships.ts'), 'utf8')).toBe(before);
	});

	it('tech mode removes an edge located with different casing', () => {
		writeFileSync(
			join(dir, 'tech-relationships.ts'),
			[
				"import type { TechRelationship } from './types.js';",
				'',
				'export const techRelationships: TechRelationship[] = [',
				'\t{',
				"\t\tkind: 'leads-to',",
				"\t\tsource: 'Deno',",
				"\t\ttarget: 'Oak'",
				'\t}',
				'];',
				''
			].join('\n')
		);

		const result = runVerbInSandbox(configPath, [
			'relate',
			'tech',
			'deno',
			'leads-to',
			'oak',
			'--remove'
		]);
		expect(result.status, result.stderr).toBe(0);
		expect(result.stdout).toMatch(/removed/i);
		expect(readFileSync(join(dir, 'tech-relationships.ts'), 'utf8')).not.toContain("'Deno'");
	});

	it('tech mode exits 1 on an unknown label when adding', () => {
		writeFileSync(
			join(dir, 'tech-relationships.ts'),
			[
				"import type { TechRelationship } from './types.js';",
				'',
				'export const techRelationships: TechRelationship[] = [];',
				''
			].join('\n')
		);

		const result = runVerbInSandbox(configPath, ['relate', 'tech', 'Deno', 'leads-to', 'Oka']);
		expect(result.status).toBe(1);
		expect(result.stderr).toMatch(/unknown tech label 'Oka'/i);
	});

	it('tech mode rejects a self-edge spelled with different casings', () => {
		const result = runVerbInSandbox(configPath, ['relate', 'tech', 'Deno', 'leads-to', 'deno']);
		expect(result.status).toBe(1);
		expect(result.stderr).toMatch(/cannot relate to itself/i);
	});

	it('tech mode exits 1 when tech-relationships.ts is missing', () => {
		const result = runVerbInSandbox(configPath, ['relate', 'tech', 'Deno', 'leads-to', 'Oak']);
		expect(result.status).toBe(1);
		expect(result.stderr).toMatch(/not found/i);
	});

	// ---- validation -----------------------------------------------------------

	it('exits 1 when the mode is neither "project" nor "tech"', () => {
		const result = runVerbInSandbox(configPath, ['relate', 'bogus', 'nib', 'powers', 'the-work']);
		expect(result.status).toBe(1);
		expect(result.stderr).toMatch(/project.*tech/i);
	});

	it('exits 1 on a missing argument', () => {
		const result = runVerbInSandbox(configPath, ['relate', 'project', 'nib', 'powers']);
		expect(result.status).toBe(1);
		expect(result.stderr).toMatch(/missing arguments/i);
	});

	it('exits 1 on an invalid project relationship kind', () => {
		const result = runVerbInSandbox(configPath, [
			'relate',
			'project',
			'nib',
			'bogus-kind',
			'the-work'
		]);
		expect(result.status).toBe(1);
		expect(result.stderr).toMatch(/invalid kind/i);
	});

	it('exits 1 on an invalid tech relationship kind', () => {
		const result = runVerbInSandbox(configPath, ['relate', 'tech', 'Deno', 'bogus-kind', 'Oak']);
		expect(result.status).toBe(1);
		expect(result.stderr).toMatch(/invalid kind/i);
	});

	it('exits 1 on a project self-edge', () => {
		const result = runVerbInSandbox(configPath, ['relate', 'project', 'nib', 'related', 'nib']);
		expect(result.status).toBe(1);
		expect(result.stderr).toMatch(/cannot relate to itself/i);
	});

	it('exits 1 on a tech self-edge', () => {
		const result = runVerbInSandbox(configPath, ['relate', 'tech', 'Deno', 'leads-to', 'Deno']);
		expect(result.status).toBe(1);
		expect(result.stderr).toMatch(/cannot relate to itself/i);
	});

	it('exits 1 on a malformed project slug', () => {
		const result = runVerbInSandbox(configPath, [
			'relate',
			'project',
			'Bad/Slug',
			'powers',
			'the-work'
		]);
		expect(result.status).toBe(1);
		expect(result.stderr).toMatch(/kebab-case/i);
	});

	it('the modified overlay has balanced braces after a project-mode write', () => {
		runVerbInSandbox(configPath, ['relate', 'project', 'balanced', 'powers', 'the-work']);
		const source = readFileSync(join(dir, 'projects', 'balanced.ts'), 'utf8');
		const openBraces = (source.match(/\{/g) ?? []).length;
		const closeBraces = (source.match(/\}/g) ?? []).length;
		expect(openBraces).toBe(closeBraces);
	});

	// ---- project mode: --remove ----------------------------------------------

	function writeNibWithRelationships(dir: string, relationships: string[]): string {
		const overlayPath = join(dir, 'projects', 'nib.ts');
		writeFileSync(
			overlayPath,
			[
				"import type { AuthoredProject } from '../types.js';",
				'',
				'export const nib: AuthoredProject = {',
				"\tslug: 'nib',",
				'\thighlights: [],',
				'\trelationships: [',
				...relationships,
				'\t],',
				'\ttags: []',
				'};',
				''
			].join('\n')
		);
		return overlayPath;
	}

	it('--remove deletes an existing project edge, leaving siblings intact', () => {
		const overlayPath = writeNibWithRelationships(dir, [
			"\t\t{ kind: 'powers', target: 'the-work', note: 'Existing note.' },",
			"\t\t{ kind: 'related', target: 'flyt' },"
		]);

		const result = runVerbInSandbox(configPath, [
			'relate',
			'project',
			'nib',
			'powers',
			'the-work',
			'--remove'
		]);
		expect(result.status, result.stderr).toBe(0);
		expect(result.stdout).toMatch(/removed/i);

		const modified = readFileSync(overlayPath, 'utf8');
		expect(modified).not.toContain('the-work');
		expect(modified).toContain('target: "flyt"');
		const openBraces = (modified.match(/\{/g) ?? []).length;
		const closeBraces = (modified.match(/\}/g) ?? []).length;
		expect(openBraces).toBe(closeBraces);
	});

	it('--remove on the first of several edges leaves the rest intact', () => {
		const overlayPath = writeNibWithRelationships(dir, [
			"\t\t{ kind: 'powers', target: 'the-work' },",
			"\t\t{ kind: 'related', target: 'flyt' },",
			"\t\t{ kind: 'related', target: 'lonely' },"
		]);

		const result = runVerbInSandbox(configPath, [
			'relate',
			'project',
			'nib',
			'powers',
			'the-work',
			'--remove'
		]);
		expect(result.status, result.stderr).toBe(0);

		const modified = readFileSync(overlayPath, 'utf8');
		expect(modified).not.toContain('the-work');
		expect(modified).toContain('target: "flyt"');
		expect(modified).toContain('target: "lonely"');
		const openBraces = (modified.match(/\{/g) ?? []).length;
		const closeBraces = (modified.match(/\}/g) ?? []).length;
		expect(openBraces).toBe(closeBraces);
	});

	it('--remove on the last remaining edge leaves relationships: []', () => {
		const overlayPath = writeNibWithRelationships(dir, [
			"\t\t{ kind: 'powers', target: 'the-work' },"
		]);

		const result = runVerbInSandbox(configPath, [
			'relate',
			'project',
			'nib',
			'powers',
			'the-work',
			'--remove'
		]);
		expect(result.status, result.stderr).toBe(0);

		const modified = readFileSync(overlayPath, 'utf8');
		expect(modified).not.toContain('the-work');
		expect(modified).toMatch(/relationships:\s*\[\]/);
		const openBraces = (modified.match(/\{/g) ?? []).length;
		const closeBraces = (modified.match(/\}/g) ?? []).length;
		expect(openBraces).toBe(closeBraces);
	});

	it('--remove on a nonexistent edge is a soft no-op', () => {
		const overlayPath = writeNibWithRelationships(dir, [
			"\t\t{ kind: 'powers', target: 'the-work' },"
		]);
		const before = readFileSync(overlayPath, 'utf8');

		const result = runVerbInSandbox(configPath, [
			'relate',
			'project',
			'nib',
			'related',
			'flyt',
			'--remove'
		]);
		expect(result.status, result.stderr).toBe(0);
		expect(result.stdout).toMatch(/not found|nothing to remove/i);
		expect(readFileSync(overlayPath, 'utf8')).toBe(before);
	});

	it('--remove on a slug with no overlay is a soft no-op and does not create one', () => {
		const result = runVerbInSandbox(configPath, [
			'relate',
			'project',
			'ghost-project',
			'powers',
			'the-work',
			'--remove'
		]);
		expect(result.status, result.stderr).toBe(0);
		expect(result.stdout).toMatch(/nothing to remove/i);
		expect(existsSync(join(dir, 'projects', 'ghost-project.ts'))).toBe(false);
	});

	it('--remove prints the reciprocal reminder for "powers"', () => {
		writeNibWithRelationships(dir, ["\t\t{ kind: 'powers', target: 'the-work' },"]);
		const result = runVerbInSandbox(configPath, [
			'relate',
			'project',
			'nib',
			'powers',
			'the-work',
			'--remove'
		]);
		expect(result.status, result.stderr).toBe(0);
		expect(result.stdout).toMatch(/extracted-from nib.*--remove/);
	});

	it('--remove does not print a reciprocal reminder for "related"', () => {
		writeNibWithRelationships(dir, ["\t\t{ kind: 'related', target: 'flyt' },"]);
		const result = runVerbInSandbox(configPath, [
			'relate',
			'project',
			'nib',
			'related',
			'flyt',
			'--remove'
		]);
		expect(result.status, result.stderr).toBe(0);
		expect(result.stdout).not.toMatch(/Reciprocal/);
	});

	// ---- project mode: --edit -------------------------------------------------

	it('--edit --note changes only the note, leaving kind and siblings intact', () => {
		const overlayPath = writeNibWithRelationships(dir, [
			"\t\t{ kind: 'powers', target: 'the-work', note: 'Old note.' },",
			"\t\t{ kind: 'related', target: 'flyt' },"
		]);

		const result = runVerbInSandbox(configPath, [
			'relate',
			'project',
			'nib',
			'powers',
			'the-work',
			'--edit',
			'--note',
			'New note.'
		]);
		expect(result.status, result.stderr).toBe(0);
		expect(result.stdout).toMatch(/edited/i);

		const modified = readFileSync(overlayPath, 'utf8');
		expect(modified).toContain('kind: "powers"');
		expect(modified).toContain('New note.');
		expect(modified).not.toContain('Old note.');
		expect(modified).toContain('target: "flyt"');
	});

	it('--edit --kind changes only the kind, leaving the note intact', () => {
		const overlayPath = writeNibWithRelationships(dir, [
			"\t\t{ kind: 'powers', target: 'the-work', note: 'Keep me.' },"
		]);

		const result = runVerbInSandbox(configPath, [
			'relate',
			'project',
			'nib',
			'powers',
			'the-work',
			'--edit',
			'--kind',
			'related'
		]);
		expect(result.status, result.stderr).toBe(0);

		const modified = readFileSync(overlayPath, 'utf8');
		expect(modified).toContain('kind: "related"');
		expect(modified).not.toContain('kind: "powers"');
		expect(modified).toContain('Keep me.');
	});

	it('--edit on a nonexistent edge exits 1', () => {
		const overlayPath = writeNibWithRelationships(dir, [
			"\t\t{ kind: 'powers', target: 'the-work' },"
		]);
		const before = readFileSync(overlayPath, 'utf8');

		const result = runVerbInSandbox(configPath, [
			'relate',
			'project',
			'nib',
			'related',
			'flyt',
			'--edit',
			'--note',
			'x'
		]);
		expect(result.status).toBe(1);
		expect(result.stderr).toMatch(/not found/i);
		expect(readFileSync(overlayPath, 'utf8')).toBe(before);
	});

	it('--edit prints the reciprocal reminder when the kind changes to/from powers or extracted-from', () => {
		writeNibWithRelationships(dir, ["\t\t{ kind: 'powers', target: 'the-work' },"]);
		const result = runVerbInSandbox(configPath, [
			'relate',
			'project',
			'nib',
			'powers',
			'the-work',
			'--edit',
			'--kind',
			'related'
		]);
		expect(result.status, result.stderr).toBe(0);
		expect(result.stdout).toMatch(/Reciprocal/);
	});

	it('--edit does not print a reciprocal reminder for a note-only change', () => {
		writeNibWithRelationships(dir, ["\t\t{ kind: 'related', target: 'flyt' },"]);
		const result = runVerbInSandbox(configPath, [
			'relate',
			'project',
			'nib',
			'related',
			'flyt',
			'--edit',
			'--note',
			'a new note'
		]);
		expect(result.status, result.stderr).toBe(0);
		expect(result.stdout).not.toMatch(/Reciprocal/);
	});

	// ---- validation: --remove / --edit -----------------------------------------

	it('exits 1 when --remove and --edit are both given', () => {
		writeNibWithRelationships(dir, ["\t\t{ kind: 'powers', target: 'the-work' },"]);
		const result = runVerbInSandbox(configPath, [
			'relate',
			'project',
			'nib',
			'powers',
			'the-work',
			'--remove',
			'--edit'
		]);
		expect(result.status).toBe(1);
		expect(result.stderr).toMatch(/mutually exclusive/i);
	});

	it('exits 1 when --edit is given with neither --kind nor --note', () => {
		writeNibWithRelationships(dir, ["\t\t{ kind: 'powers', target: 'the-work' },"]);
		const result = runVerbInSandbox(configPath, [
			'relate',
			'project',
			'nib',
			'powers',
			'the-work',
			'--edit'
		]);
		expect(result.status).toBe(1);
		expect(result.stderr).toMatch(/nothing to change/i);
	});

	it('exits 1 on an invalid --kind for --edit', () => {
		writeNibWithRelationships(dir, ["\t\t{ kind: 'powers', target: 'the-work' },"]);
		const result = runVerbInSandbox(configPath, [
			'relate',
			'project',
			'nib',
			'powers',
			'the-work',
			'--edit',
			'--kind',
			'bogus-kind'
		]);
		expect(result.status).toBe(1);
		expect(result.stderr).toMatch(/invalid --kind/i);
	});

	// ---- tech mode: --remove / --edit -------------------------------------------

	function writeTechRelationships(dir: string, entries: string[]): string {
		const path = join(dir, 'tech-relationships.ts');
		writeFileSync(
			path,
			[
				"import type { TechRelationship } from './types.js';",
				'',
				'export const techRelationships: TechRelationship[] = [',
				...entries,
				'];',
				''
			].join('\n')
		);
		return path;
	}

	it('tech mode --remove deletes an existing edge, leaving siblings intact', () => {
		const path = writeTechRelationships(dir, [
			"\t{ kind: 'leads-to', source: 'Deno', target: 'Oak', note: 'Note.' },",
			"\t{ kind: 'replaced-by', source: 'Node.js', target: 'Bun' },"
		]);

		const result = runVerbInSandbox(configPath, [
			'relate',
			'tech',
			'Deno',
			'leads-to',
			'Oak',
			'--remove'
		]);
		expect(result.status, result.stderr).toBe(0);
		expect(result.stdout).toMatch(/removed/i);

		const modified = readFileSync(path, 'utf8');
		expect(modified).not.toContain('source: "Deno"');
		expect(modified).toContain('source: "Node.js"');
		const openBraces = (modified.match(/\{/g) ?? []).length;
		const closeBraces = (modified.match(/\}/g) ?? []).length;
		expect(openBraces).toBe(closeBraces);
	});

	it('tech mode --remove on a nonexistent edge is a soft no-op', () => {
		const path = writeTechRelationships(dir, [
			"\t{ kind: 'leads-to', source: 'Deno', target: 'Oak' },"
		]);
		const before = readFileSync(path, 'utf8');

		const result = runVerbInSandbox(configPath, [
			'relate',
			'tech',
			'Deno',
			'replaced-by',
			'Oak',
			'--remove'
		]);
		expect(result.status, result.stderr).toBe(0);
		expect(result.stdout).toMatch(/not found|nothing to remove/i);
		expect(readFileSync(path, 'utf8')).toBe(before);
	});

	it('tech mode --edit --note changes only the note', () => {
		const path = writeTechRelationships(dir, [
			"\t{ kind: 'leads-to', source: 'Deno', target: 'Oak', note: 'Old.' },"
		]);

		const result = runVerbInSandbox(configPath, [
			'relate',
			'tech',
			'Deno',
			'leads-to',
			'Oak',
			'--edit',
			'--note',
			'New.'
		]);
		expect(result.status, result.stderr).toBe(0);

		const modified = readFileSync(path, 'utf8');
		expect(modified).toContain('kind: "leads-to"');
		expect(modified).toContain('New.');
		expect(modified).not.toContain('Old.');
	});

	it('tech mode --edit --kind changes only the kind', () => {
		const path = writeTechRelationships(dir, [
			"\t{ kind: 'leads-to', source: 'Deno', target: 'Oak' },"
		]);

		const result = runVerbInSandbox(configPath, [
			'relate',
			'tech',
			'Deno',
			'leads-to',
			'Oak',
			'--edit',
			'--kind',
			'replaced-by'
		]);
		expect(result.status, result.stderr).toBe(0);

		const modified = readFileSync(path, 'utf8');
		expect(modified).toContain('kind: "replaced-by"');
		expect(modified).not.toContain('kind: "leads-to"');
	});

	it('tech mode --edit on a nonexistent edge exits 1', () => {
		const path = writeTechRelationships(dir, [
			"\t{ kind: 'leads-to', source: 'Deno', target: 'Oak' },"
		]);
		const before = readFileSync(path, 'utf8');

		const result = runVerbInSandbox(configPath, [
			'relate',
			'tech',
			'Deno',
			'replaced-by',
			'Oak',
			'--edit',
			'--note',
			'x'
		]);
		expect(result.status).toBe(1);
		expect(result.stderr).toMatch(/not found/i);
		expect(readFileSync(path, 'utf8')).toBe(before);
	});

	it('tech mode --remove never prints a reciprocal reminder', () => {
		writeTechRelationships(dir, ["\t{ kind: 'leads-to', source: 'Deno', target: 'Oak' },"]);
		const result = runVerbInSandbox(configPath, [
			'relate',
			'tech',
			'Deno',
			'leads-to',
			'Oak',
			'--remove'
		]);
		expect(result.status, result.stderr).toBe(0);
		expect(result.stdout).not.toMatch(/Reciprocal/);
	});
});

// ---------------------------------------------------------------------------
// drift audit tests
// ---------------------------------------------------------------------------

/**
 * Writes a type-import-free fixture overlay into the sandbox projects/ dir.
 * Uses plain export const (no import type) so Bun can load it from a temp dir
 * without resolving the relative '../types.js' path.
 */
function writeFixture(
	dir: string,
	slug: string,
	fields: {
		description?: string;
		highlights?: string[];
		role?: string;
		contributionNote?: string;
		tagline?: string;
		blurb?: string;
	}
) {
	const {
		description = '',
		highlights = [],
		role = 'solo',
		contributionNote,
		tagline,
		blurb
	} = fields;
	const contribution = contributionNote
		? `{ role: '${role}', contributionNote: ${JSON.stringify(contributionNote)} }`
		: `{ role: '${role}' }`;
	const binding = slug.replace(/-([a-z0-9])/g, (_: string, c: string) => c.toUpperCase());
	const source = [
		`export const ${binding} = {`,
		`\tslug: ${JSON.stringify(slug)},`,
		tagline !== undefined ? `\ttagline: ${JSON.stringify(tagline)},` : null,
		blurb !== undefined ? `\tblurb: ${JSON.stringify(blurb)},` : null,
		`\tdescription: ${JSON.stringify(description)},`,
		`\thighlights: ${JSON.stringify(highlights)},`,
		`\tcontribution: ${contribution}`,
		'};',
		''
	]
		.filter((line) => line !== null)
		.join('\n');
	writeFileSync(join(dir, 'projects', `${slug}.ts`), source);
}

describe('drift audit', () => {
	let dir: string;
	let configPath: string;

	beforeEach(() => {
		({ dir, configPath } = makeOverlaySandbox());
	});

	afterEach(() => {
		rmSync(dir, { recursive: true, force: true });
	});

	function runAuditJSON(): { summary: Record<string, number>; entries: Record<string, unknown>[] } {
		const result = runVerbInSandbox(configPath, ['audit', '--json']);
		expect(result.status, result.stderr).toBe(0);
		return JSON.parse(result.stdout);
	}

	it('assigns Thin tier when description < 40 words and <= 2 highlights', () => {
		writeFixture(dir, 'thin-entry', {
			description: 'A short description that is under forty words.',
			highlights: ['one point']
		});
		const { entries } = runAuditJSON();
		const entry = entries.find((e: Record<string, unknown>) => e.slug === 'thin-entry');
		expect(entry?.tier).toBe('Thin');
	});

	it('assigns Full tier when description >= 80 words and >= 4 highlights', () => {
		const longDesc = Array(20).fill('word').join(' '); // 20 words — below threshold
		const fullDesc = Array(85).fill('word').join(' '); // 85 words — above threshold
		writeFixture(dir, 'full-entry', {
			description: fullDesc,
			highlights: ['h1', 'h2', 'h3', 'h4', 'h5']
		});
		const { entries } = runAuditJSON();
		const entry = entries.find((e: Record<string, unknown>) => e.slug === 'full-entry');
		expect(entry?.tier).toBe('Full');
		void longDesc; // used above to document the test logic
	});

	it('assigns Partial tier when description is 40-79 words', () => {
		const partialDesc = Array(55).fill('word').join(' ');
		writeFixture(dir, 'partial-entry', {
			description: partialDesc,
			highlights: ['h1', 'h2', 'h3', 'h4']
		});
		const { entries } = runAuditJSON();
		const entry = entries.find((e: Record<string, unknown>) => e.slug === 'partial-entry');
		expect(entry?.tier).toBe('Partial');
	});

	it('worst-axis rule: long description + 2 highlights => Thin (highlights dominate)', () => {
		const longDesc = Array(120).fill('word').join(' ');
		writeFixture(dir, 'worst-axis', {
			description: longDesc,
			highlights: ['one', 'two']
		});
		const { entries } = runAuditJSON();
		const entry = entries.find((e: Record<string, unknown>) => e.slug === 'worst-axis');
		expect(entry?.tier).toBe('Thin');
	});

	it('team-note axis: lead with no contributionNote => Thin despite strong desc+highlights', () => {
		const fullDesc = Array(90).fill('word').join(' ');
		writeFixture(dir, 'team-no-note', {
			description: fullDesc,
			highlights: ['h1', 'h2', 'h3', 'h4', 'h5'],
			role: 'lead'
		});
		const { entries } = runAuditJSON();
		const entry = entries.find((e: Record<string, unknown>) => e.slug === 'team-no-note');
		expect(entry?.tier).toBe('Thin');
	});

	it('team-note axis: lead with contributionNote => Full', () => {
		const fullDesc = Array(90).fill('word').join(' ');
		writeFixture(dir, 'team-with-note', {
			description: fullDesc,
			highlights: ['h1', 'h2', 'h3', 'h4', 'h5'],
			role: 'lead',
			contributionNote: 'Led 24 PRs on a SvelteKit platform, drove the architecture.'
		});
		const { entries } = runAuditJSON();
		const entry = entries.find((e: Record<string, unknown>) => e.slug === 'team-with-note');
		expect(entry?.tier).toBe('Full');
	});

	it('summary counts match the entries', () => {
		writeFixture(dir, 'thin-1', { description: 'Short.', highlights: [] });
		const fullDesc = Array(90).fill('word').join(' ');
		writeFixture(dir, 'full-1', { description: fullDesc, highlights: ['h1', 'h2', 'h3', 'h4'] });
		writeFixture(dir, 'full-2', {
			description: fullDesc,
			highlights: ['h1', 'h2', 'h3', 'h4', 'h5']
		});

		const { summary, entries } = runAuditJSON();
		expect(summary.Thin).toBe(1);
		expect(summary.Full).toBe(2);
		expect(entries).toHaveLength(3);
	});

	it('borderline flag: description at exactly 80 words (on the Full threshold)', () => {
		const edgeDesc = Array(80).fill('word').join(' ');
		writeFixture(dir, 'borderline-80w', {
			description: edgeDesc,
			highlights: ['h1', 'h2', 'h3', 'h4', 'h5']
		});
		const { entries } = runAuditJSON();
		const entry = entries.find((e: Record<string, unknown>) => e.slug === 'borderline-80w');
		expect(entry?.borderline).toBe(true);
		expect(entry?.tier).toBe('Full'); // borderline does not change the tier
	});

	it('borderline flag: exactly 4 highlights (on the Full threshold)', () => {
		const fullDesc = Array(90).fill('word').join(' ');
		writeFixture(dir, 'borderline-4hl', {
			description: fullDesc,
			highlights: ['h1', 'h2', 'h3', 'h4']
		});
		const { entries } = runAuditJSON();
		const entry = entries.find((e: Record<string, unknown>) => e.slug === 'borderline-4hl');
		expect(entry?.borderline).toBe(true);
		expect(entry?.tier).toBe('Full');
	});

	it('load-error isolation: a broken fixture is reported and others still score', () => {
		// Write a fixture that throws on import.
		writeFileSync(
			join(dir, 'projects', 'broken.ts'),
			"throw new Error('intentional load error');\n"
		);
		const fullDesc = Array(90).fill('word').join(' ');
		writeFixture(dir, 'healthy', { description: fullDesc, highlights: ['h1', 'h2', 'h3', 'h4'] });

		const { entries } = runAuditJSON();
		const broken = entries.find((e: Record<string, unknown>) => e.slug === 'broken');
		const healthy = entries.find((e: Record<string, unknown>) => e.slug === 'healthy');

		expect(broken?.loadError).toBeTruthy();
		expect(healthy?.tier).toBe('Full');
		// Total entry count includes the broken file
		expect(entries).toHaveLength(2);
	});

	it('stale-doc independence: a fixture not in the committed scorecard scores correctly', () => {
		// 'completely-new-slug' does not appear in docs/audits/content-depth.md.
		const fullDesc = Array(90).fill('word').join(' ');
		writeFixture(dir, 'completely-new-slug', {
			description: fullDesc,
			highlights: ['h1', 'h2', 'h3', 'h4']
		});
		const { entries } = runAuditJSON();
		const entry = entries.find((e: Record<string, unknown>) => e.slug === 'completely-new-slug');
		// The audit scored it from current file contents, not the committed table.
		expect(entry?.tier).toBe('Full');
	});

	it('empty projects/ directory produces an empty result', () => {
		const { summary, entries } = runAuditJSON();
		expect(entries).toHaveLength(0);
		expect(summary.Thin).toBe(0);
		expect(summary.Partial).toBe(0);
		expect(summary.Full).toBe(0);
	});
});

// ---------------------------------------------------------------------------
// drift audit: volatile-prose tests
//
// Advisory only — every case here also asserts the tier is unaffected, since
// the whole point of the check is that it never changes the depth verdict.
// ---------------------------------------------------------------------------

describe('drift authored', () => {
	let dir: string;
	let configPath: string;

	beforeEach(() => {
		({ dir, configPath } = makeOverlaySandbox());
	});

	afterEach(() => {
		rmSync(dir, { recursive: true, force: true });
	});

	it('--json emits the raw overlay objects, sorted by slug', () => {
		writeFixture(dir, 'zeta', { description: 'Last.', tagline: 'Z' });
		writeFixture(dir, 'alpha', { description: 'First.', highlights: ['one', 'two'] });
		const result = runVerbInSandbox(configPath, ['authored', '--json']);
		expect(result.status, result.stderr).toBe(0);
		const payload = JSON.parse(result.stdout);
		expect(payload.map((o: { slug: string }) => o.slug)).toEqual(['alpha', 'zeta']);
		expect(payload[0].highlights).toEqual(['one', 'two']);
		expect(payload[1].tagline).toBe('Z');
	});

	it('plain output shows every authored field, marking absent ones with -', () => {
		writeFixture(dir, 'gap-entry', { description: 'Written.', tagline: 'Has a tagline' });
		const result = runVerbInSandbox(configPath, ['authored']);
		expect(result.status, result.stderr).toBe(0);
		expect(result.stdout).toContain('gap-entry');
		expect(result.stdout).toContain('tagline  Has a tagline');
		expect(result.stdout).toContain('description  Written.');
		expect(result.stdout).toContain('contribution');
		expect(result.stdout).toContain('role: solo');
		// Absent fields are still listed, rendered as `-`.
		expect(result.stdout).toMatch(/blurb {2}-/);
		expect(result.stdout).toMatch(/liveUrl {2}-/);
	});

	it('filters to one overlay when a slug is given', () => {
		writeFixture(dir, 'shown', { description: 'Shown.' });
		writeFixture(dir, 'hidden-one', { description: 'Hidden.' });
		const result = runVerbInSandbox(configPath, ['authored', 'shown']);
		expect(result.status, result.stderr).toBe(0);
		expect(result.stdout).toContain('shown');
		expect(result.stdout).not.toContain('hidden-one');
	});

	it('exits non-zero for an unknown slug', () => {
		writeFixture(dir, 'exists', { description: 'Here.' });
		const result = runVerbInSandbox(configPath, ['authored', 'nope']);
		expect(result.status).toBe(1);
		expect(result.stderr).toContain('nope');
	});

	it('writes nothing', () => {
		writeFixture(dir, 'ro', { description: 'Read only.' });
		const before = readFileSync(join(dir, 'projects', 'ro.ts'), 'utf8');
		runVerbInSandbox(configPath, ['authored']);
		expect(readFileSync(join(dir, 'projects', 'ro.ts'), 'utf8')).toBe(before);
		expect(readdirSync(join(dir, 'projects'))).toEqual(['ro.ts']);
	});
});

describe('drift audit volatile prose', () => {
	let dir: string;
	let configPath: string;

	beforeEach(() => {
		({ dir, configPath } = makeOverlaySandbox());
	});

	afterEach(() => {
		rmSync(dir, { recursive: true, force: true });
	});

	function runAuditJSON(): {
		summary: Record<string, number>;
		entries: Record<string, unknown>[];
	} {
		const result = runVerbInSandbox(configPath, ['audit', '--json']);
		expect(result.status, result.stderr).toBe(0);
		return JSON.parse(result.stdout);
	}

	const fullDesc = Array(90).fill('word').join(' ');
	const fullHighlights = ['h1', 'h2', 'h3', 'h4', 'h5'];

	it('flags a metric-number and a status-tense phrase in the same highlight', () => {
		writeFixture(dir, 'metric-and-tense', {
			description: fullDesc,
			highlights: [
				'Version 5.0.0 across 666 commits; full ADRs and technical specs.',
				...fullHighlights.slice(1)
			]
		});
		const { entries } = runAuditJSON();
		const entry = entries.find((e) => e.slug === 'metric-and-tense') as {
			tier: string;
			volatile: Array<{ field: string; pattern: string }>;
		};
		const patterns = entry.volatile.map((v) => v.pattern);
		expect(patterns).toContain('metric-number');
		expect(patterns).toContain('status-tense');
		expect(entry.volatile.some((v) => v.field === 'highlights[0]')).toBe(true);
	});

	it('flags status-tense phrasing in the description', () => {
		writeFixture(dir, 'status-tense-desc', {
			description: `The current phase is building the evaluation harness. ${fullDesc}`,
			highlights: fullHighlights
		});
		const { entries } = runAuditJSON();
		const entry = entries.find((e) => e.slug === 'status-tense-desc') as {
			volatile: Array<{ field: string; pattern: string }>;
		};
		expect(
			entry.volatile.some((v) => v.pattern === 'status-tense' && v.field === 'description')
		).toBe(true);
	});

	it('flags a hardcoded ISO date', () => {
		writeFixture(dir, 'iso-date', {
			description: fullDesc,
			tagline: 'Released 2026-06-12.'
		});
		const { entries } = runAuditJSON();
		const entry = entries.find((e) => e.slug === 'iso-date') as {
			volatile: Array<{ field: string; pattern: string }>;
		};
		expect(
			entry.volatile.some((v) => v.pattern === 'hardcoded-date' && v.field === 'tagline')
		).toBe(true);
	});

	it('flags a "Month YYYY" date', () => {
		writeFixture(dir, 'month-year-date', {
			description: fullDesc,
			blurb: 'Following a March 2024 prototype.'
		});
		const { entries } = runAuditJSON();
		const entry = entries.find((e) => e.slug === 'month-year-date') as {
			volatile: Array<{ field: string; pattern: string }>;
		};
		expect(entry.volatile.some((v) => v.pattern === 'hardcoded-date' && v.field === 'blurb')).toBe(
			true
		);
	});

	it('flags a hardcoded model name', () => {
		writeFixture(dir, 'model-name', {
			description: fullDesc,
			blurb: 'An LLM correction pass powered by gpt-5.4-nano verifies each record.'
		});
		const { entries } = runAuditJSON();
		const entry = entries.find((e) => e.slug === 'model-name') as {
			volatile: Array<{ field: string; pattern: string }>;
		};
		expect(entry.volatile.some((v) => v.pattern === 'model-name' && v.field === 'blurb')).toBe(
			true
		);
	});

	it('false-positive guard: technical specificity does not trigger any pattern', () => {
		writeFixture(dir, 'clean-entry', {
			description: fullDesc,
			tagline: '384-dimension embeddings power semantic search across six axes.',
			highlights: [
				'Built with Svelte 5 and validated to UUID v5 semantics.',
				...fullHighlights.slice(1)
			]
		});
		const { entries } = runAuditJSON();
		const entry = entries.find((e) => e.slug === 'clean-entry') as {
			volatile: Array<{ field: string; pattern: string }>;
		};
		expect(entry.volatile).toEqual([]);
	});

	it('volatile findings do not change the tier', () => {
		writeFixture(dir, 'full-but-volatile', {
			description: fullDesc,
			highlights: ['Version 5.0.0 across 666 commits.', ...fullHighlights.slice(1)]
		});
		const { entries } = runAuditJSON();
		const entry = entries.find((e) => e.slug === 'full-but-volatile') as {
			tier: string;
			volatile: unknown[];
		};
		expect(entry.volatile.length).toBeGreaterThan(0);
		expect(entry.tier).toBe('Full');
	});

	it('summary.volatile counts entries with at least one finding', () => {
		writeFixture(dir, 'clean-1', { description: fullDesc, highlights: fullHighlights });
		writeFixture(dir, 'volatile-1', {
			description: fullDesc,
			highlights: ['666 commits and counting.', ...fullHighlights.slice(1)]
		});
		writeFixture(dir, 'volatile-2', {
			description: fullDesc,
			tagline: 'Currently in progress.'
		});
		const { summary } = runAuditJSON();
		expect(summary.volatile).toBe(2);
	});
});

// ---------------------------------------------------------------------------
// drift sync tests
//
// sync requires a real git repo mapped via sources.local.json, so the fixture
// creates a temp git repo with one commit. computeDrift only populates
// result.fresh[slug] when localPaths[slug] resolves to a real working tree.
//
// Gap not covered: the null-preservation path (preservedFields) requires a
// getFingerprint call that returns null for a specific field, which needs a
// failing git sub-command — too brittle to fake in a subprocess test. The
// preservation logic is guarded by the mergeFingerprint unit contract and the
// write-path behaviour visible in the companion real-sync test.
// ---------------------------------------------------------------------------

/** Isolated git env so the temp repo ignores host signing/config. */
function makeGitEnv() {
	return {
		...process.env,
		GIT_CONFIG_GLOBAL: '/dev/null',
		GIT_CONFIG_SYSTEM: '/dev/null',
		GIT_AUTHOR_DATE: '2000-01-01T00:00:00+00:00',
		GIT_COMMITTER_DATE: '2000-01-01T00:00:00+00:00',
		GIT_AUTHOR_NAME: 'Test',
		GIT_AUTHOR_EMAIL: 'test@example.com',
		GIT_COMMITTER_NAME: 'Test',
		GIT_COMMITTER_EMAIL: 'test@example.com'
	};
}

/**
 * Creates a minimal dataDir with a real git repo mapped via sources.local.json.
 * Returns the dataDir path and the slug used.
 */
function makeSyncSandbox(slug = 'sync-test-repo'): { dir: string; slug: string } {
	const dir = mkdtempSync(join(tmpdir(), 'drift-sync-test-'));

	// Real git repo — computeDrift needs a resolvable working tree.
	const repoPath = join(dir, 'repo');
	mkdirSync(repoPath);
	const gitEnv = makeGitEnv();
	const git = (args: string[]) =>
		spawnSync('git', args, { cwd: repoPath, env: gitEnv, encoding: 'utf8' });

	git(['init', '-b', 'main']);
	git(['config', 'user.email', 'test@example.com']);
	git(['config', 'user.name', 'Test']);
	writeFileSync(join(repoPath, 'readme.md'), '# test\n');
	writeFileSync(
		join(repoPath, 'package.json'),
		JSON.stringify({
			devDependencies: {
				svelte: '^5.45.6',
				'@sveltejs/kit': '^2.49.1',
				'@tailwindcss/vite': '^4.3.1'
			}
		})
	);
	git(['add', '-A']);
	git(['commit', '-m', 'init', '--no-gpg-sign']);

	// sources.json: a saved entry that will differ from the fresh fingerprint
	// (head set to a fake SHA so the first sync visibly updates it).
	writeFileSync(
		join(dir, 'sources.json'),
		JSON.stringify(
			{
				$schema: '../../scripts/sources.schema.json',
				sources: {
					[slug]: { commitHead: 'deadbeef00000000000000000000000000000000', commitsAny: 0 }
				}
			},
			null,
			'\t'
		)
	);

	// sources.local.json: maps the slug to the temp repo path.
	writeFileSync(
		join(dir, 'sources.local.json'),
		JSON.stringify({ paths: { [slug]: repoPath } }, null, '\t')
	);

	// Minimal sibling files that loadManifests reads.
	writeFileSync(join(dir, 'overrides.json'), JSON.stringify({ overrides: {} }, null, '\t'));
	writeFileSync(
		join(dir, 'excluded.json'),
		JSON.stringify({ slugs: [], repoNames: [] }, null, '\t')
	);
	writeFileSync(join(dir, '.drift-cache.json'), JSON.stringify({}, null, '\t'));
	writeFileSync(join(dir, 'in-progress.json'), JSON.stringify({ inProgress: {} }, null, '\t'));

	// in-progress.schema.json must exist (loadManifests does not validate but
	// some paths reference it). Copy the real one.
	const realSchema = join(repoRoot, 'src/lib/data/in-progress.schema.json');
	cpSync(realSchema, join(dir, 'in-progress.schema.json'));

	return { dir, slug };
}

/** Run `drift sync` (plus any extra args) with a DRIFT_CONFIG pointing at dir. */
function runSyncWithConfig(dir: string, extraArgs: string[]) {
	const configPath = makeDriftConfig(dir);
	return spawnSync(
		'bun',
		['run', checkDriftPath, 'sync', ...extraArgs, '--no-color', '--no-cache'],
		{
			cwd: repoRoot,
			env: { ...process.env, DRIFT_CONFIG: configPath },
			encoding: 'utf8',
			timeout: 30_000
		}
	);
}

describe('drift sync', () => {
	let dir: string;
	let slug: string;

	beforeEach(() => {
		({ dir, slug } = makeSyncSandbox());
	});

	afterEach(() => {
		rmSync(dir, { recursive: true, force: true });
	});

	it('--dry-run writes nothing (sources.json byte-identical)', () => {
		const before = readFileSync(join(dir, 'sources.json'), 'utf8');

		const result = runSyncWithConfig(dir, ['--dry-run']);

		expect(result.status, result.stderr).toBe(0);
		expect(result.stdout).toMatch(/dry run/i);
		expect(result.stdout).toContain(slug);

		const after = readFileSync(join(dir, 'sources.json'), 'utf8');
		expect(after).toBe(before);
	});

	it('plain sync updates sources.json with fresh fingerprint', () => {
		const result = runSyncWithConfig(dir, []);

		expect(result.status, result.stderr).toBe(0);
		expect(result.stdout).toContain('sources.json synced.');

		const parsed = JSON.parse(readFileSync(join(dir, 'sources.json'), 'utf8'));
		const entry = parsed.sources[slug];

		// The test repo has one commit; the sentinel value was 0.
		expect(entry.commitsAny).toBe(1);
		// head must have been updated from the dummy SHA.
		expect(entry.commitHead).not.toBe('deadbeef00000000000000000000000000000000');
		expect(entry.detectedFramework).toEqual(['@sveltejs/kit', 'svelte-5', 'tailwindcss-4']);
		// lastSyncedAt is set on the manifest root (not per-entry).
		expect(parsed.lastSyncedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
	});

	it('detects Tailwind 3 as its own per-major identity, not Tailwind 4', () => {
		writeFileSync(
			join(dir, 'repo', 'package.json'),
			JSON.stringify({
				dependencies: { next: '^14.1.0', react: '^18.2.0' },
				devDependencies: { tailwindcss: '^3.4.1', vite: '^5.0.0' }
			})
		);

		const result = runSyncWithConfig(dir, []);

		expect(result.status, result.stderr).toBe(0);
		const parsed = JSON.parse(readFileSync(join(dir, 'sources.json'), 'utf8'));
		expect(parsed.sources[slug].detectedFramework).toEqual([
			'next',
			'react',
			'vite',
			'tailwindcss-3'
		]);
	});

	it('falls back to the versionless tailwind identity for unparseable ranges', () => {
		writeFileSync(
			join(dir, 'repo', 'package.json'),
			JSON.stringify({
				devDependencies: { tailwindcss: 'latest' }
			})
		);

		const result = runSyncWithConfig(dir, []);

		expect(result.status, result.stderr).toBe(0);
		const parsed = JSON.parse(readFileSync(join(dir, 'sources.json'), 'utf8'));
		expect(parsed.sources[slug].detectedFramework).toEqual(['tailwindcss']);
	});

	it('collapses bare svelte into svelte-5 when a non-SvelteKit repo is on Svelte 5', () => {
		writeFileSync(
			join(dir, 'repo', 'package.json'),
			JSON.stringify({
				dependencies: { svelte: '^5.1.0' },
				devDependencies: { vite: '^5.0.0' }
			})
		);

		const result = runSyncWithConfig(dir, []);

		expect(result.status, result.stderr).toBe(0);
		const parsed = JSON.parse(readFileSync(join(dir, 'sources.json'), 'utf8'));
		// Bare 'svelte' would otherwise sit alongside 'svelte-5' as a redundant
		// adoption-timeline node for the same non-Kit Svelte 5 project.
		expect(parsed.sources[slug].detectedFramework).toEqual(['svelte-5', 'vite']);
	});

	it('detects other svelte majors as their own per-major identities', () => {
		writeFileSync(
			join(dir, 'repo', 'package.json'),
			JSON.stringify({
				dependencies: { svelte: '^4.2.0' }
			})
		);

		const result = runSyncWithConfig(dir, []);

		expect(result.status, result.stderr).toBe(0);
		const parsed = JSON.parse(readFileSync(join(dir, 'sources.json'), 'utf8'));
		expect(parsed.sources[slug].detectedFramework).toEqual(['svelte-4']);
	});

	it('detects Deno from a root lock file without package.json', () => {
		rmSync(join(dir, 'repo', 'package.json'));
		writeFileSync(join(dir, 'repo', 'deno.lock'), '{}\n');
		writeFileSync(
			join(dir, 'repo', 'deno.jsonc'),
			`{
	// Import evidence may live in commented JSONC.
	"imports": {
		"oak": "jsr:@oak/oak",
		"svelte": "npm:svelte@5",
		"@sveltejs/kit": "npm:@sveltejs/kit@^2.22.0",
		"vite": "npm:vite@^7.0.0",
		"tailwindcss": "npm:tailwindcss@4",
		"neo4j": "npm:neo4j-driver@^5.27.0",
		"supabase": "jsr:@supabase/supabase-js@2"
	}
}\n`
		);

		const result = runSyncWithConfig(dir, []);

		expect(result.status, result.stderr).toBe(0);
		const parsed = JSON.parse(readFileSync(join(dir, 'sources.json'), 'utf8'));
		const entry = parsed.sources[slug];
		expect(entry.detectedRuntime).toEqual(['deno']);
		expect(entry.detectedFramework).toEqual([
			'oak',
			'@sveltejs/kit',
			'svelte-5',
			'vite',
			'tailwindcss-4'
		]);
		expect(entry.detectedDatabase).toEqual([
			'neo4j-driver',
			'@supabase/supabase-js',
			'supabase-postgres'
		]);
	});

	it('detects Supabase and its PostgreSQL foundation from a package dependency', () => {
		writeFileSync(
			join(dir, 'repo', 'package.json'),
			JSON.stringify({
				dependencies: {
					'@supabase/supabase-js': '^2.49.8',
					graphql: '^16.8.0',
					'@deno/svelte-adapter': '^0.1.1'
				}
			})
		);

		const result = runSyncWithConfig(dir, []);

		expect(result.status, result.stderr).toBe(0);
		const parsed = JSON.parse(readFileSync(join(dir, 'sources.json'), 'utf8'));
		expect(parsed.sources[slug].detectedRuntime).toEqual(['node', 'deno']);
		expect(parsed.sources[slug].detectedDatabase).toEqual([
			'@supabase/supabase-js',
			'supabase-postgres',
			'graphql'
		]);
	});

	it('detects Bubble Tea from go.mod', () => {
		rmSync(join(dir, 'repo', 'package.json'));
		writeFileSync(
			join(dir, 'repo', 'go.mod'),
			'module example.com/test\n\nrequire charm.land/bubbletea/v2 v2.0.2\n'
		);

		const result = runSyncWithConfig(dir, []);

		expect(result.status, result.stderr).toBe(0);
		const parsed = JSON.parse(readFileSync(join(dir, 'sources.json'), 'utf8'));
		expect(parsed.sources[slug].detectedRuntime).toEqual(['go']);
		expect(parsed.sources[slug].detectedFramework).toEqual(['bubble-tea']);
	});

	it('detects Bun, Ink and Svelte 5 from committed source signals', () => {
		rmSync(join(dir, 'repo', 'package.json'));
		writeFileSync(
			join(dir, 'repo', 'engine.svelte.ts'),
			`import { Story } from 'inkjs';\nexport const story = new Story('');\n`
		);
		writeFileSync(join(dir, 'repo', 'files.ts'), `export const source = Bun.file('input.json');\n`);
		const gitEnv = makeGitEnv();
		spawnSync('git', ['add', '-A'], { cwd: join(dir, 'repo'), env: gitEnv, encoding: 'utf8' });
		spawnSync('git', ['commit', '-m', 'add source signals', '--no-gpg-sign'], {
			cwd: join(dir, 'repo'),
			env: gitEnv,
			encoding: 'utf8'
		});

		const result = runSyncWithConfig(dir, []);

		expect(result.status, result.stderr).toBe(0);
		const parsed = JSON.parse(readFileSync(join(dir, 'sources.json'), 'utf8'));
		expect(parsed.sources[slug].detectedRuntime).toEqual(['bun', 'inkjs']);
		expect(parsed.sources[slug].detectedFramework).toEqual(['svelte-5']);
	});

	it('source-grep-only signals (inkjs) are absent from detectedTechFirstSeen', () => {
		rmSync(join(dir, 'repo', 'package.json'));
		writeFileSync(
			join(dir, 'repo', 'engine.svelte.ts'),
			`import { Story } from 'inkjs';\nexport const story = new Story('');\n`
		);
		const gitEnv = makeGitEnv();
		spawnSync('git', ['add', '-A'], { cwd: join(dir, 'repo'), env: gitEnv, encoding: 'utf8' });
		spawnSync('git', ['commit', '-m', 'add source signals', '--no-gpg-sign'], {
			cwd: join(dir, 'repo'),
			env: gitEnv,
			encoding: 'utf8'
		});

		const result = runSyncWithConfig(dir, []);

		expect(result.status, result.stderr).toBe(0);
		const parsed = JSON.parse(readFileSync(join(dir, 'sources.json'), 'utf8'));
		expect(parsed.sources[slug].detectedRuntime).toContain('inkjs');
		expect(parsed.sources[slug].detectedTechFirstSeen?.inkjs).toBeUndefined();
	});

	it("dates a dependency to the commit that introduced it, not the repo's inception", () => {
		// makeSyncSandbox's init commit (package.json with svelte/@sveltejs/kit/
		// @tailwindcss/vite) is dated 2000-01-01 by makeGitEnv. Add react in a
		// LATER commit, dated explicitly, to prove detectedTechFirstSeen decouples from
		// commitAnyRoot — the core regression for the-work's Svelte 5 bug.
		const repoPath = join(dir, 'repo');
		const laterEnv = {
			...makeGitEnv(),
			GIT_AUTHOR_DATE: '2025-05-01T00:00:00+00:00',
			GIT_COMMITTER_DATE: '2025-05-01T00:00:00+00:00'
		};
		writeFileSync(
			join(repoPath, 'package.json'),
			JSON.stringify({
				devDependencies: {
					svelte: '^5.45.6',
					'@sveltejs/kit': '^2.49.1',
					'@tailwindcss/vite': '^4.3.1',
					react: '^18.2.0'
				}
			})
		);
		spawnSync('git', ['add', '-A'], { cwd: repoPath, env: laterEnv, encoding: 'utf8' });
		spawnSync('git', ['commit', '-m', 'add react', '--no-gpg-sign'], {
			cwd: repoPath,
			env: laterEnv,
			encoding: 'utf8'
		});

		const result = runSyncWithConfig(dir, []);

		expect(result.status, result.stderr).toBe(0);
		const parsed = JSON.parse(readFileSync(join(dir, 'sources.json'), 'utf8'));
		const entry = parsed.sources[slug];
		expect(entry.commitAnyRoot).toBe('2000-01-01');
		expect(entry.detectedTechFirstSeen.react).toBe('2025-05-01');
		// svelte/@sveltejs/kit/tailwindcss-4 entered at the repo's init commit —
		// decoupled from commitAnyRoot only in that it's independently derived,
		// not necessarily a different value.
		expect(entry.detectedTechFirstSeen['svelte-5']).toBe('2000-01-01');
		expect(entry.detectedTechFirstSeen['@sveltejs/kit']).toBe('2000-01-01');
	});

	it('dates a version-qualified migration to the migration commit, not the first dependency of any version', () => {
		// makeSyncSandbox's own init commit already carries svelte ^5.45.6, which
		// would make any later "reintroduction" of the v5 pattern read as its
		// FIRST appearance in history (git log -G reports every commit where a
		// pattern's match count changes, so toggling v5 -> v4 -> v5 within one
		// repo's history is not equivalent to a real one-way migration and would
		// wrongly assert the original date). Build a wholly fresh repo instead,
		// so the v4 commit genuinely is the first svelte dependency ever
		// committed, and the v5 commit genuinely is its only migration.
		const repoPath = join(dir, 'repo');
		rmSync(join(repoPath, '.git'), { recursive: true, force: true });
		const v4Env = {
			...makeGitEnv(),
			GIT_AUTHOR_DATE: '2022-01-01T00:00:00+00:00',
			GIT_COMMITTER_DATE: '2022-01-01T00:00:00+00:00'
		};
		spawnSync('git', ['init', '-b', 'main'], { cwd: repoPath, env: v4Env, encoding: 'utf8' });
		spawnSync('git', ['config', 'user.email', 'test@example.com'], {
			cwd: repoPath,
			env: v4Env,
			encoding: 'utf8'
		});
		spawnSync('git', ['config', 'user.name', 'Test'], {
			cwd: repoPath,
			env: v4Env,
			encoding: 'utf8'
		});
		writeFileSync(
			join(repoPath, 'package.json'),
			JSON.stringify({ devDependencies: { svelte: '^4.2.0' } })
		);
		spawnSync('git', ['add', '-A'], { cwd: repoPath, env: v4Env, encoding: 'utf8' });
		spawnSync('git', ['commit', '-m', 'init on svelte 4', '--no-gpg-sign'], {
			cwd: repoPath,
			env: v4Env,
			encoding: 'utf8'
		});

		const v5Env = {
			...makeGitEnv(),
			GIT_AUTHOR_DATE: '2025-05-01T00:00:00+00:00',
			GIT_COMMITTER_DATE: '2025-05-01T00:00:00+00:00'
		};
		writeFileSync(
			join(repoPath, 'package.json'),
			JSON.stringify({ devDependencies: { svelte: '^5.45.6' } })
		);
		spawnSync('git', ['add', '-A'], { cwd: repoPath, env: v5Env, encoding: 'utf8' });
		spawnSync('git', ['commit', '-m', 'migrate to svelte 5', '--no-gpg-sign'], {
			cwd: repoPath,
			env: v5Env,
			encoding: 'utf8'
		});

		const result = runSyncWithConfig(dir, []);

		expect(result.status, result.stderr).toBe(0);
		const parsed = JSON.parse(readFileSync(join(dir, 'sources.json'), 'utf8'));
		// The migration commit's date, not the repo's 2022-01-01 inception
		// (which only ever had svelte 4).
		expect(parsed.sources[slug].commitAnyRoot).toBe('2022-01-01');
		expect(parsed.sources[slug].detectedTechFirstSeen['svelte-5']).toBe('2025-05-01');
		// svelte-4 is absent from this sync's live detection (the working
		// tree is now on svelte 5), but this first-ever sync has no prior
		// saved entry to ratchet against, so nothing has "left detection"
		// yet from the engine's point of view — svelte-4 was never recorded
		// as present in the first place. That is the exact bug 5DR.31 fixes:
		// a second sync is what proves the ratchet, below.
		expect(parsed.sources[slug].detectedTechFirstSeen['svelte-4']).toBeUndefined();
	});

	it('adoption-history ratchet (5DR.31): a second sync after a migration keeps the retired identity with a lastSeen date', () => {
		// First sync: repo starts on svelte 4, exactly as code-arcana did.
		const repoPath = join(dir, 'repo');
		rmSync(join(repoPath, '.git'), { recursive: true, force: true });
		const v4Env = {
			...makeGitEnv(),
			GIT_AUTHOR_DATE: '2022-01-01T00:00:00+00:00',
			GIT_COMMITTER_DATE: '2022-01-01T00:00:00+00:00'
		};
		spawnSync('git', ['init', '-b', 'main'], { cwd: repoPath, env: v4Env, encoding: 'utf8' });
		spawnSync('git', ['config', 'user.email', 'test@example.com'], {
			cwd: repoPath,
			env: v4Env,
			encoding: 'utf8'
		});
		spawnSync('git', ['config', 'user.name', 'Test'], {
			cwd: repoPath,
			env: v4Env,
			encoding: 'utf8'
		});
		writeFileSync(
			join(repoPath, 'package.json'),
			JSON.stringify({ devDependencies: { svelte: '^4.2.0' } })
		);
		spawnSync('git', ['add', '-A'], { cwd: repoPath, env: v4Env, encoding: 'utf8' });
		spawnSync('git', ['commit', '-m', 'init on svelte 4', '--no-gpg-sign'], {
			cwd: repoPath,
			env: v4Env,
			encoding: 'utf8'
		});

		const firstSync = runSyncWithConfig(dir, []);
		expect(firstSync.status, firstSync.stderr).toBe(0);
		const afterFirst = JSON.parse(readFileSync(join(dir, 'sources.json'), 'utf8'));
		expect(afterFirst.sources[slug].detectedTechFirstSeen['svelte-4']).toBe('2022-01-01');
		expect(afterFirst.sources[slug].detectedTechLastSeen).toBeUndefined();

		// Second sync, after the Svelte 5 migration commit: svelte-4 leaves
		// live detection entirely. Before 5DR.31, this is exactly where it
		// silently vanished from detectedTechFirstSeen.
		const v5Env = {
			...makeGitEnv(),
			GIT_AUTHOR_DATE: '2025-05-01T00:00:00+00:00',
			GIT_COMMITTER_DATE: '2025-05-01T00:00:00+00:00'
		};
		writeFileSync(
			join(repoPath, 'package.json'),
			JSON.stringify({ devDependencies: { svelte: '^5.45.6' } })
		);
		spawnSync('git', ['add', '-A'], { cwd: repoPath, env: v5Env, encoding: 'utf8' });
		spawnSync('git', ['commit', '-m', 'migrate to svelte 5', '--no-gpg-sign'], {
			cwd: repoPath,
			env: v5Env,
			encoding: 'utf8'
		});

		const secondSync = runSyncWithConfig(dir, []);
		expect(secondSync.status, secondSync.stderr).toBe(0);
		const afterSecond = JSON.parse(readFileSync(join(dir, 'sources.json'), 'utf8'));
		const entry = afterSecond.sources[slug];

		// svelte-4 survives in detectedTechFirstSeen (still dated to its real
		// introduction) and now carries a detectedTechLastSeen, rather than
		// disappearing the way it did for code-arcana's real sources.json.
		expect(entry.detectedTechFirstSeen['svelte-4']).toBe('2022-01-01');
		expect(entry.detectedTechFirstSeen['svelte-5']).toBe('2025-05-01');
		expect(entry.detectedTechLastSeen['svelte-4']).toMatch(/^\d{4}-\d{2}-\d{2}$/);
	});

	it('monorepo: takes the earliest date across workspaces for the same identity', () => {
		const repoPath = join(dir, 'repo');
		mkdirSync(join(repoPath, 'apps', 'web'), { recursive: true });
		const earlyEnv = {
			...makeGitEnv(),
			GIT_AUTHOR_DATE: '2021-01-01T00:00:00+00:00',
			GIT_COMMITTER_DATE: '2021-01-01T00:00:00+00:00'
		};
		writeFileSync(
			join(repoPath, 'apps', 'web', 'package.json'),
			JSON.stringify({ dependencies: { vite: '^5.0.0' } })
		);
		spawnSync('git', ['add', '-A'], { cwd: repoPath, env: earlyEnv, encoding: 'utf8' });
		spawnSync('git', ['commit', '-m', 'add nested vite earlier', '--no-gpg-sign'], {
			cwd: repoPath,
			env: earlyEnv,
			encoding: 'utf8'
		});

		// Root package.json (from makeSyncSandbox) does not have vite; add it now,
		// later than the nested workspace's vite commit above.
		const laterEnv = {
			...makeGitEnv(),
			GIT_AUTHOR_DATE: '2024-01-01T00:00:00+00:00',
			GIT_COMMITTER_DATE: '2024-01-01T00:00:00+00:00'
		};
		writeFileSync(
			join(repoPath, 'package.json'),
			JSON.stringify({
				devDependencies: {
					svelte: '^5.45.6',
					'@sveltejs/kit': '^2.49.1',
					'@tailwindcss/vite': '^4.3.1',
					vite: '^5.0.0'
				}
			})
		);
		spawnSync('git', ['add', '-A'], { cwd: repoPath, env: laterEnv, encoding: 'utf8' });
		spawnSync('git', ['commit', '-m', 'add root vite later', '--no-gpg-sign'], {
			cwd: repoPath,
			env: laterEnv,
			encoding: 'utf8'
		});

		const result = runSyncWithConfig(dir, []);

		expect(result.status, result.stderr).toBe(0);
		const parsed = JSON.parse(readFileSync(join(dir, 'sources.json'), 'utf8'));
		// Earliest across both manifests wins, not the root (later) one.
		expect(parsed.sources[slug].detectedTechFirstSeen.vite).toBe('2021-01-01');
	});

	it('detects .NET runtime, web framework and database packages from a root project', () => {
		rmSync(join(dir, 'repo', 'package.json'));
		writeFileSync(
			join(dir, 'repo', 'app.csproj'),
			`<Project Sdk="Microsoft.NET.Sdk.Web">
	<PropertyGroup><TargetFramework>net8.0</TargetFramework></PropertyGroup>
	<ItemGroup>
		<PackageReference Include="Microsoft.EntityFrameworkCore.Design" Version="8.0.2" />
		<PackageReference Include="Npgsql.EntityFrameworkCore.PostgreSQL" Version="8.0.2" />
	</ItemGroup>
</Project>\n`
		);

		const result = runSyncWithConfig(dir, []);

		expect(result.status, result.stderr).toBe(0);
		const parsed = JSON.parse(readFileSync(join(dir, 'sources.json'), 'utf8'));
		const entry = parsed.sources[slug];
		expect(entry.detectedRuntime).toEqual(['dotnet-8']);
		expect(entry.detectedFramework).toEqual(['aspnet-core']);
		expect(entry.detectedDatabase).toEqual(['entity-framework-core', 'npgsql']);
	});

	it('detects nested package and Python manifests in a monorepo', () => {
		mkdirSync(join(dir, 'repo', 'apps', 'web'), { recursive: true });
		mkdirSync(join(dir, 'repo', 'services', 'api'), { recursive: true });
		writeFileSync(join(dir, 'repo', 'bun.lock'), '');
		writeFileSync(
			join(dir, 'repo', 'apps', 'web', 'package.json'),
			JSON.stringify({
				dependencies: {
					svelte: '^5.55.2',
					'@sveltejs/kit': '^2.57.0',
					'@sqlite.org/sqlite-wasm': '^3.53.0'
				}
			})
		);
		writeFileSync(
			join(dir, 'repo', 'services', 'api', 'requirements.txt'),
			'fastapi==0.104.1\nsupabase==2.28.2\n'
		);

		const result = runSyncWithConfig(dir, []);

		expect(result.status, result.stderr).toBe(0);
		const parsed = JSON.parse(readFileSync(join(dir, 'sources.json'), 'utf8'));
		const entry = parsed.sources[slug];
		expect(entry.detectedRuntime).toEqual(['bun', 'python']);
		expect(entry.detectedFramework).toEqual(
			expect.arrayContaining(['@sveltejs/kit', 'svelte-5', 'fastapi'])
		);
		expect(entry.detectedDatabase).toEqual([
			'@sqlite.org/sqlite-wasm',
			'supabase-py',
			'supabase-postgres'
		]);
	});

	it('merges companion stack and remotes while retaining primary metrics', () => {
		const primaryPath = join(dir, 'repo');
		const companionPath = join(dir, 'companion');
		mkdirSync(companionPath);
		const gitEnv = makeGitEnv();
		const companionGit = (args: string[]) =>
			spawnSync('git', args, { cwd: companionPath, env: gitEnv, encoding: 'utf8' });

		spawnSync('git', ['remote', 'add', 'origin', 'https://github.com/example/backend.git'], {
			cwd: primaryPath,
			encoding: 'utf8'
		});
		companionGit(['init', '-b', 'main']);
		companionGit(['config', 'user.email', 'test@example.com']);
		companionGit(['config', 'user.name', 'Test']);
		companionGit(['remote', 'add', 'origin', 'https://github.com/example/frontend.git']);
		writeFileSync(join(companionPath, 'index.js'), 'export const companion = true;\n');
		writeFileSync(
			join(companionPath, 'package.json'),
			JSON.stringify({ dependencies: { react: '^19.0.0' } })
		);
		writeFileSync(join(companionPath, 'deno.lock'), '{}\n');
		companionGit(['add', '-A']);
		companionGit(['commit', '-m', 'init', '--no-gpg-sign']);

		writeFileSync(
			join(dir, 'sources.local.json'),
			JSON.stringify({ paths: { [slug]: primaryPath, 'companion-ui': companionPath } }, null, '\t')
		);
		writeFileSync(
			join(dir, 'source-topology.json'),
			JSON.stringify({
				projects: { [slug]: { primary: slug, companions: ['companion-ui'] } }
			})
		);

		const result = runSyncWithConfig(dir, []);

		expect(result.status, result.stderr).toBe(0);
		const parsed = JSON.parse(readFileSync(join(dir, 'sources.json'), 'utf8'));
		const entry = parsed.sources[slug];
		expect(entry.commitsAny).toBe(1);
		expect(entry.urlRepo).toBe('https://github.com/example/backend');
		expect(entry.urlsRepoCompanion).toEqual(['https://github.com/example/frontend']);
		expect(entry.detectedLanguages).toEqual(expect.arrayContaining(['JavaScript']));
		expect(entry.detectedRuntime).toEqual(expect.arrayContaining(['node', 'deno']));
		expect(entry.detectedFramework).toEqual(
			expect.arrayContaining(['@sveltejs/kit', 'svelte-5', 'tailwindcss-4', 'react'])
		);

		const configPath = makeDriftConfig(dir);
		const runCachedReport = () =>
			spawnSync('bun', ['run', checkDriftPath, '--json', '--no-color'], {
				cwd: repoRoot,
				env: { ...process.env, DRIFT_CONFIG: configPath },
				encoding: 'utf8',
				timeout: 30_000
			});
		const firstReport = runCachedReport();
		expect(firstReport.status, firstReport.stderr).toBe(0);
		const firstCache = JSON.parse(readFileSync(join(dir, '.drift-cache.json'), 'utf8'));
		expect(firstCache[slug].heads).toHaveLength(2);

		writeFileSync(join(companionPath, 'cache-change.js'), 'export const changed = true;\n');
		companionGit(['add', '-A']);
		companionGit(['commit', '-m', 'companion change', '--no-gpg-sign']);
		const secondReport = runCachedReport();
		expect(secondReport.status, secondReport.stderr).toBe(0);
		const secondCache = JSON.parse(readFileSync(join(dir, '.drift-cache.json'), 'utf8'));
		expect(secondCache[slug].heads[0]).toBe(firstCache[slug].heads[0]);
		expect(secondCache[slug].heads[1]).not.toBe(firstCache[slug].heads[1]);
	});

	it('does not write when a configured companion path is missing', () => {
		writeFileSync(
			join(dir, 'source-topology.json'),
			JSON.stringify({ projects: { [slug]: { primary: slug, companions: ['missing-ui'] } } })
		);
		const before = readFileSync(join(dir, 'sources.json'), 'utf8');

		const result = runSyncWithConfig(dir, [slug]);

		expect(result.status).toBe(0);
		expect(result.stdout).toContain(`no local path for source ID(s): missing-ui`);
		expect(readFileSync(join(dir, 'sources.json'), 'utf8')).toBe(before);
	});

	it('warns and continues instead of exiting when source-topology.json is malformed', () => {
		writeFileSync(join(dir, 'source-topology.json'), '{ not valid json');

		const result = runSyncWithConfig(dir, []);

		expect(result.status, result.stderr).toBe(0);
		expect(result.stderr).toContain('Cannot parse');
		expect(result.stderr).toContain('continuing without source topology');
		// Affected project falls back to companion-less sync rather than the
		// whole run aborting.
		const parsed = JSON.parse(readFileSync(join(dir, 'sources.json'), 'utf8'));
		expect(parsed.sources[slug]).toBeDefined();
	});

	it('drops a companion source ID that matches its own project as primary', () => {
		writeFileSync(
			join(dir, 'source-topology.json'),
			JSON.stringify({
				projects: { [slug]: { primary: slug, companions: [slug, 'missing-ui'] } }
			})
		);

		const result = runSyncWithConfig(dir, [slug]);

		expect(result.status, result.stderr).toBe(0);
		// Only the genuinely distinct companion should be reported missing;
		// the self-reference must have been deduped rather than double-counted.
		expect(result.stdout).toContain('no local path for source ID(s): missing-ui');
		expect(result.stdout).not.toMatch(/missing-ui.*missing-ui/);
	});

	it('warns when two projects claim the same companion source ID', () => {
		writeFileSync(
			join(dir, 'source-topology.json'),
			JSON.stringify({
				projects: {
					[slug]: { primary: slug, companions: ['shared-lib'] },
					'other-project': { primary: 'other-project', companions: ['shared-lib'] }
				}
			})
		);

		const result = runSyncWithConfig(dir, []);

		expect(result.status, result.stderr).toBe(0);
		expect(result.stderr).toContain('shared-lib');
		expect(result.stderr).toMatch(/claimed by both/);
	});

	it('dry-run stdout mentions the fields that a real sync would write', () => {
		const dryResult = runSyncWithConfig(dir, ['--dry-run']);
		expect(dryResult.status, dryResult.stderr).toBe(0);

		// head and commits are both stale in the fixture — both should appear in
		// the preview. This asserts that the preview reports actual sync changes,
		// not a vacuous "nothing changed" output.
		expect(dryResult.stdout).toMatch(/commits|head/);

		// Dry-run must never claim to have written.
		expect(dryResult.stdout).not.toContain('sources.json synced.');
	});
});

// ---------------------------------------------------------------------------
// drift enrich (5DR.22)
//
// check-drift.js has no exports and shells out to `gh` via `which gh` /
// `spawnSync('gh', ...)`, so the only seam available to a subprocess-driven
// test is PATH itself: a fake `gh` executable placed ahead of the real one.
// This mirrors the engine's own `which gum`/`which gh` capability-probe idiom
// and, as a side effect, gets the "gh absent" case for free (an empty PATH
// entry) and the "repo unresolved" / "gh unauthenticated" cases for free (the
// fake script's own exit code and stderr).
// ---------------------------------------------------------------------------

/**
 * Patches the sandbox's sources.json to set urlRepo on one slug's saved
 * entry. makeSyncSandbox's fixture repo has no git remote (computeDrift
 * never needs one to resolve a working tree), so urlRepo never populates
 * from a real sync the way it does for the 33 real tracked repos — enrich
 * needs it seeded directly to have anything to join `gh repo view` on.
 *
 * @param {string} dir - sandbox dataDir (as returned by makeSyncSandbox)
 * @param {string} slug
 * @param {string} urlRepo
 */
function seedUrlRepo(dir: string, slug: string, urlRepo: string): void {
	const sourcesPath = join(dir, 'sources.json');
	const parsed = JSON.parse(readFileSync(sourcesPath, 'utf8'));
	parsed.sources[slug] = { ...parsed.sources[slug], urlRepo };
	writeFileSync(sourcesPath, JSON.stringify(parsed, null, '\t'));
}

/**
 * Seeds several additional tracked slugs onto the sandbox's sources.json,
 * each with only a urlRepo (5DR.28's enrich pool never reads git state, so
 * these need no real repo on disk, unlike makeSyncSandbox's original slug).
 * Used to exercise the enrich pool at N > 1: makeSyncSandbox's single-slug
 * fixture cannot distinguish sequential from concurrent behaviour.
 *
 * @param {string} dir - sandbox dataDir (as returned by makeSyncSandbox)
 * @param {Record<string, string>} slugsToUrlRepo - slug -> urlRepo
 */
function seedExtraSlugs(dir: string, slugsToUrlRepo: Record<string, string>): void {
	const sourcesPath = join(dir, 'sources.json');
	const parsed = JSON.parse(readFileSync(sourcesPath, 'utf8'));
	for (const [slug, urlRepo] of Object.entries(slugsToUrlRepo)) {
		parsed.sources[slug] = { ...parsed.sources[slug], urlRepo };
	}
	writeFileSync(sourcesPath, JSON.stringify(parsed, null, '\t'));
}

/**
 * Writes a fake `gh` executable into `binDir` and returns a PATH string with
 * `binDir` prepended, so `which gh` and `spawnSync('gh', ...)` both resolve
 * to the fake rather than (or absence of) the real GitHub CLI.
 *
 * Behaviour, driven entirely by argv so no env var threading through
 * spawnSync is needed:
 *   gh auth status                                    -> exit 0 (authenticated)
 *   gh repo view unresolvable/repo --json ...          -> exit 1, GraphQL-shaped stderr
 *   gh repo view <anything else> --json isArchived,homepageUrl
 *                                                       -> exit 0, canned JSON keyed by repo
 *
 * @param {string} dir - sandbox root; the fake bin lives at <dir>/bin/gh
 * @param {{ authenticated?: boolean, repos?: Record<string, { isArchived: boolean, homepageUrl: string }> }} options
 * @returns {string} PATH value with the fake gh's directory prepended
 */
function makeFakeGh(
	dir: string,
	options: {
		authenticated?: boolean;
		repos?: Record<string, { isArchived: boolean; homepageUrl: string }>;
	} = {}
): string {
	const { authenticated = true, repos = {} } = options;
	const binDir = join(dir, 'bin');
	mkdirSync(binDir, { recursive: true });
	const ghScriptPath = join(binDir, 'gh');

	const reposTable = JSON.stringify(repos);
	// A tiny Node script rather than a shell script: portable across the CI
	// runner and local machines without depending on /bin/sh JSON handling.
	const script = `#!/usr/bin/env node
const repos = ${reposTable};
const authenticated = ${authenticated ? 'true' : 'false'};
const args = process.argv.slice(2);

if (args[0] === 'auth' && args[1] === 'status') {
	process.exit(authenticated ? 0 : 1);
}

if (args[0] === 'repo' && args[1] === 'view') {
	const ownerRepo = args[2];
	const entry = repos[ownerRepo];
	if (!entry) {
		process.stderr.write(
			\`GraphQL: Could not resolve to a Repository with the name '\${ownerRepo}'. (repository)\\n\`
		);
		process.exit(1);
	}
	process.stdout.write(JSON.stringify(entry) + '\\n');
	process.exit(0);
}

process.stderr.write('fake gh: unhandled invocation: ' + args.join(' ') + '\\n');
process.exit(1);
`;
	writeFileSync(ghScriptPath, script, { mode: 0o755 });
	return `${binDir}:${process.env.PATH}`;
}

// ---------------------------------------------------------------------------
// drift new (5DR.30) tests
// ---------------------------------------------------------------------------

/**
 * Builds a sandbox for `drift new`: a dataDir with a minimal manifest (no
 * real git repos needed there, unlike makeSyncSandbox — drift new reads
 * manifest.sources for knownSlugs only) plus a separate scanRoot temp tree
 * containing fake `.git` directories to discover.
 *
 * Without a sandboxed scanRoot, drift new would fall back to the real
 * ~/Code and every assertion would depend on whatever happens to be there.
 */
function makeNewVerbSandbox(): { dataDir: string; scanRoot: string; configPath: string } {
	const dataDir = mkdtempSync(join(tmpdir(), 'drift-new-data-'));
	const scanRoot = mkdtempSync(join(tmpdir(), 'drift-new-scan-'));

	writeFileSync(
		join(dataDir, 'sources.json'),
		JSON.stringify(
			{
				$schema: '../../scripts/sources.schema.json',
				sources: { 'already-tracked': { commitHead: 'deadbeef' } }
			},
			null,
			'\t'
		)
	);
	writeFileSync(join(dataDir, 'overrides.json'), JSON.stringify({ overrides: {} }, null, '\t'));
	writeFileSync(
		join(dataDir, 'excluded.json'),
		JSON.stringify({ slugs: [], repoNames: ['excluded-repo'] }, null, '\t')
	);
	writeFileSync(join(dataDir, '.drift-cache.json'), JSON.stringify({}, null, '\t'));
	writeFileSync(join(dataDir, 'in-progress.json'), JSON.stringify({ inProgress: {} }, null, '\t'));
	const realSchema = join(repoRoot, 'src/lib/data/in-progress.schema.json');
	cpSync(realSchema, join(dataDir, 'in-progress.schema.json'));

	const configPath = makeDriftConfig(dataDir, { scanRoot });
	return { dataDir, scanRoot, configPath };
}

/** Creates a fake git repo (a directory containing a .git subdirectory) under scanRoot. */
function makeFakeRepo(scanRoot: string, name: string): void {
	const repoPath = join(scanRoot, name);
	mkdirSync(join(repoPath, '.git'), { recursive: true });
}

describe('drift new', () => {
	let dataDir: string;
	let scanRoot: string;
	let configPath: string;

	beforeEach(() => {
		({ dataDir, scanRoot, configPath } = makeNewVerbSandbox());
	});

	afterEach(() => {
		rmSync(dataDir, { recursive: true, force: true });
		rmSync(scanRoot, { recursive: true, force: true });
	});

	it('reports a repo under scanRoot absent from the manifest', () => {
		makeFakeRepo(scanRoot, 'fresh-repo');
		const result = runVerbInSandbox(configPath, ['new', '--json']);
		expect(result.status, result.stderr).toBe(0);
		const payload = JSON.parse(result.stdout);
		expect(payload.filteredNew).toEqual([
			{ name: 'fresh-repo', path: join(scanRoot, 'fresh-repo'), normalised: 'fresh-repo' }
		]);
	});

	it('omits a repo already tracked in manifest.sources', () => {
		makeFakeRepo(scanRoot, 'already-tracked');
		const result = runVerbInSandbox(configPath, ['new', '--json']);
		expect(result.status, result.stderr).toBe(0);
		expect(JSON.parse(result.stdout).filteredNew).toEqual([]);
	});

	it('omits a repo in excludedRepoNames', () => {
		makeFakeRepo(scanRoot, 'excluded-repo');
		const result = runVerbInSandbox(configPath, ['new', '--json']);
		expect(result.status, result.stderr).toBe(0);
		expect(JSON.parse(result.stdout).filteredNew).toEqual([]);
	});

	it('plain output lists the repo name and path', () => {
		makeFakeRepo(scanRoot, 'fresh-repo');
		const result = runVerbInSandbox(configPath, ['new']);
		expect(result.status, result.stderr).toBe(0);
		expect(result.stdout).toContain('New repos not yet in portfolio (1)');
		expect(result.stdout).toContain('fresh-repo');
		expect(result.stdout).toContain(join(scanRoot, 'fresh-repo'));
	});

	it('writes no files', () => {
		makeFakeRepo(scanRoot, 'fresh-repo');
		const before = readFileSync(join(dataDir, 'sources.json'), 'utf8');
		const result = runVerbInSandbox(configPath, ['new']);
		expect(result.status, result.stderr).toBe(0);
		const after = readFileSync(join(dataDir, 'sources.json'), 'utf8');
		expect(after).toBe(before);
	});
});

/** Run `drift enrich` (plus any extra args) with a DRIFT_CONFIG pointing at dir and a fake `gh` on PATH. */
function runEnrichWithConfig(dir: string, extraArgs: string[], ghPath: string) {
	const configPath = makeDriftConfig(dir);
	return spawnSync('bun', ['run', checkDriftPath, 'enrich', ...extraArgs, '--no-color'], {
		cwd: repoRoot,
		env: { ...process.env, DRIFT_CONFIG: configPath, PATH: ghPath },
		encoding: 'utf8',
		timeout: 15_000
	});
}

describe('drift enrich', () => {
	let dir: string;
	let slug: string;

	beforeEach(() => {
		({ dir, slug } = makeSyncSandbox('enrich-test-repo'));
		// makeSyncSandbox's fixture repo has no git remote, so urlRepo never
		// populates the way it does for a real tracked repo — seed it directly.
		seedUrlRepo(dir, slug, 'https://github.com/JasonWarrenUK/enrich-test-repo');
	});

	afterEach(() => {
		rmSync(dir, { recursive: true, force: true });
	});

	it('gh absent on PATH: reports clearly and exits non-zero', () => {
		const configPath = makeDriftConfig(dir);
		// PATH with every directory containing a real `gh` binary stripped out,
		// but bun/node/git/which still resolvable — otherwise the subprocess
		// itself fails to launch rather than exercising the ghPath() gate.
		const ghDirs = new Set(
			(process.env.PATH ?? '').split(':').filter((p) => {
				const found = spawnSync('test', ['-x', join(p, 'gh')]);
				return found.status === 0;
			})
		);
		const pathWithoutGh = (process.env.PATH ?? '')
			.split(':')
			.filter((p) => !ghDirs.has(p))
			.join(':');

		const result = spawnSync('bun', ['run', checkDriftPath, 'enrich', '--no-color'], {
			cwd: repoRoot,
			env: { ...process.env, DRIFT_CONFIG: configPath, PATH: pathWithoutGh },
			encoding: 'utf8',
			timeout: 15_000
		});
		expect(result.status).not.toBe(0);
		expect(result.stderr).toMatch(/gh/i);

		// Nothing written on this failure path.
		const parsed = JSON.parse(readFileSync(join(dir, 'sources.json'), 'utf8'));
		expect(parsed.enriched).toBeUndefined();
	});

	it('gh unauthenticated: reports clearly and exits non-zero, writes nothing', () => {
		const ghPath = makeFakeGh(dir, { authenticated: false });
		const result = runEnrichWithConfig(dir, [], ghPath);

		expect(result.status).not.toBe(0);
		expect(result.stderr).toMatch(/auth/i);

		const parsed = JSON.parse(readFileSync(join(dir, 'sources.json'), 'utf8'));
		expect(parsed.enriched).toBeUndefined();
	});

	it('--dry-run writes nothing (sources.json byte-identical)', () => {
		const ghPath = makeFakeGh(dir, {
			repos: { 'JasonWarrenUK/enrich-test-repo': { isArchived: false, homepageUrl: '' } }
		});
		const before = readFileSync(join(dir, 'sources.json'), 'utf8');

		const result = runEnrichWithConfig(dir, ['--dry-run'], ghPath);

		expect(result.status, result.stderr).toBe(0);
		expect(result.stdout).toMatch(/dry run/i);

		const after = readFileSync(join(dir, 'sources.json'), 'utf8');
		expect(after).toBe(before);
	});

	it('writes githubArchived (including false) and enrichedAt, omits an empty homepage', () => {
		const ghPath = makeFakeGh(dir, {
			repos: { 'JasonWarrenUK/enrich-test-repo': { isArchived: false, homepageUrl: '' } }
		});

		const result = runEnrichWithConfig(dir, [], ghPath);
		expect(result.status, result.stderr).toBe(0);

		const parsed = JSON.parse(readFileSync(join(dir, 'sources.json'), 'utf8'));
		const entry = parsed.enriched[slug];
		expect(entry.githubArchived).toBe(false);
		expect(entry.enrichedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
		expect(entry).not.toHaveProperty('githubHomepageUrl');
	});

	it('stores a non-empty homepage URL', () => {
		const ghPath = makeFakeGh(dir, {
			repos: {
				'JasonWarrenUK/enrich-test-repo': {
					isArchived: false,
					homepageUrl: 'https://example.com'
				}
			}
		});

		const result = runEnrichWithConfig(dir, [], ghPath);
		expect(result.status, result.stderr).toBe(0);

		const parsed = JSON.parse(readFileSync(join(dir, 'sources.json'), 'utf8'));
		expect(parsed.enriched[slug].githubHomepageUrl).toBe('https://example.com');
	});

	it('an unresolvable repo records enrichError and does not sink the run', () => {
		// The sandbox's urlRepo won't match any entry in the fake gh's table,
		// so it resolves to the "unresolvable" branch of the fake script.
		const ghPath = makeFakeGh(dir, { repos: {} });

		const result = runEnrichWithConfig(dir, [], ghPath);
		expect(result.status, result.stderr).toBe(0);

		const parsed = JSON.parse(readFileSync(join(dir, 'sources.json'), 'utf8'));
		const entry = parsed.enriched[slug];
		expect(entry.enrichError).toMatch(/could not resolve/i);
		expect(entry.enrichedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
		expect(entry).not.toHaveProperty('githubArchived');
		expect(entry).not.toHaveProperty('githubHomepageUrl');
	});

	it('the assembled manifest passes schema validation', () => {
		const ghPath = makeFakeGh(dir, {
			repos: {
				'JasonWarrenUK/enrich-test-repo': { isArchived: true, homepageUrl: 'https://x.example' }
			}
		});
		const result = runEnrichWithConfig(dir, [], ghPath);
		expect(result.status, result.stderr).toBe(0);
		// A schema violation would have thrown inside runEnrich and exited
		// non-zero before ever reaching "sources.json enriched:" — this
		// assertion is a second, explicit check on top of that exit code.
		expect(result.stdout).toMatch(/sources\.json enriched/);
	});

	it('idempotent: a second identical run leaves the file unchanged', () => {
		const ghPath = makeFakeGh(dir, {
			repos: {
				'JasonWarrenUK/enrich-test-repo': { isArchived: false, homepageUrl: 'https://x.example' }
			}
		});

		const first = runEnrichWithConfig(dir, [], ghPath);
		expect(first.status, first.stderr).toBe(0);
		const after1 = readFileSync(join(dir, 'sources.json'), 'utf8');

		const second = runEnrichWithConfig(dir, [], ghPath);
		expect(second.status, second.stderr).toBe(0);
		const after2 = readFileSync(join(dir, 'sources.json'), 'utf8');

		// enrichedAt is a date (YYYY-MM-DD), stable across same-day runs, so a
		// same-day repeat is genuinely byte-identical, not just field-equal.
		expect(after2).toBe(after1);
	});

	it('write-isolation: drift sync leaves an existing enriched section untouched', () => {
		const ghPath = makeFakeGh(dir, {
			repos: {
				'JasonWarrenUK/enrich-test-repo': { isArchived: true, homepageUrl: 'https://x.example' }
			}
		});

		const enrichResult = runEnrichWithConfig(dir, [], ghPath);
		expect(enrichResult.status, enrichResult.stderr).toBe(0);
		const enrichedBefore = JSON.parse(readFileSync(join(dir, 'sources.json'), 'utf8')).enriched;

		// Real sync, not dry-run: the regression this suite most cares about.
		const syncResult = runSyncWithConfig(dir, []);
		expect(syncResult.status, syncResult.stderr).toBe(0);

		const parsed = JSON.parse(readFileSync(join(dir, 'sources.json'), 'utf8'));
		expect(parsed.enriched).toEqual(enrichedBefore);
		// And sync did do its own job, so this isn't a no-op comparison.
		expect(parsed.sources[slug].commitsAny).toBe(1);
	});

	it('scoping to an unknown slug warns and does not fail the run', () => {
		const ghPath = makeFakeGh(dir, {
			repos: { 'JasonWarrenUK/enrich-test-repo': { isArchived: false, homepageUrl: '' } }
		});

		const result = runEnrichWithConfig(dir, ['not-a-tracked-slug'], ghPath);
		expect(result.status, result.stderr).toBe(0);
		expect(result.stdout).toMatch(/not a tracked source/i);
	});

	// 5DR.28: the pool below runs several repos concurrently. makeSyncSandbox's
	// single-slug fixture (all ten cases above) cannot distinguish sequential
	// from concurrent behaviour, so these two seed extra slugs to exercise the
	// pool at N > 1.
	it("concurrent pool: every scoped slug resolves to its own repo, not a neighbour's", () => {
		seedExtraSlugs(dir, {
			'enrich-test-repo-b': 'https://github.com/JasonWarrenUK/enrich-test-repo-b',
			'enrich-test-repo-c': 'https://github.com/JasonWarrenUK/enrich-test-repo-c',
			'enrich-test-repo-d': 'https://github.com/JasonWarrenUK/enrich-test-repo-d'
		});
		const ghPath = makeFakeGh(dir, {
			repos: {
				'JasonWarrenUK/enrich-test-repo': { isArchived: false, homepageUrl: 'https://a.example' },
				'JasonWarrenUK/enrich-test-repo-b': { isArchived: true, homepageUrl: 'https://b.example' },
				'JasonWarrenUK/enrich-test-repo-c': { isArchived: false, homepageUrl: 'https://c.example' },
				'JasonWarrenUK/enrich-test-repo-d': { isArchived: true, homepageUrl: 'https://d.example' }
			}
		});

		const result = runEnrichWithConfig(dir, [], ghPath);
		expect(result.status, result.stderr).toBe(0);

		const enriched = JSON.parse(readFileSync(join(dir, 'sources.json'), 'utf8')).enriched;
		expect(enriched[slug]).toMatchObject({
			githubArchived: false,
			githubHomepageUrl: 'https://a.example'
		});
		expect(enriched['enrich-test-repo-b']).toMatchObject({
			githubArchived: true,
			githubHomepageUrl: 'https://b.example'
		});
		expect(enriched['enrich-test-repo-c']).toMatchObject({
			githubArchived: false,
			githubHomepageUrl: 'https://c.example'
		});
		expect(enriched['enrich-test-repo-d']).toMatchObject({
			githubArchived: true,
			githubHomepageUrl: 'https://d.example'
		});
	});

	it('concurrent pool: a mid-list unresolvable repo still leaves its siblings enriched', () => {
		seedExtraSlugs(dir, {
			'enrich-test-repo-b': 'https://github.com/JasonWarrenUK/enrich-test-repo-b',
			'enrich-test-repo-c': 'https://github.com/JasonWarrenUK/enrich-test-repo-c'
		});
		// enrich-test-repo-b is absent from the fake gh's table, so it resolves
		// to the "unresolvable" branch while its siblings succeed.
		const ghPath = makeFakeGh(dir, {
			repos: {
				'JasonWarrenUK/enrich-test-repo': { isArchived: false, homepageUrl: '' },
				'JasonWarrenUK/enrich-test-repo-c': { isArchived: false, homepageUrl: '' }
			}
		});

		const result = runEnrichWithConfig(dir, [], ghPath);
		expect(result.status, result.stderr).toBe(0);

		const enriched = JSON.parse(readFileSync(join(dir, 'sources.json'), 'utf8')).enriched;
		expect(enriched[slug]).not.toHaveProperty('enrichError');
		expect(enriched['enrich-test-repo-b'].enrichError).toMatch(/could not resolve/i);
		expect(enriched['enrich-test-repo-c']).not.toHaveProperty('enrichError');
		expect(result.stdout).toMatch(/2 resolved, 1 failed/);
	});
});

// ---------------------------------------------------------------------------
// drift register (11LC.2) tests
//
// Reuses the drift new sandbox: register resolves a folder name through the
// same scan, so a fake `.git` directory is enough until sync needs a real
// repo (the admission block below).
// ---------------------------------------------------------------------------

/** True when the temp volume distinguishes `A` from `a`, e.g. Linux CI. */
function tmpVolumeIsCaseSensitive(): boolean {
	const probe = mkdtempSync(join(tmpdir(), 'drift-case-probe-'));
	try {
		mkdirSync(join(probe, 'A'));
		return !existsSync(join(probe, 'a'));
	} finally {
		rmSync(probe, { recursive: true, force: true });
	}
}

function readLocalPaths(dataDir: string): Record<string, string> {
	return JSON.parse(readFileSync(join(dataDir, 'sources.local.json'), 'utf8')).paths;
}

describe('drift register', () => {
	let dataDir: string;
	let scanRoot: string;
	let configPath: string;

	beforeEach(() => {
		({ dataDir, scanRoot, configPath } = makeNewVerbSandbox());
		writeFileSync(
			join(dataDir, 'sources.local.json'),
			JSON.stringify({ _note: 'per-machine', paths: {} }, null, '\t')
		);
	});

	afterEach(() => {
		rmSync(dataDir, { recursive: true, force: true });
		rmSync(scanRoot, { recursive: true, force: true });
	});

	it('registers a discovered repo by folder name under its normalised slug', () => {
		makeFakeRepo(scanRoot, 'Fresh_Repo');
		const sourcesBefore = readFileSync(join(dataDir, 'sources.json'), 'utf8');

		const result = runVerbInSandbox(configPath, ['register', 'Fresh_Repo']);

		expect(result.status, result.stderr).toBe(0);
		expect(readLocalPaths(dataDir)).toEqual({ 'fresh-repo': join(scanRoot, 'Fresh_Repo') });
		// Write-isolation: the _note survives, sources.json is untouched and
		// no topology file appears for a plain project.
		const local = JSON.parse(readFileSync(join(dataDir, 'sources.local.json'), 'utf8'));
		expect(local._note).toBe('per-machine');
		expect(readFileSync(join(dataDir, 'sources.json'), 'utf8')).toBe(sourcesBefore);
		expect(existsSync(join(dataDir, 'source-topology.json'))).toBe(false);
	});

	it('registers by absolute path under the --as slug', () => {
		makeFakeRepo(scanRoot, 'fresh-repo');
		const result = runVerbInSandbox(configPath, [
			'register',
			join(scanRoot, 'fresh-repo'),
			'--as',
			'renamed'
		]);
		expect(result.status, result.stderr).toBe(0);
		expect(readLocalPaths(dataDir)).toEqual({ renamed: join(scanRoot, 'fresh-repo') });
	});

	it('drops a registered repo from drift new, even under an --as slug', () => {
		makeFakeRepo(scanRoot, 'fresh-repo');
		runVerbInSandbox(configPath, ['register', 'fresh-repo', '--as', 'renamed']);
		const result = runVerbInSandbox(configPath, ['new', '--json']);
		expect(result.status, result.stderr).toBe(0);
		expect(JSON.parse(result.stdout).filteredNew).toEqual([]);
	});

	it('is a no-op when the repo is already registered under the same slug', () => {
		makeFakeRepo(scanRoot, 'fresh-repo');
		runVerbInSandbox(configPath, ['register', 'fresh-repo']);
		const result = runVerbInSandbox(configPath, ['register', 'fresh-repo']);
		expect(result.status, result.stderr).toBe(0);
		expect(result.stdout).toMatch(/already registered/);
	});

	it('refuses a role change on a repo already registered under the same slug', () => {
		// Re-running with --companion-of must not report "nothing to do":
		// the repo would stay a standalone project and sync would publish it.
		makeFakeRepo(scanRoot, 'tracked-api');
		runVerbInSandbox(configPath, ['register', 'tracked-api']);
		const localBefore = readFileSync(join(dataDir, 'sources.local.json'), 'utf8');

		const result = runVerbInSandbox(configPath, [
			'register',
			'tracked-api',
			'--companion-of',
			'already-tracked'
		]);

		expect(result.status).toBe(1);
		expect(result.stderr).toMatch(/already registered as a project/);
		expect(readFileSync(join(dataDir, 'sources.local.json'), 'utf8')).toBe(localBefore);
		expect(existsSync(join(dataDir, 'source-topology.json'))).toBe(false);
	});

	it('refuses a path already registered under another slug', () => {
		makeFakeRepo(scanRoot, 'fresh-repo');
		runVerbInSandbox(configPath, ['register', 'fresh-repo']);
		const result = runVerbInSandbox(configPath, ['register', 'fresh-repo', '--as', 'other']);
		expect(result.status).toBe(1);
		expect(result.stderr).toMatch(/already registered as 'fresh-repo'/);
		expect(readLocalPaths(dataDir)).toEqual({ 'fresh-repo': join(scanRoot, 'fresh-repo') });
	});

	it('treats a symlinked path as the same checkout', () => {
		// The case-folding test below skips on Linux CI; a symlink gives a
		// second spelling of one checkout on every platform.
		makeFakeRepo(scanRoot, 'thing');
		const linkRoot = mkdtempSync(join(tmpdir(), 'drift-link-'));
		const linked = join(linkRoot, 'thing');
		symlinkSync(join(scanRoot, 'thing'), linked);
		try {
			const first = runVerbInSandbox(configPath, ['register', linked, '--as', 'thing-app']);
			expect(first.status, first.stderr).toBe(0);

			const listed = runVerbInSandbox(configPath, ['new', '--json']);
			expect(JSON.parse(listed.stdout).filteredNew).toEqual([]);

			const second = runVerbInSandbox(configPath, ['register', join(scanRoot, 'thing')]);
			expect(second.status).toBe(1);
			expect(second.stderr).toMatch(/already registered as 'thing-app'/);
		} finally {
			rmSync(linkRoot, { recursive: true, force: true });
		}
	});

	// Only meaningful where the temp volume folds case (macOS and Windows
	// defaults). CI runs on Linux, where this reports as skipped, never as a
	// pass with nothing asserted.
	it.skipIf(tmpVolumeIsCaseSensitive())(
		'treats a path in another case as the same checkout on a case-insensitive disk',
		() => {
			// Scan root spelt `Code`; the repo is registered through `code`, the
			// way `drift register .` from a `~/code/...` shell reaches it.
			const codeRoot = join(scanRoot, 'Code');
			makeFakeRepo(codeRoot, 'thing');
			const otherCase = join(scanRoot, 'code', 'thing');
			const caseConfig = makeDriftConfig(dataDir, { scanRoot: codeRoot });

			const first = runVerbInSandbox(caseConfig, ['register', otherCase, '--as', 'thing-app']);
			expect(first.status, first.stderr).toBe(0);

			const listed = runVerbInSandbox(caseConfig, ['new', '--json']);
			expect(JSON.parse(listed.stdout).filteredNew).toEqual([]);

			const second = runVerbInSandbox(caseConfig, ['register', join(codeRoot, 'thing')]);
			expect(second.status).toBe(1);
			expect(second.stderr).toMatch(/already registered as 'thing-app'/);
			expect(Object.keys(readLocalPaths(dataDir))).toEqual(['thing-app']);
		}
	);

	it('refuses a slug already in sources.json, writing nothing', () => {
		makeFakeRepo(scanRoot, 'elsewhere');
		const result = runVerbInSandbox(configPath, [
			'register',
			'elsewhere',
			'--as',
			'already-tracked'
		]);
		expect(result.status).toBe(1);
		expect(result.stderr).toMatch(/already in use/);
		expect(readLocalPaths(dataDir)).toEqual({});
	});

	it('refuses an invalid slug', () => {
		makeFakeRepo(scanRoot, 'fresh-repo');
		const result = runVerbInSandbox(configPath, ['register', 'fresh-repo', '--as', 'Bad_Slug']);
		expect(result.status).toBe(1);
		expect(result.stderr).toMatch(/kebab-case/);
	});

	it('refuses a target that is neither a repo path nor a discovered repo', () => {
		const result = runVerbInSandbox(configPath, ['register', 'no-such-repo']);
		expect(result.status).toBe(1);
		expect(result.stderr).toMatch(/drift new/);
	});

	it('--companion-of writes the path and the topology grouping', () => {
		makeFakeRepo(scanRoot, 'tracked-api');
		const result = runVerbInSandbox(configPath, [
			'register',
			'tracked-api',
			'--companion-of',
			'already-tracked'
		]);
		expect(result.status, result.stderr).toBe(0);
		expect(readLocalPaths(dataDir)).toEqual({ 'tracked-api': join(scanRoot, 'tracked-api') });
		const topology = JSON.parse(readFileSync(join(dataDir, 'source-topology.json'), 'utf8'));
		expect(topology.projects['already-tracked']).toEqual({
			primary: 'already-tracked',
			companions: ['tracked-api']
		});
	});

	it('--companion-of refuses a parent that is itself a companion, writing neither file', () => {
		makeFakeRepo(scanRoot, 'tracked-api');
		makeFakeRepo(scanRoot, 'tracked-worker');
		runVerbInSandbox(configPath, ['register', 'tracked-api', '--companion-of', 'already-tracked']);
		const localBefore = readFileSync(join(dataDir, 'sources.local.json'), 'utf8');
		const topologyBefore = readFileSync(join(dataDir, 'source-topology.json'), 'utf8');

		const result = runVerbInSandbox(configPath, [
			'register',
			'tracked-worker',
			'--companion-of',
			'tracked-api'
		]);

		expect(result.status).toBe(1);
		expect(result.stderr).toMatch(/is not a registered or synced project/);
		expect(readFileSync(join(dataDir, 'sources.local.json'), 'utf8')).toBe(localBefore);
		expect(readFileSync(join(dataDir, 'source-topology.json'), 'utf8')).toBe(topologyBefore);
	});

	it('--companion-of refuses an unknown project, writing neither file', () => {
		makeFakeRepo(scanRoot, 'orphan-api');
		const result = runVerbInSandbox(configPath, [
			'register',
			'orphan-api',
			'--companion-of',
			'nobody'
		]);
		expect(result.status).toBe(1);
		expect(readLocalPaths(dataDir)).toEqual({});
		expect(existsSync(join(dataDir, 'source-topology.json'))).toBe(false);
	});
});

// ---------------------------------------------------------------------------
// drift sync admission (11LC.3) tests
//
// A registered slug absent from sources.json must be fingerprinted, flagged
// by the report and --check, and written by sync. Needs real git repos.
// ---------------------------------------------------------------------------

/** Creates a real one-commit git repo at scanRoot/name. */
function makeRealRepo(scanRoot: string, name: string): string {
	const repoPath = join(scanRoot, name);
	mkdirSync(repoPath, { recursive: true });
	const gitEnv = makeGitEnv();
	const git = (args: string[]) =>
		spawnSync('git', args, { cwd: repoPath, env: gitEnv, encoding: 'utf8' });
	git(['init', '-b', 'main']);
	writeFileSync(join(repoPath, 'index.ts'), 'export const answer = 42;\n');
	git(['add', '-A']);
	git(['commit', '-m', 'init', '--no-gpg-sign']);
	return repoPath;
}

describe('drift sync admission', () => {
	let dataDir: string;
	let scanRoot: string;
	let configPath: string;

	beforeEach(() => {
		({ dataDir, scanRoot, configPath } = makeNewVerbSandbox());
		// The sandbox's 'already-tracked' entry has no local repo; an empty
		// manifest keeps these assertions about admission alone.
		writeFileSync(
			join(dataDir, 'sources.json'),
			JSON.stringify(
				{ $schema: '../../scripts/sources.schema.json', lastSyncedAt: '2026-01-01', sources: {} },
				null,
				'\t'
			)
		);
		writeFileSync(join(dataDir, 'sources.local.json'), JSON.stringify({ paths: {} }, null, '\t'));
		makeRealRepo(scanRoot, 'fresh-repo');
		runVerbInSandbox(configPath, ['register', 'fresh-repo']);
	});

	afterEach(() => {
		rmSync(dataDir, { recursive: true, force: true });
		rmSync(scanRoot, { recursive: true, force: true });
	});

	it('the report lists a registered slug as awaiting sync', () => {
		const result = runVerbInSandbox(configPath, ['--json', '--no-cache']);
		expect(result.status, result.stderr).toBe(0);
		const payload = JSON.parse(result.stdout);
		expect(payload.admissions).toEqual([
			expect.objectContaining({ slug: 'fresh-repo', path: join(scanRoot, 'fresh-repo') })
		]);
		expect(payload.changed).toEqual([]);
	});

	it('--check counts a registered-but-unsynced slug as drift', () => {
		const result = runVerbInSandbox(configPath, ['--check', '--no-cache']);
		expect(result.status).toBe(1);
		expect(result.stderr).toMatch(/1 awaiting sync/);
	});

	it('--dry-run names the admission and writes nothing', () => {
		const before = readFileSync(join(dataDir, 'sources.json'), 'utf8');
		const result = runVerbInSandbox(configPath, ['sync', '--dry-run', '--no-cache']);
		expect(result.status, result.stderr).toBe(0);
		expect(result.stdout).toMatch(/Would admit 1 registered repo to the site: fresh-repo/);
		expect(readFileSync(join(dataDir, 'sources.json'), 'utf8')).toBe(before);
	});

	it('sync admits the slug, and the next sync and check pass cleanly', () => {
		const first = runVerbInSandbox(configPath, ['sync', '--no-cache']);
		expect(first.status, first.stderr).toBe(0);
		expect(first.stdout).toMatch(/Admitted 1 registered repo to the site: fresh-repo/);

		const entry = JSON.parse(readFileSync(join(dataDir, 'sources.json'), 'utf8')).sources[
			'fresh-repo'
		];
		expect(entry.commitsAny).toBe(1);
		expect(Object.values(entry)).not.toContain(null);

		const second = runVerbInSandbox(configPath, ['sync', '--no-cache']);
		expect(second.status, second.stderr).toBe(0);
		expect(second.stdout).not.toMatch(/Admitted/);

		const check = runVerbInSandbox(configPath, ['--check', '--no-cache']);
		expect(check.status, check.stderr).toBe(0);
	});

	it('never admits a companion source as a project of its own', () => {
		makeRealRepo(scanRoot, 'fresh-api');
		runVerbInSandbox(configPath, ['register', 'fresh-api', '--companion-of', 'fresh-repo']);
		const result = runVerbInSandbox(configPath, ['--json', '--no-cache']);
		expect(result.status, result.stderr).toBe(0);
		expect(JSON.parse(result.stdout).admissions.map((a: { slug: string }) => a.slug)).toEqual([
			'fresh-repo'
		]);
	});
});
