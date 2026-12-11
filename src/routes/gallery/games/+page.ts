import type { PageLoad } from './$types';
import { getGames } from '$lib/data/games.js';

export const load: PageLoad = () => ({ games: getGames() });
