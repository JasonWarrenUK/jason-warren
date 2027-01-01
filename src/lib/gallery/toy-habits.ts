/**
 * What the toys keep doing that no prompt asked for (Jason, 1 Jan 2027: "lots,
 * lots more of that kind of analysis"). The tags live in toybox-habits.json;
 * every count here comes from them or from toybox.json.
 */
import habitsFile from '$lib/data/toybox-habits.json';
import type { Toy } from '$lib/data/toybox.js';
import { TOY_SUBJECTS } from './toy-groups.js';
import { barOf, type Finding, type FindingBar, type FindingGroup } from './toy-findings.js';

export interface ToyHabits {
	sky: string;
	title: string;
	place: string;
	habits: string[];
}

export const habitsBySlug: Readonly<Record<string, ToyHabits | undefined>> = habitsFile.toys;

type Test = (toy: Toy) => boolean;
const LATEST = Infinity;
const has =
	(habit: string): Test =>
	(toy) =>
		habitsBySlug[toy.slug]?.habits.includes(habit) ?? false;
const isBce: Test = (toy) => toy.when.some((range) => range.endsWith('BCE'));
const bookish = TOY_SUBJECTS.filter(({ label }) =>
	['History & Myth', 'Words & Writing'].includes(label)
).flatMap(({ themes }) => themes);
export const isBookish: Test = (toy) => toy.themes.some((theme) => bookish.includes(theme));

/** Every habit, grouped. Only toys somebody has tagged are counted. */
export function habitsFor(allToys: readonly Toy[]): FindingGroup[] {
	const toys = allToys.filter((toy) => habitsBySlug[toy.slug]);
	const total = (test: Test): number => toys.filter(test).length;
	const all = (label: string, test: Test): FindingBar => barOf(label, toys, test);
	const versions = (label: string, from: number, to: number, test: Test): FindingBar =>
		barOf(
			label,
			toys.filter(({ prompt }) => prompt >= from && prompt <= to),
			test
		);
	const is =
		(field: 'sky' | 'title' | 'place', value: string): Test =>
		(toy) =>
			habitsBySlug[toy.slug]?.[field] === value;
	const finding = (title: string, text: string, ...bars: FindingBar[]): Finding => ({
		title,
		text,
		bars
	});
	const withSky = toys.filter((toy) => !is('sky', 'none')(toy));
	const nowhere = total(is('place', 'nowhere'));

	return [
		{
			title: 'How They Look',
			findings: [
				finding(
					'It’s Always Getting Dark',
					'Every prompt since v3 wants a drawn scene on the title screen. None of them says what time it is. Of the ones with a sky, most are night or dusk.',
					barOf('Night or Dusk', withSky, is('sky', 'dark')),
					barOf('Daytime', withSky, is('sky', 'day'))
				),
				finding(
					'A Big Round Thing in the Sky',
					'If there’s a sky, there’s probably a sun or moon hanging in it. Strandline is set indoors and still got one in through a window.',
					barOf('Sun or Moon', withSky, has('orb'))
				),
				finding(
					'It Found a Font',
					'I’ve never named a typeface. Come Round used Atkinson Hyperlegible, which was drawn for people with poor eyesight, and now it keeps turning up.',
					versions('v1 to v3', 1, 3, has('hyperlegible')),
					versions('Since v4', 4, LATEST, has('hyperlegible'))
				)
			]
		},
		{
			title: 'What It Calls Them',
			findings: [
				finding(
					'You’ll Have to Look It Up',
					'The titles are mostly trade jargon, puns on everyday phrases or quotes. Fewmets are deer droppings. Bastard amber is a real lighting gel. A Frivolous Digression is how Michael Ventris described cracking Linear B, just before he cracked it.',
					all('Trade Jargon', is('title', 'trade')),
					all('Everyday Phrase', is('title', 'phrase')),
					all('Quote', is('title', 'quote')),
					all('None of Those', is('title', 'plain'))
				),
				finding(
					'Short Sentence. Another One.',
					'“Lay the cable. Live with it.” “Light the play. Spare the sky.” “You cut the land. Your brothers choose first.” It writes taglines like a film poster.',
					all('Two or More', has('sentences'))
				),
				finding(
					'The Something Book',
					'From v3 I asked for somewhere to keep the facts you find. I didn’t ask for it to be a book every time: Wrack Book, Pigment Book, Ring Book, Cable Book, Lodge Book.',
					versions('v1 & v2', 1, 2, has('book')),
					versions('v3 to v5', 3, 5, has('book')),
					versions('Since v6', 6, LATEST, has('book'))
				)
			]
		},
		{
			title: 'What It Makes You Do',
			findings: [
				finding(
					'Get a Job',
					`You play games to get away from work, so it gives you more: herald, huntsman, typesetter, landlord, cable engineer. Kings turn up in ${total(has('kings'))} toys and you’re never one of them.`,
					all('You Have a Job', has('job'))
				),
				finding(
					'Save What’s Left',
					'The early toys are obsessed with things being lost: scripts, sounds, facts, farms, the meaning of a speech. You’re there to rescue what you can. It’s nearly grown out of it.',
					versions('v1 to v4', 1, 4, has('rescue')),
					versions('Since v5', 5, LATEST, has('rescue'))
				),
				finding(
					'Come Back Tomorrow',
					'Every v1 and v2 toy had a game of the day before a prompt ever mentioned one. I made it a rule in v3 and optional in v6, and now it can’t be bothered either.',
					versions('v1 & v2', 1, 2, has('daily')),
					versions('v3 to v5', 3, 5, has('daily')),
					versions('Since v6', 6, LATEST, has('daily'))
				)
			]
		},
		{
			title: 'Where & When It Goes',
			findings: [
				finding(
					'Britain, Mostly',
					`I’m British and it’s noticed. ${nowhere} toys aren’t set anywhere you could find on a map. Of the rest, the only ones to get properly far from Europe are about Maya dates, Pacific canoes and undersea cables.`,
					all('Britain', is('place', 'britain')),
					all('Europe & the Med', is('place', 'europe')),
					all('Further Away', is('place', 'elsewhere'))
				),
				finding(
					'It Never Looks Forward',
					'It’s an AI making computer games in the 2020s. Not one is set in the future. None of them has a robot in it.'
				),
				finding(
					'Goodbye, Bronze Age',
					'No prompt has ever told it when to set a toy. It went off everything before the year 1 by itself.',
					versions('v1', 1, 1, isBce),
					versions('Since', 2, LATEST, isBce)
				),
				finding(
					'Fewer Books',
					'v1 and v2 said I like things “historically or linguistically grounded”. v3 dropped the line, and these are the toys about history or words.',
					versions('v1 & v2', 1, 2, isBookish),
					versions('Since v3', 3, LATEST, isBookish)
				)
			]
		},
		{
			title: 'What It Can’t Stop Mentioning',
			findings: [
				finding(
					'Nobody',
					'“Nobody knows where Badon was.” “Nobody touches the old blue glass.” It uses the word more than ten times as often as normal English does. It’s how Claude does deadpan.',
					all('Says “Nobody”', has('nobody'))
				),
				finding(
					'Livestock',
					`Cows, sheep, pigs, horses, hens. ${total(has('geese'))} toys mention a goose, counting one that’s a quill and one that’s a barnacle.`,
					all('Farm Animal', has('farm'))
				),
				finding('The Sea', 'I’ve never asked for a boat.', all('Sea or Ship', has('sea')))
			]
		}
	];
}
