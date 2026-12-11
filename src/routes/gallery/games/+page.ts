import type { PageLoad } from './$types';
import { getGamesBySection } from '$lib/data/games.js';

export const load: PageLoad = () => ({ groups: getGamesBySection() });
