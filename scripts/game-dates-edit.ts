/**
 * The one edit games:dates --write makes to src/lib/data/games.ts: moving a
 * game's `lastWorkedOn`. Text surgery rather than code generation, so the
 * hand-written file keeps its comments, order and formatting. Pure, so it
 * can be tested without touching the real file.
 */

/**
 * Returns `source` with the `lastWorkedOn` of the entry whose `image` is `id`
 * set to `date`. Throws if the entry or its date can't be found, or if the
 * date belongs to a later entry, rather than guessing.
 */
export function setLastWorkedOn(source: string, id: string, date: string): string {
	const anchor = source.indexOf(`image: '${id}'`);
	if (anchor === -1) throw new Error(`games.ts has no entry with image '${id}'`);
	const nextEntry = source.indexOf('image: ', anchor + 1);
	const field = /lastWorkedOn: '(\d{4}-\d{2}-\d{2})'/g;
	field.lastIndex = anchor;
	const match = field.exec(source);
	if (!match || (nextEntry !== -1 && match.index > nextEntry)) {
		throw new Error(`games.ts entry '${id}' has no lastWorkedOn`);
	}
	const start = match.index;
	const end = start + match[0].length;
	return `${source.slice(0, start)}lastWorkedOn: '${date}'${source.slice(end)}`;
}
