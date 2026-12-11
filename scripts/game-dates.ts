/**
 * Recomputes each game's `lastWorkedOn` from its GitHub history and prints
 * any that have moved, so the dates in src/lib/data/games.ts can be kept
 * current by hand. Read-only: it never edits games.ts.
 *
 *   bun run games:dates
 *
 * Needs the `gh` CLI, signed in with read access to every game's repo.
 *
 * "Significant" (Jason's word) is: the newest commit on the default branch
 * that is not a merge, not from a bot, not typed docs/chore/ci/style/test/
 * build/deps/agents/revert, not a "bump", "readme" or "typo" commit, and
 * that changes at least one file outside docs, CI config, agent config and
 * lockfiles.
 */
import { createServer } from 'vite';
import type { Game } from '../src/lib/data/games.js';

// games.ts reads portfolio records through import.meta.glob, which only
// exists under Vite, so load it through a throwaway Vite server.
const vite = await createServer({
	server: { middlewareMode: true, hmr: false },
	appType: 'custom',
	logLevel: 'error'
});
const { getGames } = (await vite.ssrLoadModule('/src/lib/data/games.ts')) as {
	getGames: () => Game[];
};

interface CommitSummary {
	sha: string;
	parents: unknown[];
	author: { login?: string } | null;
	commit: { message: string; author: { date: string } };
}

interface CommitDetail {
	files?: { filename: string }[];
}

const SKIPPED_TYPES = /^(docs|chore|ci|style|test|build|deps|agents|revert)(\(|!|:)/i;
const SKIPPED_SUBJECTS = /^(merge |bump |update readme|readme|typo|ignore\b)/i;
const TRIVIAL_FILES =
	/(^|\/)(readme[^/]*|changelog[^/]*|license[^/]*|claude\.md|agents\.md|\.github\/.*|\.claude\/.*|\.devin\/.*|docs\/.*|[^/]*\.lock|package-lock\.json|bun\.lockb?|\.gitignore|\.ds_store|\.prettier[^/]*|\.vscode\/.*)$/i;

async function gh<T>(path: string): Promise<T> {
	const process = Bun.spawn(['gh', 'api', path], { stdout: 'pipe', stderr: 'pipe' });
	const [output, code] = await Promise.all([new Response(process.stdout).text(), process.exited]);
	if (code !== 0)
		throw new Error(`gh api ${path} failed: ${await new Response(process.stderr).text()}`);
	return JSON.parse(output) as T;
}

async function latestSignificant(repo: string): Promise<{ date: string; subject: string } | null> {
	for (let page = 1; page <= 5; page++) {
		const commits = await gh<CommitSummary[]>(`repos/${repo}/commits?per_page=100&page=${page}`);
		if (commits.length === 0) break;
		for (const entry of commits) {
			const subject = entry.commit.message.split('\n')[0];
			if (entry.parents.length > 1) continue;
			if (entry.author?.login?.endsWith('[bot]')) continue;
			if (SKIPPED_TYPES.test(subject) || SKIPPED_SUBJECTS.test(subject)) continue;
			const detail = await gh<CommitDetail>(`repos/${repo}/commits/${entry.sha}`);
			const files = (detail.files ?? []).map((file) => file.filename);
			if (files.length > 0 && files.every((file) => TRIVIAL_FILES.test(file))) continue;
			return { date: entry.commit.author.date.slice(0, 10), subject };
		}
	}
	return null;
}

let moved = 0;
for (const game of getGames()) {
	if (game.datedByHand) {
		console.log(`=  ${game.name}: ${game.lastWorkedOn}, dated by hand (${game.datedByHand})`);
		continue;
	}
	const repo = new URL(game.repoUrl).pathname.slice(1);
	const latest = await latestSignificant(repo);
	if (!latest) {
		console.log(`?  ${game.name}: no significant commit found in ${repo}`);
		continue;
	}
	if (latest.date > game.lastWorkedOn) {
		moved++;
		console.log(`→  ${game.name}: ${game.lastWorkedOn} → ${latest.date} (${latest.subject})`);
	} else {
		console.log(`✓  ${game.name}: ${game.lastWorkedOn}`);
	}
}
console.log(moved === 0 ? '\nAll dates current.' : `\n${moved} to update in games.ts.`);
await vite.close();
