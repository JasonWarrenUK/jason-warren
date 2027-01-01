/**
 * What the toys keep doing that no prompt asked for (Jason, 1 Jan 2027: "lots,
 * lots more of that kind of analysis"). The tags live in toybox-habits.json;
 * every count here comes from them or from toybox.json.
 */
import habitsFile from '$lib/data/toybox-habits.json';
import type { Toy } from '$lib/data/toybox.js';
import { choseFreely } from './toy-awareness.js';
import { TOY_SUBJECTS } from './toy-groups.js';
import { barOf, type Finding, type FindingBar, type FindingGroup } from './toy-findings.js';

export interface ToyHabits {
	sky: string;
	title: string;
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
)
	.flatMap(({ themes }) => themes)
	// Filed under history for want of anywhere better: a heist can be set last week.
	.filter((theme) => !['Crime', 'Family'].includes(theme));
export const isBookish: Test = (toy) => toy.themes.some((theme) => bookish.includes(theme));

type Versions = (label: string, from: number, to: number, test: Test) => FindingBar;

/** Bars over the tagged toys from a run of versions. */
function versionsOf(allToys: readonly Toy[]): { toys: Toy[]; versions: Versions } {
	const toys = allToys.filter((toy) => habitsBySlug[toy.slug] && choseFreely(toy));
	return {
		toys,
		versions: (label, from, to, test) =>
			barOf(
				label,
				toys.filter(({ prompt }) => prompt >= from && prompt <= to),
				test
			)
	};
}

const is =
	(field: 'sky' | 'title', value: string): Test =>
	(toy) =>
		habitsBySlug[toy.slug]?.[field] === value;

/** Habits that do trace back to a line in a prompt. */
export function promptedHabits(allToys: readonly Toy[]): Finding[] {
	const { versions } = versionsOf(allToys);
	return [
		{
			title: 'You Get a Job',
			text: 'v6 wants a real rule from the subject, with you doing the thinking and ranks from its world. So you start as a call boy or a colour-grinder and work your way up.',
			bars: [
				versions('v1 & v2', 1, 2, has('job')),
				versions('v3 to v5', 3, 5, has('job')),
				versions('Since v6', 6, LATEST, has('job'))
			]
		},
		{
			title: 'The Jargon Gets Into the Titles',
			text: 'v5 says to teach you the subject’s own words. It was already naming toys after them, and now it does it a bit more. Fewmets are deer droppings.',
			bars: [
				versions('v1 to v4', 1, 4, is('title', 'trade')),
				versions('Since v5', 5, LATEST, is('title', 'trade'))
			]
		},
		{
			title: 'Letters You Can Tell Apart',
			text: 'v3 says no letter should look like another. Now it keeps picking Atkinson Hyperlegible, which was drawn for people with poor eyesight.',
			bars: [
				versions('v1 & v2', 1, 2, has('hyperlegible')),
				versions('Since v3', 3, LATEST, has('hyperlegible'))
			]
		},
		{
			title: 'Fewer Books',
			text: 'v1 and v2 said I like things “historically or linguistically grounded”. I took that out in v3 so it would look further afield, and it did. These are the toys about history or words.',
			bars: [versions('v1 & v2', 1, 2, isBookish), versions('Since v3', 3, LATEST, isBookish)]
		}
	];
}

/** Every habit no prompt explains, grouped. Only toys somebody has tagged are counted. */
export function habitsFor(allToys: readonly Toy[]): FindingGroup[] {
	const { toys, versions } = versionsOf(allToys);
	const withSky = toys.filter((toy) => !is('sky', 'none')(toy));
	const oneWord: Test = ({ title }) => !title.includes(' ');
	return [
		{
			title: 'How They Look',
			findings: [
				{
					title: 'It’s Always Getting Dark',
					text: 'Every prompt since v3 wants a drawn scene on the title screen. None of them says what time it is. Of the ones with a sky, most are night or dusk.',
					bars: [
						barOf('Night or Dusk', withSky, is('sky', 'dark')),
						barOf('Daytime', withSky, is('sky', 'day'))
					]
				},
				{
					title: 'A Big Round Thing in the Sky',
					text: 'If there’s a sky, there’s probably a sun or moon hanging in it. Strandline is set indoors and still got one in through a window.',
					bars: [barOf('Sun or Moon', withSky, has('orb'))]
				},
				{
					title: 'Where Is Everybody?',
					text: 'There isn’t a single person on any of v1’s title screens. They’ve started turning up since.',
					bars: [
						versions('v1', 1, 1, has('people')),
						versions('v2 to v5', 2, 5, has('people')),
						versions('Since v6', 6, LATEST, has('people'))
					]
				}
			]
		},
		{
			title: 'What You Do in Them',
			findings: [
				{
					title: 'Save What’s Left',
					text: 'The early toys are obsessed with things being lost: scripts, sounds, facts, farms, the meaning of a speech. You’re there to rescue what you can. It’s nearly grown out of it.',
					bars: [
						versions('v1 to v4', 1, 4, has('rescue')),
						versions('Since v5', 5, LATEST, has('rescue'))
					]
				},
				{
					title: 'You’re On Your Own',
					text: 'Hardly any of them have somebody playing against you. It’s usually you against the rules.',
					bars: [barOf('Has an Opponent', toys, has('opponent'))]
				},
				{
					title: 'The Daily Game Was Its Idea',
					text: 'Every v1 and v2 toy has a game of the day, and neither prompt mentions one. I only put it in the prompt in v3.',
					bars: [versions('v1 & v2', 1, 2, has('daily'))]
				}
			]
		},
		{
			title: 'Names & Dates',
			findings: [
				{
					title: 'Down to One Word',
					text: 'Strandline, Ultramarine, Retrograde, Heartwood, Fewmets. I’ve never said how long a title should be.',
					bars: [versions('v1 to v5', 1, 5, oneWord), versions('Since v6', 6, LATEST, oneWord)]
				},
				{
					title: 'It Never Looks Forward',
					text: 'Not one toy is set in the future. That may say more about what I’m into than about Claude.',
					bars: []
				},
				{
					title: 'Goodbye, Bronze Age',
					text: 'No prompt has ever told it when to set a toy. It went off everything before the year 1 by itself.',
					bars: [versions('v1', 1, 1, isBce), versions('Since', 2, LATEST, isBce)]
				}
			]
		}
	];
}
